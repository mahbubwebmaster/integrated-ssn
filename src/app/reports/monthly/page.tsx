"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import {
  Printer,
  ArrowLeft,
  Calendar,
  RefreshCw,
  Loader2,
  Building2,
  ShieldAlert,
  TrendingUp,
  CheckCircle2,
  Clock,
  Home,
  FileText,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";
import { NETROKONA_UPAZILAS } from "@/lib/netrokona";
import { BdGovLogo } from "@/components/BdGovLogo";

interface MonthlyReportData {
  success: boolean;
  meta: {
    month: string;
    generatedAt: string;
    district: string;
    upazila: string;
  };
  summary: {
    totalBeneficiaries: number;
    activeEnrollments: number;
    flaggedEnrollments: number;
    suspendedEnrollments: number;
    archivedEnrollments: number;
    waitlistedEnrollments: number;
    newEnrollmentsThisMonth: number;
    totalMonthlyBudget: number;
    totalYearlyBudget: number;
    totalMonthlySavings: number;
    totalYearlySavings: number;
    householdOverlapCount: number;
    highConfidenceHouseholds: number;
    removalStats: {
      pending: number;
      approved: number;
      rejected: number;
      total: number;
    };
  };
  departmentBreakdown: Array<{
    id: string;
    name: string;
    nameBn: string;
    nameEn: string;
    schemeCount: number;
    activeCount: number;
    flaggedCount: number;
    suspendedCount: number;
    monthlyBudget: number;
    yearlyBudget: number;
    monthlySavings: number;
    yearlySavings: number;
  }>;
  upazilaBreakdown: Array<{
    upazilaName: string;
    beneficiaries: number;
    active: number;
    flagged: number;
    suspended: number;
    waitlisted: number;
  }>;
}

const BN_MONTHS = [
  "জানুয়ারি",
  "ফেব্রুয়ারি",
  "মার্চ",
  "এপ্রিল",
  "মে",
  "জুন",
  "জুলাই",
  "আগস্ট",
  "সেপ্টেম্বর",
  "অক্টোবর",
  "নভেম্বর",
  "ডিসেম্বর",
];

function formatMonthLabel(ym: string, isBn: boolean): string {
  const [y, m] = ym.split("-");
  const mIdx = Math.max(0, Math.min(11, (parseInt(m, 10) || 1) - 1));
  if (isBn) {
    const bnDigits = ["০", "১", "২", "৩", "৪", "৫", "৬", "৭", "৮", "৯"];
    const bnYear = (y || "").replace(/\d/g, (d) => bnDigits[Number(d)]);
    return `${BN_MONTHS[mIdx]} ${bnYear}`;
  }
  const d = new Date(Number(y), mIdx, 1);
  return d.toLocaleDateString("en-US", { month: "long", year: "numeric" });
}

