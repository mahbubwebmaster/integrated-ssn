import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser, getEnrollmentScope, getBeneficiaryScope } from "@/lib/data-scope";
import { detectHouseholdClusters } from "@/lib/household-cluster";
import { NETROKONA_UPAZILAS, NETROKONA_DISTRICT } from "@/lib/netrokona";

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
    const upazilaParam = searchParams.get("upazila")?.trim() || "";
    const monthParam = searchParams.get("month")?.trim() || new Date().toISOString().slice(0, 7); // YYYY-MM

    const enrollmentScope = getEnrollmentScope(user, { upazila: upazilaParam });
    const beneficiaryScope = getBeneficiaryScope(user, { upazila: upazilaParam });

    const isDeptOfficer = user.role === "DEPT_OFFICER" || user.role === "DEPARTMENT_OFFICER";
    const deptWhere = isDeptOfficer && user.departmentId ? { id: user.departmentId } : {};

    // Date bounds for the selected month
    const [yearStr, monStr] = monthParam.split("-");
    const yearNum = parseInt(yearStr, 10) || new Date().getFullYear();
    const monNum = parseInt(monStr, 10) || new Date().getMonth() + 1;
    const monthStart = new Date(Date.UTC(yearNum, monNum - 1, 1));
    const monthEnd = new Date(Date.UTC(yearNum, monNum, 1));

    const removalWhere: any = {};
    if (isDeptOfficer && user.departmentId) {
      removalWhere.departmentId = user.departmentId;
    }
    if (user.role === "UPAZILA_ADMIN" && user.upazilaName) {
      removalWhere.upazilaName = user.upazilaName;
    } else if (upazilaParam && upazilaParam !== "all") {
      removalWhere.upazilaName = upazilaParam;
    }

    const [
      totalBeneficiaries,
      activeEnrollments,
      flaggedEnrollments,
      suspendedEnrollments,
      archivedEnrollments,
      waitlistedEnrollments,
      newEnrollmentsThisMonth,
      departments,
      scopedBeneficiaries,
      removalRequests,
      dismissedHouseholdLogs,
    ] = await Promise.all([
      prisma.beneficiary.count({ where: beneficiaryScope }),
      prisma.enrollment.count({
        where: { ...enrollmentScope, status: { in: ["ACTIVE", "Active"] }, isArchived: false },
      }),
      prisma.enrollment.count({
        where: { ...enrollmentScope, status: { in: ["FLAGGED", "Flagged"] }, isArchived: false },
      }),
      prisma.enrollment.count({
        where: { ...enrollmentScope, status: { in: ["SUSPENDED", "Suspended"] } },
      }),
      prisma.enrollment.count({
        where: {
          ...enrollmentScope,
          OR: [{ isArchived: true }, { status: { in: ["ARCHIVED", "Archived"] } }],
        },
      }),
      prisma.enrollment.count({
        where: { ...enrollmentScope, status: "WAITLISTED", isArchived: false },
      }),
      prisma.enrollment.count({
        where: {
          ...enrollmentScope,
          createdAt: { gte: monthStart, lt: monthEnd },
        },
      }),
      prisma.department.findMany({
        where: deptWhere,
        include: {
          schemes: {
            include: {
              enrollments: {
                where: enrollmentScope.beneficiary ? { beneficiary: enrollmentScope.beneficiary } : {},
                select: { status: true, isArchived: true },
              },
            },
          },
        },
        orderBy: { name: "asc" },
      }),
      prisma.beneficiary.findMany({
        where: beneficiaryScope,
        include: {
          enrollments: {
            where: enrollmentScope.scheme ? { scheme: enrollmentScope.scheme } : {},
            include: {
              scheme: { include: { department: true } },
            },
          },
        },
      }),
      prisma.removalRequest.findMany({
        where: removalWhere,
        select: { status: true, createdAt: true },
      }),
      prisma.auditLog.findMany({
        where: { actionType: "HOUSEHOLD_DISMISSED" },
        select: { entityId: true },
      }),
    ]);

    // Department-wise financial & savings breakdown
    let totalMonthlyBudget = 0;
    let totalMonthlySavings = 0;

    const departmentBreakdown = departments.map((dept) => {
      let activeCount = 0;
      let flaggedCount = 0;
      let suspendedCount = 0;
      let monthlyBudget = 0;
      let monthlySavings = 0;

      for (const scheme of dept.schemes) {
        for (const enr of scheme.enrollments) {
          const st = (enr.status || "").toUpperCase();
          if (enr.isArchived || st === "ARCHIVED" || st === "WAITLISTED") continue;
          if (st === "ACTIVE") {
            activeCount += 1;
            monthlyBudget += scheme.monthlyAmount;
          } else if (st === "FLAGGED") {
            flaggedCount += 1;
            monthlyBudget += scheme.monthlyAmount;
          } else if (st === "SUSPENDED") {
            suspendedCount += 1;
            monthlySavings += scheme.monthlyAmount;
          }
        }
      }

      totalMonthlyBudget += monthlyBudget;
      totalMonthlySavings += monthlySavings;

      return {
        id: dept.id,
        name: dept.name,
        nameBn: dept.nameBn || dept.name,
        nameEn: dept.nameEn || dept.name,
        schemeCount: dept.schemes.length,
        activeCount,
        flaggedCount,
        suspendedCount,
        monthlyBudget,
        yearlyBudget: monthlyBudget * 12,
        monthlySavings,
        yearlySavings: monthlySavings * 12,
      };
    });

    // Upazila-wise breakdown
    const upazilaMap = new Map<
      string,
      { upazilaName: string; beneficiaries: number; active: number; flagged: number; suspended: number; waitlisted: number }
    >();

    for (const u of NETROKONA_UPAZILAS) {
      if ((user.role === "UPAZILA_ADMIN" || isDeptOfficer) && user.upazilaName && user.upazilaName !== u.nameBn) {
        continue;
      }
      if (upazilaParam && upazilaParam !== "all" && upazilaParam !== u.nameBn) {
        continue;
      }
      upazilaMap.set(u.nameBn, {
        upazilaName: u.nameBn,
        beneficiaries: 0,
        active: 0,
        flagged: 0,
        suspended: 0,
        waitlisted: 0,
      });
    }

    for (const b of scopedBeneficiaries) {
      const upz = b.upazilaName || "অন্যান্য";
      if (!upazilaMap.has(upz)) {
        upazilaMap.set(upz, {
          upazilaName: upz,
          beneficiaries: 0,
          active: 0,
          flagged: 0,
          suspended: 0,
          waitlisted: 0,
        });
      }
      const row = upazilaMap.get(upz)!;
      row.beneficiaries += 1;
      for (const e of b.enrollments) {
        const st = (e.status || "").toUpperCase();
        if (st === "ACTIVE" && !e.isArchived) row.active += 1;
        else if (st === "FLAGGED" && !e.isArchived) row.flagged += 1;
        else if (st === "SUSPENDED") row.suspended += 1;
        else if (st === "WAITLISTED" && !e.isArchived) row.waitlisted += 1;
      }
    }

    // Household overlap count
    const dismissedSet = new Set<string>(
      dismissedHouseholdLogs.map((l) => l.entityId).filter((id): id is string => Boolean(id))
    );
    const householdClusters = detectHouseholdClusters(scopedBeneficiaries, dismissedSet).filter(
      (c) => !c.dismissed
    );

    const pendingRemovals = removalRequests.filter((r) => r.status === "PENDING").length;
    const approvedRemovals = removalRequests.filter((r) => r.status === "APPROVED").length;
    const rejectedRemovals = removalRequests.filter((r) => r.status === "REJECTED").length;

    return NextResponse.json({
      success: true,
      meta: {
        month: monthParam,
        generatedAt: new Date().toISOString(),
        district: NETROKONA_DISTRICT.nameBn,
        upazila:
          user.role === "UPAZILA_ADMIN" || isDeptOfficer
            ? user.upazilaName || "সমগ্র জেলা"
            : upazilaParam && upazilaParam !== "all"
            ? upazilaParam
            : "সমগ্র জেলা",
      },
      summary: {
        totalBeneficiaries,
        activeEnrollments,
        flaggedEnrollments,
        suspendedEnrollments,
        archivedEnrollments,
        waitlistedEnrollments,
        newEnrollmentsThisMonth,
        totalMonthlyBudget,
        totalYearlyBudget: totalMonthlyBudget * 12,
        totalMonthlySavings,
        totalYearlySavings: totalMonthlySavings * 12,
        householdOverlapCount: householdClusters.length,
        highConfidenceHouseholds: householdClusters.filter((c) => c.confidence === "HIGH").length,
        removalStats: {
          pending: pendingRemovals,
          approved: approvedRemovals,
          rejected: rejectedRemovals,
          total: removalRequests.length,
        },
      },
      departmentBreakdown,
      upazilaBreakdown: Array.from(upazilaMap.values()),
    });
  } catch (error: unknown) {
    console.error("Monthly report error:", error);
    const message = error instanceof Error ? error.message : "Internal Server Error";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
