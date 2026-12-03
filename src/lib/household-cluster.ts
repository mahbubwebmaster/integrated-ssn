import { normalizeMobile, normalizeNid, normalizeBrn } from "@/lib/dedup";

export type HouseholdSignalType =
  | "SAME_MOBILE"
  | "SPOUSE_OR_PARENT_MATCH"
  | "SAME_GUARDIAN_WARD";

export interface HouseholdSignal {
  type: HouseholdSignalType;
  labelBn: string;
  labelEn: string;
  evidence: string;
}

export interface HouseholdMemberEnrollment {
  enrollmentId: string;
  schemeId: string;
  schemeName: string;
  schemeNameBn?: string | null;
  schemeNameEn?: string | null;
  departmentId: string;
  departmentName: string;
  departmentNameBn?: string | null;
  departmentNameEn?: string | null;
  monthlyAmount: number;
  cardNumber?: string | null;
  status: string;
  removalRequestStatus?: string | null;
}

export interface HouseholdMember {
  beneficiaryId: string;
  fullName: string;
  nameBn?: string | null;
  nameEn?: string | null;
  guardianName: string;
  fatherName?: string | null;
  gender: string;
  nid?: string | null;
  brn?: string | null;
  mobile?: string | null;
  district: string;
  upazilaName: string;
  unionName: string;
  wardNo: string;
  totalMonthlyAmount: number;
  enrollments: HouseholdMemberEnrollment[];
}

export interface HouseholdCluster {
  clusterId: string;
  confidence: "HIGH" | "MEDIUM";
  confidenceScore: number;
  signals: HouseholdSignal[];
  memberCount: number;
  totalEnrollments: number;
  distinctDepartments: string[];
  isCrossDepartment: boolean;
  totalMonthlyAmount: number;
  totalYearlyAmount: number;
  upazilaName: string;
  unionName: string;
  wardNo: string;
  dismissed: boolean;
  members: HouseholdMember[];
}

const PLACEHOLDER_NAMES = new Set([
  "",
  "n/a",
  "na",
  "none",
  "null",
  "unknown",
  "তথ্য নেই",
  "নেই",
  "-",
]);

/**
 * Normalizes Bengali & English citizen/guardian names by stripping common honorifics
 * and punctuation so minor spelling differences don't hide family relationships.
 */
