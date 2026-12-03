import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser, getEnrollmentScope } from "@/lib/data-scope";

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
    const upazila = searchParams.get("upazila")?.trim() || "";
    const union = searchParams.get("union")?.trim() || "";
    const ward = searchParams.get("ward")?.trim() || "";
    const departmentId = searchParams.get("departmentId")?.trim() || "";
    const schemeId = searchParams.get("schemeId")?.trim() || "";
    const cardStatus = (searchParams.get("cardStatus")?.trim() || "ALL").toUpperCase(); // ALL | GENERATED | PENDING
    const printAll = searchParams.get("all") === "true";
    const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10) || 1);
    const limit = Math.max(1, Math.min(200, parseInt(searchParams.get("limit") || "12", 10) || 12));

    const scopeWhere = getEnrollmentScope(user, {
      upazila,
      departmentId,
      union,
    });

    const baseAnd: any[] = [
      scopeWhere,
      { status: { in: ["ACTIVE", "Active"] } },
      { isArchived: false },
    ];

    if (schemeId && schemeId !== "all") {
      baseAnd.push({ schemeId });
    }
    if (ward && ward !== "all") {
      baseAnd.push({ beneficiary: { wardNo: ward } });
    }
    if (search) {
      baseAnd.push({
        OR: [
          { cardNumber: { contains: search, mode: "insensitive" } },
          { beneficiary: { fullName: { contains: search, mode: "insensitive" } } },
          { beneficiary: { nameBn: { contains: search, mode: "insensitive" } } },
          { beneficiary: { nameEn: { contains: search, mode: "insensitive" } } },
          { beneficiary: { nid: { contains: search } } },
          { beneficiary: { brn: { contains: search } } },
          { beneficiary: { mobile: { contains: search } } },
        ],
      });
    }

    const summaryWhere = { AND: baseAnd };

    const filteredAnd = [...baseAnd];
    if (cardStatus === "GENERATED") {
      filteredAnd.push({
        AND: [{ cardNumber: { not: null } }, { cardNumber: { not: "" } }],
      });
    } else if (cardStatus === "PENDING") {
      filteredAnd.push({
        OR: [{ cardNumber: null }, { cardNumber: "" }],
      });
    }

    const listWhere = { AND: filteredAnd };

    const [totalActive, withCardCount, filteredTotal, enrollments] = await Promise.all([
      prisma.enrollment.count({ where: summaryWhere }),
      prisma.enrollment.count({
        where: {
          AND: [...baseAnd, { cardNumber: { not: null } }, { cardNumber: { not: "" } }],
        },
      }),
      prisma.enrollment.count({ where: listWhere }),
      prisma.enrollment.findMany({
        where: listWhere,
        include: {
          beneficiary: {
            select: {
              id: true,
              fullName: true,
              nameBn: true,
              nameEn: true,
              fatherName: true,
              guardianName: true,
              gender: true,
              dateOfBirth: true,
              nid: true,
              brn: true,
              mobile: true,
              district: true,
              districtName: true,
              upazilaName: true,
              unionName: true,
              wardNo: true,
            },
          },
          scheme: {
            select: {
              id: true,
              name: true,
              nameBn: true,
              nameEn: true,
              monthlyAmount: true,
              frequency: true,
              benefitType: true,
              commodityNameBn: true,
              commodityNameEn: true,
              commodityQuantity: true,
              commodityUnitBn: true,
              commodityUnitEn: true,
              department: {
                select: {
                  id: true,
                  name: true,
                  nameBn: true,
                  nameEn: true,
                },
              },
            },
          },
        },
        orderBy: [{ createdAt: "desc" }],
        skip: printAll ? 0 : (page - 1) * limit,
        take: printAll ? 200 : limit,
      }),
    ]);

    const cards = enrollments.map((e) => ({
      enrollmentId: e.id,
      cardNumber: e.cardNumber || null,
      status: e.status,
      startDate: e.startDate.toISOString(),
      beneficiary: e.beneficiary,
      scheme: e.scheme,
      department: e.scheme.department,
    }));

    return NextResponse.json({
      success: true,
      summary: {
        totalActive,
        withCard: withCardCount,
        withoutCard: Math.max(0, totalActive - withCardCount),
      },
      pagination: {
        total: filteredTotal,
        page: printAll ? 1 : page,
        limit: printAll ? cards.length : limit,
        totalPages: printAll ? 1 : Math.max(1, Math.ceil(filteredTotal / limit)),
      },
      cards,
    });
  } catch (error: unknown) {
    console.error("Failed to fetch allowance cards:", error);
    const message = error instanceof Error ? error.message : "Internal Server Error";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
