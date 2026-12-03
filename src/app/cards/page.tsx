"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import {
  CreditCard,
  Printer,
  Sparkles,
  Search,
  CheckCircle2,
  Clock,
  ExternalLink,
  Loader2,
  RefreshCw,
  X,
  CheckSquare,
  Square,
  Building2,
  ShieldCheck,
  QrCode,
  FileStack,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";
import { AllowanceCard, AllowanceCardRecord } from "@/components/AllowanceCard";
import { getDepartmentCardTheme } from "@/lib/card-theme";
import { NETROKONA_UPAZILAS } from "@/lib/netrokona";

interface DepartmentOption {
  id: string;
  name: string;
  nameBn?: string | null;
  nameEn?: string | null;
  schemes: Array<{
    id: string;
    name: string;
    nameBn?: string | null;
    nameEn?: string | null;
  }>;
}

export default function SmartCardsPage() {
  const { currentUser, isSuperAdmin, isDistrictAdmin, isUpazilaAdmin, isDeptOfficer, isUnionViewer } =
    useAuth();
  const { language, formatNumber, getDepartmentName, getSchemeName } = useLanguage();

  const [cards, setCards] = useState<AllowanceCardRecord[]>([]);
  const [summary, setSummary] = useState({ totalActive: 0, withCard: 0, withoutCard: 0 });
  const [pagination, setPagination] = useState({ total: 0, page: 1, limit: 12, totalPages: 1 });
  const [loading, setLoading] = useState(true);

  const [departments, setDepartments] = useState<DepartmentOption[]>([]);
  const [search, setSearch] = useState("");
  const [selectedDeptId, setSelectedDeptId] = useState("");
  const [selectedSchemeId, setSelectedSchemeId] = useState("all");
  const [selectedUpazila, setSelectedUpazila] = useState("");
  const [cardStatus, setCardStatus] = useState<"ALL" | "GENERATED" | "PENDING">("ALL");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(12);

  // Selection & Print States
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [generating, setGenerating] = useState(false);
  const [notice, setNotice] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [singlePreviewCard, setSinglePreviewCard] = useState<AllowanceCardRecord | null>(null);
  const [printMode, setPrintMode] = useState<"NONE" | "SINGLE" | "BULK_A4">("NONE");
  const [bulkPrintCards, setBulkPrintCards] = useState<AllowanceCardRecord[]>([]);
  const [preparingBulkPrint, setPreparingBulkPrint] = useState(false);

  const isBn = language === "bn";

  // Load departments (which include schemes)
  useEffect(() => {
    fetch("/api/departments")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.success && Array.isArray(data.departments)) {
          setDepartments(data.departments);
        }
      })
      .catch(() => {});
  }, []);

  // Lock department / upazila filters for scoped roles
  useEffect(() => {
    if (isDeptOfficer && currentUser.departmentId) {
      setSelectedDeptId(currentUser.departmentId);
    }
    if ((isDeptOfficer || isUpazilaAdmin || isUnionViewer) && currentUser.upazilaName) {
      setSelectedUpazila(currentUser.upazilaName);
    }
  }, [isDeptOfficer, isUpazilaAdmin, isUnionViewer, currentUser.departmentId, currentUser.upazilaName]);

  useEffect(() => {
    setPage(1);
  }, [search, selectedDeptId, selectedSchemeId, selectedUpazila, cardStatus, limit]);

  const fetchCards = useCallback(async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      if (search.trim()) params.set("search", search.trim());
      if (selectedDeptId) params.set("departmentId", selectedDeptId);
      if (selectedSchemeId && selectedSchemeId !== "all") params.set("schemeId", selectedSchemeId);
      if (selectedUpazila && selectedUpazila !== "all") params.set("upazila", selectedUpazila);
      if (cardStatus !== "ALL") params.set("cardStatus", cardStatus);
      params.set("page", String(page));
      params.set("limit", String(limit));

      const res = await fetch(`/api/cards?${params.toString()}`);
      const json = await res.json();
      if (json.success) {
        setCards(json.cards || []);
        setSummary(json.summary || { totalActive: 0, withCard: 0, withoutCard: 0 });
        setPagination(json.pagination || { total: 0, page: 1, limit, totalPages: 1 });
      }
    } catch (err) {
      console.error("Failed to fetch cards:", err);
    } finally {
      setLoading(false);
    }
  }, [search, selectedDeptId, selectedSchemeId, selectedUpazila, cardStatus, page, limit]);

  useEffect(() => {
    fetchCards();
  }, [fetchCards]);

  // Reset print mode after print dialog closes
  useEffect(() => {
    const handleAfterPrint = () => {
      setPrintMode("NONE");
    };
    window.addEventListener("afterprint", handleAfterPrint);
    return () => window.removeEventListener("afterprint", handleAfterPrint);
  }, []);

  const showMessage = (type: "success" | "error", text: string) => {
    setNotice({ type, text });
    setTimeout(() => setNotice(null), 6000);
  };

  const toggleSelect = (enrollmentId: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(enrollmentId)) next.delete(enrollmentId);
      else next.add(enrollmentId);
      return next;
    });
  };

  const toggleSelectAllOnPage = () => {
    if (cards.length === 0) return;
    const allSelected = cards.every((c) => selectedIds.has(c.enrollmentId));
    if (allSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(cards.map((c) => c.enrollmentId)));
    }
  };

  // Auto-generate card numbers (selected or all missing)
  const handleGenerateCards = async (options: { enrollmentIds?: string[]; generateAllMissing?: boolean }) => {
    if (isUnionViewer) return;
    try {
      setGenerating(true);
      const res = await fetch("/api/cards/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...options,
          departmentId: selectedDeptId || undefined,
          schemeId: selectedSchemeId !== "all" ? selectedSchemeId : undefined,
          upazila: selectedUpazila || undefined,
        }),
      });
      const json = await res.json();
      if (json.success) {
        showMessage("success", json.message || "কার্ড নম্বর সফলভাবে তৈরি হয়েছে।");
        await fetchCards();
      } else {
        showMessage("error", json.error || "কার্ড নম্বর তৈরি করতে সমস্যা হয়েছে।");
      }
    } catch {
      showMessage("error", "সার্ভারের সাথে সংযোগ করতে সমস্যা হয়েছে।");
    } finally {
      setGenerating(false);
    }
  };

  // Trigger Single Card Print
  const handlePrintSingle = (card: AllowanceCardRecord) => {
    setSinglePreviewCard(card);
    setPrintMode("SINGLE");
    setTimeout(() => {
      window.print();
    }, 350);
  };

  // Trigger Bulk A4 Sheet Print (8 CR80 cards per A4 page)
  const handlePrintBulkA4 = async () => {
    try {
      setPreparingBulkPrint(true);
      let cardsToPrint: AllowanceCardRecord[] = [];

      if (selectedIds.size > 0) {
        cardsToPrint = cards.filter((c) => selectedIds.has(c.enrollmentId));
      } else {
        const params = new URLSearchParams();
        if (search.trim()) params.set("search", search.trim());
        if (selectedDeptId) params.set("departmentId", selectedDeptId);
        if (selectedSchemeId && selectedSchemeId !== "all") params.set("schemeId", selectedSchemeId);
        if (selectedUpazila && selectedUpazila !== "all") params.set("upazila", selectedUpazila);
        params.set("cardStatus", "GENERATED");
        params.set("all", "true");

        const res = await fetch(`/api/cards?${params.toString()}`);
        const json = await res.json();
        if (json.success && Array.isArray(json.cards)) {
          cardsToPrint = json.cards;
        }
      }

      if (cardsToPrint.length === 0) {
        showMessage(
          "error",
          isBn
            ? "প্রিন্ট করার জন্য কোনো কার্ড প্রস্তুত পাওয়া যায়নি। আগে 'স্বয়ংক্রিয় কার্ড নম্বর তৈরি করুন' বাটনে ক্লিক করুন।"
            : "No generated cards found to print. Please generate card numbers first."
        );
        return;
      }

      setBulkPrintCards(cardsToPrint);
      setPrintMode("BULK_A4");
      setTimeout(() => {
        window.print();
      }, 550);
    } catch {
      showMessage("error", "বাল্ক প্রিন্ট প্রস্তুত করতে সমস্যা হয়েছে।");
    } finally {
      setPreparingBulkPrint(false);
    }
  };

  const availableSchemes = selectedDeptId
    ? departments.find((d) => d.id === selectedDeptId)?.schemes || []
    : departments.flatMap((d) => d.schemes || []);

  // Chunk bulk print cards into pages of 8 (2 columns x 4 rows on A4)
  const a4Pages: AllowanceCardRecord[][] = [];
  for (let i = 0; i < bulkPrintCards.length; i += 8) {
    a4Pages.push(bulkPrintCards.slice(i, i + 8));
  }

  return (
    <div className="min-h-screen bg-slate-50 py-6 px-4 sm:px-6 lg:px-8">
      {/* Dedicated Print CSS for exact CR80 (85.6mm x 54mm) & A4 2x4 Grid */}
      <style jsx global>{`
        @media print {
          @page {
            size: A4 portrait;
            margin: 10mm;
          }
          body {
            background: #ffffff !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          .no-print {
            display: none !important;
          }
          .print-sheet-page {
            page-break-after: always;
            break-after: page;
          }
          .print-sheet-page:last-child {
            page-break-after: auto;
            break-after: auto;
          }
        }
      `}</style>

      {/* =====================================================================
          PRINT-ONLY AREA: SINGLE CARD OR BULK A4 SHEET (8 CARDS/PAGE)
      ===================================================================== */}
      {printMode === "SINGLE" && singlePreviewCard && (
        <div className="hidden print:flex flex-col items-center justify-start pt-8">
          <div className="p-2 border border-dashed border-slate-400 rounded-lg">
            <AllowanceCard card={singlePreviewCard} language={language} forPrint />
          </div>
          <p className="mt-4 text-[10px] text-slate-500">
            স্ট্যান্ডার্ড CR80 সাইজ (85.6mm × 54mm) • ড্যাশড দাগ বরাবর কেটে ল্যামিনেট করুন
          </p>
        </div>
      )}

      {printMode === "BULK_A4" && a4Pages.length > 0 && (
        <div className="hidden print:block">
          {a4Pages.map((pageCards, pIdx) => (
            <div key={pIdx} className="print-sheet-page">
              <div className="flex items-center justify-between text-[9px] text-slate-500 mb-2 pb-1 border-b border-slate-200">
                <span className="font-bold text-slate-700">
                  সমন্বিত সামাজিক নিরাপত্তা স্মার্ট ভাতা কার্ড শীট (নেত্রকোণা জেলা)
                </span>
                <span>
                  পৃষ্ঠা {pIdx + 1} / {a4Pages.length} • মোট {bulkPrintCards.length}টি কার্ড
                </span>
              </div>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(2, 85.6mm)",
                  gap: "6mm 8mm",
                  justifyContent: "center",
                }}
              >
                {pageCards.map((c) => (
                  <div
                    key={c.enrollmentId}
                    style={{
                      padding: "1.5mm",
                      border: "0.4mm dashed #94a3b8",
                      borderRadius: "3.5mm",
                      breakInside: "avoid",
                    }}
                  >
                    <AllowanceCard card={c} language={language} forPrint />
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* =====================================================================
          MAIN SCREEN UI (HIDDEN DURING PRINT)
      ===================================================================== */}
      <div className="no-print max-w-7xl mx-auto space-y-6">
        {/* Hero Header */}
        <div className="bg-gradient-to-r from-slate-900 via-emerald-950 to-slate-900 rounded-3xl p-6 sm:p-7 text-white shadow-xl border border-emerald-800/40 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/30 text-emerald-200 text-xs font-bold">
              <QrCode className="w-3.5 h-3.5" />
              <span>
                {isBn
                  ? "CR80 স্ট্যান্ডার্ড স্মার্ট ভাতা কার্ড ও QR ভেরিফিকেশন স্টুডিও"
                  : "CR80 Smart Allowance Card & QR Verification Studio"}
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight">
              {isBn ? "সক্রিয় সুবিধাভোগীর স্মার্ট ভাতা কার্ড" : "Active Beneficiary Smart Allowance Cards"}
            </h1>
            <p className="text-sm text-slate-300 max-w-2xl">
              {isBn
                ? "প্রতিটি দপ্তরের নিজস্ব কালার থিম ও বাংলাদেশ সরকারের লোগোসহ স্বয়ংক্রিয় ইউনিক কার্ড নম্বর তৈরি, একক প্রিন্ট এবং A4 পেজে ৮টি করে বাল্ক প্রিন্ট করুন।"
                : "Generate auto-sequenced card IDs with department-specific themes, Bangladesh Gov logo, single print, and bulk A4 sheet printing (8 cards/page)."}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {!isUnionViewer && (
              <button
                onClick={() =>
                  handleGenerateCards(
                    selectedIds.size > 0
                      ? { enrollmentIds: Array.from(selectedIds) }
                      : { generateAllMissing: true }
                  )
                }
                disabled={generating}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-xs shadow-lg transition-all disabled:opacity-50"
              >
                {generating ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Sparkles className="w-4 h-4" />
                )}
                <span>
                  {selectedIds.size > 0
                    ? isBn
                      ? `নির্বাচিত (${formatNumber(selectedIds.size, language)}) কার্ড নং তৈরি`
                      : `Generate Selected (${selectedIds.size})`
                    : isBn
                    ? `সব কার্ড নং তৈরি (${formatNumber(summary.withoutCard, language)})`
                    : `Auto-Generate All (${summary.withoutCard})`}
                </span>
              </button>
            )}

            <button
              onClick={handlePrintBulkA4}
              disabled={preparingBulkPrint}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white hover:bg-slate-100 text-slate-900 font-extrabold text-xs shadow-lg transition-all disabled:opacity-50"
            >
              {preparingBulkPrint ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <FileStack className="w-4 h-4 text-emerald-700" />
              )}
              <span>
                {selectedIds.size > 0
                  ? isBn
                    ? `নির্বাচিত A4 প্রিন্ট (${formatNumber(selectedIds.size, language)}টি)`
                    : `Print Selected A4 (${selectedIds.size})`
                  : isBn
                  ? "A4 পেজে বাল্ক প্রিন্ট (৮টি/পেজ)"
                  : "Bulk A4 Print (8/page)"}
              </span>
            </button>
          </div>
        </div>

        {/* Status Notice Banner */}
        {notice && (
          <div
            className={`p-4 rounded-2xl border flex items-center justify-between text-sm font-bold ${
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
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-xs flex items-center justify-between">
            <div>
              <p className="text-xs font-bold text-slate-500">
                {isBn ? "মোট সক্রিয় ভাতাভোগী" : "Total Active Enrollments"}
              </p>
              <p className="text-2xl font-black text-slate-900 mt-1">
                {formatNumber(summary.totalActive, language)}
              </p>
            </div>
            <div className="w-11 h-11 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center">
              <CreditCard className="w-5 h-5" />
            </div>
          </div>

          <div className="bg-white rounded-2xl p-4 border border-emerald-200 shadow-xs flex items-center justify-between">
            <div>
              <p className="text-xs font-bold text-emerald-700">
                {isBn ? "কার্ড নম্বর প্রস্তুতকৃত" : "Cards Generated"}
              </p>
              <p className="text-2xl font-black text-emerald-800 mt-1">
                {formatNumber(summary.withCard, language)}
              </p>
            </div>
            <div className="w-11 h-11 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
              <ShieldCheck className="w-5 h-5" />
            </div>
          </div>

          <div className="bg-white rounded-2xl p-4 border border-amber-200 shadow-xs flex items-center justify-between">
            <div>
              <p className="text-xs font-bold text-amber-700">
                {isBn ? "কার্ড নম্বর অপেক্ষমাণ" : "Pending Card ID"}
              </p>
              <p className="text-2xl font-black text-amber-800 mt-1">
                {formatNumber(summary.withoutCard, language)}
              </p>
            </div>
            <div className="w-11 h-11 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center">
              <Clock className="w-5 h-5" />
            </div>
          </div>
        </div>

        {/* Filters & Selection Toolbar */}
        <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-xs space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-3">
            <div className="relative lg:col-span-2">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={
                  isBn
                    ? "নাম, এনআইডি, মোবাইল বা কার্ড নম্বর দিয়ে খুঁজুন..."
                    : "Search by name, NID, mobile, or card number..."
                }
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            {!isDeptOfficer && (
              <select
                value={selectedDeptId}
                onChange={(e) => {
                  setSelectedDeptId(e.target.value);
                  setSelectedSchemeId("all");
                }}
                className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 bg-white"
              >
                <option value="">{isBn ? "সকল দপ্তর" : "All Departments"}</option>
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {getDepartmentName(d, language)}
                  </option>
                ))}
              </select>
            )}

            <select
              value={selectedSchemeId}
              onChange={(e) => setSelectedSchemeId(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 bg-white"
            >
              <option value="all">{isBn ? "সকল কর্মসূচি" : "All Schemes"}</option>
              {availableSchemes.map((s) => (
                <option key={s.id} value={s.id}>
                  {getSchemeName(s, language)}
                </option>
              ))}
            </select>

            {(isSuperAdmin || isDistrictAdmin) && (
              <select
                value={selectedUpazila}
                onChange={(e) => setSelectedUpazila(e.target.value)}
                className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 bg-white"
              >
                <option value="">{isBn ? "সকল উপজেলা" : "All Upazilas"}</option>
                {NETROKONA_UPAZILAS.map((u) => (
                  <option key={u.nameEn} value={u.nameBn}>
                    {u.nameBn}
                  </option>
                ))}
              </select>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
            <div className="flex flex-wrap items-center gap-2">
              {(["ALL", "GENERATED", "PENDING"] as const).map((st) => (
                <button
                  key={st}
                  onClick={() => setCardStatus(st)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                    cardStatus === st
                      ? "bg-slate-900 text-white"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  {st === "ALL"
                    ? isBn
                      ? "সব সক্রিয় কার্ড"
                      : "All Active"
                    : st === "GENERATED"
                    ? isBn
                      ? "কার্ড প্রস্তুত"
                      : "Generated"
                    : isBn
                    ? "কার্ড নং নেই"
                    : "Missing ID"}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={toggleSelectAllOnPage}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700"
              >
                {cards.length > 0 && cards.every((c) => selectedIds.has(c.enrollmentId)) ? (
                  <CheckSquare className="w-3.5 h-3.5 text-emerald-600" />
                ) : (
                  <Square className="w-3.5 h-3.5 text-slate-400" />
                )}
                <span>{isBn ? "এই পেজের সব নির্বাচন" : "Select Page"}</span>
              </button>

              {selectedIds.size > 0 && (
                <button
                  onClick={() => setSelectedIds(new Set())}
                  className="text-xs font-bold text-red-600 hover:underline px-2"
                >
                  {isBn ? "নির্বাচন মুছুন" : "Clear"}
                </button>
              )}

              <button
                onClick={fetchCards}
                className="p-2 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-600"
                title={isBn ? "রিফ্রেশ" : "Refresh"}
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
              </button>
            </div>
          </div>
        </div>

        {/* Cards Grid */}
        {loading ? (
          <div className="bg-white rounded-3xl p-16 text-center border border-slate-200 flex flex-col items-center gap-3">
            <Loader2 className="w-8 h-8 animate-spin text-emerald-600" />
            <p className="text-sm font-bold text-slate-600">
              {isBn ? "সক্রিয় সুবিধাভোগীদের কার্ড লোড হচ্ছে..." : "Loading active beneficiary cards..."}
            </p>
          </div>
        ) : cards.length === 0 ? (
          <div className="bg-white rounded-3xl p-16 text-center border border-slate-200 space-y-2">
            <CreditCard className="w-10 h-10 text-slate-300 mx-auto" />
            <h3 className="text-base font-bold text-slate-800">
              {isBn ? "কোনো সক্রিয় সুবিধাভোগীর কার্ড পাওয়া যায়নি" : "No active beneficiary cards found"}
            </h3>
            <p className="text-xs text-slate-500">
              {isBn
                ? "ফিল্টার পরিবর্তন করে আবার চেষ্টা করুন অথবা নতুন তালিকা আপলোড করুন।"
                : "Try adjusting your filters or upload new beneficiaries."}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
            {cards.map((card) => {
              const isSelected = selectedIds.has(card.enrollmentId);
              const theme = getDepartmentCardTheme(card.department);

              return (
                <div
                  key={card.enrollmentId}
                  className={`bg-white rounded-2xl p-4 border transition-all flex flex-col items-center gap-3 ${
                    isSelected
                      ? "border-emerald-500 ring-2 ring-emerald-500/20 shadow-md"
                      : "border-slate-200 shadow-xs hover:border-slate-300"
                  }`}
                >
                  {/* Top Card Meta & Checkbox */}
                  <div className="w-full flex items-center justify-between gap-2 text-xs">
                    <button
                      type="button"
                      onClick={() => toggleSelect(card.enrollmentId)}
                      className="inline-flex items-center gap-1.5 font-bold text-slate-700 hover:text-emerald-700"
                    >
                      {isSelected ? (
                        <CheckSquare className="w-4 h-4 text-emerald-600" />
                      ) : (
                        <Square className="w-4 h-4 text-slate-400" />
                      )}
                      <span className="truncate max-w-[180px]">
                        {card.beneficiary.nameBn || card.beneficiary.fullName}
                      </span>
                    </button>

                    <span
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold"
                      style={{ backgroundColor: theme.badgeBg, color: theme.badgeText }}
                    >
                      <Building2 className="w-3 h-3" />
                      {theme.code}
                    </span>
                  </div>

                  {/* Live CR80 Card Visual */}
                  <AllowanceCard card={card} language={language} />

                  {/* Card Action Buttons */}
                  <div className="w-full flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
                    {!card.cardNumber && !isUnionViewer ? (
                      <button
                        onClick={() => handleGenerateCards({ enrollmentIds: [card.enrollmentId] })}
                        disabled={generating}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-all"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>{isBn ? "কার্ড নং তৈরি করুন" : "Generate ID"}</span>
                      </button>
                    ) : (
                      <button
                        onClick={() => handlePrintSingle(card)}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition-all"
                      >
                        <Printer className="w-3.5 h-3.5" />
                        <span>{isBn ? "একক প্রিন্ট" : "Single Print"}</span>
                      </button>
                    )}

                    {card.cardNumber && (
                      <Link
                        href={`/verify/${encodeURIComponent(card.cardNumber)}`}
                        target="_blank"
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-bold transition-all"
                        title={isBn ? "QR ভেরিফিকেশন পেজ দেখুন" : "Open QR Verification Page"}
                      >
                        <QrCode className="w-3.5 h-3.5 text-emerald-700" />
                        <span>{isBn ? "যাচাই" : "Verify"}</span>
                        <ExternalLink className="w-3 h-3 text-slate-400" />
                      </Link>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Pagination Controls */}
        {pagination.total > 0 && (
          <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="flex items-center gap-3 text-xs text-slate-600">
              <span>
                {isBn
                  ? `দেখানো হচ্ছে ${formatNumber((pagination.page - 1) * pagination.limit + 1, language)}–${formatNumber(Math.min(pagination.page * pagination.limit, pagination.total), language)} (মোট ${formatNumber(pagination.total, language)}টি)`
                  : `Showing ${(pagination.page - 1) * pagination.limit + 1}–${Math.min(pagination.page * pagination.limit, pagination.total)} of ${pagination.total}`}
              </span>
              <select
                value={limit}
                onChange={(e) => setLimit(Number(e.target.value))}
                className="px-2 py-1 rounded-lg border border-slate-300 bg-slate-50 text-xs font-semibold text-slate-700"
              >
                <option value={12}>{isBn ? "১২ / পেজ" : "12 / page"}</option>
                <option value={24}>{isBn ? "২৪ / পেজ" : "24 / page"}</option>
                <option value={48}>{isBn ? "৪৮ / পেজ" : "48 / page"}</option>
              </select>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={pagination.page <= 1}
                className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-100 disabled:opacity-40"
              >
                {isBn ? "পূর্ববর্তী" : "Previous"}
              </button>
              <span className="px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-bold">
                {isBn
                  ? `পেজ ${formatNumber(pagination.page, language)} / ${formatNumber(pagination.totalPages, language)}`
                  : `Page ${pagination.page} / ${pagination.totalPages}`}
              </span>
              <button
                onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
                disabled={pagination.page >= pagination.totalPages}
                className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-100 disabled:opacity-40"
              >
                {isBn ? "পরবর্তী" : "Next"}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
