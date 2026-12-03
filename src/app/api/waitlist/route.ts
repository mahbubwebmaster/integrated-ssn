import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser, getEnrollmentScope } from "@/lib/data-scope";
import { normalizeNid, normalizeBrn, normalizeMobile } from "@/lib/dedup";

// GET /api/waitlist — List all WAITLISTED enrollments within user's jurisdiction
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
    const search = searchParams.get("search")?.trim() || "";
    const departmentId = searchParams.get("departmentId")?.trim() || "";
    const schemeId = searchParams.get("schemeId")?.trim() || "";
    const upazila = searchParams.get("upazila")?.trim() || "";
    const union = searchParams.get("union")?.trim() || "";
    const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10) || 1);
    const limit = Math.max(1, Math.min(100, parseInt(searchParams.get("limit") || "15", 10) || 15));

    const scopeWhere = getEnrollmentScope(user, {
      upazila,
      departmentId,
      union,
    });

    const andConditions: any[] = [
      scopeWhere,
      { status: "WAITLISTED" },
      { isArchived: false },
    ];

    if (schemeId && schemeId !== "all") {
      andConditions.push({ schemeId });
    }
    if (search) {
      andConditions.push({
        OR: [
          { beneficiary: { fullName: { contains: search, mode: "insensitive" } } },
          { beneficiary: { nameBn: { contains: search, mode: "insensitive" } } },
          { beneficiary: { nameEn: { contains: search, mode: "insensitive" } } },
          { beneficiary: { nid: { contains: search } } },
          { beneficiary: { brn: { contains: search } } },
          { beneficiary: { mobile: { contains: search } } },
          { beneficiary: { unionName: { contains: search, mode: "insensitive" } } },
        ],
      });
    }

    const whereClause = { AND: andConditions };

    const [total, enrollments] = await Promise.all([
      prisma.enrollment.count({ where: whereClause }),
      prisma.enrollment.findMany({
        where: whereClause,
        include: {
          beneficiary: true,
          scheme: {
            include: { department: true },
          },
        },
        // FIFO Queue: oldest waiting citizen gets highest priority (#1)
        orderBy: { createdAt: "asc" },
        skip: (page - 1) * limit,
        take: limit,
      }),
    ]);

    const items = enrollments.map((e, idx) => ({
      queuePosition: (page - 1) * limit + idx + 1,
      enrollmentId: e.id,
      status: e.status,
      priorityNote: e.archiveNote || null,
      addedAt: e.createdAt.toISOString(),
      beneficiary: {
        id: e.beneficiary.id,
        fullName: e.beneficiary.fullName,
        nameBn: e.beneficiary.nameBn,
        nameEn: e.beneficiary.nameEn,
        fatherName: e.beneficiary.fatherName,
        guardianName: e.beneficiary.guardianName,
        gender: e.beneficiary.gender,
        nid: e.beneficiary.nid,
        brn: e.beneficiary.brn,
        mobile: e.beneficiary.mobile,
        district: e.beneficiary.districtName || e.beneficiary.district || "নেত্রকোণা",
        upazilaName: e.beneficiary.upazilaName,
        unionName: e.beneficiary.unionName,
        wardNo: e.beneficiary.wardNo,
      },
      scheme: {
        id: e.scheme.id,
        name: e.scheme.name,
        nameBn: e.scheme.nameBn,
        nameEn: e.scheme.nameEn,
        monthlyAmount: e.scheme.monthlyAmount,
      },
      department: {
        id: e.scheme.department.id,
        name: e.scheme.department.name,
        nameBn: e.scheme.department.nameBn,
        nameEn: e.scheme.department.nameEn,
      },
    }));

    return NextResponse.json({
      success: true,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
      items,
    });
  } catch (error: unknown) {
    console.error("Waitlist GET error:", error);
    const message = error instanceof Error ? error.message : "Internal Server Error";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}

