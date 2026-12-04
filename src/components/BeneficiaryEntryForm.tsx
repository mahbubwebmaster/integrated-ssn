"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Camera,
  CheckCircle2,
  Clock,
  KeyRound,
  Loader2,
  MapPin,
  Plus,
  RotateCcw,
  Save,
  ScanLine,
  Sparkles,
  UploadCloud,
  User,
  UserPlus,
  Building2,
  X,
  AlertCircle,
  Lock,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";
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
    monthlyAmount: number;
  }>;
}

interface SessionEntryItem {
  id: string;
  nameBn: string;
  nidOrBrn: string;
  unionName: string;
  wardNo: string;
  schemeName: string;
  statusLabel: string;
  savedAt: string;
}

interface BeneficiaryEntryFormProps {
  mode: "BENEFICIARY" | "WAITLIST";
}

export function BeneficiaryEntryForm({ mode }: BeneficiaryEntryFormProps) {
  const router = useRouter();
  const { currentUser, isDeptOfficer, isUnionViewer } = useAuth();
  const { language, formatNumber, getDepartmentName, getSchemeName } = useLanguage();
  const isBn = language === "bn";
  const isWaitlist = mode === "WAITLIST";

  // Distinct visual palette: Amber/Orange for Waitlist, Emerald/Teal for Active Beneficiary
  const theme = isWaitlist
    ? {
        headerBorder: "border-amber-200 bg-gradient-to-r from-amber-50/90 via-orange-50/40 to-white",
        badge: "bg-amber-100 text-amber-900 border-amber-300",
        scannerCard: "bg-gradient-to-r from-amber-50 via-orange-50/60 to-white border-amber-200",
        scannerIconBg: "bg-amber-600",
        scannerTitle: "text-amber-950",
        scannerSub: "text-amber-900/80",
        cameraBtn: "bg-amber-600 hover:bg-amber-700 text-white",
        uploadBtn: "bg-white hover:bg-amber-50 text-amber-900 border-amber-300",
        formBorder: "border-amber-200/90",
        sectionIcon: "text-amber-600",
        inputRing: "focus:ring-amber-500",
        checkboxColor: "text-amber-600 focus:ring-amber-500",
        primaryBtn: "bg-amber-600 hover:bg-amber-700 text-white",
        footerBg: "bg-amber-50/50 border-amber-200/80",
        statusPill: "bg-amber-50 text-amber-800 border-amber-200",
        linkAccent: "text-amber-700",
      }
    : {
        headerBorder: "border-emerald-200 bg-gradient-to-r from-emerald-50/90 via-teal-50/40 to-white",
        badge: "bg-emerald-100 text-emerald-900 border-emerald-300",
        scannerCard: "bg-gradient-to-r from-emerald-50 via-teal-50/60 to-white border-emerald-200",
        scannerIconBg: "bg-emerald-600",
        scannerTitle: "text-emerald-950",
        scannerSub: "text-emerald-900/80",
        cameraBtn: "bg-emerald-600 hover:bg-emerald-700 text-white",
        uploadBtn: "bg-white hover:bg-emerald-50 text-emerald-900 border-emerald-300",
        formBorder: "border-emerald-200/90",
        sectionIcon: "text-emerald-600",
        inputRing: "focus:ring-emerald-500",
        checkboxColor: "text-emerald-600 focus:ring-emerald-500",
        primaryBtn: "bg-emerald-600 hover:bg-emerald-700 text-white",
        footerBg: "bg-emerald-50/40 border-emerald-200/80",
        statusPill: "bg-emerald-50 text-emerald-800 border-emerald-200",
        linkAccent: "text-emerald-700",
      };

  const backHref = isWaitlist ? "/waitlist" : "/beneficiaries";
  const nameInputRef = useRef<HTMLInputElement | null>(null);

  const [departments, setDepartments] = useState<DepartmentOption[]>([]);
  const [loadingDepts, setLoadingDepts] = useState(true);
  const [keepContext, setKeepContext] = useState(true);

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
    upazilaName: "নেত্রকোণা সদর",
    unionName: "",
    wardNo: "",
    schemeId: "",
    cardNumber: "",
    startDate: "",
    priorityNote: "",
  });

  const [submitting, setSubmitting] = useState(false);
  const [submitAction, setSubmitAction] = useState<"CONTINUE" | "RETURN">("CONTINUE");
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [idPairError, setIdPairError] = useState(false);
  const [sessionEntries, setSessionEntries] = useState<SessionEntryItem[]>([]);

  // Smart NID AI OCR Scanner state
  const [nidImagePreview, setNidImagePreview] = useState<string | null>(null);
  const [nidScanning, setNidScanning] = useState(false);
  const [nidScanStatusText, setNidScanStatusText] = useState("");
  const [nidScanSuccess, setNidScanSuccess] = useState(false);
  const [nidScanError, setNidScanError] = useState<string | null>(null);
  const [geminiApiKey, setGeminiApiKey] = useState("");
  const [showApiKeyInput, setShowApiKeyInput] = useState(false);

  // Initialize today's date & saved Gemini key on client mount (Next.js 16 cacheComponents safe)
  useEffect(() => {
    const today = new Date().toISOString().split("T")[0];
    setForm((prev) => ({
      ...prev,
      startDate: prev.startDate || today,
    }));
    if (typeof window !== "undefined") {
      const savedKey = localStorage.getItem("ssnp_gemini_api_key") || "";
      if (savedKey) setGeminiApiKey(savedKey);
    }
  }, []);

  // Load departments & schemes
  useEffect(() => {
    let active = true;
    setLoadingDepts(true);
    fetch("/api/departments")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active) return;
        if (data?.success && Array.isArray(data.departments)) {
          setDepartments(data.departments);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoadingDepts(false);
      });
    return () => {
      active = false;
    };
  }, []);

  // Apply role-based default scope
  useEffect(() => {
    setForm((prev) => ({
      ...prev,
      departmentId:
        isDeptOfficer && currentUser.departmentId
          ? currentUser.departmentId
          : prev.departmentId,
      upazilaName: currentUser.upazilaName || prev.upazilaName || "নেত্রকোণা সদর",
      unionName:
        isUnionViewer && currentUser.unionName
          ? currentUser.unionName
          : prev.unionName,
    }));
  }, [
    isDeptOfficer,
    isUnionViewer,
    currentUser.departmentId,
    currentUser.upazilaName,
    currentUser.unionName,
  ]);

  // Auto-select first scheme for Dept Officer if none selected
  useEffect(() => {
    if (isDeptOfficer && currentUser.departmentId && departments.length > 0 && !form.schemeId) {
      const dept = departments.find((d) => d.id === currentUser.departmentId);
      if (dept?.schemes?.length) {
        setForm((prev) => ({
          ...prev,
          departmentId: dept.id,
          schemeId: prev.schemeId || dept.schemes[0].id,
        }));
      }
    }
  }, [isDeptOfficer, currentUser.departmentId, departments, form.schemeId]);

  const handleApiKeyChange = (val: string) => {
    setGeminiApiKey(val);
    if (typeof window !== "undefined") {
      localStorage.setItem("ssnp_gemini_api_key", val.trim());
    }
  };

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
      setNidScanStatusText(
        isBn ? "ছবি অপটিমাইজ করা হচ্ছে..." : "Optimizing image..."
      );

      const dataUrl = await compressImageForOcr(file);
      if (!dataUrl) {
        setNidScanError(isBn ? "ছবিটি লোড করা সম্ভব হয়নি।" : "Failed to load image.");
        return;
      }
      setNidImagePreview(dataUrl);
      setNidScanStatusText(
        isBn ? "স্মার্ট এনআইডি স্ক্যান হচ্ছে..." : "Scanning NID with AI..."
      );

      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 25000);

      const res = await fetch("/api/ocr/nid", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          imageBase64: dataUrl,
          mimeType: "image/jpeg",
          ...(geminiApiKey.trim() ? { apiKey: geminiApiKey.trim() } : {}),
        }),
      });
      clearTimeout(timeoutId);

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
        if (d.nid) setIdPairError(false);
        setNidScanSuccess(true);
      } else {
        setNidScanError(
          json.error ||
            json.message ||
            (isBn ? "এনআইডি স্ক্যান ব্যর্থ হয়েছে।" : "NID scan failed.")
        );
      }
    } catch {
      setNidScanError(
        isBn
          ? "এনআইডি স্ক্যান করার সময় ত্রুটি হয়েছে। আবার চেষ্টা করুন।"
          : "Error scanning NID image. Please try again."
      );
    } finally {
      setNidScanning(false);
      setNidScanStatusText("");
    }
  };

  const resetFormForNext = (preserveContext: boolean) => {
    const today = new Date().toISOString().split("T")[0];
    setNidImagePreview(null);
    setNidScanSuccess(false);
    setNidScanError(null);
    setIdPairError(false);
    setForm((prev) => ({
      departmentId: preserveContext
        ? prev.departmentId
        : isDeptOfficer
        ? currentUser.departmentId || ""
        : "",
      nameBn: "",
      nameEn: "",
      fatherName: "",
      gender: "Female",
      dateOfBirth: "",
      nid: "",
      brn: "",
      mobile: "",
      district: "নেত্রকোণা",
      upazilaName: preserveContext
        ? prev.upazilaName
        : currentUser.upazilaName || "নেত্রকোণা সদর",
      unionName: preserveContext
        ? prev.unionName
        : isUnionViewer
        ? currentUser.unionName || ""
        : "",
      wardNo: "",
      schemeId: preserveContext ? prev.schemeId : "",
      cardNumber: "",
      startDate: preserveContext ? prev.startDate || today : today,
      priorityNote: "",
    }));
    setTimeout(() => {
      nameInputRef.current?.focus();
    }, 80);
  };

  const availableSchemes = (() => {
    if (isDeptOfficer && currentUser.departmentId) {
      return (
        departments
          .find((d) => d.id === currentUser.departmentId)
          ?.schemes.map((s) => ({ ...s, deptName: "" })) || []
      );
    }
    if (form.departmentId) {
      return (
        departments
          .find((d) => d.id === form.departmentId)
          ?.schemes.map((s) => ({ ...s, deptName: "" })) || []
      );
    }
    return departments.flatMap((d) =>
      (d.schemes || []).map((s) => ({
        ...s,
        deptName: getDepartmentName(d, language),
      }))
    );
  })();

  const selectedUpazilaObj = NETROKONA_UPAZILAS.find(
    (u) => u.nameBn === form.upazilaName || u.nameEn === form.upazilaName
  );
  const unionOptions = selectedUpazilaObj?.unions || [];

  const handleSubmit = async (e: React.FormEvent, actionMode: "CONTINUE" | "RETURN") => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    setIdPairError(false);
    setSubmitAction(actionMode);

    if (!form.nameBn.trim()) {
      setErrorMsg(isBn ? "উপকারভোগীর বাংলা নাম আবশ্যক।" : "Beneficiary Bengali name is required.");
      return;
    }
    if (!form.fatherName.trim()) {
      setErrorMsg(isBn ? "পিতা/স্বামীর নাম আবশ্যক।" : "Father/Husband name is required.");
      return;
    }
    if (!form.dateOfBirth.trim()) {
      setErrorMsg(isBn ? "জন্ম তারিখ অবশ্যই পূরণ করতে হবে।" : "Date of birth is required.");
      return;
    }
    if (!form.mobile.trim()) {
      setErrorMsg(isBn ? "মোবাইল নম্বর অবশ্যই পূরণ করতে হবে।" : "Mobile number is required.");
      return;
    }
    if (!form.nid.trim() && !form.brn.trim()) {
      setIdPairError(true);
      setErrorMsg(
        isBn
          ? "জাতীয় পরিচয়পত্র নম্বর (NID) অথবা জন্ম নিবন্ধন নম্বর (BRN)—এই দুটির যেকোনো একটি অবশ্যই পূরণ করতে হবে।"
          : "Either National ID (NID) or Birth Registration Number (BRN) must be provided."
      );
      return;
    }
    if (!form.unionName.trim() || !form.wardNo.trim()) {
      setErrorMsg(isBn ? "ইউনিয়ন এবং ওয়ার্ড নম্বর আবশ্যক।" : "Union and Ward number are required.");
      return;
    }
    if (isWaitlist && !form.schemeId) {
      setErrorMsg(isBn ? "অপেক্ষমাণ তালিকার জন্য কর্মসূচি নির্বাচন করুন।" : "Please select a scheme.");
      return;
    }

    try {
      setSubmitting(true);
      const endpoint = isWaitlist ? "/api/waitlist" : "/api/beneficiaries";
      const payload = isWaitlist
        ? {
            departmentId: form.departmentId || undefined,
            nameBn: form.nameBn.trim(),
            nameEn: form.nameEn.trim() || null,
            fatherName: form.fatherName.trim(),
            gender: form.gender,
            dateOfBirth: form.dateOfBirth || null,
            nid: form.nid.trim() || null,
            brn: form.brn.trim() || null,
            mobile: form.mobile.trim() || null,
            district: form.district.trim() || "নেত্রকোণা",
            upazilaName: form.upazilaName.trim() || "নেত্রকোণা সদর",
            unionName: form.unionName.trim(),
            wardNo: form.wardNo.trim(),
            schemeId: form.schemeId,
            priorityNote: form.priorityNote.trim() || null,
          }
        : {
            nameBn: form.nameBn.trim(),
            nameEn: form.nameEn.trim() || null,
            fatherName: form.fatherName.trim(),
            gender: form.gender,
            dateOfBirth: form.dateOfBirth || null,
            nid: form.nid.trim() || null,
            brn: form.brn.trim() || null,
            mobile: form.mobile.trim() || null,
            district: form.district.trim() || "নেত্রকোণা",
            upazilaName: form.upazilaName.trim() || "নেত্রকোণা সদর",
            unionName: form.unionName.trim(),
            wardNo: form.wardNo.trim(),
            schemeId: form.schemeId || null,
            cardNumber: form.cardNumber.trim() || null,
            startDate: form.startDate || new Date().toISOString().split("T")[0],
          };

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!data.success) {
        setErrorMsg(
          data.error ||
            (isBn ? "তথ্য সংরক্ষণ করতে ব্যর্থ হয়েছে।" : "Failed to save record.")
        );
        return;
      }

      const selectedSchemeObj = availableSchemes.find((s) => s.id === form.schemeId);
      const schemeLabel = selectedSchemeObj
        ? getSchemeName(selectedSchemeObj, language)
        : isBn
        ? "নির্বাচিত কর্মসূচি নেই"
        : "No scheme";

      const msg = isWaitlist
        ? data.message ||
          (isBn
            ? `"${form.nameBn.trim()}"-কে সফলভাবে অপেক্ষমাণ তালিকায় যুক্ত করা হয়েছে। এখন পরবর্তী এন্ট্রি করতে পারেন।`
            : `"${form.nameBn.trim()}" added to waiting list. Ready for next entry.`)
        : data.isPending
        ? isBn
          ? `"${form.nameBn.trim()}"-এর আবেদন সফলভাবে দাখিল হয়েছে (দপ্তরের অনুমোদনের অপেক্ষায়)। এখন পরবর্তী এন্ট্রি করতে পারেন।`
          : `Application for "${form.nameBn.trim()}" submitted for review. Ready for next entry.`
        : isBn
        ? `নতুন সুবিধাভোগী "${form.nameBn.trim()}" সফলভাবে সংরক্ষিত হয়েছে। এখন পরবর্তী এন্ট্রি করতে পারেন।`
        : `Beneficiary "${form.nameBn.trim()}" registered successfully. Ready for next entry.`;

      if (actionMode === "RETURN") {
        router.push(backHref);
        return;
      }

      setSessionEntries((prev) => [
        {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          nameBn: form.nameBn.trim(),
          nidOrBrn: form.nid.trim() || form.brn.trim() || "—",
          unionName: form.unionName.trim(),
          wardNo: form.wardNo.trim(),
          schemeName: schemeLabel,
          statusLabel: isWaitlist
            ? isBn
              ? "অপেক্ষমাণ"
              : "Waitlisted"
            : data.isPending
            ? isBn
              ? "অনুমোদনের অপেক্ষায়"
              : "Pending"
            : isBn
            ? "সক্রিয়"
            : "Active",
          savedAt: new Date().toLocaleTimeString(isBn ? "bn-BD" : "en-US", {
            hour: "2-digit",
            minute: "2-digit",
          }),
        },
        ...prev,
      ]);

      setSuccessMsg(msg);
      resetFormForNext(keepContext);
      if (typeof window !== "undefined") {
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    } catch {
      setErrorMsg(
        isBn
          ? "সার্ভারের সাথে সংযোগ ব্যর্থ হয়েছে। অনুগ্রহ করে আবার চেষ্টা করুন।"
          : "Failed to connect to server. Please try again."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const inputBase = `w-full px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-medium bg-white focus:outline-none focus:ring-2 ${theme.inputRing}`;

  return (
    <div className="py-3 px-3 sm:px-5 lg:px-6">
      <div className="max-w-6xl mx-auto space-y-3">
        {/* Compact Top Bar */}
        <div
          className={`rounded-2xl px-4 py-3 border shadow-xs flex flex-wrap items-center justify-between gap-2.5 ${theme.headerBorder}`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <Link
              href={backHref}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 text-xs font-bold transition-all shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>{isBn ? "তালিকায় ফিরুন" : "Back"}</span>
            </Link>

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <span
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-extrabold border ${theme.badge}`}
                >
                  {isWaitlist ? (
                    <Clock className="w-3 h-3" />
                  ) : (
                    <UserPlus className="w-3 h-3" />
                  )}
                  {isWaitlist
                    ? isBn
                      ? "অপেক্ষমাণ তালিকা এন্ট্রি"
                      : "Waitlist Entry"
                    : isUnionViewer
                    ? isBn
                      ? "নতুন সুবিধাভোগী আবেদন"
                      : "Beneficiary Application"
                    : isBn
                    ? "নতুন সুবিধাভোগী নিবন্ধন"
                    : "New Beneficiary"}
                </span>
                <h1 className="text-sm sm:text-base font-black text-slate-900 truncate">
                  {isWaitlist
                    ? isBn
                      ? "অপেক্ষমাণ তালিকায় নতুন প্রার্থী অন্তর্ভুক্তি"
                      : "Add Citizen to Waiting List"
                    : isBn
                    ? "নতুন সুবিধাভোগী তথ্য এন্ট্রি ফরম"
                    : "New Beneficiary Data Entry"}
                </h1>
                {sessionEntries.length > 0 && (
                  <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-extrabold bg-blue-50 text-blue-700 border border-blue-200">
                    {isBn
                      ? `সংরক্ষিত: ${formatNumber(sessionEntries.length, "bn")} জন`
                      : `Saved: ${sessionEntries.length}`}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 text-[11px] font-bold text-slate-700 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={keepContext}
                onChange={(e) => setKeepContext(e.target.checked)}
                className={`rounded border-slate-300 ${theme.checkboxColor}`}
              />
              <span>{isBn ? "এলাকা ও কর্মসূচি ধরে রাখুন" : "Keep Area & Scheme"}</span>
            </label>

            <Link
              href={isWaitlist ? "/beneficiaries/new" : "/waitlist/new"}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[11px] font-extrabold transition-all ${
                isWaitlist
                  ? "bg-emerald-50 border-emerald-200 text-emerald-800 hover:bg-emerald-100"
                  : "bg-amber-50 border-amber-200 text-amber-800 hover:bg-amber-100"
              }`}
            >
              {isWaitlist ? (
                <>
                  <UserPlus className="w-3.5 h-3.5 text-emerald-600" />
                  <span>{isBn ? "সক্রিয় এন্ট্রি ফরম" : "Active Form"}</span>
                </>
              ) : (
                <>
                  <Clock className="w-3.5 h-3.5 text-amber-600" />
                  <span>{isBn ? "অপেক্ষমাণ এন্ট্রি ফরম" : "Waitlist Form"}</span>
                </>
              )}
            </Link>
          </div>
        </div>

        {/* Success / Error Alerts */}
        {successMsg && (
          <div className="bg-emerald-50 border border-emerald-300 text-emerald-950 px-3.5 py-2.5 rounded-xl flex items-center justify-between gap-2 shadow-xs">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <p className="text-xs font-bold">{successMsg}</p>
            </div>
            <button
              type="button"
              onClick={() => setSuccessMsg(null)}
              className="p-0.5 text-emerald-700 hover:bg-emerald-100 rounded-md"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {errorMsg && (
          <div className="bg-red-50 border border-red-300 text-red-900 px-3.5 py-2.5 rounded-xl flex items-center justify-between gap-2 shadow-xs">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
              <p className="text-xs font-bold">{errorMsg}</p>
            </div>
            <button
              type="button"
              onClick={() => setErrorMsg(null)}
              className="p-0.5 text-red-700 hover:bg-red-100 rounded-md"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Compact Smart NID AI Scanner Bar */}
        <div className={`rounded-2xl px-4 py-2.5 border shadow-xs ${theme.scannerCard}`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div
                className={`w-8 h-8 rounded-lg ${theme.scannerIconBg} text-white flex items-center justify-center shrink-0`}
              >
                <ScanLine className="w-4 h-4" />
              </div>
              <div>
                <div className="flex items-center gap-1">
                  <Sparkles className={`w-3 h-3 ${theme.sectionIcon}`} />
                  <span className={`text-xs font-extrabold ${theme.scannerTitle}`}>
                    {isBn ? "স্মার্ট এনআইডি অটো-ফিল স্ক্যানার" : "Smart NID Auto-Fill Scanner"}
                  </span>
                </div>
                <p className={`text-[11px] ${theme.scannerSub}`}>
                  {isBn
                    ? "এনআইডির ছবি তুলুন বা আপলোড করুন—নাম, পিতার নাম, জন্ম তারিখ ও NID স্বয়ংক্রিয়ভাবে পূরণ হবে।"
                    : "Capture or upload NID card photo to auto-fill details."}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 shrink-0">
              <label
                className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer shadow-xs transition-all ${theme.cameraBtn}`}
              >
                <Camera className="w-3.5 h-3.5" />
                <span>{isBn ? "ছবি তুলুন" : "Camera"}</span>
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  className="hidden"
                  disabled={nidScanning}
                  onChange={(e) => {
                    handleScanNidImage(e.target.files?.[0]);
                    e.target.value = "";
                  }}
                />
              </label>

              <label
                className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border text-xs font-bold cursor-pointer transition-all ${theme.uploadBtn}`}
              >
                <UploadCloud className="w-3.5 h-3.5" />
                <span>{isBn ? "আপলোড" : "Upload"}</span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  disabled={nidScanning}
                  onChange={(e) => {
                    handleScanNidImage(e.target.files?.[0]);
                    e.target.value = "";
                  }}
                />
              </label>

              <button
                type="button"
                onClick={() => setShowApiKeyInput((v) => !v)}
                className="p-1.5 rounded-lg bg-white border border-slate-200 text-slate-600 hover:bg-slate-50 cursor-pointer"
                title={isBn ? "কাস্টম Gemini API Key" : "Custom Gemini API Key"}
              >
                <KeyRound className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {showApiKeyInput && (
            <div className="mt-2 pt-2 border-t border-slate-200/70 flex items-center gap-2">
              <span className="text-[11px] font-bold text-slate-700 shrink-0">
                {isBn ? "Gemini API Key:" : "Gemini API Key:"}
              </span>
              <input
                type="password"
                value={geminiApiKey}
                onChange={(e) => handleApiKeyChange(e.target.value)}
                placeholder="AIzaSy..."
                className="w-full max-w-xs px-2.5 py-1 rounded-md border border-slate-300 text-xs bg-white focus:outline-none"
              />
            </div>
          )}

          {(nidScanning || nidScanSuccess || nidScanError || nidImagePreview) && (
            <div className="mt-2 pt-2 border-t border-slate-200/70 flex flex-wrap items-center gap-2.5">
              {nidImagePreview && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={nidImagePreview}
                  alt="NID Preview"
                  className="h-10 w-16 object-cover rounded-md border border-slate-300"
                />
              )}
              {nidScanning && (
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-800">
                  <Loader2 className={`w-3.5 h-3.5 animate-spin ${theme.sectionIcon}`} />
                  {nidScanStatusText}
                </span>
              )}
              {nidScanSuccess && !nidScanning && (
                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-800 bg-emerald-100/80 px-2.5 py-1 rounded-md">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {isBn
                    ? "এনআইডি থেকে তথ্য অটো-ফিল হয়েছে—যাচাই করে সংরক্ষণ করুন।"
                    : "NID auto-filled—please review."}
                </span>
              )}
              {nidScanError && !nidScanning && (
                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-red-700 bg-red-50 px-2.5 py-1 rounded-md border border-red-200">
                  <AlertCircle className="w-3.5 h-3.5" />
                  {nidScanError}
                </span>
              )}
            </div>
          )}
        </div>

        {/* Compact Full-Page Entry Form */}
        <form
          onSubmit={(e) => handleSubmit(e, "CONTINUE")}
          className={`bg-white rounded-2xl border shadow-xs overflow-hidden ${theme.formBorder}`}
        >
          <div className="p-4 space-y-4">
            {/* Section 1: Personal Info (4-col desktop = 2 crisp rows!) */}
            <div className="space-y-2">
              <div className="flex items-center justify-between pb-1 border-b border-slate-100">
                <div className="flex items-center gap-1.5">
                  <User className={`w-3.5 h-3.5 ${theme.sectionIcon}`} />
                  <h3 className="text-xs font-extrabold text-slate-900">
                    {isBn ? "১. ব্যক্তিগত ও পরিচয় সংক্রান্ত তথ্য" : "1. Personal & Identity Details"}
                  </h3>
                </div>
                <span className="text-[11px] font-semibold text-rose-600">
                  {isBn
                    ? "* চিহ্নিত ঘর এবং NID/জন্ম নিবন্ধনের যেকোনো ১টি আবশ্যক"
                    : "* Required (Either NID or BRN mandatory)"}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-0.5">
                    {isBn ? "নাম (বাংলা)" : "Name (Bengali)"}{" "}
                    <span className="text-rose-600">*</span>
                  </label>
                  <input
                    ref={nameInputRef}
                    type="text"
                    required
                    value={form.nameBn}
                    onChange={(e) => setForm({ ...form, nameBn: e.target.value })}
                    placeholder={isBn ? "মোছাঃ রহিমা খাতুন" : "Mst. Rahima Khatun"}
                    className={inputBase}
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-0.5">
                    {isBn ? "নাম (ইংরেজি)" : "Name (English)"}
                  </label>
                  <input
                    type="text"
                    value={form.nameEn}
                    onChange={(e) => setForm({ ...form, nameEn: e.target.value })}
                    placeholder="MST. RAHIMA KHATUN"
                    className={inputBase}
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-0.5">
                    {isBn ? "পিতা / স্বামীর নাম" : "Father / Husband's Name"}{" "}
                    <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={form.fatherName}
                    onChange={(e) => setForm({ ...form, fatherName: e.target.value })}
                    placeholder={isBn ? "মোঃ আব্দুল করিম" : "Md. Abdul Karim"}
                    className={inputBase}
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-0.5">
                    {isBn ? "লিঙ্গ" : "Gender"} <span className="text-rose-600">*</span>
                  </label>
                  <select
                    value={form.gender}
                    onChange={(e) => setForm({ ...form, gender: e.target.value })}
                    className={inputBase}
                  >
                    <option value="Female">{isBn ? "মহিলা" : "Female"}</option>
                    <option value="Male">{isBn ? "পুরুষ" : "Male"}</option>
                    <option value="Other">{isBn ? "অন্যান্য" : "Other"}</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-0.5">
                    {isBn ? "জন্ম তারিখ" : "Date of Birth"}{" "}
                    <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="date"
                    required
                    value={form.dateOfBirth}
                    onChange={(e) => setForm({ ...form, dateOfBirth: e.target.value })}
                    className={inputBase}
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-0.5">
                    {isBn ? "মোবাইল নম্বর" : "Mobile Number"}{" "}
                    <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={form.mobile}
                    onChange={(e) => setForm({ ...form, mobile: e.target.value })}
                    placeholder="01XXXXXXXXX"
                    className={`${inputBase} font-mono`}
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-0.5">
                    {isBn ? "এনআইডি (NID)" : "National ID (NID)"}{" "}
                    <span className="text-rose-600 text-[10px]">
                      {isBn ? "(১টি আবশ্যক)" : "(or BRN)"}
                    </span>
                  </label>
                  <input
                    type="text"
                    value={form.nid}
                    onChange={(e) => {
                      setForm({ ...form, nid: e.target.value });
                      if (e.target.value.trim()) setIdPairError(false);
                    }}
                    placeholder="10 / 13 / 17 digit NID"
                    className={`${inputBase} font-mono ${
                      idPairError ? "border-red-500 ring-1 ring-red-400 bg-red-50/40" : ""
                    }`}
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-0.5">
                    {isBn ? "জন্ম নিবন্ধন (BRN)" : "Birth Reg (BRN)"}{" "}
                    <span className="text-rose-600 text-[10px]">
                      {isBn ? "(১টি আবশ্যক)" : "(or NID)"}
                    </span>
                  </label>
                  <input
                    type="text"
                    value={form.brn}
                    onChange={(e) => {
                      setForm({ ...form, brn: e.target.value });
                      if (e.target.value.trim()) setIdPairError(false);
                    }}
                    placeholder="17 digit BRN"
                    className={`${inputBase} font-mono ${
                      idPairError ? "border-red-500 ring-1 ring-red-400 bg-red-50/40" : ""
                    }`}
                  />
                </div>
              </div>
            </div>

            {/* Section 2: Address */}
            <div className="space-y-2">
              <div className="flex items-center gap-1.5 pb-1 border-b border-slate-100">
                <MapPin className={`w-3.5 h-3.5 ${theme.sectionIcon}`} />
                <h3 className="text-xs font-extrabold text-slate-900">
                  {isBn ? "২. স্থায়ী ঠিকানা" : "2. Permanent Address"}
                </h3>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-0.5">
                    {isBn ? "জেলা" : "District"}
                  </label>
                  <input
                    type="text"
                    value={form.district}
                    readOnly
                    className="w-full px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-0.5">
                    {isBn ? "উপজেলা" : "Upazila"} <span className="text-rose-600">*</span>
                  </label>
                  <select
                    required
                    value={form.upazilaName}
                    disabled={Boolean(currentUser.upazilaName)}
                    onChange={(e) =>
                      setForm({ ...form, upazilaName: e.target.value, unionName: "" })
                    }
                    className={`${inputBase} disabled:bg-slate-50 disabled:text-slate-600`}
                  >
                    {NETROKONA_UPAZILAS.map((u) => (
                      <option key={u.nameEn} value={u.nameBn}>
                        {u.nameBn}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-0.5">
                    {isBn ? "ইউনিয়ন / পৌরসভা" : "Union / Pourashava"}{" "}
                    <span className="text-rose-600">*</span>
                  </label>
                  {isUnionViewer && currentUser.unionName ? (
                    <input
                      type="text"
                      value={form.unionName}
                      readOnly
                      className="w-full px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600"
                    />
                  ) : unionOptions.length > 0 ? (
                    <select
                      required
                      value={form.unionName}
                      onChange={(e) => setForm({ ...form, unionName: e.target.value })}
                      className={inputBase}
                    >
                      <option value="">
                        {isBn ? "-- ইউনিয়ন নির্বাচন করুন --" : "-- Select Union --"}
                      </option>
                      {unionOptions.map((un) => (
                        <option key={un} value={un}>
                          {un}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      type="text"
                      required
                      value={form.unionName}
                      onChange={(e) => setForm({ ...form, unionName: e.target.value })}
                      placeholder={isBn ? "ইউনিয়নের নাম লিখুন" : "Enter union name"}
                      className={inputBase}
                    />
                  )}
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-0.5">
                    {isBn ? "ওয়ার্ড নং" : "Ward No"} <span className="text-rose-600">*</span>
                  </label>
                  <select
                    required
                    value={form.wardNo}
                    onChange={(e) => setForm({ ...form, wardNo: e.target.value })}
                    className={inputBase}
                  >
                    <option value="">{isBn ? "-- ওয়ার্ড --" : "-- Ward --"}</option>
                    {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((w) => (
                      <option key={w} value={`Ward ${w}`}>
                        {isBn ? `ওয়ার্ড নং ${formatNumber(Number(w), "bn")}` : `Ward ${w}`}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            {/* Section 3: Department & Scheme */}
            <div className="space-y-2">
              <div className="flex items-center gap-1.5 pb-1 border-b border-slate-100">
                <Building2 className={`w-3.5 h-3.5 ${theme.sectionIcon}`} />
                <h3 className="text-xs font-extrabold text-slate-900">
                  {isWaitlist
                    ? isBn
                      ? "৩. কাঙ্ক্ষিত দপ্তর, কর্মসূচি ও অগ্রাধিকার নোট"
                      : "3. Desired Department, Program & Priority Note"
                    : isBn
                    ? "৩. দপ্তর ও ভাতা কর্মসূচি সংক্রান্ত তথ্য"
                    : "3. Department & Allowance Program Details"}
                </h3>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-0.5">
                    {isBn ? "সংশ্লিষ্ট দপ্তর" : "Department"}
                  </label>
                  {isDeptOfficer ? (
                    <div className="w-full px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-xs font-bold text-slate-700 flex items-center gap-1.5">
                      <Lock className="w-3 h-3 text-slate-400 shrink-0" />
                      <span className="truncate">
                        {getDepartmentName(
                          {
                            name: currentUser.departmentName,
                            nameBn: currentUser.departmentNameBn,
                            nameEn: currentUser.departmentNameEn,
                          },
                          language
                        )}
                      </span>
                    </div>
                  ) : (
                    <select
                      value={form.departmentId}
                      onChange={(e) =>
                        setForm({ ...form, departmentId: e.target.value, schemeId: "" })
                      }
                      disabled={loadingDepts}
                      className={inputBase}
                    >
                      <option value="">
                        {isBn ? "-- সকল দপ্তর --" : "-- All Departments --"}
                      </option>
                      {departments.map((d) => (
                        <option key={d.id} value={d.id}>
                          {getDepartmentName(d, language)}
                        </option>
                      ))}
                    </select>
                  )}
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-0.5">
                    {isBn ? "ভাতা / সহায়তা কর্মসূচি" : "Allowance Scheme"}{" "}
                    {isWaitlist && <span className="text-rose-600">*</span>}
                  </label>
                  <select
                    required={isWaitlist}
                    value={form.schemeId}
                    onChange={(e) => setForm({ ...form, schemeId: e.target.value })}
                    disabled={loadingDepts}
                    className={inputBase}
                  >
                    <option value="">
                      {isBn ? "-- কর্মসূচি নির্বাচন করুন --" : "-- Select Program --"}
                    </option>
                    {availableSchemes.map((s) => (
                      <option key={s.id} value={s.id}>
                        {getSchemeName(s, language)}
                        {s.deptName ? ` (${s.deptName})` : ""}
                      </option>
                    ))}
                  </select>
                </div>

                {isWaitlist ? (
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-bold text-slate-700 mb-0.5">
                      {isBn
                        ? "অগ্রাধিকার নোট / সুপারিশের কারণ"
                        : "Priority Note / Reason"}
                    </label>
                    <input
                      type="text"
                      value={form.priorityNote}
                      onChange={(e) => setForm({ ...form, priorityNote: e.target.value })}
                      placeholder={
                        isBn
                          ? "যেমন: অতিদরিদ্র, বিধবা, প্রতিবন্ধী, ভূমিহীন..."
                          : "e.g., Extremely poor, Widow, Disabled..."
                      }
                      className={inputBase}
                    />
                  </div>
                ) : (
                  <>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-0.5">
                        {isBn ? "ভাতা কার্ড নম্বর (ঐচ্ছিক)" : "Card No (Optional)"}
                      </label>
                      <input
                        type="text"
                        value={form.cardNumber}
                        onChange={(e) => setForm({ ...form, cardNumber: e.target.value })}
                        placeholder={isBn ? "ফাঁকা রাখলে অটো তৈরি হবে" : "Auto-generated if blank"}
                        className={`${inputBase} font-mono`}
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-0.5">
                        {isBn ? "ভাতা শুরুর তারিখ" : "Start Date"}
                      </label>
                      <input
                        type="date"
                        value={form.startDate}
                        onChange={(e) => setForm({ ...form, startDate: e.target.value })}
                        className={inputBase}
                      />
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Compact Footer Action Bar */}
          <div
            className={`px-4 py-3 border-t flex flex-wrap items-center justify-between gap-2 ${theme.footerBg}`}
          >
            <button
              type="button"
              onClick={() => resetFormForNext(false)}
              disabled={submitting}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 text-xs font-bold cursor-pointer disabled:opacity-50"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{isBn ? "ফরম পরিষ্কার" : "Clear"}</span>
            </button>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={submitting}
                onClick={(e) => handleSubmit(e, "RETURN")}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-slate-800 text-xs font-extrabold cursor-pointer disabled:opacity-50"
              >
                {submitting && submitAction === "RETURN" ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Save className="w-3.5 h-3.5 text-slate-600" />
                )}
                <span>{isBn ? "সংরক্ষণ ও তালিকায় ফিরুন" : "Save & Return"}</span>
              </button>

              <button
                type="submit"
                disabled={submitting}
                className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-extrabold shadow-sm cursor-pointer disabled:opacity-50 transition-all ${theme.primaryBtn}`}
              >
                {submitting && submitAction === "CONTINUE" ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Plus className="w-3.5 h-3.5" />
                )}
                <span>
                  {isBn ? "সংরক্ষণ ও আরেকটি এন্ট্রি করুন" : "Save & Add Another"}
                </span>
              </button>
            </div>
          </div>
        </form>

        {/* Session Saved Entries Log */}
        {sessionEntries.length > 0 && (
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-xs font-extrabold text-slate-800 flex items-center gap-1.5">
                <CheckCircle2 className={`w-4 h-4 ${theme.sectionIcon}`} />
                <span>
                  {isBn
                    ? `এই সেশনে সংরক্ষিত এন্ট্রিসমূহ (${formatNumber(sessionEntries.length, "bn")} জন)`
                    : `Entries Saved in This Session (${sessionEntries.length})`}
                </span>
              </h3>
              <Link
                href={backHref}
                className={`text-xs font-bold hover:underline ${theme.linkAccent}`}
              >
                {isBn ? "সম্পূর্ণ তালিকা দেখুন →" : "View Full List →"}
              </Link>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50/70 text-slate-600 font-bold border-b border-slate-200">
                  <tr>
                    <th className="py-2 px-3">#</th>
                    <th className="py-2 px-3">{isBn ? "নাম" : "Name"}</th>
                    <th className="py-2 px-3">{isBn ? "এনআইডি / জন্ম নিবন্ধন" : "NID / BRN"}</th>
                    <th className="py-2 px-3">{isBn ? "ইউনিয়ন ও ওয়ার্ড" : "Union & Ward"}</th>
                    <th className="py-2 px-3">{isBn ? "কর্মসূচি" : "Scheme"}</th>
                    <th className="py-2 px-3">{isBn ? "অবস্থা" : "Status"}</th>
                    <th className="py-2 px-3 text-right">{isBn ? "সময়" : "Time"}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {sessionEntries.map((item, idx) => (
                    <tr key={item.id} className="hover:bg-slate-50/80">
                      <td className="py-2 px-3 font-bold text-slate-500">
                        {formatNumber(sessionEntries.length - idx, language)}
                      </td>
                      <td className="py-2 px-3 font-bold text-slate-900">{item.nameBn}</td>
                      <td className="py-2 px-3 font-mono text-slate-700">{item.nidOrBrn}</td>
                      <td className="py-2 px-3 text-slate-700">
                        {item.unionName} ({item.wardNo})
                      </td>
                      <td className="py-2 px-3 font-semibold text-slate-800">{item.schemeName}</td>
                      <td className="py-2 px-3">
                        <span
                          className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold border ${theme.statusPill}`}
                        >
                          {item.statusLabel}
                        </span>
                      </td>
                      <td className="py-2 px-3 text-right text-slate-500">{item.savedAt}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
