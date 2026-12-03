import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser, getBeneficiaryScope } from "@/lib/data-scope";
import { detectHouseholdClusters } from "@/lib/household-cluster";

export async function GET(request: Request) {
  try {
    const user = await getSessionUser(request);
    if (!user) {
      return NextResponse.json(
        { success: false, error: "অননুমোদিত অ্যাক্সেস। অনুগ্রহ করে লগইন করুন (Unauthorized)." },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(request.url);
    const upazila = searchParams.get("upazila")?.trim() || "";
    const union = searchParams.get("union")?.trim() || "";
    const ward = searchParams.get("ward")?.trim() || "";
    const departmentId = searchParams.get("departmentId")?.trim() || "";
    const search = searchParams.get("search")?.trim().toLowerCase() || "";
    const confidenceFilter = (searchParams.get("confidence")?.trim() || "ALL").toUpperCase();
    const showDismissed = searchParams.get("showDismissed") === "true";
    const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10) || 1);
    const limit = Math.max(1, Math.min(100, parseInt(searchParams.get("limit") || "10", 10) || 10));

    // Scope by geographic jurisdiction (keep cross-department visibility within upazila/district
    // so a DEPT_OFFICER can see if a family member also gets benefits from another department!)
    const scopeUser =
      user.role === "DEPT_OFFICER" || user.role === "DEPARTMENT_OFFICER"
        ? { ...user, role: "UPAZILA_ADMIN" }
        : user;

    const scopeWhere = getBeneficiaryScope(scopeUser, {
      upazila,
      union,
    });

    const whereBeneficiary: any = {
      ...scopeWhere,
      isArchived: false,
    };
    if (ward) whereBeneficiary.wardNo = ward;

    const [beneficiaries, dismissedLogs] = await Promise.all([
      prisma.beneficiary.findMany({
        where: whereBeneficiary,
        include: {
          enrollments: {
            include: {
              scheme: {
                include: { department: true },
              },
              removalRequest: true,
            },
          },
        },
      }),
      prisma.auditLog.findMany({
        where: { actionType: "HOUSEHOLD_DISMISSED" },
        select: { entityId: true },
      }),
    ]);

    const dismissedIds = new Set<string>(
      dismissedLogs.map((l) => l.entityId).filter((id): id is string => Boolean(id))
    );

    let clusters = detectHouseholdClusters(beneficiaries, dismissedIds);

    // If user is DEPT_OFFICER (or departmentId filter selected), show clusters where at least 1 member is in that department
    const effectiveDeptId =
      user.role === "DEPT_OFFICER" || user.role === "DEPARTMENT_OFFICER"
        ? user.departmentId || departmentId
        : departmentId;

    if (effectiveDeptId) {
      clusters = clusters.filter((c) =>
        c.members.some((m) => m.enrollments.some((e) => e.departmentId === effectiveDeptId))
      );
    }

    // Filter dismissed vs active
    const visibleClusters = showDismissed
      ? clusters.filter((c) => c.dismissed)
      : clusters.filter((c) => !c.dismissed);

    // Apply confidence & search filters
    let filtered = visibleClusters;
    if (confidenceFilter === "HIGH" || confidenceFilter === "MEDIUM") {
      filtered = filtered.filter((c) => c.confidence === confidenceFilter);
    }
    if (search) {
      filtered = filtered.filter((c) =>
        c.members.some(
          (m) =>
            (m.nameBn || "").toLowerCase().includes(search) ||
            m.fullName.toLowerCase().includes(search) ||
            (m.guardianName || "").toLowerCase().includes(search) ||
            (m.nid || "").includes(search) ||
            (m.mobile || "").includes(search) ||
            (m.unionName || "").toLowerCase().includes(search)
        )
      );
    }

    const total = filtered.length;
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const safePage = Math.min(page, totalPages);
    const paginated = filtered.slice((safePage - 1) * limit, safePage * limit);

    return NextResponse.json({
      success: true,
      summary: {
        totalHouseholds: filtered.length,
        highConfidenceCount: filtered.filter((c) => c.confidence === "HIGH").length,
        crossDeptHouseholds: filtered.filter((c) => c.isCrossDepartment).length,
        totalAffectedMembers: filtered.reduce((acc, c) => acc + c.memberCount, 0),
        totalMonthlyHouseholdSpend: filtered.reduce((acc, c) => acc + c.totalMonthlyAmount, 0),
        dismissedCount: clusters.filter((c) => c.dismissed).length,
      },
      pagination: {
        total,
        page: safePage,
        limit,
        totalPages,
      },
      households: paginated,
    });
  } catch (error: unknown) {
    console.error("Household detection error:", error);
    const message = error instanceof Error ? error.message : "Internal Server Error";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const user = await getSessionUser(request);
    if (!user || !user.id) {
      return NextResponse.json(
        { success: false, error: "অননুমোদিত অ্যাক্সেস। অনুগ্রহ করে লগইন করুন (Unauthorized)." },
        { status: 401 }
      );
    }

    if (user.role === "UNION_VIEWER") {
      return NextResponse.json(
        { success: false, error: "অ্যাক্সেস ডিনাইড: ইউনিয়ন পর্যবেক্ষকের এই পরিবর্তনের অনুমতি নেই।" },
        { status: 403 }
      );
    }

    const body = await request.json().catch(() => ({}));
    const action = String(body.action || "").trim();
    const clusterId = String(body.clusterId || "").trim();
    const note = String(body.note || "").trim();

    if (!clusterId || !["dismiss", "restore"].includes(action)) {
      return NextResponse.json(
        { success: false, error: "Invalid clusterId or action." },
        { status: 400 }
      );
    }

    const ipAddress =
      request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      request.headers.get("x-real-ip") ||
      null;

    if (action === "dismiss") {
      await prisma.auditLog.create({
        data: {
          userId: user.id,
          actionType: "HOUSEHOLD_DISMISSED",
          entityId: clusterId,
          details: `পরিবার গ্রুপ (${clusterId}) সরেজমিনে যাচাই করে ভিন্ন পরিবার হিসেবে অনুমোদন করা হয়েছে।${note ? ` নোট: ${note}` : ""}`,
          ipAddress,
        },
      });
      return NextResponse.json({
        success: true,
        message: "গ্রুপটি ভিন্ন পরিবার হিসেবে চিহ্নিত করে সংরক্ষণ করা হয়েছে।",
      });
    }

    // Restore dismissed cluster back into active review list
    await prisma.auditLog.deleteMany({
      where: {
        actionType: "HOUSEHOLD_DISMISSED",
        entityId: clusterId,
      },
    });
    return NextResponse.json({
      success: true,
      message: "গ্রুপটি পুনরায় পর্যালোচনার তালিকায় ফিরিয়ে আনা হয়েছে।",
    });
  } catch (error: unknown) {
    console.error("Household action error:", error);
    const message = error instanceof Error ? error.message : "Internal Server Error";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
