"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import {
  Users,
  Home,
  Phone,
  ShieldAlert,
  CheckCircle2,
  AlertTriangle,
  Building2,
  MapPin,
  Search,
  RefreshCw,
  Loader2,
  RotateCcw,
  Send,
  Clock,
  CreditCard,
  X,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";
import type { HouseholdCluster, HouseholdMember, HouseholdMemberEnrollment } from "@/lib/household-cluster";
import { compressReportImage } from "@/lib/field-report";

interface HouseholdApiResponse {
  success: boolean;
  summary: {
    totalHouseholds: number;
    highConfidenceCount: number;
    crossDeptHouseholds: number;
    totalAffectedMembers: number;
    totalMonthlyHouseholdSpend: number;
    dismissedCount: number;
  };
  pagination: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
  households: HouseholdCluster[];
}

interface HouseholdOverlapTabProps {
  selectedUpazila?: string;
  selectedUnion?: string;
  selectedWard?: string;
  selectedDeptId?: string;
}

export function HouseholdOverlapTab({
  selectedUpazila,
  selectedUnion,
  selectedWard,
  selectedDeptId,
}: HouseholdOverlapTabProps) {
  const { currentUser, isDeptOfficer, isUpazilaAdmin, isUnionViewer } = useAuth();
  const { language, formatNumber, formatCurrency } = useLanguage();
  const isBn = language === "bn";

  const [data, setData] = useState<HouseholdApiResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [confidence, setConfidence] = useState<"ALL" | "HIGH" | "MEDIUM">("ALL");
  const [showDismissed, setShowDismissed] = useState(false);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [busyClusterId, setBusyClusterId] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ type: "success" | "error"; text: string } | null>(null);

  // Removal Request Modal State for Household Overlap
  const [removalTarget, setRemovalTarget] = useState<{
    member: HouseholdMember;
    enrollment: HouseholdMemberEnrollment;
    cluster: HouseholdCluster;
  } | null>(null);
  const [removalReason, setRemovalReason] = useState("");
  const [inspectionDate, setInspectionDate] = useState("");
  const [inspectorName, setInspectorName] = useState("");
  const [inspectorDesignation, setInspectorDesignation] = useState("");
  const [reportAttachment, setReportAttachment] = useState<string | null>(null);
  const [reportAttachmentName, setReportAttachmentName] = useState<string | null>(null);
  const [submittingRemoval, setSubmittingRemoval] = useState(false);

  useEffect(() => {
    setInspectionDate(new Date().toISOString().split("T")[0]);
  }, []);

  useEffect(() => {
    setPage(1);
  }, [search, confidence, showDismissed, selectedUpazila, selectedUnion, selectedWard, selectedDeptId, limit]);

  const fetchHouseholds = useCallback(async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      if (selectedUpazila && selectedUpazila !== "all" && selectedUpazila !== "সমগ্র জেলা") {
        params.set("upazila", selectedUpazila);
      }
      if (selectedUnion) params.set("union", selectedUnion);
      if (selectedWard) params.set("ward", selectedWard);
      if (selectedDeptId) params.set("departmentId", selectedDeptId);
      if (search.trim()) params.set("search", search.trim());
      if (confidence !== "ALL") params.set("confidence", confidence);
      if (showDismissed) params.set("showDismissed", "true");
      params.set("page", String(page));
      params.set("limit", String(limit));

      const res = await fetch(`/api/households?${params.toString()}`);
      const json: HouseholdApiResponse = await res.json();
      if (json.success) {
        setData(json);
      }
    } catch (err) {
      console.error("Failed to fetch household clusters:", err);
    } finally {
      setLoading(false);
    }
  }, [selectedUpazila, selectedUnion, selectedWard, selectedDeptId, search, confidence, showDismissed, page, limit]);

  useEffect(() => {
    fetchHouseholds();
  }, [fetchHouseholds]);

  const showToast = (type: "success" | "error", text: string) => {
    setNotice({ type, text });
    setTimeout(() => setNotice(null), 5000);
  };

  const handleClusterAction = async (clusterId: string, action: "dismiss" | "restore") => {
    if (isUnionViewer) return;
    try {
      setBusyClusterId(clusterId);
      const res = await fetch("/api/households", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ clusterId, action }),
      });
      const json = await res.json();
      if (json.success) {
        showToast("success", json.message);
        await fetchHouseholds();
      } else {
        showToast("error", json.error || "অপারেশন ব্যর্থ হয়েছে।");
      }
    } catch {
      showToast("error", "সার্ভারের সাথে সংযোগ ব্যর্থ হয়েছে।");
    } finally {
      setBusyClusterId(null);
    }
  };

  const handleSubmitRemoval = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!removalTarget || !removalReason.trim()) return;
    try {
      setSubmittingRemoval(true);
      const res = await fetch("/api/removal-requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          enrollmentId: removalTarget.enrollment.enrollmentId,
          requestReason: removalReason.trim(),
          fieldReport: {
            inspectionDate,
            inspectorName: inspectorName.trim() || currentUser.name,
            inspectorDesignation: inspectorDesignation.trim() || currentUser.designation || undefined,
            attachmentDataUrl: reportAttachment,
            attachmentName: reportAttachmentName,
          },
        }),
      });
      const json = await res.json();
      if (json.success) {
        setRemovalTarget(null);
        setRemovalReason("");
        showToast(
          "success",
          isBn
            ? "একই পরিবারের একাধিক ভাতার কারণে বাতিলের সুপারিশ সফলভাবে ইউএনও বরাবর পাঠানো হয়েছে।"
            : "Removal recommendation submitted to UNO successfully."
        );
        await fetchHouseholds();
      } else {
        showToast("error", json.error || "সুপারিশ প্রেরণ ব্যর্থ হয়েছে।");
      }
    } catch {
      showToast("error", "সার্ভারের সাথে সংযোগ ব্যর্থ হয়েছে।");
    } finally {
      setSubmittingRemoval(false);
    }
  };

  const summary = data?.summary || {
    totalHouseholds: 0,
    highConfidenceCount: 0,
    crossDeptHouseholds: 0,
    totalAffectedMembers: 0,
    totalMonthlyHouseholdSpend: 0,
    dismissedCount: 0,
  };

  const households = data?.households || [];

  return (
    <div className="space-y-5">
      {/* Notice Toast */}
      {notice && (
        <div
          className={`p-4 rounded-2xl border flex items-center justify-between text-xs font-bold ${
            notice.type === "success"
              ? "bg-emerald-50 border-emerald-200 text-emerald-900"
              : "bg-red-50 border-red-200 text-red-900"
          }`}
        >
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{notice.text}</span>
          </div>
          <button onClick={() => setNotice(null)} className="p-1 hover:opacity-70">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between text-xs font-bold text-slate-500">
            <span>{isBn ? "সম্ভাব্য একই পরিবার" : "Potential Households"}</span>
            <Home className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-2xl font-black text-slate-900 mt-1.5">
            {formatNumber(summary.totalHouseholds, language)}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            {isBn
              ? `আন্তঃদপ্তর: ${formatNumber(summary.crossDeptHouseholds, language)}টি পরিবার`
              : `Cross-Dept: ${summary.crossDeptHouseholds}`}
          </div>
        </div>

        <div className="bg-white rounded-2xl p-4 border border-red-200 shadow-xs">
          <div className="flex items-center justify-between text-xs font-bold text-red-700">
            <span>{isBn ? "উচ্চ সম্ভাবনা (৯০%+)" : "High Confidence (90%+)"}</span>
            <ShieldAlert className="w-4 h-4 text-red-600" />
          </div>
          <div className="text-2xl font-black text-red-700 mt-1.5">
            {formatNumber(summary.highConfidenceCount, language)}
          </div>
          <div className="text-[11px] text-red-600/80 mt-0.5">
            {isBn ? "একই মোবাইল বা স্বামী/পিতা ক্রস-ম্যাচ" : "Same Mobile or Spouse/Parent match"}
          </div>
        </div>

        <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between text-xs font-bold text-slate-500">
            <span>{isBn ? "সংশ্লিষ্ট মোট সদস্য" : "Involved Members"}</span>
            <Users className="w-4 h-4 text-blue-600" />
          </div>
          <div className="text-2xl font-black text-slate-900 mt-1.5">
            {formatNumber(summary.totalAffectedMembers, language)}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            {isBn ? "ভিন্ন ভিন্ন এনআইডি / সদস্য" : "Distinct citizen profiles"}
          </div>
        </div>

        <div className="bg-white rounded-2xl p-4 border border-amber-200 shadow-xs">
          <div className="flex items-center justify-between text-xs font-bold text-amber-800">
            <span>{isBn ? "পরিবারসমূহের মাসিক ভাতা" : "Combined Monthly Aid"}</span>
            <AlertTriangle className="w-4 h-4 text-amber-600" />
          </div>
          <div className="text-2xl font-black text-amber-900 mt-1.5">
            {formatCurrency(summary.totalMonthlyHouseholdSpend, language)}
          </div>
          <div className="text-[11px] text-amber-700 mt-0.5">
            {isBn
              ? `বার্ষিক: ${formatCurrency(summary.totalMonthlyHouseholdSpend * 12, language)}`
              : `Yearly: ${formatCurrency(summary.totalMonthlyHouseholdSpend * 12, language)}`}
          </div>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={
              isBn
                ? "সদস্যের নাম, অভিভাবক, মোবাইল বা ইউনিয়ন খুঁজুন..."
                : "Search member name, guardian, mobile, or union..."
            }
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(["ALL", "HIGH", "MEDIUM"] as const).map((lvl) => (
            <button
              key={lvl}
              onClick={() => setConfidence(lvl)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                confidence === lvl
                  ? "bg-slate-900 text-white"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              {lvl === "ALL"
                ? isBn
                  ? "সকল স্তর"
                  : "All Levels"
                : lvl === "HIGH"
                ? isBn
                  ? "উচ্চ সম্ভাবনা (৯০%+)"
                  : "High (90%+)"
                : isBn
                ? "মাঝারি সম্ভাবনা (৭০%)"
                : "Medium (70%)"}
            </button>
          ))}

          <button
            onClick={() => setShowDismissed((v) => !v)}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-all cursor-pointer ${
              showDismissed
                ? "bg-emerald-700 text-white border-emerald-700"
                : "bg-white text-slate-600 border-slate-300 hover:bg-slate-50"
            }`}
          >
            {isBn
              ? `ভিন্ন পরিবার নিশ্চিতকৃত (${formatNumber(summary.dismissedCount, language)})`
              : `Dismissed (${summary.dismissedCount})`}
          </button>

          <button
            onClick={fetchHouseholds}
            className="p-2 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-600 cursor-pointer"
            title={isBn ? "রিফ্রেশ" : "Refresh"}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
          </button>
        </div>
      </div>

      {/* Household Cluster Cards */}
      {loading ? (
        <div className="bg-white rounded-2xl p-12 text-center border border-slate-200 flex flex-col items-center gap-2">
          <Loader2 className="w-8 h-8 animate-spin text-emerald-600" />
          <p className="text-xs font-bold text-slate-500">
            {isBn
              ? "একই মোবাইল, স্বামী/পিতা ক্রস-ম্যাচ ও ওয়ার্ড ভিত্তিক পরিবার বিশ্লেষণ চলছে..."
              : "Analyzing household overlaps across mobile, spouse/parent, and ward signals..."}
          </p>
        </div>
      ) : households.length === 0 ? (
        <div className="bg-white rounded-2xl p-12 text-center border border-slate-200 space-y-2">
          <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto" />
          <h3 className="text-base font-bold text-slate-800">
            {showDismissed
              ? isBn
                ? "ভিন্ন পরিবার হিসেবে চিহ্নিত কোনো গ্রুপ নেই"
                : "No dismissed household groups"
              : isBn
              ? "একই পরিবারের একাধিক ভাতাভোগী পাওয়া যায়নি"
              : "No multi-member household overlaps detected"}
          </h3>
          <p className="text-xs text-slate-500">
            {isBn
              ? "বর্তমান ফিল্টার অনুযায়ী কোনো একই মোবাইল, স্বামী-স্ত্রী ক্রস-ম্যাচ বা একই অভিভাবক/ওয়ার্ড ওভারল্যাপ পাওয়া যায়নি।"
              : "No shared mobile, spouse/parent cross-match, or same guardian/ward clusters found."}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {households.map((cluster) => (
            <div
              key={cluster.clusterId}
              className={`bg-white rounded-2xl border shadow-xs overflow-hidden transition-all ${
                cluster.confidence === "HIGH"
                  ? "border-red-200 hover:border-red-300"
                  : "border-amber-200 hover:border-amber-300"
              }`}
            >
              {/* Cluster Header */}
              <div
                className={`px-5 py-3.5 border-b flex flex-col md:flex-row md:items-center justify-between gap-3 ${
                  cluster.confidence === "HIGH"
                    ? "bg-red-50/70 border-red-100"
                    : "bg-amber-50/70 border-amber-100"
                }`}
              >
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold ${
                        cluster.confidence === "HIGH"
                          ? "bg-red-600 text-white"
                          : "bg-amber-600 text-white"
                      }`}
                    >
                      <Home className="w-3 h-3" />
                      {cluster.confidence === "HIGH"
                        ? isBn
                          ? `উচ্চ সম্ভাবনা (${formatNumber(cluster.confidenceScore, language)}%)`
                          : `High Confidence (${cluster.confidenceScore}%)`
                        : isBn
                        ? `মাঝারি সম্ভাবনা (${formatNumber(cluster.confidenceScore, language)}%)`
                        : `Medium Confidence (${cluster.confidenceScore}%)`}
                    </span>

                    <span className="px-2 py-0.5 rounded-full bg-white border border-slate-200 text-[11px] font-bold text-slate-700">
                      {isBn
                        ? `${formatNumber(cluster.memberCount, language)} জন সদস্য • ${formatNumber(cluster.totalEnrollments, language)}টি ভাতা`
                        : `${cluster.memberCount} Members • ${cluster.totalEnrollments} Benefits`}
                    </span>

                    {cluster.isCrossDepartment && (
                      <span className="px-2 py-0.5 rounded-full bg-purple-100 text-purple-800 border border-purple-200 text-[11px] font-bold">
                        {isBn ? "আন্তঃদপ্তর পরিবার ওভারল্যাপ" : "Cross-Department Household"}
                      </span>
                    )}

                    <span className="text-[11px] text-slate-600 font-semibold flex items-center gap-1">
                      <MapPin className="w-3 h-3 text-slate-400" />
                      {cluster.unionName}, ওয়ার্ড-{cluster.wardNo}, {cluster.upazilaName}
                    </span>
                  </div>

                  {/* Detection Signal Chips */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    {cluster.signals.map((sig, idx) => (
                      <span
                        key={idx}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white/90 border border-slate-200 text-[11px] font-semibold text-slate-700"
                      >
                        {sig.type === "SAME_MOBILE" ? (
                          <Phone className="w-3 h-3 text-red-600" />
                        ) : sig.type === "SPOUSE_OR_PARENT_MATCH" ? (
                          <Users className="w-3 h-3 text-purple-600" />
                        ) : (
                          <Home className="w-3 h-3 text-amber-600" />
                        )}
                        <span>{isBn ? sig.labelBn : sig.labelEn}:</span>
                        <span className="font-mono font-bold text-slate-900">{sig.evidence}</span>
                      </span>
                    ))}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <div className="text-right pr-2 border-r border-slate-300/60">
                    <div className="text-[10px] font-bold text-slate-500">
                      {isBn ? "পরিবারের মোট মাসিক ভাতা" : "Household Monthly Total"}
                    </div>
                    <div className="text-base font-black text-slate-900">
                      {formatCurrency(cluster.totalMonthlyAmount, language)}
                    </div>
                  </div>

                  {!isUnionViewer &&
                    (cluster.dismissed ? (
                      <button
                        onClick={() => handleClusterAction(cluster.clusterId, "restore")}
                        disabled={busyClusterId === cluster.clusterId}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-900 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>{isBn ? "পুনরায় পর্যালোচনা" : "Restore"}</span>
                      </button>
                    ) : (
                      <button
                        onClick={() => handleClusterAction(cluster.clusterId, "dismiss")}
                        disabled={busyClusterId === cluster.clusterId}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs cursor-pointer disabled:opacity-50"
                        title={
                          isBn
                            ? "সরেজমিনে যাচাই করে এরা ভিন্ন পরিবার হলে চিহ্নিত করুন"
                            : "Mark as distinct households (dismiss false positive)"
                        }
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>{isBn ? "ভিন্ন পরিবার নিশ্চিত" : "Confirm Separate"}</span>
                      </button>
                    ))}
                </div>
              </div>

              {/* Family Members Grid */}
              <div className="p-4 grid grid-cols-1 md:grid-cols-2 gap-3.5 bg-slate-50/40">
                {cluster.members.map((member) => (
                  <div
                    key={member.beneficiaryId}
                    className="bg-white rounded-xl p-4 border border-slate-200 space-y-2.5 shadow-2xs"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="font-black text-slate-900 text-sm">
                          {member.nameBn || member.fullName}
                        </div>
                        <div className="text-[11px] text-slate-600">
                          {isBn ? "পিতা/স্বামী:" : "Guardian:"}{" "}
                          <span className="font-bold text-slate-800">
                            {member.fatherName || member.guardianName}
                          </span>
                        </div>
                      </div>
                      <span className="px-2 py-0.5 rounded-lg bg-slate-100 text-slate-800 text-xs font-black shrink-0">
                        {formatCurrency(member.totalMonthlyAmount, language)}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-600 font-mono">
                      <span>NID: {member.nid || member.brn || "—"}</span>
                      {member.mobile && (
                        <span className="flex items-center gap-1 text-slate-800 font-bold">
                          <Phone className="w-3 h-3 text-emerald-600" />
                          {member.mobile}
                        </span>
                      )}
                    </div>

                    {/* Member Active Enrollments */}
                    <div className="space-y-1.5 pt-2 border-t border-slate-100">
                      {member.enrollments.map((enr) => {
                        const isOwnDept =
                          !isDeptOfficer || !currentUser.departmentId || enr.departmentId === currentUser.departmentId;

                        return (
                          <div
                            key={enr.enrollmentId}
                            className="p-2.5 rounded-lg bg-slate-50 border border-slate-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                          >
                            <div>
                              <div className="font-bold text-slate-900">
                                {enr.schemeNameBn || enr.schemeName}{" "}
                                <span className="text-emerald-700 font-extrabold">
                                  ({formatCurrency(enr.monthlyAmount, language)})
                                </span>
                              </div>
                              <div className="text-[11px] text-slate-500 flex items-center gap-1.5 mt-0.5">
                                <Building2 className="w-3 h-3" />
                                <span>{enr.departmentNameBn || enr.departmentName}</span>
                                {enr.cardNumber && (
                                  <span className="font-mono text-slate-600 flex items-center gap-0.5">
                                    • <CreditCard className="w-3 h-3" /> {enr.cardNumber}
                                  </span>
                                )}
                              </div>
                            </div>

                            <div className="shrink-0">
                              {enr.removalRequestStatus === "PENDING" ? (
                                <span className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-amber-100 text-amber-900 border border-amber-300 text-[10px] font-bold">
                                  <Clock className="w-3 h-3" />
                                  {isBn ? "অনুমোদনের অপেক্ষায়" : "Pending UNO"}
                                </span>
                              ) : isDeptOfficer && isOwnDept ? (
                                <button
                                  onClick={() => {
                                    setRemovalTarget({ member, enrollment: enr, cluster });
                                    setRemovalReason(
                                      `একই পরিবারের একাধিক সদস্য (${cluster.members
                                        .map((m) => m.nameBn || m.fullName)
                                        .join(", ")}) ভিন্ন ভিন্ন সরকারি ভাতা গ্রহণ করায় অত্র দপ্তরের ভাতা বাতিলের সুপারিশ করা হলো।`
                                    );
                                  }}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-bold cursor-pointer"
                                >
                                  <Send className="w-3 h-3" />
                                  <span>{isBn ? "বাতিলের সুপারিশ" : "Recommend Removal"}</span>
                                </button>
                              ) : isUpazilaAdmin ? (
                                <Link
                                  href="/admin/removal-requests"
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-bold"
                                >
                                  <Clock className="w-3 h-3" />
                                  <span>{isBn ? "অনুমোদন ইনবক্স" : "Inbox"}</span>
                                </Link>
                              ) : null}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}

          {/* Pagination */}
          {data?.pagination && data.pagination.total > 0 && (
            <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-3">
              <div className="flex items-center gap-3 text-xs text-slate-600">
                <span>
                  {isBn
                    ? `দেখানো হচ্ছে ${formatNumber((data.pagination.page - 1) * data.pagination.limit + 1, language)}–${formatNumber(Math.min(data.pagination.page * data.pagination.limit, data.pagination.total), language)} (মোট ${formatNumber(data.pagination.total, language)}টি পরিবার)`
                    : `Showing ${(data.pagination.page - 1) * data.pagination.limit + 1}–${Math.min(data.pagination.page * data.pagination.limit, data.pagination.total)} of ${data.pagination.total} households`}
                </span>
                <select
                  value={limit}
                  onChange={(e) => setLimit(Number(e.target.value))}
                  className="px-2 py-1 rounded-lg border border-slate-300 bg-slate-50 text-xs font-semibold text-slate-700"
                >
                  <option value={10}>{isBn ? "১০ / পেজ" : "10 / page"}</option>
                  <option value={25}>{isBn ? "২৫ / পেজ" : "25 / page"}</option>
                  <option value={50}>{isBn ? "৫০ / পেজ" : "50 / page"}</option>
                </select>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={data.pagination.page <= 1}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
                >
                  {isBn ? "পূর্ববর্তী" : "Previous"}
                </button>
                <span className="px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-bold">
                  {isBn
                    ? `পেজ ${formatNumber(data.pagination.page, language)} / ${formatNumber(data.pagination.totalPages, language)}`
                    : `Page ${data.pagination.page} / ${data.pagination.totalPages}`}
                </span>
                <button
                  onClick={() => setPage((p) => Math.min(data.pagination.totalPages, p + 1))}
                  disabled={data.pagination.page >= data.pagination.totalPages}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
                >
                  {isBn ? "পরবর্তী" : "Next"}
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Removal Recommendation Modal */}
      {removalTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4">
          <form
            onSubmit={handleSubmitRemoval}
            className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-base font-black text-slate-900">
                  {isBn ? "একই পরিবারের ভাতা বাতিলের সুপারিশ" : "Recommend Household Benefit Removal"}
                </h3>
                <p className="text-xs text-slate-500">
                  {removalTarget.member.nameBn || removalTarget.member.fullName} —{" "}
                  {removalTarget.enrollment.schemeNameBn || removalTarget.enrollment.schemeName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRemovalTarget(null)}
                className="p-1.5 rounded-full hover:bg-slate-100 text-slate-500"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700">
                {isBn ? "বাতিলের কারণ / সরেজমিন তদন্ত প্রতিবেদন:" : "Reason / Field Investigation Note:"}
              </label>
              <textarea
                rows={3}
                required
                value={removalReason}
                onChange={(e) => setRemovalReason(e.target.value)}
                className="w-full p-3 rounded-xl border border-slate-300 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            {/* Field Investigation Report Section */}
            <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5 text-xs">
              <div className="font-extrabold text-slate-800">
                {isBn ? "📋 সরেজমিন তদন্ত প্রতিবেদন (Field Report)" : "📋 Field Investigation Report"}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="text-[11px] font-bold text-slate-600 block mb-1">
                    {isBn ? "তদন্তের তারিখ" : "Inspection Date"}
                  </label>
                  <input
                    type="date"
                    value={inspectionDate}
                    onChange={(e) => setInspectionDate(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-slate-600 block mb-1">
                    {isBn ? "তদন্তকারী কর্মকর্তার নাম" : "Inspector Name"}
                  </label>
                  <input
                    type="text"
                    value={inspectorName || currentUser.name}
                    onChange={(e) => setInspectorName(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs"
                  />
                </div>
              </div>
              <div>
                <label className="text-[11px] font-bold text-slate-600 block mb-1">
                  {isBn ? "স্বাক্ষরিত ফিল্ড রিপোর্ট / প্রমাণপত্রের ছবি (ঐচ্ছিক)" : "Signed Field Report Photo (Optional)"}
                </label>
                <input
                  type="file"
                  accept="image/*"
                  onChange={async (ev) => {
                    const f = ev.target.files?.[0];
                    if (!f) return;
                    const dataUrl = await compressReportImage(f);
                    setReportAttachment(dataUrl);
                    setReportAttachmentName(f.name);
                  }}
                  className="w-full text-[11px] text-slate-600 file:mr-2 file:py-1 file:px-2.5 file:rounded-lg file:border-0 file:bg-blue-50 file:text-blue-700 file:font-bold"
                />
                {reportAttachment && (
                  <div className="mt-2 flex items-center gap-2">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={reportAttachment} alt="Field Report" className="w-14 h-14 object-cover rounded-lg border border-slate-300" />
                    <span className="text-[11px] text-emerald-700 font-bold truncate">{reportAttachmentName}</span>
                    <button
                      type="button"
                      onClick={() => { setReportAttachment(null); setReportAttachmentName(null); }}
                      className="text-red-600 text-[11px] font-bold ml-auto"
                    >
                      {isBn ? "মুছুন" : "Remove"}
                    </button>
                  </div>
                )}
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setRemovalTarget(null)}
                className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-50"
              >
                {isBn ? "বাতিল" : "Cancel"}
              </button>
              <button
                type="submit"
                disabled={submittingRemoval}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold disabled:opacity-50 cursor-pointer"
              >
                {submittingRemoval ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                <span>{isBn ? "ইউএনও বরাবর প্রেরণ করুন" : "Submit to UNO"}</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
