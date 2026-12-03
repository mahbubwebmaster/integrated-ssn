"use client";

import React, { useState, useEffect, useCallback } from "react";
import {
  Clock,
  Plus,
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
  ScanLine,
  Camera,
  UploadCloud,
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

  // Add to Waitlist Modal
  const [showAddModal, setShowAddModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ type: "success" | "error"; text: string } | null>(null);

  // Smart NID OCR Scanner State (Identical to New Beneficiary Form)
  const [nidImagePreview, setNidImagePreview] = useState<string | null>(null);
  const [nidScanning, setNidScanning] = useState(false);
  const [nidScanStatusText, setNidScanStatusText] = useState("");
  const [nidScanSuccess, setNidScanSuccess] = useState(false);
  const [nidScanError, setNidScanError] = useState<string | null>(null);

  const [form, setForm] = useState({
    departmentId: "",
    nameBn: "",
    nameEn: "",
    fatherName: "",
    gender: "Female",
    dateOfBirth: "",
    nid: "",
    brn: "",
    mobile: "",
    district: "নেত্রকোণা",
    upazilaName: currentUser.upazilaName || "নেত্রকোণা সদর",
    unionName: currentUser.unionName || "",
    wardNo: "",
    schemeId: "",
    priorityNote: "",
  });

  const compressImageForOcr = async (file: File): Promise<string> => {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        const rawDataUrl = e.target?.result as string;
        if (!rawDataUrl) return resolve("");
        const img = new Image();
        img.onload = () => {
          const maxDim = 1280;
          let { width, height } = img;
          if (width > maxDim || height > maxDim) {
            if (width > height) {
              height = Math.round((height * maxDim) / width);
              width = maxDim;
            } else {
              width = Math.round((width * maxDim) / height);
              height = maxDim;
            }
          }
          const canvas = document.createElement("canvas");
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext("2d");
          if (!ctx) return resolve(rawDataUrl);
          ctx.drawImage(img, 0, 0, width, height);
          resolve(canvas.toDataURL("image/jpeg", 0.82));
        };
        img.onerror = () => resolve(rawDataUrl);
        img.src = rawDataUrl;
      };
      reader.onerror = () => resolve("");
      reader.readAsDataURL(file);
    });
  };

  const handleScanNidImage = async (file?: File) => {
    if (!file) return;
    try {
      setNidScanning(true);
      setNidScanError(null);
      setNidScanSuccess(false);
      setNidScanStatusText(isBn ? "ছবি অপটিমাইজ করা হচ্ছে..." : "Optimizing image...");

      const dataUrl = await compressImageForOcr(file);
      if (!dataUrl) {
        setNidScanError(isBn ? "ছবিটি লোড করা সম্ভব হয়নি।" : "Failed to load image.");
        return;
      }
      setNidImagePreview(dataUrl);
      setNidScanStatusText(isBn ? "স্মার্ট এনআইডি স্ক্যান ও তথ্য সংগ্রহ করা হচ্ছে..." : "Scanning NID with AI...");

      const res = await fetch("/api/ocr/nid", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ imageBase64: dataUrl, mimeType: "image/jpeg" }),
      });
      const json = await res.json();
      if (json.success && json.data) {
        const d = json.data;
        setForm((prev) => ({
          ...prev,
          nameBn: d.nameBn || prev.nameBn,
          nameEn: d.nameEn || prev.nameEn,
          fatherName: d.fatherName || prev.fatherName,
          dateOfBirth: d.dateOfBirth || prev.dateOfBirth,
          nid: d.nid || prev.nid,
          gender: d.gender || prev.gender,
        }));
        setNidScanSuccess(true);
      } else {
        setNidScanError(json.error || json.message || (isBn ? "এনআইডি স্ক্যান ব্যর্থ হয়েছে।" : "NID scan failed."));
      }
    } catch {
      setNidScanError(isBn ? "এনআইডি স্ক্যান করার সময় ত্রুটি হয়েছে।" : "Error scanning NID image.");
    } finally {
      setNidScanning(false);
      setNidScanStatusText("");
    }
  };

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
    if (currentUser.upazilaName) {
      setForm((prev) => ({ ...prev, upazilaName: currentUser.upazilaName || prev.upazilaName }));
    }
    if (isUnionViewer && currentUser.unionName) {
      setForm((prev) => ({ ...prev, unionName: currentUser.unionName || prev.unionName }));
    }
  }, [isDeptOfficer, isUnionViewer, currentUser.departmentId, currentUser.upazilaName, currentUser.unionName]);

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

  const handleAddSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSubmitting(true);
      const res = await fetch("/api/waitlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const json = await res.json();
      if (json.success) {
        setShowAddModal(false);
        setNidImagePreview(null);
        setNidScanSuccess(false);
        setNidScanError(null);
        setForm({
          departmentId: isDeptOfficer ? currentUser.departmentId || "" : "",
          nameBn: "",
          nameEn: "",
          fatherName: "",
          gender: "Female",
          dateOfBirth: "",
          nid: "",
          brn: "",
          mobile: "",
          district: "নেত্রকোণা",
          upazilaName: currentUser.upazilaName || "নেত্রকোণা সদর",
          unionName: isUnionViewer ? currentUser.unionName || "" : "",
          wardNo: "",
          schemeId: "",
          priorityNote: "",
        });
        showToast("success", json.message);
        await fetchWaitlist();
      } else {
        showToast("error", json.error || "অপেক্ষমাণ তালিকায় যুক্ত করতে ব্যর্থ হয়েছে।");
      }
    } catch {
      showToast("error", "সার্ভারের সাথে সংযোগ ব্যর্থ হয়েছে।");
    } finally {
      setSubmitting(false);
    }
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

  const allFormSchemes = isDeptOfficer && currentUser.departmentId
    ? departments.find((d) => d.id === currentUser.departmentId)?.schemes || []
    : departments.flatMap((d) =>
        (d.schemes || []).map((s) => ({
          ...s,
          deptName: getDepartmentName(d, language),
        }))
      );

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
            <button
              onClick={() => setShowAddModal(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold shadow-xs transition-all cursor-pointer"
            >
              <UserPlus className="w-4 h-4" />
              <span>{isBn ? "অপেক্ষমাণ তালিকায় যুক্ত করুন" : "Add to Waitlist"}</span>
            </button>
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

      {/* Add to Waitlist Modal — Identical to New Beneficiary Form with Smart NID Scanner */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4">
          <form
            onSubmit={handleAddSubmit}
            className="bg-white rounded-3xl max-w-2xl w-full max-h-[92vh] overflow-y-auto p-6 shadow-2xl border border-slate-200 space-y-4"
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-800 flex items-center justify-center">
                  <Plus className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-black text-slate-900">
                    {isBn ? "অপেক্ষমাণ তালিকায় নতুন প্রার্থী অন্তর্ভুক্তি" : "Register Candidate to Waiting List"}
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    {isBn ? "স্মার্ট এনআইডি স্ক্যানার ব্যবহার করে স্বয়ংক্রিয়ভাবে তথ্য পূরণ করুন" : "Use Smart NID Scanner to auto-fill citizen details"}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="p-1.5 rounded-full hover:bg-slate-100 text-slate-500"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Smart NID OCR Scanner Box */}
            <div className="p-4 rounded-2xl bg-gradient-to-r from-emerald-50 via-teal-50/60 to-blue-50/50 border border-emerald-200 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-lg bg-emerald-600 text-white flex items-center justify-center shadow-xs">
                    <ScanLine className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-xs font-extrabold text-emerald-950">
                      {isBn ? "স্মার্ট এনআইডি স্ক্যানার (AI Auto-Fill)" : "Smart NID Scanner (AI Auto-Fill)"}
                    </div>
                    <div className="text-[10px] text-emerald-700">
                      {isBn
                        ? "এনআইডি কার্ডের ছবি আপলোড বা ক্যামেরায় তুললে নাম, পিতা, জন্মতারিখ ও এনআইডি স্বয়ংক্রিয়ভাবে পূরণ হবে"
                        : "Upload or capture NID front photo to auto-fill name, father, DOB & NID"}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold cursor-pointer shadow-xs">
                    <Camera className="w-3.5 h-3.5" />
                    <span>{isBn ? "ক্যামেরা" : "Camera"}</span>
                    <input
                      type="file"
                      accept="image/*"
                      capture="environment"
                      className="hidden"
                      onChange={(e) => handleScanNidImage(e.target.files?.[0])}
                    />
                  </label>
                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white hover:bg-slate-50 text-emerald-800 border border-emerald-300 text-[11px] font-bold cursor-pointer shadow-xs">
                    <UploadCloud className="w-3.5 h-3.5" />
                    <span>{isBn ? "ছবি আপলোড" : "Upload"}</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => handleScanNidImage(e.target.files?.[0])}
                    />
                  </label>
                </div>
              </div>

              {nidScanning && (
                <div className="flex items-center gap-2 text-xs font-bold text-emerald-800 bg-white/80 px-3 py-2 rounded-xl border border-emerald-200">
                  <Loader2 className="w-4 h-4 animate-spin text-emerald-600" />
                  <span>{nidScanStatusText}</span>
                </div>
              )}

              {nidScanSuccess && !nidScanning && (
                <div className="flex items-center gap-2 text-xs font-bold text-emerald-800 bg-emerald-100/80 px-3 py-2 rounded-xl border border-emerald-300">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  <span>{isBn ? "এনআইডি থেকে তথ্য সফলভাবে পূরণ করা হয়েছে! অনুগ্রহ করে যাচাই করে নিন।" : "NID data auto-filled! Please verify below."}</span>
                </div>
              )}

              {nidScanError && !nidScanning && (
                <div className="text-xs font-bold text-red-700 bg-red-50 px-3 py-2 rounded-xl border border-red-200">
                  {nidScanError}
                </div>
              )}

              {nidImagePreview && (
                <div className="flex items-center gap-3 pt-1">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={nidImagePreview}
                    alt="NID Preview"
                    className="h-16 rounded-lg border border-emerald-300 object-contain bg-white"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setNidImagePreview(null);
                      setNidScanSuccess(false);
                      setNidScanError(null);
                    }}
                    className="text-[11px] font-bold text-red-600 hover:underline"
                  >
                    {isBn ? "ছবি সরান" : "Clear Photo"}
                  </button>
                </div>
              )}
            </div>

            {/* Citizen Details Form (Matches New Beneficiary Form) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="font-bold text-slate-700 block mb-1">{isBn ? "সুবিধাভোগীর নাম (বাংলা) *" : "Beneficiary Name (Bengali) *"}</label>
                <input
                  required
                  value={form.nameBn}
                  onChange={(e) => setForm({ ...form, nameBn: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                  placeholder="যেমন: মোছাঃ আমেনা বেগম"
                />
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1">{isBn ? "সুবিধাভোগীর নাম (ইংরেজি)" : "Beneficiary Name (English)"}</label>
                <input
                  value={form.nameEn}
                  onChange={(e) => setForm({ ...form, nameEn: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                  placeholder="e.g. Most. Amena Begum"
                />
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1">{isBn ? "পিতা / স্বামীর নাম (বাংলা) *" : "Father / Husband Name *"}</label>
                <input
                  required
                  value={form.fatherName}
                  onChange={(e) => setForm({ ...form, fatherName: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1">{isBn ? "জন্ম তারিখ" : "Date of Birth"}</label>
                <input
                  type="date"
                  value={form.dateOfBirth}
                  onChange={(e) => setForm({ ...form, dateOfBirth: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white"
                />
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1">{isBn ? "লিঙ্গ" : "Gender"}</label>
                <select
                  value={form.gender}
                  onChange={(e) => setForm({ ...form, gender: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white"
                >
                  <option value="Female">{isBn ? "মহিলা" : "Female"}</option>
                  <option value="Male">{isBn ? "পুরুষ" : "Male"}</option>
                  <option value="Other">{isBn ? "অন্যান্য" : "Other"}</option>
                </select>
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1">{isBn ? "মোবাইল নম্বর" : "Mobile Number"}</label>
                <input
                  value={form.mobile}
                  onChange={(e) => setForm({ ...form, mobile: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono"
                  placeholder="01XXXXXXXXX"
                />
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1">{isBn ? "জাতীয় পরিচয়পত্র নম্বর (NID)" : "National ID (NID)"}</label>
                <input
                  value={form.nid}
                  onChange={(e) => setForm({ ...form, nid: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono"
                  placeholder="১০ / ১৩ / ১৭ ডিজিট"
                />
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1">{isBn ? "জন্ম নিবন্ধন নম্বর (BRN)" : "Birth Registration (BRN)"}</label>
                <input
                  value={form.brn}
                  onChange={(e) => setForm({ ...form, brn: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono"
                  placeholder="১৭ ডিজিট (ঐচ্ছিক)"
                />
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1">{isBn ? "উপজেলা *" : "Upazila *"}</label>
                <select
                  disabled={!isSuperAdmin && !isDistrictAdmin}
                  value={form.upazilaName}
                  onChange={(e) => setForm({ ...form, upazilaName: e.target.value, unionName: "" })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white disabled:bg-slate-100"
                >
                  {NETROKONA_UPAZILAS.map((u) => (
                    <option key={u.nameEn} value={u.nameBn}>
                      {u.nameBn}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1">{isBn ? "ইউনিয়ন *" : "Union *"}</label>
                {(() => {
                  const unions = NETROKONA_UPAZILAS.find((u) => u.nameBn === form.upazilaName)?.unions || [];
                  return unions.length > 0 ? (
                    <select
                      required
                      disabled={isUnionViewer && Boolean(currentUser.unionName)}
                      value={form.unionName}
                      onChange={(e) => setForm({ ...form, unionName: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white disabled:bg-slate-100"
                    >
                      <option value="">{isBn ? "-- ইউনিয়ন নির্বাচন করুন --" : "-- Select Union --"}</option>
                      {unions.map((un) => (
                        <option key={un} value={un}>
                          {un}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      required
                      disabled={isUnionViewer && Boolean(currentUser.unionName)}
                      value={form.unionName}
                      onChange={(e) => setForm({ ...form, unionName: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 disabled:bg-slate-100"
                    />
                  );
                })()}
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1">{isBn ? "ওয়ার্ড নং *" : "Ward No *"}</label>
                <select
                  required
                  value={form.wardNo}
                  onChange={(e) => setForm({ ...form, wardNo: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white"
                >
                  <option value="">{isBn ? "-- ওয়ার্ড --" : "-- Ward --"}</option>
                  {["০১", "০২", "০৩", "০৪", "০৫", "০৬", "০৭", "০৮", "০৯"].map((w) => (
                    <option key={w} value={w}>
                      {isBn ? `ওয়ার্ড-${w}` : `Ward-${w}`}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1">{isBn ? "প্রত্যাশিত কর্মসূচি *" : "Target Scheme *"}</label>
                <select
                  required
                  value={form.schemeId}
                  onChange={(e) => setForm({ ...form, schemeId: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white"
                >
                  <option value="">{isBn ? "-- কর্মসূচি নির্বাচন করুন --" : "-- Select Scheme --"}</option>
                  {allFormSchemes.map((s: any) => (
                    <option key={s.id} value={s.id}>
                      {getSchemeName(s, language)} {s.deptName ? `(${s.deptName})` : ""}
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="font-bold text-slate-700 block mb-1">
                  {isBn ? "অগ্রাধিকার / মানবিক নোট (ঐচ্ছিক)" : "Priority / Vulnerability Note (Optional)"}
                </label>
                <textarea
                  rows={2}
                  value={form.priorityNote}
                  onChange={(e) => setForm({ ...form, priorityNote: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                  placeholder={isBn ? "যেমন: অতি দরিদ্র, ভূমিহীন বা বয়স ৭৫+ বছর..." : "e.g. Extreme poverty, landless, age 75+..."}
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-50"
              >
                {isBn ? "বাতিল" : "Cancel"}
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold shadow-xs disabled:opacity-50 cursor-pointer"
              >
                {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <UserPlus className="w-4 h-4" />}
                <span>{isBn ? "অপেক্ষমাণ তালিকায় সংরক্ষণ করুন" : "Save to Waitlist"}</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