export function normalizePersonName(raw?: string | null): string {
  if (!raw) return "";
  let s = String(raw).trim().toLowerCase();
  // Remove parenthetical English/Bengali secondary name if present e.g. "আব্দুল করিম (Abdul Karim)"
  s = s.replace(/\([^)]*\)/g, " ");
  // Strip common Bengali & English honorific prefixes
  s = s.replace(
    /^(মোঃ|মো:|মো\.|মোহাম্মদ|মুহাম্মদ|মোছাঃ|মোছা:|মোসাঃ|মোসা:|মৃত|মৃঃ|হাজী|আলহাজ্ব|শ্রী|শ্রীমতী|বেগম|md\.?|mohammad|muhammad|mst\.?|most\.?|late|mr\.?|mrs\.?|ms\.?)\s+/gi,
    ""
  );
  // Run a second pass for stacked prefixes (e.g. "মৃত মোঃ আব্দুল হক")
  s = s.replace(
    /^(মোঃ|মো:|মো\.|মোহাম্মদ|মুহাম্মদ|মোছাঃ|মোছা:|মোসাঃ|মোসা:|মৃত|মৃঃ|হাজী|আলহাজ্ব|md\.?|mst\.?|most\.?|late)\s+/gi,
    ""
  );
  // Remove punctuation and normalize whitespace
  s = s.replace(/[.:,;'"`\-_/\\]+/g, " ").replace(/\s+/g, " ").trim();
  if (s.length < 3 || PLACEHOLDER_NAMES.has(s)) return "";
  return s;
}

function getCanonicalPersonKey(b: {
  id: string;
  nid?: string | null;
  brn?: string | null;
}): string {
  const n = normalizeNid(b.nid);
  if (n) {
    const base13 = n.length === 17 ? n.substring(4) : n;
    return `NID:${base13}`;
  }
  const brn = normalizeBrn(b.brn);
  if (brn) return `BRN:${brn}`;
  return `ID:${b.id}`;
}

export function detectHouseholdClusters(
  rawBeneficiaries: any[],
  dismissedClusterIds: Set<string> = new Set()
): HouseholdCluster[] {
  // 1. Filter to beneficiaries who have at least one active/flagged non-archived enrollment
  //    and deduplicate same physical person (same NID/BRN) so individual duplicates aren't counted as 2 family members
  const personMap = new Map<string, HouseholdMember>();

  for (const b of rawBeneficiaries) {
    const eligible = (b.enrollments || []).filter(
      (e: any) =>
        !b.isArchived &&
        !e.isArchived &&
        (e.status === "Active" || e.status === "ACTIVE" || e.status === "Flagged" || e.status === "FLAGGED")
    );
    if (eligible.length === 0) continue;

    const pKey = getCanonicalPersonKey(b);
    if (!personMap.has(pKey)) {
      personMap.set(pKey, {
        beneficiaryId: b.id,
        fullName: b.fullName,
        nameBn: b.nameBn || null,
        nameEn: b.nameEn || null,
        guardianName: b.guardianName,
        fatherName: b.fatherName || null,
        gender: b.gender,
        nid: b.nid || null,
        brn: b.brn || null,
        mobile: b.mobile || null,
        district: b.districtName || b.district || "নেত্রকোণা",
        upazilaName: b.upazilaName || "নেত্রকোণা সদর",
        unionName: b.unionName || "",
        wardNo: b.wardNo || "",
        totalMonthlyAmount: 0,
        enrollments: [],
      });
    }

    const member = personMap.get(pKey)!;
    for (const e of eligible) {
      if (!member.enrollments.some((x) => x.enrollmentId === e.id)) {
        member.enrollments.push({
          enrollmentId: e.id,
          schemeId: e.scheme.id,
          schemeName: e.scheme.name,
          schemeNameBn: e.scheme.nameBn,
          schemeNameEn: e.scheme.nameEn,
          departmentId: e.scheme.department.id,
          departmentName: e.scheme.department.name,
          departmentNameBn: e.scheme.department.nameBn,
          departmentNameEn: e.scheme.department.nameEn,
          monthlyAmount: e.scheme.monthlyAmount,
          cardNumber: e.cardNumber || null,
          status: e.status,
          removalRequestStatus: e.removalRequest?.status || null,
        });
        member.totalMonthlyAmount += e.scheme.monthlyAmount;
      }
    }
  }

  const members = Array.from(personMap.values());
  const n = members.length;
  if (n < 2) return [];

  // 2. Disjoint-Set (Union-Find) to cluster connected household members
  const parent = Array.from({ length: n }, (_, i) => i);
  const find = (i: number): number => {
    while (parent[i] !== i) {
      parent[i] = parent[parent[i]];
      i = parent[i];
    }
    return i;
  };
  const union = (a: number, b: number) => {
    const ra = find(a);
    const rb = find(b);
    if (ra !== rb) parent[rb] = ra;
  };

  // Track edge reasons per pair/root
  const edgeSignals: Array<{ a: number; b: number; signal: HouseholdSignal }> = [];

  // Precompute normalized attributes
  const normNames = members.map((m) => normalizePersonName(m.nameBn || m.fullName));
  const normGuardians = members.map((m) => normalizePersonName(m.fatherName || m.guardianName));
  const normMobiles = members.map((m) => {
    const mob = normalizeMobile(m.mobile);
    return mob && mob.length >= 10 ? mob : "";
  });
  const locKeys = members.map(
    (m) =>
      `${(m.upazilaName || "").trim().toLowerCase()}|${(m.unionName || "").trim().toLowerCase()}|${(m.wardNo || "").trim().toLowerCase()}`
  );

  // Signal 1: Same Mobile Number (High Confidence)
  const mobileGroups = new Map<string, number[]>();
  for (let i = 0; i < n; i++) {
    const mob = normMobiles[i];
    if (!mob) continue;
    if (!mobileGroups.has(mob)) mobileGroups.set(mob, []);
    mobileGroups.get(mob)!.push(i);
  }
  for (const [mob, indices] of mobileGroups.entries()) {
    if (indices.length > 1) {
      for (let k = 1; k < indices.length; k++) {
        union(indices[0], indices[k]);
        edgeSignals.push({
          a: indices[0],
          b: indices[k],
          signal: {
            type: "SAME_MOBILE",
            labelBn: "একই মোবাইল নম্বর",
            labelEn: "Shared Mobile Number",
            evidence: mob,
          },
        });
      }
    }
  }

  // Group by location (Upazila + Union + Ward) for Signals 2 & 3
  const locGroups = new Map<string, number[]>();
  for (let i = 0; i < n; i++) {
    const lk = locKeys[i];
    if (!lk || lk === "||") continue;
    if (!locGroups.has(lk)) locGroups.set(lk, []);
    locGroups.get(lk)!.push(i);
  }

  for (const indices of locGroups.values()) {
    if (indices.length < 2) continue;

    // Index normalized person names in this ward for O(1) spouse/parent cross-match
    const nameToIndices = new Map<string, number[]>();
    const guardianToIndices = new Map<string, number[]>();

    for (const idx of indices) {
      const nm = normNames[idx];
      if (nm) {
        if (!nameToIndices.has(nm)) nameToIndices.set(nm, []);
        nameToIndices.get(nm)!.push(idx);
      }
      const gn = normGuardians[idx];
      if (gn) {
        if (!guardianToIndices.has(gn)) guardianToIndices.set(gn, []);
        guardianToIndices.get(gn)!.push(idx);
      }
    }

    // Signal 2: Spouse / Parent-Child Cross-Match (A.name === B.guardianName in same ward)
    for (const bIdx of indices) {
      const gName = normGuardians[bIdx];
      if (!gName) continue;
      const matchedParentsOrSpouses = nameToIndices.get(gName);
      if (matchedParentsOrSpouses) {
        for (const aIdx of matchedParentsOrSpouses) {
          if (aIdx === bIdx) continue;
          union(aIdx, bIdx);
          edgeSignals.push({
            a: aIdx,
            b: bIdx,
            signal: {
              type: "SPOUSE_OR_PARENT_MATCH",
              labelBn: "স্বামী-স্ত্রী / পিতা-সন্তান ক্রস-ম্যাচ",
              labelEn: "Spouse / Parent-Child Cross-Match",
              evidence: `${members[aIdx].nameBn || members[aIdx].fullName} ↔ ${members[bIdx].nameBn || members[bIdx].fullName}`,
            },
          });
        }
      }
    }

    // Signal 3: Same Guardian + Same Union & Ward (Medium Confidence — siblings/household)
    for (const [gName, gIndices] of guardianToIndices.entries()) {
      if (gIndices.length > 1) {
        for (let k = 1; k < gIndices.length; k++) {
          union(gIndices[0], gIndices[k]);
          edgeSignals.push({
            a: gIndices[0],
            b: gIndices[k],
            signal: {
              type: "SAME_GUARDIAN_WARD",
              labelBn: "একই অভিভাবক ও ওয়ার্ড",
              labelEn: "Same Guardian & Ward",
              evidence: `${members[gIndices[0]].fatherName || members[gIndices[0]].guardianName} (${gName})`,
            },
          });
        }
      }
    }
  }

  // 3. Collect clusters of size >= 2
  const clusterMembersMap = new Map<number, number[]>();
  for (let i = 0; i < n; i++) {
    const r = find(i);
    if (!clusterMembersMap.has(r)) clusterMembersMap.set(r, []);
    clusterMembersMap.get(r)!.push(i);
  }

  const clusterSignalsMap = new Map<number, HouseholdSignal[]>();
  for (const edge of edgeSignals) {
    const r = find(edge.a);
    if (!clusterSignalsMap.has(r)) clusterSignalsMap.set(r, []);
    const list = clusterSignalsMap.get(r)!;
    // Deduplicate identical signal type + evidence
    if (!list.some((s) => s.type === edge.signal.type && s.evidence === edge.signal.evidence)) {
      list.push(edge.signal);
    }
  }

  const clusters: HouseholdCluster[] = [];

  for (const [root, idxs] of clusterMembersMap.entries()) {
    if (idxs.length < 2) continue;

    const clusterMembers = idxs
      .map((i) => members[i])
      .sort((a, b) => a.beneficiaryId.localeCompare(b.beneficiaryId));

    const signals = clusterSignalsMap.get(root) || [];
    const hasHighSignal = signals.some(
      (s) => s.type === "SAME_MOBILE" || s.type === "SPOUSE_OR_PARENT_MATCH"
    );
    const hasBothHighAndOther = signals.length >= 2 && hasHighSignal;

    const confidence: "HIGH" | "MEDIUM" = hasHighSignal ? "HIGH" : "MEDIUM";
    const confidenceScore = hasBothHighAndOther
      ? 96
      : signals.some((s) => s.type === "SAME_MOBILE")
      ? 95
      : signals.some((s) => s.type === "SPOUSE_OR_PARENT_MATCH")
      ? 90
      : 70;

    const totalMonthlyAmount = clusterMembers.reduce((sum, m) => sum + m.totalMonthlyAmount, 0);
    const totalEnrollments = clusterMembers.reduce((sum, m) => sum + m.enrollments.length, 0);
    const deptSet = new Set<string>();
    for (const m of clusterMembers) {
      for (const e of m.enrollments) {
        deptSet.add(e.departmentNameBn || e.departmentName);
      }
    }

    const clusterId = `HH-${clusterMembers
      .map((m) => m.beneficiaryId.slice(-6))
      .join("-")}`;

    clusters.push({
      clusterId,
      confidence,
      confidenceScore,
      signals,
      memberCount: clusterMembers.length,
      totalEnrollments,
      distinctDepartments: Array.from(deptSet),
      isCrossDepartment: deptSet.size > 1,
      totalMonthlyAmount,
      totalYearlyAmount: totalMonthlyAmount * 12,
      upazilaName: clusterMembers[0].upazilaName,
      unionName: clusterMembers[0].unionName,
      wardNo: clusterMembers[0].wardNo,
      dismissed: dismissedClusterIds.has(clusterId),
      members: clusterMembers,
    });
  }

  // Sort: HIGH confidence first, then highest monthly household spend
  clusters.sort((a, b) => {
    if (a.confidence !== b.confidence) return a.confidence === "HIGH" ? -1 : 1;
    return b.totalMonthlyAmount - a.totalMonthlyAmount;
  });

  return clusters;
}