// POST /api/waitlist — Add a citizen to the Waiting List (WAITLISTED)
export async function POST(request: Request) {
  try {
    const user = await getSessionUser(request);
    if (!user || !user.id) {
      return NextResponse.json(
        { success: false, error: "অননুমোদিত অ্যাক্সেস। অনুগ্রহ করে লগইন করুন (Unauthorized)." },
        { status: 401 }
      );
    }

    const body = await request.json();
    const {
      nameBn,
      nameEn,
      fatherName,
      gender = "Female",
      dateOfBirth,
      nid,
      brn,
      mobile,
      upazilaName,
      unionName,
      wardNo,
      schemeId,
      priorityNote,
    } = body;

    if (!nameBn?.trim() || !fatherName?.trim() || !unionName?.trim() || !wardNo?.trim() || !schemeId) {
      return NextResponse.json(
        { success: false, error: "নাম, পিতা/স্বামীর নাম, ইউনিয়ন, ওয়ার্ড এবং কর্মসূচি পূরণ আবশ্যক।" },
        { status: 400 }
      );
    }

    const scheme = await prisma.scheme.findUnique({
      where: { id: schemeId },
      include: { department: true },
    });
    if (!scheme) {
      return NextResponse.json({ success: false, error: "কর্মসূচি পাওয়া যায়নি।" }, { status: 404 });
    }

    if (
      (user.role === "DEPT_OFFICER" || user.role === "DEPARTMENT_OFFICER") &&
      user.departmentId &&
      scheme.departmentId !== user.departmentId
    ) {
      return NextResponse.json(
        { success: false, error: "আপনি শুধুমাত্র নিজ দপ্তরের কর্মসূচিতে অপেক্ষমাণ তালিকা যুক্ত করতে পারবেন।" },
        { status: 403 }
      );
    }

    const cleanNid = normalizeNid(nid);
    const cleanBrn = normalizeBrn(brn);
    const cleanMobile = normalizeMobile(mobile);

    const assignedUpazila =
      user.role === "DEPT_OFFICER" ||
      user.role === "DEPARTMENT_OFFICER" ||
      user.role === "UPAZILA_ADMIN" ||
      user.role === "UNION_VIEWER"
        ? user.upazilaName || upazilaName || "নেত্রকোণা সদর"
        : upazilaName || "নেত্রকোণা সদর";

    const assignedUnion =
      user.role === "UNION_VIEWER" && user.unionName ? user.unionName : unionName.trim();

    // Check if citizen already exists by NID or BRN
    let beneficiary: { id: string } | null = null;
    if (cleanNid) {
      beneficiary = await prisma.beneficiary.findFirst({ where: { nid: cleanNid } });
    }
    if (!beneficiary && cleanBrn) {
      beneficiary = await prisma.beneficiary.findFirst({ where: { brn: cleanBrn } });
    }

    const ipAddress =
      request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      request.headers.get("x-real-ip") ||
      null;

    const result = await prisma.$transaction(async (tx) => {
      if (!beneficiary) {
        beneficiary = await tx.beneficiary.create({
          data: {
            fullName: nameEn?.trim() ? `${nameBn.trim()} (${nameEn.trim()})` : nameBn.trim(),
            nameBn: nameBn.trim(),
            nameEn: nameEn?.trim() || null,
            fatherName: fatherName.trim(),
            guardianName: fatherName.trim(),
            gender: gender || "Female",
            dateOfBirth: dateOfBirth ? new Date(dateOfBirth) : null,
            nid: cleanNid || null,
            brn: cleanBrn || null,
            mobile: cleanMobile || null,
            district: "নেত্রকোণা",
            districtName: "নেত্রকোণা",
            upazilaName: assignedUpazila,
            unionName: assignedUnion,
            wardNo: String(wardNo).trim(),
          },
        });
      }

      const enrollment = await tx.enrollment.create({
        data: {
          beneficiaryId: beneficiary.id,
          schemeId: scheme.id,
          startDate: new Date(),
          status: "WAITLISTED",
          archiveNote: priorityNote?.trim() || null,
          uploadedByUserId: user.id!,
        },
      });

      await tx.auditLog.create({
        data: {
          userId: user.id!,
          actionType: "WAITLIST_ADDED",
          entityId: enrollment.id,
          details: `${nameBn.trim()} (${assignedUnion}, ওয়ার্ড-${wardNo}) কে "${scheme.nameBn || scheme.name}" কর্মসূচির অপেক্ষমাণ তালিকায় যুক্ত করা হয়েছে।`,
          ipAddress,
        },
      });

      return enrollment;
    });

    return NextResponse.json({
      success: true,
      enrollmentId: result.id,
      message: `${nameBn.trim()} কে সফলভাবে অপেক্ষমাণ তালিকায় যুক্ত করা হয়েছে।`,
    });
  } catch (error: unknown) {
    console.error("Waitlist POST error:", error);
    const message = error instanceof Error ? error.message : "Internal Server Error";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}

// PATCH /api/waitlist — Activate a WAITLISTED beneficiary into Active or Remove from Waitlist
export async function PATCH(request: Request) {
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
        { success: false, error: "অ্যাক্সেস ডিনাইড: ইউনিয়ন পর্যবেক্ষকের এই অ্যাকশনের অনুমতি নেই।" },
        { status: 403 }
      );
    }

    const body = await request.json();
    const { enrollmentId, action } = body; // action: "activate" | "remove"

    if (!enrollmentId || !["activate", "remove"].includes(action)) {
      return NextResponse.json({ success: false, error: "Invalid enrollmentId or action." }, { status: 400 });
    }

    const existing = await prisma.enrollment.findUnique({
      where: { id: enrollmentId },
      include: {
        beneficiary: true,
        scheme: true,
      },
    });

    if (!existing || existing.status !== "WAITLISTED") {
      return NextResponse.json({ success: false, error: "অপেক্ষমাণ রেকর্ডটি পাওয়া যায়নি।" }, { status: 404 });
    }

    // Scope enforcement for DEPT_OFFICER and UPAZILA_ADMIN
    if (
      (user.role === "DEPT_OFFICER" || user.role === "DEPARTMENT_OFFICER") &&
      ((user.departmentId && existing.scheme.departmentId !== user.departmentId) ||
        (user.upazilaName && existing.beneficiary.upazilaName !== user.upazilaName))
    ) {
      return NextResponse.json({ success: false, error: "অ্যাক্সেস ডিনাইড: অন্য দপ্তর/উপজেলার রেকর্ড পরিবর্তন করা যাবে না।" }, { status: 403 });
    }

    if (user.role === "UPAZILA_ADMIN" && user.upazilaName && existing.beneficiary.upazilaName !== user.upazilaName) {
      return NextResponse.json({ success: false, error: "অ্যাক্সেস ডিনাইড: অন্য উপজেলার রেকর্ড পরিবর্তন করা যাবে না।" }, { status: 403 });
    }

    const ipAddress =
      request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      request.headers.get("x-real-ip") ||
      null;

    if (action === "activate") {
      await prisma.$transaction(async (tx) => {
        await tx.enrollment.update({
          where: { id: enrollmentId },
          data: {
            status: "Active",
            startDate: new Date(),
            archiveNote: null,
          },
        });
        await tx.auditLog.create({
          data: {
            userId: user.id!,
            actionType: "WAITLIST_ACTIVATED",
            entityId: enrollmentId,
            details: `অপেক্ষমাণ তালিকা থেকে ${existing.beneficiary.nameBn || existing.beneficiary.fullName} কে "${existing.scheme.nameBn || existing.scheme.name}" কর্মসূচিতে সক্রিয় করা হয়েছে।`,
            ipAddress,
          },
        });
      });

      return NextResponse.json({
        success: true,
        message: `${existing.beneficiary.nameBn || existing.beneficiary.fullName} কে সফলভাবে সক্রিয় ভাতাভোগী হিসেবে অন্তর্ভুক্ত করা হয়েছে!`,
      });
    }

    // Remove from waitlist
    await prisma.$transaction(async (tx) => {
      await tx.enrollment.delete({ where: { id: enrollmentId } });
      await tx.auditLog.create({
        data: {
          userId: user.id!,
          actionType: "WAITLIST_REMOVED",
          entityId: enrollmentId,
          details: `অপেক্ষমাণ তালিকা থেকে ${existing.beneficiary.nameBn || existing.beneficiary.fullName} কে অপসারণ করা হয়েছে।`,
          ipAddress,
        },
      });
    });

    return NextResponse.json({
      success: true,
      message: "অপেক্ষমাণ তালিকা থেকে রেকর্ডটি অপসারণ করা হয়েছে।",
    });
  } catch (error: unknown) {
    console.error("Waitlist PATCH error:", error);
    const message = error instanceof Error ? error.message : "Internal Server Error";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
