import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser, getEnrollmentScope } from "@/lib/data-scope";
import { getDepartmentShortCode } from "@/lib/card-theme";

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
        {
          success: false,
          error: "অ্যাক্সেস ডিনাইড: ইউনিয়ন পর্যবেক্ষকের কার্ড নম্বর তৈরির অনুমতি নেই (Forbidden).",
        },
        { status: 403 }
      );
    }

    const body = await request.json().catch(() => ({}));
    const enrollmentIds: string[] = Array.isArray(body.enrollmentIds)
      ? body.enrollmentIds.filter((id: unknown) => typeof id === "string" && id.trim().length > 0)
      : [];
    const generateAllMissing = Boolean(body.generateAllMissing);
    const schemeId = typeof body.schemeId === "string" ? body.schemeId.trim() : "";
    const departmentId = typeof body.departmentId === "string" ? body.departmentId.trim() : "";
    const upazila = typeof body.upazila === "string" ? body.upazila.trim() : "";

    if (!generateAllMissing && enrollmentIds.length === 0) {
      return NextResponse.json(
        { success: false, error: "কার্ড তৈরির জন্য অন্তত একজন সক্রিয় সুবিধাভোগী নির্বাচন করুন।" },
        { status: 400 }
      );
    }

    const scopeWhere = getEnrollmentScope(user, {
      upazila: upazila || undefined,
      departmentId: departmentId || undefined,
    });

    const targetAnd: any[] = [
      scopeWhere,
      { status: { in: ["ACTIVE", "Active"] } },
      { isArchived: false },
      { OR: [{ cardNumber: null }, { cardNumber: "" }] },
    ];

    if (enrollmentIds.length > 0) {
      targetAnd.push({ id: { in: enrollmentIds } });
    }
    if (schemeId && schemeId !== "all") {
      targetAnd.push({ schemeId });
    }

    const targets = await prisma.enrollment.findMany({
      where: { AND: targetAnd },
      include: {
        scheme: {
          include: { department: true },
        },
      },
      orderBy: { createdAt: "asc" },
      take: 200,
    });

    if (targets.length === 0) {
      return NextResponse.json({
        success: true,
        generatedCount: 0,
        generated: [],
        message: "সকল নির্বাচিত সক্রিয় সুবিধাভোগীর কার্ড নম্বর ইতিমধ্যেই তৈরি করা আছে।",
      });
    }

    const year = new Date().getFullYear();

    // Group targets by department prefix to compute next sequential number safely
    const prefixMap = new Map<string, typeof targets>();
    for (const enr of targets) {
      const deptCode = getDepartmentShortCode(enr.scheme.department);
      const prefix = `NTK-${deptCode}-${year}-`;
      if (!prefixMap.has(prefix)) prefixMap.set(prefix, []);
      prefixMap.get(prefix)!.push(enr);
    }

    const ipAddress =
      request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      request.headers.get("x-real-ip") ||
      null;

    const generated = await prisma.$transaction(
      async (tx) => {
        const results: Array<{ enrollmentId: string; cardNumber: string }> = [];

        for (const [prefix, items] of prefixMap.entries()) {
          // Find highest existing sequence number for this prefix
          const existingCards = await tx.enrollment.findMany({
            where: {
              cardNumber: { startsWith: prefix },
            },
            select: { cardNumber: true },
          });

          let maxSeq = 0;
          for (const row of existingCards) {
            if (!row.cardNumber) continue;
            const suffix = row.cardNumber.slice(prefix.length);
            const num = parseInt(suffix, 10);
            if (!isNaN(num) && num > maxSeq) {
              maxSeq = num;
            }
          }

          for (const item of items) {
            maxSeq += 1;
            const cardNumber = `${prefix}${String(maxSeq).padStart(5, "0")}`;
            await tx.enrollment.update({
              where: { id: item.id },
              data: { cardNumber },
            });
            results.push({ enrollmentId: item.id, cardNumber });
          }
        }

        await tx.auditLog.create({
          data: {
            userId: user.id!,
            actionType: "CARD_NUMBER_GENERATED",
            details: `সক্রিয় ${results.length} জন সুবিধাভোগীর জন্য স্বয়ংক্রিয় ভাতা কার্ড নম্বর তৈরি করা হয়েছে (${results[0]?.cardNumber}${results.length > 1 ? ` - ${results[results.length - 1]?.cardNumber}` : ""})।`,
            ipAddress,
          },
        });

        return results;
      },
      { timeout: 30000 }
    );

    return NextResponse.json({
      success: true,
      generatedCount: generated.length,
      generated,
      message: `${generated.length} জন সক্রিয় সুবিধাভোগীর জন্য স্বয়ংক্রিয় ভাতা কার্ড নম্বর তৈরি সম্পন্ন হয়েছে।`,
    });
  } catch (error: unknown) {
    console.error("Failed to generate allowance card numbers:", error);
    const message = error instanceof Error ? error.message : "Internal Server Error";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