export default function MonthlyExecutiveReportPage() {
  const { currentUser, isSuperAdmin, isDistrictAdmin } = useAuth();
  const { language, formatNumber, formatCurrency } = useLanguage();
  const isBn = language === "bn";

  const [month, setMonth] = useState("");
  const [selectedUpazila, setSelectedUpazila] = useState("all");
  const [report, setReport] = useState<MonthlyReportData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setMonth(new Date().toISOString().slice(0, 7));
  }, []);

  const fetchReport = useCallback(async () => {
    if (!month) return;
    try {
      setLoading(true);
      const params = new URLSearchParams();
      params.set("month", month);
      if (selectedUpazila && selectedUpazila !== "all") {
        params.set("upazila", selectedUpazila);
      }
      const res = await fetch(`/api/reports/monthly?${params.toString()}`);
      const json: MonthlyReportData = await res.json();
      if (json.success) {
        setReport(json);
      }
    } catch (err) {
      console.error("Failed to fetch monthly briefing:", err);
    } finally {
      setLoading(false);
    }
  }, [month, selectedUpazila]);

  useEffect(() => {
    fetchReport();
  }, [fetchReport]);

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="min-h-screen py-6 px-4 sm:px-6 lg:px-8">
      <style jsx global>{`
        @media print {
          @page {
            size: A4 portrait;
            margin: 12mm;
          }
          body {
            background: #ffffff !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          .no-print {
            display: none !important;
          }
          .report-paper {
            box-shadow: none !important;
            border: none !important;
            padding: 0 !important;
            max-width: 100% !important;
          }
        }
      `}</style>

      <div className="max-w-5xl mx-auto space-y-5">
        {/* Non-print Action Toolbar */}
        <div className="no-print bg-white rounded-2xl p-4 border border-slate-200 shadow-xs flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-all"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>{isBn ? "ড্যাশবোর্ডে ফিরুন" : "Back to Dashboard"}</span>
            </Link>
            <div className="hidden sm:flex items-center gap-1.5 text-xs font-extrabold text-slate-800">
              <FileText className="w-4 h-4 text-emerald-600" />
              <span>{isBn ? "মাসিক সমন্বয় সভা — এক্সিকিউটিভ ব্রিফিং" : "Monthly Coordination Executive Briefing"}</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5 bg-slate-50 px-2.5 py-1.5 rounded-xl border border-slate-300 text-xs">
              <Calendar className="w-3.5 h-3.5 text-emerald-700" />
              <input
                type="month"
                value={month}
                onChange={(e) => setMonth(e.target.value)}
                className="bg-transparent font-bold text-slate-800 focus:outline-none text-xs"
              />
            </div>

            {(isSuperAdmin || isDistrictAdmin) && (
              <select
                value={selectedUpazila}
                onChange={(e) => setSelectedUpazila(e.target.value)}
                className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-700"
              >
                <option value="all">{isBn ? "সমগ্র নেত্রকোণা জেলা" : "All Netrokona District"}</option>
                {NETROKONA_UPAZILAS.map((u) => (
                  <option key={u.nameEn} value={u.nameBn}>
                    {u.nameBn}
                  </option>
                ))}
              </select>
            )}

            <button
              onClick={fetchReport}
              className="p-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-600 cursor-pointer"
              title={isBn ? "রিফ্রেশ" : "Refresh"}
            >
              <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
            </button>

            <button
              onClick={handlePrint}
              disabled={loading || !report}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-extrabold shadow-sm transition-all cursor-pointer disabled:opacity-50"
            >
              <Printer className="w-4 h-4" />
              <span>{isBn ? "প্রিন্ট / পিডিএফ (A4)" : "Print / Save PDF (A4)"}</span>
            </button>
          </div>
        </div>

        {/* Official Printable A4 Briefing Sheet */}
        {loading || !report ? (
          <div className="bg-white rounded-3xl p-16 text-center border border-slate-200 flex flex-col items-center gap-3">
            <Loader2 className="w-8 h-8 animate-spin text-emerald-600" />
            <p className="text-xs font-bold text-slate-500">
              {isBn ? "মাসিক সমন্বয় সভার এক্সিকিউটিভ ব্রিফিং প্রস্তুত হচ্ছে..." : "Preparing monthly executive briefing..."}
            </p>
          </div>
        ) : (
          <div className="report-paper bg-white rounded-3xl p-6 sm:p-10 shadow-md border border-slate-200 space-y-6 text-slate-900">
            {/* Official Government Letterhead */}
            <div className="text-center border-b-2 border-slate-900 pb-4 space-y-1.5">
              <div className="flex justify-center mb-1.5">
                <BdGovLogo className="w-14 h-14" />
              </div>
              <p className="text-xs font-bold text-slate-700 tracking-wide">
                গণপ্রজাতন্ত্রী বাংলাদেশ সরকার
              </p>
              <h1 className="text-lg sm:text-xl font-black text-slate-950">
                {report.meta.upazila === "সমগ্র জেলা"
                  ? `জেলা প্রশাসকের কার্যালয়, ${report.meta.district}`
                  : `উপজেলা নির্বাহী অফিসারের কার্যালয়, ${report.meta.upazila}, ${report.meta.district}`}
              </h1>
              <div className="inline-block px-4 py-1 rounded-full bg-emerald-50 border border-emerald-300 text-emerald-950 text-xs sm:text-sm font-extrabold mt-1">
                মাসিক সমন্বয় সভা — সামাজিক নিরাপত্তা কর্মসূচি এক্সিকিউটিভ ব্রিফিং
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-3 text-[11px] text-slate-600 font-semibold border-t border-slate-200 mt-3">
                <span>প্রতিবেদন মাস: <strong className="text-slate-900">{formatMonthLabel(report.meta.month, true)}</strong></span>
                <span>আওতাধীন এলাকা: <strong className="text-slate-900">{report.meta.upazila}</strong></span>
                <span>প্রস্তুতির তারিখ: <strong className="text-slate-900">{new Date(report.meta.generatedAt).toLocaleDateString("bn-BD")}</strong></span>
              </div>
            </div>

            {/* Section 1: Executive KPI Overview */}
            <section className="space-y-2.5">
              <h2 className="text-sm font-black text-slate-900 flex items-center gap-2 border-l-4 border-emerald-600 pl-2.5">
                ১. সারসংক্ষেপ (একনজরে সামাজিক নিরাপত্তা পরিস্থিতি)
              </h2>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="text-[11px] font-bold text-slate-500">মোট সক্রিয় ভাতাভোগী</div>
                  <div className="text-xl font-black text-slate-950 mt-0.5">
                    {formatNumber(report.summary.activeEnrollments, "bn")} জন
                  </div>
                  <div className="text-[10px] text-slate-500 mt-0.5">
                    নিবন্ধিত নাগরিক: {formatNumber(report.summary.totalBeneficiaries, "bn")} জন
                  </div>
                </div>

                <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200">
                  <div className="text-[11px] font-bold text-emerald-800 flex items-center gap-1">
                    <TrendingUp className="w-3.5 h-3.5" /> মাসিক সরকারি বরাদ্দ
                  </div>
                  <div className="text-xl font-black text-emerald-900 mt-0.5">
                    {formatCurrency(report.summary.totalMonthlyBudget, "bn")}
                  </div>
                  <div className="text-[10px] text-emerald-700 mt-0.5">
                    বার্ষিক: {formatCurrency(report.summary.totalYearlyBudget, "bn")}
                  </div>
                </div>

                <div className="p-3.5 rounded-xl bg-blue-50 border border-blue-200">
                  <div className="text-[11px] font-bold text-blue-800 flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" /> ডুপ্লিকেট বাতিলে সাশ্রয়
                  </div>
                  <div className="text-xl font-black text-blue-900 mt-0.5">
                    {formatCurrency(report.summary.totalMonthlySavings, "bn")}/মাস
                  </div>
                  <div className="text-[10px] text-blue-700 mt-0.5">
                    বার্ষিক সাশ্রয়: {formatCurrency(report.summary.totalYearlySavings, "bn")}
                  </div>
                </div>

                <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200">
                  <div className="text-[11px] font-bold text-amber-800 flex items-center gap-1">
                    <ShieldAlert className="w-3.5 h-3.5" /> নিরীক্ষা ও অপেক্ষমাণ
                  </div>
                  <div className="text-xl font-black text-amber-900 mt-0.5">
                    {formatNumber(report.summary.flaggedEnrollments, "bn")} ডুপ্লিকেট
                  </div>
                  <div className="text-[10px] text-amber-800 mt-0.5">
                    অপেক্ষমাণ তালিকা: {formatNumber(report.summary.waitlistedEnrollments, "bn")} জন
                  </div>
                </div>
              </div>
            </section>

            {/* Section 2: Department-wise Breakdown Table */}
            <section className="space-y-2.5">
              <h2 className="text-sm font-black text-slate-900 flex items-center gap-2 border-l-4 border-emerald-600 pl-2.5">
                <Building2 className="w-4 h-4 text-emerald-700" />
                ২. দপ্তরভিত্তিক ভাতা বিতরণ ও সাশ্রয় বিশ্লেষণ
              </h2>
              <table className="w-full text-xs border-collapse border border-slate-300">
                <thead>
                  <tr className="bg-slate-100 text-slate-800 font-bold">
                    <th className="border border-slate-300 py-2 px-2.5 text-left">দপ্তরের নাম</th>
                    <th className="border border-slate-300 py-2 px-2 text-center">কর্মসূচি</th>
                    <th className="border border-slate-300 py-2 px-2 text-center">সক্রিয়</th>
                    <th className="border border-slate-300 py-2 px-2 text-center">ডুপ্লিকেট ফ্ল্যাগ</th>
                    <th className="border border-slate-300 py-2 px-2 text-center">স্থগিত/বাতিল</th>
                    <th className="border border-slate-300 py-2 px-2.5 text-right">মাসিক বাজেট</th>
                    <th className="border border-slate-300 py-2 px-2.5 text-right">মাসিক সাশ্রয়</th>
                  </tr>
                </thead>
                <tbody>
                  {report.departmentBreakdown.map((d) => (
                    <tr key={d.id} className="odd:bg-white even:bg-slate-50/70">
                      <td className="border border-slate-300 py-2 px-2.5 font-bold text-slate-900">{d.nameBn}</td>
                      <td className="border border-slate-300 py-2 px-2 text-center">{formatNumber(d.schemeCount, "bn")}</td>
                      <td className="border border-slate-300 py-2 px-2 text-center font-bold text-emerald-800">
                        {formatNumber(d.activeCount, "bn")}
                      </td>
                      <td className="border border-slate-300 py-2 px-2 text-center font-bold text-red-700">
                        {formatNumber(d.flaggedCount, "bn")}
                      </td>
                      <td className="border border-slate-300 py-2 px-2 text-center font-bold text-slate-700">
                        {formatNumber(d.suspendedCount, "bn")}
                      </td>
                      <td className="border border-slate-300 py-2 px-2.5 text-right font-bold">
                        {formatCurrency(d.monthlyBudget, "bn")}
                      </td>
                      <td className="border border-slate-300 py-2 px-2.5 text-right font-bold text-blue-800">
                        {formatCurrency(d.monthlySavings, "bn")}
                      </td>
                    </tr>
                  ))}
                  <tr className="bg-slate-100 font-black text-slate-950">
                    <td className="border border-slate-300 py-2 px-2.5" colSpan={5}>
                      সর্বমোট (মাসিক / বার্ষিক)
                    </td>
                    <td className="border border-slate-300 py-2 px-2.5 text-right">
                      {formatCurrency(report.summary.totalMonthlyBudget, "bn")}
                    </td>
                    <td className="border border-slate-300 py-2 px-2.5 text-right text-blue-900">
                      {formatCurrency(report.summary.totalMonthlySavings, "bn")}
                    </td>
                  </tr>
                </tbody>
              </table>
            </section>

            {/* Section 3: Upazila-wise Progress & Removal Inbox Status */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <section className="space-y-2">
                <h2 className="text-sm font-black text-slate-900 border-l-4 border-emerald-600 pl-2.5">
                  ৩. উপজেলাভিত্তিক অগ্রগতি
                </h2>
                <table className="w-full text-[11px] border-collapse border border-slate-300">
                  <thead>
                    <tr className="bg-slate-100 font-bold text-slate-800">
                      <th className="border border-slate-300 py-1.5 px-2 text-left">উপজেলা</th>
                      <th className="border border-slate-300 py-1.5 px-1.5 text-center">সক্রিয়</th>
                      <th className="border border-slate-300 py-1.5 px-1.5 text-center">ফ্ল্যাগ</th>
                      <th className="border border-slate-300 py-1.5 px-1.5 text-center">স্থগিত</th>
                      <th className="border border-slate-300 py-1.5 px-1.5 text-center">অপেক্ষমাণ</th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.upazilaBreakdown.map((u) => (
                      <tr key={u.upazilaName} className="odd:bg-white even:bg-slate-50/70">
                        <td className="border border-slate-300 py-1.5 px-2 font-bold">{u.upazilaName}</td>
                        <td className="border border-slate-300 py-1.5 px-1.5 text-center font-bold text-emerald-800">
                          {formatNumber(u.active, "bn")}
                        </td>
                        <td className="border border-slate-300 py-1.5 px-1.5 text-center text-red-700 font-semibold">
                          {formatNumber(u.flagged, "bn")}
                        </td>
                        <td className="border border-slate-300 py-1.5 px-1.5 text-center text-slate-700">
                          {formatNumber(u.suspended, "bn")}
                        </td>
                        <td className="border border-slate-300 py-1.5 px-1.5 text-center text-amber-800">
                          {formatNumber(u.waitlisted, "bn")}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </section>

              <section className="space-y-2.5">
                <h2 className="text-sm font-black text-slate-900 border-l-4 border-emerald-600 pl-2.5">
                  ৪. অডিট নিরীক্ষা ও ইউএনও অনুমোদন ইনবক্স
                </h2>
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5 text-xs">
                  <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                    <span className="flex items-center gap-1.5 font-bold text-slate-700">
                      <Clock className="w-3.5 h-3.5 text-amber-600" /> অনুমোদনের অপেক্ষায় সুপারিশ
                    </span>
                    <span className="font-black text-amber-800">
                      {formatNumber(report.summary.removalStats.pending, "bn")} টি
                    </span>
                  </div>
                  <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                    <span className="flex items-center gap-1.5 font-bold text-slate-700">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> অনুমোদিত বাতিলকরণ
                    </span>
                    <span className="font-black text-emerald-800">
                      {formatNumber(report.summary.removalStats.approved, "bn")} টি
                    </span>
                  </div>
                  <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                    <span className="flex items-center gap-1.5 font-bold text-slate-700">
                      <Home className="w-3.5 h-3.5 text-purple-600" /> সম্ভাব্য একই পরিবার ওভারল্যাপ
                    </span>
                    <span className="font-black text-purple-800">
                      {formatNumber(report.summary.householdOverlapCount, "bn")} টি পরিবার (উচ্চ:{" "}
                      {formatNumber(report.summary.highConfidenceHouseholds, "bn")})
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-700">চলতি মাসে নতুন অন্তর্ভুক্তি</span>
                    <span className="font-black text-slate-900">
                      {formatNumber(report.summary.newEnrollmentsThisMonth, "bn")} টি
                    </span>
                  </div>
                </div>

                {/* Auto-Generated Meeting Recommendations */}
                <div className="p-3.5 rounded-xl bg-emerald-50/70 border border-emerald-200 text-xs space-y-1.5">
                  <div className="font-black text-emerald-950">৫. সমন্বয় সভার আলোচ্য সুপারিশমালা:</div>
                  <ul className="list-disc pl-4 space-y-1 text-[11px] text-slate-800 font-medium leading-relaxed">
                    <li>
                      চিহ্নিত <strong>{formatNumber(report.summary.flaggedEnrollments, "bn")}টি</strong> ডুপ্লিকেট এবং{" "}
                      <strong>{formatNumber(report.summary.householdOverlapCount, "bn")}টি</strong> সম্ভাব্য একই পরিবারের ওভারল্যাপ সরেজমিন তদন্ত প্রতিবেদনসহ দ্রুত নিষ্পত্তি করা।
                    </li>
                    <li>
                      অনুমোদনের অপেক্ষায় থাকা <strong>{formatNumber(report.summary.removalStats.pending, "bn")}টি</strong> বাতিল সুপারিশ নিষ্পত্তি করে অপেক্ষমাণ তালিকার (<strong>{formatNumber(report.summary.waitlistedEnrollments, "bn")} জন</strong>) যোগ্য প্রার্থীদের প্রতিস্থাপন করা।
                    </li>
                    <li>
                      সক্রিয় সকল ভাতাভোগীর জন্য QR-যুক্ত স্মার্ট ভাতা কার্ড ইস্যু ও বিতরণ নিশ্চিত করা।
                    </li>
                  </ul>
                </div>
              </section>
            </div>

            {/* Official Signature Footer */}
            <div className="pt-10 mt-6 border-t border-slate-200 grid grid-cols-2 gap-8 text-xs text-center">
              <div className="space-y-1">
                <div className="w-48 mx-auto border-t border-slate-500 pt-1.5 font-bold text-slate-900">
                  প্রতিবেদন প্রস্তুতকারী
                </div>
                <div className="text-[11px] text-slate-600">{currentUser.name}</div>
                {currentUser.designation && (
                  <div className="text-[10px] text-slate-500">{currentUser.designation}</div>
                )}
              </div>
              <div className="space-y-1">
                <div className="w-52 mx-auto border-t border-slate-500 pt-1.5 font-bold text-slate-900">
                  অনুমোদনকারী কর্মকর্তা
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
