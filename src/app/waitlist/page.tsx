"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import {
  Clock,
  Search,
  CheckCircle2,
  Trash2,
  Loader2,
  RefreshCw,
  MapPin,
  Phone,
  Building2,
  X,
  UserPlus,
  Sparkles,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";
import { NETROKONA_UPAZILAS } from "@/lib/netrokona";

interface WaitlistItem {
  queuePosition: number;
  enrollmentId: string;
  status: string;
  priorityNote: string | null;
  addedAt: string;
  beneficiary: {
    id: string;
    fullName: string;
    nameBn?: string | null;
    nameEn?: string | null;
    fatherName?: string | null;
    guardianName: string;
    gender: string;
    nid?: string | null;
    brn?: string | null;
    mobile?: string | null;
    district: string;
    upazilaName: string;
    unionName: string;
    wardNo: string;
  };
  scheme: {
    id: string;
    name: string;
    nameBn?: string | null;
    nameEn?: string | null;
    monthlyAmount: number;
  };
  department: {
    id: string;
    name: string;
    nameBn?: string | null;
    nameEn?: string | null;
  };
}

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
    monthlyAmount: number;
  }>;
}

export default function WaitlistPage() {
  const { currentUser, isSuperAdmin, isDistrictAdmin, isDeptOfficer, isUnionViewer } = useAuth();
  const { language, formatNumber, formatCurrency, getDepartmentName, getSchemeName } = useLanguage();
  const isBn = language === "bn";

  const [items, setItems] = useState<WaitlistItem[]>([]);
  const [pagination, setPagination] = useState({ total: 0, page: 1, limit: 15, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [departments, setDepartments] = useState<DepartmentOption[]>([]);

  // Filters
  const [search, setSearch] = useState("");
  const [selectedDeptId, setSelectedDeptId] = useState("");
  const [selectedSchemeId, setSelectedSchemeId] = useState("all");
  const [selectedUpazila, setSelectedUpazila] = useState("");
  const [page, setPage] = useState(1);

  const [busyId, setBusyId] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ type: "success" | "error"; text: string } | null>(null);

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

  useEffect(() => {
    if (isDeptOfficer && currentUser.departmentId) {
      setSelectedDeptId(currentUser.departmentId);
    }
  }, [isDeptOfficer, currentUser.departmentId]);

  useEffect(() => {
    setPage(1);
  }, [search, selectedDeptId, selectedSchemeId, selectedUpazila]);

  const fetchWaitlist = useCallback(async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      if (search.trim()) params.set("search", search.trim());
      if (selectedDeptId) params.set("departmentId", selectedDeptId);
      if (selectedSchemeId && selectedSchemeId !== "all") params.set("schemeId", selectedSchemeId);
      if (selectedUpazila && selectedUpazila !== "all") params.set("upazila", selectedUpazila);
      params.set("page", String(page));
      params.set("limit", "15");

      const res = await fetch(`/api/waitlist?${params.toString()}`);
      const json = await res.json();
      if (json.success) {
        setItems(json.items || []);
        setPagination(json.pagination || { total: 0, page: 1, limit: 15, totalPages: 1 });
      }
    } catch (err) {
      console.error("Failed to fetch waitlist:", err);
    } finally {
      setLoading(false);
    }
  }, [search, selectedDeptId, selectedSchemeId, selectedUpazila, page]);

  useEffect(() => {
    fetchWaitlist();
  }, [fetchWaitlist]);

  const showToast = (type: "success" | "error", text: string) => {
    setNotice({ type, text });
    setTimeout(() => setNotice(null), 5000);
  };

  const handleWaitlistAction = async (item: WaitlistItem, action: "activate" | "remove") => {
    const confirmMsg =
      action === "activate"
        ? isBn
          ? `আপনি কি "${item.beneficiary.nameBn || item.beneficiary.fullName}"-কে অপেক্ষমাণ তালিকা থেকে সক্রিয় ভাতাভোগী হিসেবে অন্তর্ভুক্ত করতে চান?`
          : `Activate "${item.beneficiary.nameBn || item.beneficiary.fullName}" into active beneficiaries?`
        : isBn
        ? `আপনি কি "${item.beneficiary.nameBn || item.beneficiary.fullName}"-কে অপেক্ষমাণ তালিকা থেকে অপসারণ করতে চান?`
        : `Remove "${item.beneficiary.nameBn || item.beneficiary.fullName}" from waiting list?`;

    if (!confirm(confirmMsg)) return;

    try {
      setBusyId(item.enrollmentId);
      const res = await fetch("/api/waitlist", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ enrollmentId: item.enrollmentId, action }),
      });
      const json = await res.json();
      if (json.success) {
        showToast("success", json.message);
        await fetchWaitlist();
      } else {
        showToast("error", json.error || "অপারেশন ব্যর্থ হয়েছে।");
      }
    } catch {
      showToast("error", "সার্ভারের সাথে সংযোগ ব্যর্থ হয়েছে।");
    } finally {
      setBusyId(null);
    }
  };

  const availableSchemes = selectedDeptId
    ? departments.find((d) => d.id === selectedDeptId)?.schemes || []
    : departments.flatMap((d) => d.schemes || []);

  return (
    <div className="min-h-screen py-6 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto space-y-5">
        {/* Header Card */}
        <div className="bg-white rounded-2xl p-5 sm:p-6 border border-slate-200 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-xs font-bold">
              <Clock className="w-3.5 h-3.5 text-amber-600" />
              <span>{isBn ? "অগ্রাধিকারভিত্তিক অপেক্ষমাণ তালিকা (FIFO Queue)" : "Priority Waiting List Queue"}</span>
            </div>
            <h1 className="text-2xl font-black text-slate-900 tracking-tight">
              {isBn ? "সুবিধাভোগীর অপেক্ষমাণ তালিকা" : "Beneficiary Waiting List"}
            </h1>
            <p className="text-xs sm:text-sm text-slate-500">
              {isBn
                ? "কোটার অভাবে অপেক্ষমাণ যোগ্য নাগরিকদের তালিকা। কোনো ভাতা খালি হলে এক ক্লিকেই ক্রমানুসারে সক্রিয় করা যাবে।"
                : "Eligible citizens waiting for available allowance slots. Activate next in queue with one click when a slot opens."}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Link
              href="/waitlist/new"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold shadow-xs transition-all cursor-pointer"
            >
              <UserPlus className="w-4 h-4" />
              <span>{isBn ? "অপেক্ষমাণ তালিকায় যুক্ত করুন" : "Add to Waitlist"}</span>
            </Link>
            <button
              onClick={fetchWaitlist}
              className="p-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-600 cursor-pointer"
              title={isBn ? "রিফ্রেশ" : "Refresh"}
            >
              <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
            </button>
          </div>
        </div>

        {/* Notice */}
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

        {/* Filters */}
        <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-xs grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={isBn ? "নাম, এনআইডি, মোবাইল বা ইউনিয়ন খুঁজুন..." : "Search name, NID, mobile..."}
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500"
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

        {/* Waitlist Queue */}
        {loading ? (
          <div className="bg-white rounded-2xl p-14 text-center border border-slate-200 flex flex-col items-center gap-2">
            <Loader2 className="w-8 h-8 animate-spin text-emerald-600" />
            <p className="text-xs font-bold text-slate-500">
              {isBn ? "অপেক্ষমাণ তালিকা লোড হচ্ছে..." : "Loading waiting list..."}
            </p>
          </div>
        ) : items.length === 0 ? (
          <div className="bg-white rounded-2xl p-14 text-center border border-slate-200 space-y-2">
            <Clock className="w-10 h-10 text-amber-400 mx-auto" />
            <h3 className="text-base font-bold text-slate-800">
              {isBn ? "অপেক্ষমাণ তালিকায় কোনো নাগরিক নেই" : "Waiting list is currently empty"}
            </h3>
            <p className="text-xs text-slate-500">
              {isBn
                ? "নতুন যোগ্য প্রার্থী যুক্ত করতে উপরের 'অপেক্ষমাণ তালিকায় যুক্ত করুন' বাটনে ক্লিক করুন।"
                : "Click 'Add to Waitlist' above to register eligible waiting candidates."}
            </p>
          </div>
        ) : (
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="px-5 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between text-xs font-bold text-slate-700">
              <span>
                {isBn
                  ? `মোট অপেক্ষমাণ প্রার্থী: ${formatNumber(pagination.total, language)} জন`
                  : `Total Waiting Candidates: ${pagination.total}`}
              </span>
              <span className="text-[11px] text-amber-700 font-semibold">
                {isBn ? "ক্রমানুসারে অগ্রাধিকার (#১ সর্বাগ্রে)" : "Ordered by priority (#1 first)"}
              </span>
            </div>

            <div className="divide-y-2 divide-dotted divide-slate-300/80">
              {items.map((item) => (
                <div
                  key={item.enrollmentId}
                  className="group p-4 sm:px-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-l-4 border-l-transparent hover:border-l-emerald-500 hover:bg-emerald-50/60 transition-all"
                >
                  <div className="flex items-start gap-3.5 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-900 border border-amber-300 flex items-center justify-center font-black text-xs shrink-0 group-hover:bg-emerald-600 group-hover:text-white group-hover:border-emerald-600 transition-colors">
                      #{formatNumber(item.queuePosition, language)}
                    </div>

                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-black text-slate-900 text-sm group-hover:text-emerald-800">
                          {item.beneficiary.nameBn || item.beneficiary.fullName}
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-slate-100 border border-slate-200 text-[10px] font-bold text-slate-700">
                          {getSchemeName(item.scheme, language)} • {formatCurrency(item.scheme.monthlyAmount, language)}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-600">
                        <span>
                          {isBn ? "পিতা/স্বামী:" : "Guardian:"}{" "}
                          <strong className="text-slate-800">{item.beneficiary.fatherName || item.beneficiary.guardianName}</strong>
                        </span>
                        <span className="font-mono">
                          NID/BRN: <strong>{item.beneficiary.nid || item.beneficiary.brn || "—"}</strong>
                        </span>
                        {item.beneficiary.mobile && (
                          <span className="font-mono flex items-center gap-1">
                            <Phone className="w-3 h-3 text-emerald-600" />
                            {item.beneficiary.mobile}
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500">
                        <span className="flex items-center gap-1">
                          <MapPin className="w-3 h-3 text-slate-400" />
                          {item.beneficiary.unionName}, ওয়ার্ড-{item.beneficiary.wardNo}, {item.beneficiary.upazilaName}
                        </span>
                        <span className="flex items-center gap-1">
                          <Building2 className="w-3 h-3 text-slate-400" />
                          {getDepartmentName(item.department, language)}
                        </span>
                        <span>
                          {isBn ? "যুক্ত:" : "Added:"}{" "}
                          {new Date(item.addedAt).toLocaleDateString(isBn ? "bn-BD" : "en-GB")}
                        </span>
                      </div>

                      {item.priorityNote && (
                        <div className="inline-block mt-1 px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-200 text-[11px] text-amber-900 font-medium">
                          {isBn ? "অগ্রাধিকার নোট:" : "Priority Note:"} {item.priorityNote}
                        </div>
                      )}
                    </div>
                  </div>

                  {!isUnionViewer && (
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        onClick={() => handleWaitlistAction(item, "activate")}
                        disabled={busyId === item.enrollmentId}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs transition-all cursor-pointer disabled:opacity-50"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>{isBn ? "সক্রিয় ভাতায় নিন" : "Activate Now"}</span>
                      </button>
                      <button
                        onClick={() => handleWaitlistAction(item, "remove")}
                        disabled={busyId === item.enrollmentId}
                        className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold shadow-xs transition-all cursor-pointer disabled:opacity-50"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>{isBn ? "অপসারণ" : "Remove"}</span>
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>

            {/* Pagination */}
            {pagination.totalPages > 1 && (
              <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-between text-xs">
                <span className="text-slate-600 font-medium">
                  {isBn
                    ? `পেজ ${formatNumber(pagination.page, language)} / ${formatNumber(pagination.totalPages, language)}`
                    : `Page ${pagination.page} / ${pagination.totalPages}`}
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    disabled={pagination.page <= 1}
                    className="px-3 py-1 rounded-lg border border-slate-300 font-bold text-slate-700 disabled:opacity-40 cursor-pointer"
                  >
                    {isBn ? "পূর্ববর্তী" : "Previous"}
                  </button>
                  <button
                    onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
                    disabled={pagination.page >= pagination.totalPages}
                    className="px-3 py-1 rounded-lg border border-slate-300 font-bold text-slate-700 disabled:opacity-40 cursor-pointer"
                  >
                    {isBn ? "পরবর্তী" : "Next"}
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
