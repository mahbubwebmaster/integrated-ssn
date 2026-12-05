import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { NETROKONA_UPAZILAS, NETROKONA_DISTRICT } from "@/lib/netrokona";
import { getSessionUser, getEnrollmentScope, getBeneficiaryScope } from "@/lib/data-scope";

// In-memory cache with 45s TTL to avoid redundant cross-region DB round-trips
const statsCache = new Map<string, { timestamp: number; payload: unknown }>();
const STATS_CACHE_TTL_MS = 45 * 1000;

export async function GET(request: Request) {
  try {
    // 1. Authenticate FIRST before touching the database
    const user = await getSessionUser(request);
    if (!user) {
      return NextResponse.json(
        { success: false, error: "অননুমোদিত অ্যাক্সেস। অনুগ্রহ করে লগইন করুন (Unauthorized)." },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(request.url);
    const upazilaParam = searchParams.get("upazila")?.trim() || "";
    const departmentIdParam = searchParams.get("departmentId")?.trim() || "";

    // 2. Fast in-memory cache check
    const cacheKey = `${user.id || "anon"}_${user.role || "GUEST"}_${upazilaParam}_${departmentIdParam}`;
    const cached = statsCache.get(cacheKey);
    if (cached && Date.now() - cached.timestamp < STATS_CACHE_TTL_MS) {
      return NextResponse.json(cached.payload, {
        headers: {
          "Cache-Control": "private, max-age=30, stale-while-revalidate=60",
        },
      });
    }

    const enrollmentScope = getEnrollmentScope(user, {
      upazila: upazilaParam,
      departmentId: departmentIdParam,
    });
    const beneficiaryScope = getBeneficiaryScope(user, {
      upazila: upazilaParam,
      departmentId: departmentIdParam,
    });

    const isDeptOfficer = user.role === "DEPT_OFFICER" || user.role === "DEPARTMENT_OFFICER";
    const deptWhere = isDeptOfficer && user.departmentId ? { id: user.departmentId } : {};

    // 3. Execute only 5 lean parallel queries (SQL GROUP BY instead of 11 redundant full-table scans)
    const [
      beneficiaryGeoGroups,
      enrollmentSchemeGroups,
      departments,
      scopedEnrollmentsGeo,
      recentEnrollments,
    ] = await Promise.all([
      prisma.beneficiary.groupBy({
        by: ["upazilaName", "unionName"],
        where: beneficiaryScope,
        _count: { _all: true },
      }),
      prisma.enrollment.groupBy({
        by: ["schemeId", "status", "isArchived"],
        where: enrollmentScope,
        _count: { _all: true },
      }),
      prisma.department.findMany({
        where: deptWhere,
        select: {
          id: true,
          name: true,
          nameBn: true,
          nameEn: true,
          schemes: {
            select: {
              id: true,
              monthlyAmount: true,
            },
          },
        },
      }),
      prisma.enrollment.findMany({
        where: enrollmentScope,
        select: {
          status: true,
          isArchived: true,
          beneficiary: {
            select: {
              upazilaName: true,
              unionName: true,
            },
          },
        },
      }),
      prisma.enrollment.findMany({
        where: {
          ...enrollmentScope,
          uploadedBatchId: { not: null },
        },
        take: 100,
        orderBy: { createdAt: "desc" },
        select: {
          uploadedBatchId: true,
          status: true,
          createdAt: true,
        },
      }),
    ]);

    // 4. Aggregate summary & per-scheme active/flagged counts from SQL GROUP BY result
    let totalEnrollments = 0;
    let activeEnrollments = 0;
    let flaggedEnrollments = 0;
    let suspendedEnrollments = 0;
    let archivedEnrollments = 0;
    const schemeActiveMap = new Map<string, number>();

    for (const row of enrollmentSchemeGroups) {
      const cnt = row._count._all;
      const st = row.status;
      totalEnrollments += cnt;

      if (st === "ACTIVE" || st === "Active") {
        activeEnrollments += cnt;
        schemeActiveMap.set(row.schemeId, (schemeActiveMap.get(row.schemeId) || 0) + cnt);
      } else if (st === "FLAGGED" || st === "Flagged") {
        flaggedEnrollments += cnt;
        schemeActiveMap.set(row.schemeId, (schemeActiveMap.get(row.schemeId) || 0) + cnt);
      } else if (st === "SUSPENDED" || st === "Suspended") {
        suspendedEnrollments += cnt;
      }

      if (row.isArchived || st === "ARCHIVED" || st === "Archived") {
        archivedEnrollments += cnt;
      }
    }

    const totalDepartments = departments.length;
    const totalSchemes = departments.reduce((sum, d) => sum + d.schemes.length, 0);

    const departmentStats = departments.map((dept) => {
      let deptEnrollments = 0;
      let deptBudgetMonthly = 0;
      for (const scheme of dept.schemes) {
        const activeCount = schemeActiveMap.get(scheme.id) || 0;
        deptEnrollments += activeCount;
        deptBudgetMonthly += activeCount * scheme.monthlyAmount;
      }
      return {
        id: dept.id,
        name: dept.name,
        nameBn: dept.nameBn,
        nameEn: dept.nameEn,
        schemeCount: dept.schemes.length,
        enrollmentCount: deptEnrollments,
        monthlyBudget: deptBudgetMonthly,
      };
    });

    // 5. Upazila & Union Breakdowns from grouped beneficiary counts + minimal enrollment geo
    const upazilaMap = new Map<
      string,
      { upazilaName: string; total: number; active: number; flagged: number; suspended: number; archived: number }
    >();
    for (const u of NETROKONA_UPAZILAS) {
      if (user.role === "UPAZILA_ADMIN" && user.upazilaName && user.upazilaName !== u.nameBn) {
        continue;
      }
      if (isDeptOfficer && user.upazilaName && user.upazilaName !== u.nameBn) {
        continue;
      }
      upazilaMap.set(u.nameBn, {
        upazilaName: u.nameBn,
        total: 0,
        active: 0,
        flagged: 0,
        suspended: 0,
        archived: 0,
      });
    }

    const unionMap = new Map<
      string,
      { unionName: string; upazilaName: string; total: number; active: number; flagged: number }
    >();

    let totalBeneficiaries = 0;
    for (const g of beneficiaryGeoGroups) {
      const cnt = g._count._all;
      totalBeneficiaries += cnt;
      const upz = g.upazilaName || "অন্যান্য";
      if (!upazilaMap.has(upz)) {
        upazilaMap.set(upz, {
          upazilaName: upz,
          total: 0,
          active: 0,
          flagged: 0,
          suspended: 0,
          archived: 0,
        });
      }
      upazilaMap.get(upz)!.total += cnt;

      const u = g.unionName || "Unknown";
      if (!unionMap.has(u)) {
        unionMap.set(u, { unionName: u, upazilaName: upz, total: 0, active: 0, flagged: 0 });
      }
      unionMap.get(u)!.total += cnt;
    }

    for (const e of scopedEnrollmentsGeo) {
      const upz = e.beneficiary?.upazilaName || "অন্যান্য";
      const u = e.beneficiary?.unionName || "Unknown";
      const upzData = upazilaMap.get(upz);
      const uData = unionMap.get(u);

      if (e.status === "ACTIVE" || e.status === "Active") {
        if (upzData) upzData.active += 1;
        if (uData) uData.active += 1;
      } else if (e.status === "FLAGGED" || e.status === "Flagged") {
        if (upzData) upzData.flagged += 1;
        if (uData) uData.flagged += 1;
      } else if (e.status === "SUSPENDED" || e.status === "Suspended") {
        if (upzData) upzData.suspended += 1;
      } else if (e.status === "ARCHIVED" || e.status === "Archived" || e.isArchived) {
        if (upzData) upzData.archived += 1;
      }
    }

    const upazilaStats = Array.from(upazilaMap.values());
    const unionStats = Array.from(unionMap.values());

    // 6. Recent Upload Batches within scope
    const batchMap = new Map<
      string,
      { batchId: string; total: number; active: number; flagged: number; date: Date }
    >();
    for (const e of recentEnrollments) {
      if (!e.uploadedBatchId) continue;
      if (!batchMap.has(e.uploadedBatchId)) {
        batchMap.set(e.uploadedBatchId, {
          batchId: e.uploadedBatchId,
          total: 0,
          active: 0,
          flagged: 0,
          date: e.createdAt,
        });
      }
      const bData = batchMap.get(e.uploadedBatchId)!;
      bData.total += 1;
      if (e.status === "ACTIVE" || e.status === "Active") bData.active += 1;
      if (e.status === "FLAGGED" || e.status === "Flagged") bData.flagged += 1;
    }

    const recentBatches = Array.from(batchMap.values()).slice(0, 5);

    const payload = {
      success: true,
      district: NETROKONA_DISTRICT,
      selectedUpazila: (enrollmentScope.beneficiary as { upazilaName?: string })?.upazilaName || upazilaParam || null,
      summary: {
        totalBeneficiaries,
        totalEnrollments,
        activeEnrollments,
        flaggedEnrollments,
        suspendedEnrollments,
        archivedEnrollments,
        totalDepartments,
        totalSchemes,
      },
      departmentStats,
      upazilaStats,
      unionStats,
      recentBatches,
    };

    statsCache.set(cacheKey, { timestamp: Date.now(), payload });
    return NextResponse.json(payload, {
      headers: {
        "Cache-Control": "private, max-age=30, stale-while-revalidate=60",
      },
    });
  } catch (error: unknown) {
    console.error("Dashboard stats failed:", error);
    const message = error instanceof Error ? error.message : "Internal Server Error";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
