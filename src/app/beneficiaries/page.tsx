"use client";

import React, { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import {
  Users,
  Search,
  Filter,
  CheckCircle2,
  AlertTriangle,
  Ban,
  Phone,
  Layers,
  MapPin,
  Loader2,
  ShieldAlert,
  ShieldCheck,
  Building2,
  Eye,
  Lock,
  Download,
  Printer,
  Edit2,
  Trash2,
  X,
  FileSpreadsheet,
  Check,
  Plus,
  Calendar,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Camera,
  ScanLine,
  Sparkles,
  UploadCloud,
  Key,
  Archive,
  FolderArchive,
  RotateCcw,
  Clock,
  CreditCard,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";
import { NETROKONA_UPAZILAS } from "@/lib/netrokona";
import { BeneficiaryCardsModal } from "@/components/BeneficiaryCardsModal";
import type { AllowanceCardRecord } from "@/components/AllowanceCard";

interface Department {
  id: string;
  name: string;
}

interface SchemeOption {
  id: string;
  name: string;
  departmentId: string;
  department?: {
    id: string;
    name: string;
  };
}

interface Enrollment {
  id: string;
  schemeId: string;
  cardNumber?: string | null;
  startDate: string;
  status: string;
  isArchived?: boolean;
  archiveReason?: string | null;
  archiveNote?: string | null;
  archivedAt?: string | null;
  archivedBy?: string | null;
  scheme: {
    id: string;
    name: string;
    monthlyAmount: number;
    department: {
      id: string;
      name: string;
      nameBn?: string | null;
      nameEn?: string | null;
    };
  };
}

interface Beneficiary {
  id: string;
  fullName: string;
  nameBn?: string | null;
  nameEn?: string | null;
  fatherName?: string | null;
  guardianName: string;
  gender: string;
  dateOfBirth?: string | null;
  nid?: string | null;
  brn?: string | null;
  mobile?: string | null;
  district?: string | null;
  upazilaName?: string | null;
  unionName: string;
  wardNo: string;
  isArchived?: boolean;
  archiveReason?: string | null;
  archiveNote?: string | null;
  archivedAt?: string | null;
  archivedBy?: string | null;
  enrollments: Enrollment[];
}

export default function BeneficiariesPage() {
  const { currentUser, isSuperAdmin, isDistrictAdmin, isUpazilaAdmin, isDeptOfficer, isUnionViewer } = useAuth();
  const { language, t, formatNumber, formatCurrency, getDepartmentName, getSchemeName } = useLanguage();

  const [beneficiaries, setBeneficiaries] = useState<Beneficiary[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [schemes, setSchemes] = useState<SchemeOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [searchInput, setSearchInput] = useState("");

  // Debounce search input by 350ms to avoid querying on every keystroke
  useEffect(() => {
    const handler = setTimeout(() => {
      setSearch(searchInput.trim());
    }, 350);
    return () => clearTimeout(handler);
  }, [searchInput]);
  const [upazila, setUpazila] = useState<string>(currentUser.upazilaName || "");
  const [union, setUnion] = useState("");
  const [ward, setWard] = useState("");
  const [gender, setGender] = useState("");
  const [ageGroup, setAgeGroup] = useState("");
  const [selectedDeptId, setSelectedDeptId] = useState("");
  const [selectedSchemeId, setSelectedSchemeId] = useState("");

  // Interactive Status Filter: ALL, ACTIVE, PENDING, SUSPENDED, REJECTED, ARCHIVED
  const [statusFilter, setStatusFilter] = useState<"ALL" | "ACTIVE" | "PENDING" | "SUSPENDED" | "REJECTED" | "ARCHIVED">("ALL");
  const [statusCounts, setStatusCounts] = useState({
    all: 0,
    active: 0,
    pending: 0,
    suspended: 0,
    rejected: 0,
    archived: 0,
  });

  // Archive Modal State
  const [isArchiveOpen, setIsArchiveOpen] = useState(false);
  const [archivingBeneficiary, setArchivingBeneficiary] = useState<Beneficiary | null>(null);
  const [archiveForm, setArchiveForm] = useState({
    enrollmentId: "",
    reason: "BENEFIT_EXPIRED", // BENEFIT_EXPIRED, DECEASED, DEPT_REMOVAL, INELIGIBLE
    note: "",
  });
  const [archiveSubmitting, setArchiveSubmitting] = useState(false);
  const [archiveError, setArchiveError] = useState<string | null>(null);

  // Pagination State
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [totalRecords, setTotalRecords] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [isExporting, setIsExporting] = useState(false);

  useEffect(() => {
    if (currentUser.upazilaName) {
      setUpazila(currentUser.upazilaName);
    }
  }, [currentUser.upazilaName]);

  // Smart Allowance Card Modal State (Single Front+Back & Bulk A4)
  const [cardModalMode, setCardModalMode] = useState<"SINGLE" | "BULK" | null>(null);
  const [singleModalCards, setSingleModalCards] = useState<AllowanceCardRecord[]>([]);

  const handleOpenBeneficiaryCard = (b: Beneficiary) => {
    const activeEnrs = b.enrollments.filter(
      (e) =>
        (e.status === "Active" || e.status === "ACTIVE") &&
        !e.isArchived &&
        !b.isArchived &&
        (!isDeptOfficer ||
          !currentUser.departmentId ||
          e.scheme.department.id === currentUser.departmentId)
    );
    const mapped: AllowanceCardRecord[] = activeEnrs.map((e) => ({
      enrollmentId: e.id,
      cardNumber: e.cardNumber || null,
      status: e.status,
      startDate: e.startDate,
      beneficiary: {
        id: b.id,
        fullName: b.fullName,
        nameBn: b.nameBn,
        nameEn: b.nameEn,
        fatherName: b.fatherName,
        guardianName: b.guardianName,
        gender: b.gender,
        dateOfBirth: b.dateOfBirth,
        nid: b.nid,
        brn: b.brn,
        mobile: b.mobile,
        district: b.district,
        districtName: b.district,
        upazilaName: b.upazilaName,
        unionName: b.unionName,
        wardNo: b.wardNo,
      },
      scheme: {
        id: e.scheme.id,
        name: e.scheme.name,
        nameBn: (e.scheme as any).nameBn || null,
        nameEn: (e.scheme as any).nameEn || null,
        monthlyAmount: e.scheme.monthlyAmount,
        frequency: (e.scheme as any).frequency || "Monthly",
        benefitType: (e.scheme as any).benefitType || "CASH",
        commodityNameBn: (e.scheme as any).commodityNameBn || null,
        commodityNameEn: (e.scheme as any).commodityNameEn || null,
        commodityQuantity: (e.scheme as any).commodityQuantity ?? null,
        commodityUnitBn: (e.scheme as any).commodityUnitBn || null,
        commodityUnitEn: (e.scheme as any).commodityUnitEn || null,
      },
      department: {
        id: e.scheme.department.id,
        name: e.scheme.department.name,
        nameBn: e.scheme.department.nameBn,
        nameEn: e.scheme.department.nameEn,
      },
    }));
    setSingleModalCards(mapped);
    setCardModalMode("SINGLE");
  };

  // Create Modal State
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [createForm, setCreateForm] = useState({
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
    unionName: "",
    wardNo: "",
    schemeId: "",
    cardNumber: "",
    startDate: "",
  });
  const [createSubmitting, setCreateSubmitting] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  // NID OCR Scanning State
  const [nidImagePreview, setNidImagePreview] = useState<string | null>(null);
  const [nidScanning, setNidScanning] = useState(false);
  const [nidScanStatusText, setNidScanStatusText] = useState("");
  const [nidScanSuccess, setNidScanSuccess] = useState(false);
  const [nidScanError, setNidScanError] = useState<string | null>(null);
  const [geminiApiKey, setGeminiApiKey] = useState("");
  const [showApiKeyInput, setShowApiKeyInput] = useState(false);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const savedKey = localStorage.getItem("ssnp_gemini_api_key") || "";
      if (savedKey) setGeminiApiKey(savedKey);
    }
  }, []);

  const handleApiKeyChange = (val: string) => {
    setGeminiApiKey(val);
    if (typeof window !== "undefined") {
      localStorage.setItem("ssnp_gemini_api_key", val.trim());
    }
  };

  // Client-side image compression for fast OCR upload & processing
  const compressImageForOcr = async (file: File): Promise<string> => {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        const rawDataUrl = e.target?.result as string;
        if (!rawDataUrl) {
          resolve("");
          return;
        }
        const img = new Image();
        img.onload = () => {
          const maxDim = 1280;
          let width = img.width;
          let height = img.height;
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
          if (!ctx) {
            resolve(rawDataUrl);
            return;
          }
          ctx.drawImage(img, 0, 0, width, height);
          // 82% quality produces crisp text under 250KB for fast Gemini parsing
          const compressed = canvas.toDataURL("image/jpeg", 0.82);
          resolve(compressed);
        };
        img.onerror = () => resolve(rawDataUrl);
        img.src = rawDataUrl;
      };
      reader.onerror = () => resolve("");
      reader.readAsDataURL(file);
    });
  };

  const handleScanNidImage = async (file?: File) => {
    try {
      if (!file) return;

      setNidScanning(true);
      setNidScanError(null);
      setNidScanSuccess(false);

      setNidScanStatusText(language === "bn" ? "ছবি অপটিমাইজ ও সাইজ ছোট করা হচ্ছে..." : "Optimizing image...");
      const dataUrl = await compressImageForOcr(file);
      if (!dataUrl) {
        setNidScanError(language === "bn" ? "ছবিটি লোড করা সম্ভব হয়নি।" : "Failed to load image.");
        return;
      }
      setNidImagePreview(dataUrl);

      setNidScanStatusText(language === "bn" ? "এনআইডি কার্ড স্ক্যান ও তথ্য সংগ্রহ করা হচ্ছে..." : "Extracting NID details with AI...");

      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 25000); // 25s client-side timeout

      const res = await fetch("/api/ocr/nid", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          imageBase64: dataUrl,
          mimeType: "image/jpeg",
          apiKey: geminiApiKey.trim() || undefined,
        }),
      });
      clearTimeout(timeoutId);

      const json = await res.json();
      if (json.success && json.data) {
        applyExtractedNidData(json.data);
        setNidScanSuccess(true);
      } else {
        if (json.requiresApiKey) {
          setShowApiKeyInput(true);
        }
        setNidScanError(json.message || json.error || "এনআইডি তথ্য সংগ্রহ করা সম্ভব হয়নি।");
      }
    } catch (err: any) {
      console.error(err);
      if (err.name === "AbortError") {
        setNidScanError(
          language === "bn"
            ? "স্ক্যান করার সময়সীমা অতিক্রান্ত হয়েছে (Timeout)। অনুগ্রহ করে পুনরায় চেষ্টা করুন বা ম্যানুয়ালি তথ্য লিখুন।"
            : "OCR scan timed out. Please try again or enter details manually."
        );
      } else {
        setNidScanError(language === "bn" ? "ছবি প্রসেসিং বা সংযোগে ত্রুটি হয়েছে।" : "Image processing error.");
      }
    } finally {
      setNidScanning(false);
      setNidScanStatusText("");
    }
  };

  const applyExtractedNidData = (data: {
    nameBn?: string;
    nameEn?: string;
    fatherName?: string;
    dateOfBirth?: string;
    nid?: string;
    gender?: string;
  }) => {
    setCreateForm((prev) => ({
      ...prev,
      nameBn: data.nameBn || prev.nameBn,
      nameEn: data.nameEn || prev.nameEn,
      fatherName: data.fatherName || prev.fatherName,
      dateOfBirth: data.dateOfBirth || prev.dateOfBirth,
      nid: data.nid || prev.nid,
      gender: data.gender === "Female" || data.gender === "Male" || data.gender === "Other" ? data.gender : prev.gender,
    }));
  };

  // Review Modal State (Approve / Reject Pending Application)
  const [reviewModalOpen, setReviewModalOpen] = useState(false);
  const [reviewAction, setReviewAction] = useState<"approve" | "reject">("approve");
  const [reviewTarget, setReviewTarget] = useState<{
    enrollmentId: string;
    beneficiaryName: string;
    schemeName: string;
    departmentName: string;
    nid?: string | null;
  } | null>(null);
  const [reviewNote, setReviewNote] = useState("");
  const [reviewSubmitting, setReviewSubmitting] = useState(false);
  const [reviewError, setReviewError] = useState<string | null>(null);

  const handleOpenReview = (
    enrollmentId: string,
    action: "approve" | "reject",
    beneficiary: Beneficiary,
    enrollment: Enrollment
  ) => {
    setReviewTarget({
      enrollmentId,
      beneficiaryName: beneficiary.nameBn || beneficiary.fullName,
      schemeName: getSchemeName(enrollment.scheme, language),
      departmentName: getDepartmentName(enrollment.scheme?.department, language),
      nid: beneficiary.nid,
    });
    setReviewAction(action);
    setReviewNote("");
    setReviewError(null);
    setReviewModalOpen(true);
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewTarget) return;
    try {
      setReviewSubmitting(true);
      setReviewError(null);

      const res = await fetch("/api/beneficiaries/review", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          enrollmentId: reviewTarget.enrollmentId,
          action: reviewAction,
          officerNote: reviewNote.trim(),
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        setReviewError(data.error || "আবেদন প্রক্রিয়াকরণ ব্যর্থ হয়েছে।");
        return;
      }

      setReviewModalOpen(false);
      setReviewTarget(null);
      fetchBeneficiaries(currentPage, pageSize);
    } catch (err: any) {
      console.error(err);
      setReviewError("সার্ভার সংযোগে ত্রুটি হয়েছে।");
    } finally {
      setReviewSubmitting(false);
    }
  };

  // Edit Modal State
  const [editingBeneficiary, setEditingBeneficiary] = useState<Beneficiary | null>(null);
  const [editForm, setEditForm] = useState({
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
    cardNumber: "",
    enrollmentId: "",
    startDate: "",
  });
  const [editSubmitting, setEditSubmitting] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

  const unionsForCreate = useMemo(() => {
    const matched = NETROKONA_UPAZILAS.find(
      (u) => u.nameBn === createForm.upazilaName || u.nameEn === createForm.upazilaName
    );
    return matched ? matched.unions : [];
  }, [createForm.upazilaName]);

  const unionsForEdit = useMemo(() => {
    const matched = NETROKONA_UPAZILAS.find(
      (u) => u.nameBn === editForm.upazilaName || u.nameEn === editForm.upazilaName
    );
    return matched ? matched.unions : [];
  }, [editForm.upazilaName]);

  // Contextual unions available based on selected upazila or user's assigned upazila
  const availableUnions = useMemo(() => {
    const targetUpazila = upazila || currentUser.upazilaName;
    if (!targetUpazila || targetUpazila === "all" || targetUpazila === "সমগ্র জেলা") {
      const unionSet = new Set<string>();
      NETROKONA_UPAZILAS.forEach((u) => u.unions.forEach((un) => unionSet.add(un)));
      return Array.from(unionSet).sort();
    }
    const match = NETROKONA_UPAZILAS.find(
      (u) =>
        u.nameBn === targetUpazila ||
        u.nameEn.toLowerCase() === targetUpazila.toLowerCase() ||
        u.key === targetUpazila.toLowerCase()
    );
    return match ? match.unions : [];
  }, [upazila, currentUser.upazilaName]);

  // Schemes available for selection (filtered by user's department for DEPT_OFFICER or selectedDeptId)
  const availableSchemes = useMemo(() => {
    if (isDeptOfficer && currentUser.departmentId) {
      return schemes.filter((s) => s.departmentId === currentUser.departmentId);
    }
    if (selectedDeptId) {
      return schemes.filter((s) => s.departmentId === selectedDeptId);
    }
    return schemes;
  }, [schemes, isDeptOfficer, currentUser.departmentId, selectedDeptId]);

  // Sync statusFilter from URL on initial page mount
  useEffect(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      const s = params.get("status")?.toUpperCase();
      if (s === "ACTIVE" || s === "SUSPENDED" || s === "ARCHIVED") {
        setStatusFilter(s as any);
      } else if (s === "ALL") {
        setStatusFilter("ALL");
      }
    }
  }, []);

  // Handle Interactive Status Selection without full page reload
  const handleSelectStatus = (newStatus: "ALL" | "ACTIVE" | "PENDING" | "SUSPENDED" | "REJECTED" | "ARCHIVED") => {
    setStatusFilter(newStatus);
    setCurrentPage(1);
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      if (newStatus === "ALL") {
        url.searchParams.delete("status");
      } else {
        url.searchParams.set("status", newStatus);
      }
      window.history.replaceState({}, "", url.toString());
    }
  };

  // Success Feedback
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const [todayString, setTodayString] = useState("");

  useEffect(() => {
    setTodayString(new Date().toLocaleDateString(language === "bn" ? "bn-BD" : "en-US"));
    setCreateForm((prev) => ({
      ...prev,
      startDate: prev.startDate || new Date().toISOString().split("T")[0],
    }));
  }, [language]);

  // Helper to calculate age from DOB
  const getAge = (dobString?: string | null): number | null => {
    if (!dobString) return null;
    const birth = new Date(dobString);
    if (isNaN(birth.getTime())) return null;
    const today = new Date();
    let age = today.getFullYear() - birth.getFullYear();
    const m = today.getMonth() - birth.getMonth();
    if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) {
      age--;
    }
    return age >= 0 ? age : null;
  };

  // Load departments (which already include schemes — avoids redundant /api/schemes request)
  useEffect(() => {
    fetch("/api/departments")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.success && Array.isArray(data.departments)) {
          setDepartments(data.departments);
          const flattenedSchemes = data.departments.flatMap((d: any) =>
            Array.isArray(d.schemes)
              ? d.schemes.map((s: any) => ({ ...s, department: { id: d.id, name: d.name, nameBn: d.nameBn, nameEn: d.nameEn } }))
              : []
          );
          setSchemes(flattenedSchemes);
        }
      })
      .catch(() => { });
  }, []);

  // Department lock for DEPT_OFFICER
  useEffect(() => {
    if (isDeptOfficer && currentUser.departmentId) {
      setSelectedDeptId(currentUser.departmentId);
    }
  }, [isDeptOfficer, currentUser.departmentId]);

  // Auto-lock union if union viewer
  useEffect(() => {
    if (isUnionViewer && currentUser.unionName) {
      setUnion(currentUser.unionName);
    }
  }, [currentUser, isUnionViewer]);

  // Fetch beneficiaries when pagination or filters change without double-fetching
  const isFirstRender = React.useRef(true);
  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      fetchBeneficiaries(currentPage, pageSize);
      return;
    }
    if (currentPage !== 1) {
      setCurrentPage(1);
    } else {
      fetchBeneficiaries(1, pageSize);
    }
  }, [search, upazila, union, ward, gender, ageGroup, selectedDeptId, selectedSchemeId, statusFilter, pageSize]);

  useEffect(() => {
    if (!isFirstRender.current) {
      fetchBeneficiaries(currentPage, pageSize);
    }
  }, [currentPage]);

  const fetchBeneficiaries = async (pageToFetch = currentPage, limitToFetch = pageSize) => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      params.set("page", pageToFetch.toString());
      params.set("limit", limitToFetch.toString());
      if (search) params.set("search", search);
      if (upazila && upazila !== "all" && upazila !== "সমগ্র জেলা") params.set("upazila", upazila);
      if (union) params.set("union", union);
      if (ward) params.set("ward", ward);
      if (gender) params.set("gender", gender);
      if (ageGroup) params.set("ageGroup", ageGroup);
      if (selectedDeptId) params.set("departmentId", selectedDeptId);
      if (selectedSchemeId) params.set("schemeId", selectedSchemeId);
      if (statusFilter && statusFilter !== "ALL") params.set("statusFilter", statusFilter);

      const res = await fetch(`/api/beneficiaries?${params.toString()}`);
      const data = await res.json();
      if (data?.success && data?.beneficiaries) {
        setBeneficiaries(data.beneficiaries);
        if (data.statusCounts) {
          setStatusCounts(data.statusCounts);
        }
        if (data.pagination) {
          setTotalRecords(data.pagination.total);
          setTotalPages(data.pagination.totalPages);
          setCurrentPage(data.pagination.page);
        } else {
          const total = data.total ?? data.beneficiaries.length;
          setTotalRecords(total);
          setTotalPages(Math.max(1, Math.ceil(total / limitToFetch)));
        }
      }
    } catch (err) {
      console.error("Fetch beneficiaries error:", err);
    } finally {
      setLoading(false);
    }
  };

  const getPageNumbers = () => {
    if (totalPages <= 7) {
      return Array.from({ length: totalPages }, (_, i) => i + 1);
    }
    const pages: (number | string)[] = [];
    if (currentPage <= 3) {
      pages.push(1, 2, 3, 4, "...", totalPages);
    } else if (currentPage >= totalPages - 2) {
      pages.push(1, "...", totalPages - 3, totalPages - 2, totalPages - 1, totalPages);
    } else {
      pages.push(1, "...", currentPage - 1, currentPage, currentPage + 1, "...", totalPages);
    }
    return pages;
  };

  // Scoped beneficiaries: Officers only see beneficiaries with enrollments under their department
  const scopedBeneficiaries = useMemo(() => {
    if (!beneficiaries) return [];
    if (isDeptOfficer && currentUser.departmentId) {
      return beneficiaries.filter((b) =>
        b.enrollments.some(
          (e) =>
            e.scheme.department.id === currentUser.departmentId ||
            (currentUser.departmentName &&
              e.scheme.department.name
                .toLowerCase()
                .includes(currentUser.departmentName.toLowerCase()))
        )
      );
    }
    return beneficiaries;
  }, [beneficiaries, isDeptOfficer, currentUser]);

  // Export to Excel (.xlsx)
  const handleExportExcel = async () => {
    if (!scopedBeneficiaries.length && totalRecords === 0) return;

    try {
      setIsExporting(true);
      let listToExport = scopedBeneficiaries;

      // If there are more records than currently loaded on this page, fetch all matching
      if (totalRecords > beneficiaries.length) {
        const params = new URLSearchParams();
        params.set("all", "true");
        if (search) params.set("search", search);
        if (upazila && upazila !== "all" && upazila !== "সমগ্র জেলা") params.set("upazila", upazila);
        if (union) params.set("union", union);
        if (ward) params.set("ward", ward);
        if (gender) params.set("gender", gender);
        if (ageGroup) params.set("ageGroup", ageGroup);
        if (selectedDeptId) params.set("departmentId", selectedDeptId);
        if (selectedSchemeId) params.set("schemeId", selectedSchemeId);
        if (statusFilter && statusFilter !== "ALL") params.set("statusFilter", statusFilter);

        const res = await fetch(`/api/beneficiaries?${params.toString()}`);
        const data = await res.json();
        if (data?.success && Array.isArray(data.beneficiaries)) {
          listToExport = data.beneficiaries;
          if (isDeptOfficer && currentUser.departmentId) {
            listToExport = listToExport.filter((b: Beneficiary) =>
              b.enrollments.some(
                (e) =>
                  e.scheme.department.id === currentUser.departmentId ||
                  (currentUser.departmentName &&
                    e.scheme.department.name
                      .toLowerCase()
                      .includes(currentUser.departmentName.toLowerCase()))
              )
            );
          }
        }
      }

      if (!listToExport.length) return;

      const isBn = language === "bn";
      const exportRows = listToExport.map((b, idx) => {
        const activeEnrollments = b.enrollments.filter(
          (e) => e.status === "Active" || e.status === "Flagged"
        );
        const schemesList = activeEnrollments
          .map((e) => `${getSchemeName(e.scheme, language)} (${getDepartmentName(e.scheme.department, language)})`)
          .join("; ");
        const totalAmount = activeEnrollments.reduce(
          (sum, e) => sum + e.scheme.monthlyAmount,
          0
        );

        const ageVal = getAge(b.dateOfBirth);
        const dobFormatted = b.dateOfBirth ? new Date(b.dateOfBirth).toISOString().split("T")[0] : "";

        return isBn
          ? {
            "ক্রমিক নং": idx + 1,
            "উপকারভোগীর নাম (বাংলা)": b.nameBn || b.fullName,
            "উপকারভোগীর নাম (ইংরেজি)": b.nameEn || "",
            "পিতার নাম": b.fatherName || b.guardianName,
            "জন্ম তারিখ": dobFormatted || "প্রযোজ্য নয়",
            "বয়স": ageVal !== null ? `${ageVal} বছর` : "অজ্ঞাত",
            "লিঙ্গ": b.gender === "Female" ? "মহিলা" : b.gender === "Male" ? "পুরুষ" : "অন্যান্য",
            "জাতীয় পরিচয়পত্র (NID)": b.nid || "প্রযোজ্য নয়",
            "জন্ম নিবন্ধন (BRN)": b.brn || "প্রযোজ্য নয়",
            "মোবাইল নম্বর": b.mobile || "প্রযোজ্য নয়",
            "জেলা": b.district || "নেত্রকোণা",
            "উপজেলা": b.upazilaName || "নেত্রকোণা সদর",
            "ইউনিয়ন": b.unionName,
            "ওয়ার্ড": b.wardNo,
            "নিবন্ধিত কর্মসূচি": schemesList,
            "মোট মাসিক ভাতা (টাকা)": totalAmount,
            "স্ট্যাটাস": activeEnrollments.length > 1 ? "ডুপ্লিকেট / একাধিক ভাতা" : "একক ভাতা",
          }
          : {
            "SL No": idx + 1,
            "Beneficiary Name (Bengali)": b.nameBn || b.fullName,
            "Beneficiary Name (English)": b.nameEn || "",
            "Father's Name": b.fatherName || b.guardianName,
            "Date of Birth": dobFormatted || "N/A",
            "Age": ageVal !== null ? `${ageVal} yrs` : "N/A",
            "Gender": b.gender,
            "National ID (NID)": b.nid || "N/A",
            "Birth Certificate (BRN)": b.brn || "N/A",
            "Mobile Number": b.mobile || "N/A",
            "District": b.district || "Netrokona",
            "Upazila": b.upazilaName || "Netrokona Sadar",
            "Union": b.unionName,
            "Ward": b.wardNo,
            "Enrolled Programs": schemesList,
            "Total Monthly Amount (BDT)": totalAmount,
            "Status": activeEnrollments.length > 1 ? "Multiple Allowances (Duplicate)" : "Single Active",
          };
      });

      const XLSX = await import("xlsx");
      const worksheet = XLSX.utils.json_to_sheet(exportRows);
      const workbook = XLSX.utils.book_new();
      const sheetName = isBn ? "উপকারভোগী_রেজিস্ট্রি" : "Beneficiary_Registry";
      XLSX.utils.book_append_sheet(workbook, worksheet, sheetName);

      const activeDeptObj = departments.find((d) => d.id === selectedDeptId);
      const activeDept = getDepartmentName(activeDeptObj, language) || "All_Depts";
      const cleanDeptName = activeDept.replace(/\s+/g, "_");
      const today = new Date().toISOString().split("T")[0];

      XLSX.writeFile(
        workbook,
        isBn
          ? `উপকারভোগী_তালিকা_${cleanDeptName}_${today}.xlsx`
          : `Beneficiaries_List_${cleanDeptName}_${today}.xlsx`
      );
    } catch (e) {
      console.error("Export error:", e);
    } finally {
      setIsExporting(false);
    }
  };

  // Trigger Print / PDF
  const handlePrint = () => {
    window.print();
  };

  // Open Edit Modal
  const handleOpenEdit = (b: Beneficiary) => {
    // Find relevant enrollment for this officer or first enrollment
    const relevantEnrollment = isDeptOfficer && currentUser.departmentId
      ? b.enrollments.find((e) => e.scheme.department.id === currentUser.departmentId) || b.enrollments[0]
      : b.enrollments[0];

    const dobFormatted = b.dateOfBirth
      ? new Date(b.dateOfBirth).toISOString().split("T")[0]
      : "";

    const startDateFormatted = relevantEnrollment?.startDate
      ? new Date(relevantEnrollment.startDate).toISOString().split("T")[0]
      : "";

    setEditForm({
      nameBn: b.nameBn || b.fullName || "",
      nameEn: b.nameEn || "",
      fatherName: b.fatherName || b.guardianName || "",
      gender: b.gender || "Female",
      dateOfBirth: dobFormatted,
      nid: b.nid || "",
      brn: b.brn || "",
      mobile: b.mobile || "",
      district: b.district || "নেত্রকোণা",
      upazilaName: b.upazilaName || currentUser.upazilaName || "নেত্রকোণা সদর",
      unionName: b.unionName || "",
      wardNo: b.wardNo || "",
      cardNumber: relevantEnrollment?.cardNumber || "",
      enrollmentId: relevantEnrollment?.id || "",
      startDate: startDateFormatted,
    });
    setEditError(null);
    setEditingBeneficiary(b);
  };

  // Save Edit
  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingBeneficiary) return;

    try {
      setEditSubmitting(true);
      setEditError(null);

      const res = await fetch("/api/beneficiaries", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: editingBeneficiary.id,
          nameBn: editForm.nameBn.trim(),
          nameEn: editForm.nameEn.trim() || null,
          fatherName: editForm.fatherName.trim(),
          gender: editForm.gender,
          dateOfBirth: editForm.dateOfBirth ? editForm.dateOfBirth : null,
          nid: editForm.nid.trim() || null,
          brn: editForm.brn.trim() || null,
          mobile: editForm.mobile.trim() || null,
          district: editForm.district.trim() || "নেত্রকোণা",
          upazilaName: editForm.upazilaName.trim() || "নেত্রকোণা সদর",
          unionName: editForm.unionName.trim(),
          wardNo: editForm.wardNo.trim(),
          enrollmentId: editForm.enrollmentId || undefined,
          cardNumber: editForm.cardNumber.trim() || null,
          startDate: editForm.startDate || undefined,
        }),
      });

      const data = await res.json();
      if (data.success) {
        setSuccessMessage(
          language === "bn"
            ? `উপকারভোগী "${editForm.nameBn || editForm.nameEn}" এর তথ্য সফলভাবে আপডেট করা হয়েছে।`
            : `Beneficiary "${editForm.nameBn || editForm.nameEn}" updated successfully.`
        );
        setTimeout(() => setSuccessMessage(null), 5000);
        setEditingBeneficiary(null);
        fetchBeneficiaries();
      } else {
        setEditError(data.error || "Update failed.");
      }
    } catch (err) {
      console.error(err);
      setEditError("An unexpected error occurred while updating.");
    } finally {
      setEditSubmitting(false);
    }
  };

  // Open Create Modal
  const handleOpenCreate = () => {
    const deptSchemes = isDeptOfficer && currentUser.departmentId
      ? schemes.filter((s) => s.departmentId === currentUser.departmentId)
      : schemes;

    setCreateForm({
      departmentId: isDeptOfficer && currentUser.departmentId ? currentUser.departmentId : "",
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
      unionName: isUnionViewer && currentUser.unionName ? currentUser.unionName : "",
      wardNo: "",
      schemeId: isUnionViewer ? "" : (deptSchemes[0]?.id || schemes[0]?.id || ""),
      cardNumber: "",
      startDate: new Date().toISOString().split("T")[0],
    });
    setNidImagePreview(null);
    setNidScanning(false);
    setNidScanSuccess(false);
    setNidScanError(null);
    setCreateError(null);
    setIsCreateOpen(true);
  };

  // Save Create
  const handleSaveCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setCreateSubmitting(true);
      setCreateError(null);

      const res = await fetch("/api/beneficiaries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nameBn: createForm.nameBn.trim(),
          nameEn: createForm.nameEn.trim() || null,
          fatherName: createForm.fatherName.trim(),
          gender: createForm.gender,
          dateOfBirth: createForm.dateOfBirth ? createForm.dateOfBirth : null,
          nid: createForm.nid.trim() || null,
          brn: createForm.brn.trim() || null,
          mobile: createForm.mobile.trim() || null,
          district: createForm.district.trim() || "নেত্রকোণা",
          upazilaName: createForm.upazilaName.trim() || "নেত্রকোণা সদর",
          unionName: createForm.unionName.trim(),
          wardNo: createForm.wardNo.trim(),
          schemeId: createForm.schemeId || null,
          cardNumber: createForm.cardNumber.trim() || null,
          startDate: createForm.startDate || new Date().toISOString().split("T")[0],
        }),
      });

      const data = await res.json();
      if (data.success) {
        setSuccessMessage(
          data.isPending
            ? (language === "bn"
              ? `নতুন সুবিধাভোগী আবেদন (${createForm.nameBn}) সফলভাবে দাখিল হয়েছে। এটি সংশ্লিষ্ট দপ্তরের অনুমোদনের জন্য অপেক্ষমান তালিকায় রয়েছে।`
              : `Application for "${createForm.nameBn}" submitted successfully and is pending officer review.`)
            : (language === "bn"
              ? `নতুন সুবিধাভোগী "${createForm.nameBn}" সফলভাবে অন্তর্ভুক্ত করা হয়েছে।`
              : `Beneficiary "${createForm.nameBn}" registered successfully.`)
        );
        setTimeout(() => setSuccessMessage(null), 6000);
        setIsCreateOpen(false);
        fetchBeneficiaries(1, pageSize);
      } else {
        setCreateError(data.error || "Failed to create beneficiary.");
      }
    } catch (err) {
      console.error(err);
      setCreateError("An unexpected error occurred while saving.");
    } finally {
      setCreateSubmitting(false);
    }
  };

  // Open Archive Modal
  const handleOpenArchive = (b: Beneficiary, defaultEnrollmentId?: string) => {
    const relevantEnrollment = isDeptOfficer && currentUser.departmentId
      ? b.enrollments.find((e) => e.scheme.department.id === currentUser.departmentId) || b.enrollments[0]
      : b.enrollments[0];

    setArchivingBeneficiary(b);
    setArchiveForm({
      enrollmentId: defaultEnrollmentId || (isDeptOfficer ? relevantEnrollment?.id || "" : ""),
      reason: "BENEFIT_EXPIRED",
      note: "",
    });
    setArchiveError(null);
    setIsArchiveOpen(true);
  };

  // Confirm Archive
  const handleConfirmArchive = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!archivingBeneficiary) return;
    if (!archiveForm.note.trim()) {
      setArchiveError("অনুগ্রহ করে একটি দাপ্তরিক নোট বা কারণ উল্লেখ করুন।");
      return;
    }

    try {
      setArchiveSubmitting(true);
      setArchiveError(null);

      const res = await fetch("/api/beneficiaries/archive", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          beneficiaryId: archivingBeneficiary.id,
          enrollmentId: archiveForm.enrollmentId || undefined,
          reason: archiveForm.reason,
          note: archiveForm.note.trim(),
          userEmail: currentUser.email,
          userName: currentUser.name,
          userRole: currentUser.role,
        }),
      });

      const data = await res.json();
      if (data.success) {
        setSuccessMessage(
          language === "bn"
            ? `সুবিধাভোগী "${archivingBeneficiary.nameBn || archivingBeneficiary.fullName}" এর তথ্য সফলভাবে আর্কাইভ করা হয়েছে।`
            : `Beneficiary "${archivingBeneficiary.nameBn || archivingBeneficiary.fullName}" has been archived.`
        );
        setTimeout(() => setSuccessMessage(null), 5000);
        setIsArchiveOpen(false);
        fetchBeneficiaries(currentPage, pageSize);
      } else {
        setArchiveError(data.error || "আর্কাইভ করতে ব্যর্থ হয়েছে।");
      }
    } catch (err: any) {
      console.error(err);
      setArchiveError("আর্কাইভ করার সময় অপ্রত্যাশিত ত্রুটি ঘটেছে।");
    } finally {
      setArchiveSubmitting(false);
    }
  };

  // Restore from Archive
  const handleRestoreFromArchive = async (beneficiaryId: string, enrollmentId?: string) => {
    if (!confirm(language === "bn" ? "আপনি কি নিশ্চিতভাবে এই সুবিধাভোগীকে আর্কাইভ থেকে সক্রিয় তালিকায় ফিরিয়ে আনতে চান?" : "Are you sure you want to restore this beneficiary from archive?")) {
      return;
    }

    try {
      const params = new URLSearchParams();
      if (beneficiaryId) params.set("beneficiaryId", beneficiaryId);
      if (enrollmentId) params.set("enrollmentId", enrollmentId);

      const res = await fetch(`/api/beneficiaries/archive?${params.toString()}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (data.success) {
        setSuccessMessage(
          language === "bn"
            ? "সুবিধাভোগীকে আর্কাইভ থেকে সফলভাবে পুনরুদ্ধার করা হয়েছে।"
            : "Beneficiary restored from archive successfully."
        );
        setTimeout(() => setSuccessMessage(null), 5000);
        fetchBeneficiaries(currentPage, pageSize);
      } else {
        alert(data.error || "পুনরুদ্ধার করা যায়নি।");
      }
    } catch (err) {
      console.error(err);
      alert("পুনরুদ্ধার করার সময় ত্রুটি হয়েছে।");
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 py-8 px-4 sm:px-6 lg:px-8">
      {/* Printable Report Header (Visible ONLY during window.print()) */}
      <div className="hidden print:block mb-6 text-center border-b-2 border-slate-900 pb-4">
        <h2 className="text-xl font-bold text-slate-900 uppercase">
          {language === "bn"
            ? "গণপ্রজাতন্ত্রী বাংলাদেশ সরকার"
            : "Government of the People's Republic of Bangladesh"}
        </h2>
        <h3 className="text-base font-semibold text-slate-800">
          {language === "bn"
            ? "জেলা প্রশাসন ও উপজেলা প্রশাসন, নেত্রকোণা"
            : "District Administration & Upazila Administration, Netrokona"}
        </h3>
        <p className="text-sm font-bold text-slate-900 mt-1">
          {language === "bn"
            ? "সমন্বিত সামাজিক নিরাপত্তা ডাটাবেস - উপকারভোগীদের রেজিস্ট্রি"
            : "Integrated Social Safety Net Registry - Central Beneficiary Roster"}
        </p>
        <div className="flex justify-between items-center text-xs text-slate-700 mt-3 pt-2 border-t border-slate-300">
          <span>
            {language === "bn" ? "রিপোর্ট প্রস্তুতকারক:" : "Generated By:"}{" "}
            {currentUser.name} (
            {language === "bn" ? currentUser.roleTitleBn : currentUser.roleTitleEn})
          </span>
          <span>
            {language === "bn" ? "তারিখ:" : "Date:"} {todayString}
          </span>
          <span>
            {language === "bn" ? "মোট রেকর্ড:" : "Total Records:"}{" "}
            {formatNumber(scopedBeneficiaries.length, language)}
          </span>
        </div>
      </div>

      <div className="max-w-7xl mx-auto space-y-6">
        {/* Success Alert Banner */}
        {successMessage && (
          <div className="no-print bg-emerald-50 border border-emerald-300 text-emerald-900 px-4 py-3 rounded-2xl flex items-center justify-between shadow-xs animate-in fade-in duration-300">
            <div className="flex items-center gap-2.5">
              <Check className="w-5 h-5 text-emerald-600 shrink-0" />
              <p className="text-xs font-semibold">{successMessage}</p>
            </div>
            <button
              onClick={() => setSuccessMessage(null)}
              className="text-emerald-700 hover:text-emerald-900 p-1"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Role Scoped Banner */}
        <div className="no-print bg-white rounded-2xl p-4 sm:p-5 border border-slate-200 shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div
              className={`w-10 h-10 rounded-xl flex items-center justify-center font-bold text-sm ${isSuperAdmin
                ? "bg-purple-100 text-purple-700"
                : isDistrictAdmin
                  ? "bg-indigo-100 text-indigo-700"
                  : isUpazilaAdmin
                    ? "bg-emerald-100 text-emerald-700"
                    : isDeptOfficer
                      ? "bg-blue-100 text-blue-700"
                      : "bg-teal-100 text-teal-700"
                }`}
            >
              {isSuperAdmin ? (
                <ShieldCheck className="w-5 h-5" />
              ) : isDistrictAdmin ? (
                <ShieldCheck className="w-5 h-5" />
              ) : isUpazilaAdmin ? (
                <Building2 className="w-5 h-5" />
              ) : isDeptOfficer ? (
                <Building2 className="w-5 h-5" />
              ) : (
                <Eye className="w-5 h-5" />
              )}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  {t.common.activeRole}
                </span>
                <span
                  className={`text-xs font-extrabold px-2 py-0.5 rounded-full ${isSuperAdmin
                    ? "bg-purple-100 text-purple-800 border border-purple-200"
                    : isDistrictAdmin
                      ? "bg-indigo-100 text-indigo-800 border border-indigo-200"
                      : isUpazilaAdmin
                        ? "bg-emerald-100 text-emerald-800 border border-emerald-200"
                        : isDeptOfficer
                          ? "bg-blue-100 text-blue-800 border border-blue-200"
                          : "bg-teal-100 text-teal-800 border border-teal-200"
                    }`}
                >
                  {language === "bn" ? currentUser.roleTitleBn : currentUser.roleTitleEn} ({currentUser.name})
                </span>
              </div>
              <p className="text-xs text-slate-600 mt-0.5">
                {isSuperAdmin &&
                  (language === "bn"
                    ? "সিস্টেম এডমিন: সকল দপ্তরের সুবিধাভোগীদের কেন্দ্রীয় ডাটাবেজ প্রদর্শিত হচ্ছে।"
                    : "Viewing central master database of beneficiaries across all departments.")}
                {isDistrictAdmin &&
                  (language === "bn"
                    ? `জেলা প্রশাসন: ${currentUser.district || "নেত্রকোণা"} জেলার সকল উপজেলা ও দপ্তরের সুবিধাভোগী রেকর্ড প্রদর্শিত হচ্ছে।`
                    : `District Admin: Viewing beneficiary records across ${currentUser.district || "Netrokona"} district.`)}
                {isUpazilaAdmin &&
                  (language === "bn"
                    ? `উপজেলা প্রশাসন: ${currentUser.upazilaName || "উপজেলা"} এর সকল দপ্তরের সুবিধাভোগীদের তালিকা প্রদর্শিত হচ্ছে।`
                    : `Upazila Admin: Viewing beneficiaries residing in ${currentUser.upazilaName || "your upazila"}.`)}
                {isDeptOfficer &&
                  (language === "bn"
                    ? `আপনার দপ্তর (${getDepartmentName({ name: currentUser.departmentName, nameBn: currentUser.departmentNameBn, nameEn: currentUser.departmentNameEn }, "bn") || "দপ্তর"}) এর আওতাভুক্ত সুবিধাভোগীদের তালিকা প্রদর্শিত হচ্ছে।`
                    : `Viewing beneficiary registry enrolled under ${getDepartmentName({ name: currentUser.departmentName, nameBn: currentUser.departmentNameBn, nameEn: currentUser.departmentNameEn }, "en") || "your department"}.`)}
                {isUnionViewer &&
                  (language === "bn"
                    ? `আপনার ইউনিয়ন (${currentUser.unionName || "ইউনিয়ন"}) এর আওতাভুক্ত সুবিধাভোগীদের তালিকা প্রদর্শিত হচ্ছে।`
                    : `Viewing beneficiary registry residing in ${currentUser.unionName || "your assigned union"}.`)}
              </p>
            </div>
          </div>
        </div>

        {/* Header & Export Actions */}
        <div className="bg-white rounded-2xl p-6 shadow-xs border border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-800 mb-2">
              <Users className="w-3.5 h-3.5 text-emerald-600" />
              {isDistrictAdmin || isSuperAdmin
                ? (language === "bn" ? "জেলা সামাজিক নিরাপত্তা ডাটাবেস (নেত্রকোণা)" : "District Social Safety Net Database")
                : (language === "bn" ? `${currentUser.upazilaName || "উপজেলা"} সামাজিক নিরাপত্তা ডাটাবেস` : `${currentUser.upazilaName || "Upazila"} Social Safety Net Database`)}
            </div>
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
              {t.beneficiariesPage.title}
            </h1>
            <p className="text-sm text-slate-500 mt-1">
              {isDistrictAdmin || isSuperAdmin
                ? (language === "bn"
                  ? "নেত্রকোণা জেলার সকল উপজেলার ভাতাভোগী ও খাদ্য সহায়তা প্রাপ্ত নাগরিকদের সামগ্রিক তালিকা"
                  : "Central registry of beneficiaries across all upazilas in Netrokona district")
                : (language === "bn"
                  ? `${currentUser.upazilaName || "উপজেলা"}-এর সকল ইউনিয়নের ভাতাভোগী ও খাদ্য সহায়তা প্রাপ্ত নাগরিকদের সামগ্রিক তালিকা`
                  : `Registry of beneficiaries across all unions in ${currentUser.upazilaName || "the upazila"}`)}
            </p>
          </div>

          {/* Action Buttons: Add Beneficiary, Smart Cards A4, Excel & Print */}
          <div className="no-print flex flex-wrap items-center gap-2 shrink-0">
            <Link
              href="/beneficiaries/new"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs transition-all cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              {isUnionViewer
                ? (language === "bn" ? "নতুন সুবিধাভোগী আবেদন দাখিল" : "Submit Beneficiary Application")
                : t.beneficiariesPage.btnAddBeneficiary}
            </Link>

            <button
              onClick={() => setCardModalMode("BULK")}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-xs transition-all cursor-pointer"
              title={language === "bn" ? "সক্রিয় সুবিধাভোগীদের স্মার্ট ভাতা কার্ড ও A4 বাল্ক প্রিন্ট" : "Smart Allowance Cards & A4 Bulk Print"}
            >
              <CreditCard className="w-4 h-4" />
              {language === "bn" ? "স্মার্ট ভাতা কার্ড (A4)" : "Smart Cards (A4)"}
            </button>

            <button
              onClick={handleExportExcel}
              disabled={loading || isExporting || (scopedBeneficiaries.length === 0 && totalRecords === 0)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold shadow-xs border border-slate-300 transition-all disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
            >
              {isExporting ? (
                <Loader2 className="w-4 h-4 animate-spin text-emerald-700" />
              ) : (
                <FileSpreadsheet className="w-4 h-4 text-emerald-700" />
              )}
              {isExporting ? (language === "bn" ? "এক্সপোর্ট হচ্ছে..." : "Exporting...") : t.beneficiariesPage.exportExcel}
            </button>

            <button
              onClick={handlePrint}
              disabled={loading || scopedBeneficiaries.length === 0}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-900 text-white text-xs font-bold shadow-xs transition-all disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              {t.beneficiariesPage.printPdf}
            </button>
          </div>
        </div>

        {/* 6 Interactive Status Filter Cards */}
        <div className="no-print grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 sm:gap-3">
          {/* 1. All Beneficiaries (Blue Accent) */}
          <button
            type="button"
            onClick={() => handleSelectStatus("ALL")}
            className={`text-left p-3.5 sm:p-4 rounded-2xl border transition-all cursor-pointer relative overflow-hidden flex flex-col justify-between ${statusFilter === "ALL"
              ? "bg-blue-50 text-blue-900 border-blue-600 shadow-md ring-2 ring-blue-600 ring-offset-2"
              : "bg-white text-slate-800 border-slate-200 hover:border-blue-400 hover:bg-blue-50/40 shadow-xs"
              }`}
          >
            <div className="flex items-center justify-between">
              <span className={`text-[11px] sm:text-xs font-bold uppercase tracking-wider ${statusFilter === "ALL" ? "text-blue-900" : "text-slate-500"
                }`}>
                {language === "bn" ? "সকল সুবিধাভোগী" : "All"}
              </span>
              <div className={`w-8 h-8 rounded-xl flex items-center justify-center transition-colors ${statusFilter === "ALL" ? "bg-blue-600 text-white shadow-xs" : "bg-blue-100 text-blue-700"
                }`}>
                <Users className="w-4 h-4" />
              </div>
            </div>
            <div className="mt-2.5 flex items-baseline justify-between">
              <span className="text-xl sm:text-2xl font-black tracking-tight">
                {formatNumber(statusCounts.all, language)}
              </span>
              <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-full ${statusFilter === "ALL" ? "bg-blue-200 text-blue-900 font-bold" : "bg-slate-100 text-slate-600"
                }`}>
                {language === "bn" ? "সর্বমোট" : "Total"}
              </span>
            </div>
          </button>

          {/* 2. Active Beneficiaries (Green Accent) */}
          <button
            type="button"
            onClick={() => handleSelectStatus("ACTIVE")}
            className={`text-left p-3.5 sm:p-4 rounded-2xl border transition-all cursor-pointer relative overflow-hidden flex flex-col justify-between ${statusFilter === "ACTIVE"
              ? "bg-emerald-50 text-emerald-900 border-emerald-600 shadow-md ring-2 ring-emerald-600 ring-offset-2"
              : "bg-white text-slate-800 border-slate-200 hover:border-emerald-400 hover:bg-emerald-50/40 shadow-xs"
              }`}
          >
            <div className="flex items-center justify-between">
              <span className={`text-[11px] sm:text-xs font-bold uppercase tracking-wider ${statusFilter === "ACTIVE" ? "text-emerald-900" : "text-emerald-700"
                }`}>
                {language === "bn" ? "সক্রিয় ভাতা" : "Active"}
              </span>
              <div className={`w-8 h-8 rounded-xl flex items-center justify-center transition-colors ${statusFilter === "ACTIVE" ? "bg-emerald-600 text-white shadow-xs" : "bg-emerald-100 text-emerald-700"
                }`}>
                <CheckCircle2 className="w-4 h-4" />
              </div>
            </div>
            <div className="mt-2.5 flex items-baseline justify-between">
              <span className="text-xl sm:text-2xl font-black tracking-tight">
                {formatNumber(statusCounts.active, language)}
              </span>
              <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-full ${statusFilter === "ACTIVE" ? "bg-emerald-200 text-emerald-900 font-bold" : "bg-emerald-100 text-emerald-800"
                }`}>
                {language === "bn" ? "সক্রিয়" : "Active"}
              </span>
            </div>
          </button>

          {/* 3. Pending Applications (Amber Accent) */}
          <button
            type="button"
            onClick={() => handleSelectStatus("PENDING")}
            className={`text-left p-3.5 sm:p-4 rounded-2xl border transition-all cursor-pointer relative overflow-hidden flex flex-col justify-between ${statusFilter === "PENDING"
              ? "bg-amber-50 text-amber-950 border-amber-600 shadow-md ring-2 ring-amber-600 ring-offset-2"
              : "bg-white text-slate-800 border-slate-200 hover:border-amber-400 hover:bg-amber-50/40 shadow-xs"
              }`}
          >
            <div className="flex items-center justify-between">
              <span className={`text-[11px] sm:text-xs font-bold uppercase tracking-wider ${statusFilter === "PENDING" ? "text-amber-950 font-black" : "text-amber-800"
                }`}>
                {language === "bn" ? "অপেক্ষমান আবেদন" : "Pending"}
              </span>
              <div className={`w-8 h-8 rounded-xl flex items-center justify-center transition-colors ${statusFilter === "PENDING" ? "bg-amber-600 text-white shadow-xs" : "bg-amber-100 text-amber-800"
                }`}>
                <CalendarDays className="w-4 h-4" />
              </div>
            </div>
            <div className="mt-2.5 flex items-baseline justify-between">
              <span className="text-xl sm:text-2xl font-black tracking-tight text-amber-900">
                {formatNumber(statusCounts.pending, language)}
              </span>
              <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-full ${statusFilter === "PENDING" ? "bg-amber-200 text-amber-950 font-bold" : "bg-amber-100 text-amber-800"
                }`}>
                {language === "bn" ? "অপেক্ষমান" : "Pending"}
              </span>
            </div>
          </button>

          {/* 4. Cancelled Beneficiaries (Rose Accent) */}
          <button
            type="button"
            onClick={() => handleSelectStatus("SUSPENDED")}
            className={`text-left p-3.5 sm:p-4 rounded-2xl border transition-all cursor-pointer relative overflow-hidden flex flex-col justify-between ${statusFilter === "SUSPENDED"
              ? "bg-rose-50 text-rose-900 border-rose-600 shadow-md ring-2 ring-rose-600 ring-offset-2"
              : "bg-white text-slate-800 border-slate-200 hover:border-rose-400 hover:bg-rose-50/40 shadow-xs"
              }`}
          >
            <div className="flex items-center justify-between">
              <span className={`text-[11px] sm:text-xs font-bold uppercase tracking-wider ${statusFilter === "SUSPENDED" ? "text-rose-900" : "text-rose-700"
                }`}>
                {language === "bn" ? "বাতিলকৃত ভাতা" : "Suspended"}
              </span>
              <div className={`w-8 h-8 rounded-xl flex items-center justify-center transition-colors ${statusFilter === "SUSPENDED" ? "bg-rose-600 text-white shadow-xs" : "bg-rose-100 text-rose-700"
                }`}>
                <Ban className="w-4 h-4" />
              </div>
            </div>
            <div className="mt-2.5 flex items-baseline justify-between">
              <span className="text-xl sm:text-2xl font-black tracking-tight">
                {formatNumber(statusCounts.suspended, language)}
              </span>
              <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-full ${statusFilter === "SUSPENDED" ? "bg-rose-200 text-rose-900 font-bold" : "bg-rose-100 text-rose-800"
                }`}>
                {language === "bn" ? "ইউএনও অনুমোদিত" : "Cancelled"}
              </span>
            </div>
          </button>

          {/* 5. Rejected Applications (Red Accent) */}
          <button
            type="button"
            onClick={() => handleSelectStatus("REJECTED")}
            className={`text-left p-3.5 sm:p-4 rounded-2xl border transition-all cursor-pointer relative overflow-hidden flex flex-col justify-between ${statusFilter === "REJECTED"
              ? "bg-red-50 text-red-950 border-red-600 shadow-md ring-2 ring-red-600 ring-offset-2"
              : "bg-white text-slate-800 border-slate-200 hover:border-red-400 hover:bg-red-50/40 shadow-xs"
              }`}
          >
            <div className="flex items-center justify-between">
              <span className={`text-[11px] sm:text-xs font-bold uppercase tracking-wider ${statusFilter === "REJECTED" ? "text-red-950 font-black" : "text-red-800"
                }`}>
                {language === "bn" ? "প্রত্যাখ্যাত আবেদন" : "Rejected"}
              </span>
              <div className={`w-8 h-8 rounded-xl flex items-center justify-center transition-colors ${statusFilter === "REJECTED" ? "bg-red-700 text-white shadow-xs" : "bg-red-100 text-red-800"
                }`}>
                <X className="w-4 h-4" />
              </div>
            </div>
            <div className="mt-2.5 flex items-baseline justify-between">
              <span className="text-xl sm:text-2xl font-black tracking-tight text-red-900">
                {formatNumber(statusCounts.rejected, language)}
              </span>
              <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-full ${statusFilter === "REJECTED" ? "bg-red-200 text-red-950 font-bold" : "bg-red-100 text-red-800"
                }`}>
                {language === "bn" ? "বাতিল আবেদন" : "Rejected"}
              </span>
            </div>
          </button>

          {/* 6. Archived Beneficiaries (Slate Accent) */}
          <button
            type="button"
            onClick={() => handleSelectStatus("ARCHIVED")}
            className={`text-left p-3.5 sm:p-4 rounded-2xl border transition-all cursor-pointer relative overflow-hidden flex flex-col justify-between ${statusFilter === "ARCHIVED"
              ? "bg-slate-100 text-slate-900 border-slate-600 shadow-md ring-2 ring-slate-600 ring-offset-2"
              : "bg-white text-slate-800 border-slate-200 hover:border-slate-400 hover:bg-slate-50 shadow-xs"
              }`}
          >
            <div className="flex items-center justify-between">
              <span className={`text-[11px] sm:text-xs font-bold uppercase tracking-wider ${statusFilter === "ARCHIVED" ? "text-slate-900" : "text-slate-600"
                }`}>
                {language === "bn" ? "আর্কাইভ সুবিধাভোগী" : "Archived"}
              </span>
              <div className={`w-8 h-8 rounded-xl flex items-center justify-center transition-colors ${statusFilter === "ARCHIVED" ? "bg-slate-700 text-white shadow-xs" : "bg-slate-200 text-slate-700"
                }`}>
                <FolderArchive className="w-4 h-4" />
              </div>
            </div>
            <div className="mt-2.5 flex items-baseline justify-between">
              <span className="text-xl sm:text-2xl font-black tracking-tight">
                {formatNumber(statusCounts.archived, language)}
              </span>
              <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-full ${statusFilter === "ARCHIVED" ? "bg-slate-300 text-slate-900 font-bold" : "bg-slate-200 text-slate-700"
                }`}>
                {language === "bn" ? "আর্কাইভ" : "Archived"}
              </span>
            </div>
          </button>
        </div>

        {/* Dynamic Contextual Filters */}
        <div className="no-print bg-white rounded-2xl p-4 shadow-xs border border-slate-200 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
            <div className="flex items-center gap-2">
              <Filter className="w-4 h-4 text-emerald-700" />
              <span className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                {language === "bn" ? "ফিল্টারিং এবং অনুসন্ধান" : "Filtering & Search"}
              </span>
              <span className="text-[11px] font-medium text-slate-500">
                (
                {isDistrictAdmin || isSuperAdmin
                  ? (language === "bn" ? "জেলা পর্যায় ফিল্টার" : "District Level Scope")
                  : isUpazilaAdmin
                    ? (language === "bn" ? `উপজেলা পর্যায় (${currentUser.upazilaName || "উপজেলা"})` : `Upazila Scope (${currentUser.upazilaName})`)
                    : isDeptOfficer
                      ? (language === "bn" ? `দপ্তর পর্যায় (${currentUser.departmentName || "দপ্তর"})` : `Department Scope (${currentUser.departmentName})`)
                      : (language === "bn" ? `ইউনিয়ন পর্যায় (${currentUser.unionName || "ইউনিয়ন"})` : `Union Scope (${currentUser.unionName})`)
                }
                )
              </span>
            </div>

            {/* Reset Filters button if any filter is active */}
            {(search || (upazila && (isDistrictAdmin || isSuperAdmin)) || (selectedDeptId && !isDeptOfficer) || selectedSchemeId || (union && !isUnionViewer) || ward || gender || ageGroup) && (
              <button
                type="button"
                onClick={() => {
                  setSearch("");
                  setSearchInput("");
                  if (isDistrictAdmin || isSuperAdmin) setUpazila("");
                  if (!isDeptOfficer) setSelectedDeptId("");
                  setSelectedSchemeId("");
                  if (!isUnionViewer) setUnion("");
                  setWard("");
                  setGender("");
                  setAgeGroup("");
                }}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-600 hover:text-rose-700 bg-rose-50 hover:bg-rose-100 px-2.5 py-1 rounded-lg border border-rose-200 transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                {language === "bn" ? "ফিল্টার রিসেট" : "Reset Filters"}
              </button>
            )}
          </div>

          {/* Contextual Filters: DISTRICT_ADMIN / SUPER_ADMIN */}
          {(isDistrictAdmin || isSuperAdmin) && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {/* 1. Upazila Dropdown */}
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {language === "bn" ? "উপজেলা নির্বাচন" : "Select Upazila"}
                </label>
                <select
                  value={upazila}
                  onChange={(e) => {
                    setUpazila(e.target.value);
                    setUnion("");
                  }}
                  className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs sm:text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                >
                  <option value="">{language === "bn" ? "সকল উপজেলা (নেত্রকোণা)" : "All Upazilas (Netrokona)"}</option>
                  {NETROKONA_UPAZILAS.map((upz) => (
                    <option key={upz.key} value={upz.nameBn}>
                      {upz.nameBn}
                    </option>
                  ))}
                </select>
              </div>

              {/* 2. Department Dropdown */}
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {language === "bn" ? "দপ্তর নির্বাচন" : "Select Department"}
                </label>
                <select
                  value={selectedDeptId}
                  onChange={(e) => setSelectedDeptId(e.target.value)}
                  className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs sm:text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                >
                  <option value="">{t.beneficiariesPage.allDepartments}</option>
                  {departments.map((dept) => (
                    <option key={dept.id} value={dept.id}>
                      {getDepartmentName(dept, language)}
                    </option>
                  ))}
                </select>
              </div>

              {/* 3. Union Dropdown */}
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {language === "bn" ? "ইউনিয়ন নির্বাচন" : "Select Union"}
                </label>
                <select
                  value={union}
                  onChange={(e) => setUnion(e.target.value)}
                  className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs sm:text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                >
                  <option value="">{language === "bn" ? "সকল ইউনিয়ন" : "All Unions"}</option>
                  {availableUnions.map((u) => (
                    <option key={u} value={u}>
                      {u}
                    </option>
                  ))}
                </select>
              </div>

              {/* 4. Search Box */}
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {language === "bn" ? "অনুসন্ধান (নাম / এনআইডি / মোবাইল)" : "Search (Name / NID / Mobile)"}
                </label>
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    placeholder={t.beneficiariesPage.searchPlaceholder}
                    value={searchInput}
                    onChange={(e) => setSearchInput(e.target.value)}
                    className="w-full min-h-[42px] pl-9 pr-3 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600 bg-white"
                  />
                </div>
              </div>
            </div>
          )}

          {/* Contextual Filters: UPAZILA_ADMIN */}
          {isUpazilaAdmin && !isDistrictAdmin && !isSuperAdmin && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {/* 1. Department Dropdown */}
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {language === "bn" ? "দপ্তর নির্বাচন" : "Select Department"}
                </label>
                <select
                  value={selectedDeptId}
                  onChange={(e) => setSelectedDeptId(e.target.value)}
                  className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs sm:text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                >
                  <option value="">{t.beneficiariesPage.allDepartments}</option>
                  {departments.map((dept) => (
                    <option key={dept.id} value={dept.id}>
                      {getDepartmentName(dept, language)}
                    </option>
                  ))}
                </select>
              </div>

              {/* 2. Union Dropdown */}
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {language === "bn" ? "ইউনিয়ন নির্বাচন" : "Select Union"}
                </label>
                <select
                  value={union}
                  onChange={(e) => setUnion(e.target.value)}
                  className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs sm:text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                >
                  <option value="">{language === "bn" ? "সকল ইউনিয়ন" : "All Unions"}</option>
                  {availableUnions.map((u) => (
                    <option key={u} value={u}>
                      {u}
                    </option>
                  ))}
                </select>
              </div>

              {/* 3. Search Box */}
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {language === "bn" ? "অনুসন্ধান (নাম / এনআইডি / মোবাইল)" : "Search (Name / NID / Mobile)"}
                </label>
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    placeholder={t.beneficiariesPage.searchPlaceholder}
                    value={searchInput}
                    onChange={(e) => setSearchInput(e.target.value)}
                    className="w-full min-h-[42px] pl-9 pr-3 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600 bg-white"
                  />
                </div>
              </div>
            </div>
          )}

          {/* Contextual Filters: DEPT_OFFICER (Department Dropdown is HIDDEN) */}
          {isDeptOfficer && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {/* 1. Scheme Dropdown */}
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {language === "bn" ? "কর্মসূচি নির্বাচন" : "Select Scheme"}
                </label>
                <select
                  value={selectedSchemeId}
                  onChange={(e) => setSelectedSchemeId(e.target.value)}
                  className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs sm:text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                >
                  <option value="">{language === "bn" ? "সকল কর্মসূচি" : "All Schemes"}</option>
                  {availableSchemes.map((s) => (
                    <option key={s.id} value={s.id}>
                      {getSchemeName(s, language)}
                    </option>
                  ))}
                </select>
              </div>

              {/* 2. Union Dropdown */}
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {language === "bn" ? "ইউনিয়ন নির্বাচন" : "Select Union"}
                </label>
                <select
                  value={union}
                  onChange={(e) => setUnion(e.target.value)}
                  className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs sm:text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                >
                  <option value="">{language === "bn" ? "সকল ইউনিয়ন" : "All Unions"}</option>
                  {availableUnions.map((u) => (
                    <option key={u} value={u}>
                      {u}
                    </option>
                  ))}
                </select>
              </div>

              {/* 3. Ward Dropdown */}
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {language === "bn" ? "ওয়ার্ড নির্বাচন" : "Select Ward"}
                </label>
                <select
                  value={ward}
                  onChange={(e) => setWard(e.target.value)}
                  className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs sm:text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                >
                  <option value="">{language === "bn" ? "সকল ওয়ার্ড" : "All Wards"}</option>
                  {["১", "২", "৩", "৪", "৫", "৬", "৭", "৮", "৯"].map((w, idx) => (
                    <option key={idx} value={String(idx + 1)}>
                      {language === "bn" ? `ওয়ার্ড ${w}` : `Ward ${idx + 1}`}
                    </option>
                  ))}
                </select>
              </div>

              {/* 4. Search Box */}
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {language === "bn" ? "অনুসন্ধান (নাম / এনআইডি / মোবাইল)" : "Search (Name / NID / Mobile)"}
                </label>
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    placeholder={t.beneficiariesPage.searchPlaceholder}
                    value={searchInput}
                    onChange={(e) => setSearchInput(e.target.value)}
                    className="w-full min-h-[42px] pl-9 pr-3 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600 bg-white"
                  />
                </div>
              </div>
            </div>
          )}

          {/* Contextual Filters: UNION_VIEWER */}
          {isUnionViewer && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {/* 1. Ward Dropdown */}
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {language === "bn" ? "ওয়ার্ড নির্বাচন" : "Select Ward"}
                </label>
                <select
                  value={ward}
                  onChange={(e) => setWard(e.target.value)}
                  className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs sm:text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                >
                  <option value="">{language === "bn" ? "সকল ওয়ার্ড" : "All Wards"}</option>
                  {["১", "২", "৩", "৪", "৫", "৬", "৭", "৮", "৯"].map((w, idx) => (
                    <option key={idx} value={String(idx + 1)}>
                      {language === "bn" ? `ওয়ার্ড ${w}` : `Ward ${idx + 1}`}
                    </option>
                  ))}
                </select>
              </div>

              {/* 2. Search Box */}
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {language === "bn" ? "অনুসন্ধান (নাম / এনআইডি / মোবাইল)" : "Search (Name / NID / Mobile)"}
                </label>
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    placeholder={t.beneficiariesPage.searchPlaceholder}
                    value={searchInput}
                    onChange={(e) => setSearchInput(e.target.value)}
                    className="w-full min-h-[42px] pl-9 pr-3 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600 bg-white"
                  />
                </div>
              </div>
            </div>
          )}

          {/* Secondary Demographics Filters (Gender & Age Group) */}
          <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1.5 text-xs text-slate-500 font-medium">
              <span>{language === "bn" ? "অতিরিক্ত ফিল্টার:" : "Demographics:"}</span>
            </div>

            <div className="flex items-center gap-2">
              <select
                value={gender}
                onChange={(e) => setGender(e.target.value)}
                className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs bg-slate-50 text-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-600"
              >
                <option value="">{t.beneficiariesPage.allGenders}</option>
                <option value="Female">{t.common.female}</option>
                <option value="Male">{t.common.male}</option>
                <option value="Other">{t.common.other}</option>
              </select>

              <select
                value={ageGroup}
                onChange={(e) => setAgeGroup(e.target.value)}
                className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs bg-slate-50 text-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-600"
              >
                <option value="">{t.beneficiariesPage.allAges}</option>
                <option value="0-17">{t.beneficiariesPage.ageGroupChildren}</option>
                <option value="18-35">{t.beneficiariesPage.ageGroupYouth}</option>
                <option value="36-59">{t.beneficiariesPage.ageGroupAdult}</option>
                <option value="60+">{t.beneficiariesPage.ageGroupSenior}</option>
              </select>
            </div>
          </div>
        </div>

        {/* Beneficiaries Table */}
        {loading ? (
          <div className="bg-white p-12 rounded-2xl text-center border border-slate-200">
            <Loader2 className="w-8 h-8 animate-spin text-emerald-600 mx-auto mb-2" />
            <p className="text-xs text-slate-500">{t.common.loading}</p>
          </div>
        ) : scopedBeneficiaries.length === 0 ? (
          <div className="bg-white p-12 rounded-2xl text-center border border-slate-200">
            <Users className="w-12 h-12 text-slate-400 mx-auto mb-2" />
            <h3 className="font-bold text-slate-800 text-base">{t.beneficiariesPage.noBeneficiaries}</h3>
            <p className="text-xs text-slate-500 mt-1">
              {isDeptOfficer
                ? (language === "bn" ? "আপনার দপ্তরের কোন সুবিধাভোগী পাওয়া যায়নি।" : "No beneficiaries found enrolled in your department.")
                : isUnionViewer
                  ? (language === "bn" ? "আপনার ইউনিয়নের তালিকায় কোন সুবিধাভোগী পাওয়া যায়নি।" : "No beneficiaries found within your assigned union.")
                  : (language === "bn" ? "কোনো সুবিধাভোগী রেকর্ড পাওয়া যায়নি।" : "No citizen records found matching current criteria.")}
            </p>
          </div>
        ) : (
          <div className="bg-white rounded-2xl shadow-xs border border-slate-200 overflow-hidden">
            <div className="p-4 bg-slate-50 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-slate-800">
                  {language === "bn"
                    ? `সর্বমোট নিবন্ধিত উপকারভোগী: ${formatNumber(totalRecords, language)} জন`
                    : `Total Registered: ${formatNumber(totalRecords, language)} citizens`}
                </span>
                {totalRecords > 0 && (
                  <span className="text-[11px] bg-slate-200/80 text-slate-700 font-semibold px-2 py-0.5 rounded-full">
                    {language === "bn"
                      ? `পৃষ্ঠা ${formatNumber(currentPage, language)} / ${formatNumber(totalPages, language)}`
                      : `Page ${currentPage} of ${totalPages}`}
                  </span>
                )}
              </div>

              {/* Rows per page selector */}
              <div className="flex items-center gap-2 text-xs text-slate-600">
                <span className="font-medium">{language === "bn" ? "প্রতি পৃষ্ঠায়:" : "Per page:"}</span>
                <select
                  value={pageSize}
                  onChange={(e) => {
                    const newSize = Number(e.target.value);
                    setPageSize(newSize);
                    setCurrentPage(1);
                  }}
                  className="px-2.5 py-1 bg-white border border-slate-300 rounded-lg text-xs font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                >
                  <option value={10}>{language === "bn" ? "১০ টি" : "10"}</option>
                  <option value={20}>{language === "bn" ? "২০ টি" : "20"}</option>
                  <option value={50}>{language === "bn" ? "৫০ টি" : "50"}</option>
                  <option value={100}>{language === "bn" ? "১০০ টি" : "100"}</option>
                </select>
              </div>
            </div>
            {/* Mobile & Small Tablet Responsive Card List (< md) — Zero Horizontal Scroll */}
            <div className="md:hidden divide-y divide-dotted divide-slate-300">
              {scopedBeneficiaries.map((b, rowIdx) => {
                const activeCount = b.enrollments.filter(
                  (e) => e.status === "Active" || e.status === "Flagged"
                ).length;
                const totalAllowance = b.enrollments
                  .filter((e) => e.status === "Active" || e.status === "Flagged")
                  .reduce((sum, e) => sum + e.scheme.monthlyAmount, 0);
                const serialNo = (currentPage - 1) * pageSize + rowIdx + 1;
                const hasActiveForCard =
                  !b.isArchived &&
                  b.enrollments.some(
                    (e) => (e.status === "Active" || e.status === "ACTIVE") && !e.isArchived
                  );

                return (
                  <div
                    key={b.id}
                    className="group p-4 space-y-2.5 bg-white even:bg-slate-50/50 border-l-4 border-l-transparent hover:border-l-emerald-500 hover:bg-emerald-50/70 transition-all duration-200"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-start gap-2.5 min-w-0">
                        <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-slate-100 text-slate-600 font-bold text-[11px] border border-slate-200 shrink-0 mt-0.5 group-hover:bg-emerald-600 group-hover:text-white group-hover:border-emerald-600 group-hover:scale-110 transition-all duration-200">
                          {formatNumber(serialNo, language)}
                        </span>
                        <div className="min-w-0">
                          <div className="font-bold text-slate-900 text-sm break-words group-hover:text-emerald-800 transition-colors">
                            {b.nameBn || b.fullName}
                          </div>
                          {b.nameEn && (
                            <div className="text-[11px] text-slate-500 break-words">{b.nameEn}</div>
                          )}
                          <div className="text-[11px] text-slate-600 mt-0.5">
                            {t.beneficiariesPage.fieldFatherName}: {b.fatherName || b.guardianName}
                          </div>
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="text-sm font-black text-slate-900">
                          {formatCurrency(totalAllowance, language)}
                        </div>
                        <div className="text-[10px] text-slate-500">{t.common.perMonth}</div>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-[11px] bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                      <div className="break-all">
                        <span className="text-slate-400 font-semibold">NID/BRN:</span>{" "}
                        <span className="font-mono font-bold text-slate-800">{b.nid || b.brn || "—"}</span>
                      </div>
                      <div className="break-words">
                        <span className="text-slate-400 font-semibold">{t.beneficiariesPage.colLocation}:</span>{" "}
                        <span className="font-semibold text-slate-800">
                          {b.unionName}, W-{b.wardNo}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {b.enrollments.map((enr) => (
                        <span
                          key={enr.id}
                          className="inline-flex flex-wrap items-center gap-1 px-2 py-0.5 rounded text-[11px] bg-slate-100 border border-slate-200"
                        >
                          <span className="font-semibold text-slate-800">{getSchemeName(enr.scheme, language)}</span>
                          <span className="text-emerald-700 font-bold">{formatCurrency(enr.scheme.monthlyAmount, language)}</span>
                        </span>
                      ))}
                    </div>

                    <div className="no-print flex flex-wrap items-center justify-end gap-1.5 pt-2 border-t border-slate-100">
                      {hasActiveForCard && (
                        <button
                          onClick={() => handleOpenBeneficiaryCard(b)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold shadow-xs transition-all cursor-pointer"
                        >
                          <CreditCard className="w-3.5 h-3.5" />
                          <span>{language === "bn" ? "ভাতা কার্ড" : "Card"}</span>
                        </button>
                      )}
                      {!isUnionViewer && (
                        <>
                          <button
                            onClick={() => handleOpenEdit(b)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-xs transition-all cursor-pointer"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                            <span>{t.beneficiariesPage.btnEdit}</span>
                          </button>
                          {b.isArchived ? (
                            <button
                              onClick={() => handleRestoreFromArchive(b.id)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs transition-all cursor-pointer"
                            >
                              <RotateCcw className="w-3.5 h-3.5" />
                              <span>{language === "bn" ? "পুনরুদ্ধার" : "Restore"}</span>
                            </button>
                          ) : (
                            <button
                              onClick={() => handleOpenArchive(b)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold shadow-xs transition-all cursor-pointer"
                            >
                              <FolderArchive className="w-3.5 h-3.5" />
                              <span>{language === "bn" ? "আর্কাইভ" : "Archive"}</span>
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop & Tablet Full-Width Table (md+) — Zero Horizontal Scroll */}
            <div className="hidden md:block w-full">
              <table className="w-full table-fixed text-left text-xs border-collapse">
                <thead className="bg-slate-100/90 text-slate-700 font-bold tracking-wide text-[11px] border-b-2 border-slate-200">
                  <tr>
                    <th className="py-3 px-2 text-center w-[5%]">{language === "bn" ? "ক্রমিক" : "SL"}</th>
                    <th className="py-3 px-3 w-[25%]">{t.beneficiariesPage.colCitizen}</th>
                    <th className="py-3 px-2.5 w-[15%] leading-snug">{language === "bn" ? "এনআইডি / জন্ম নিবন্ধন" : "NID / BRN"}</th>
                    <th className="py-3 px-2.5 w-[15%]">{t.beneficiariesPage.colLocation}</th>
                    <th className="py-3 px-2.5 w-[17%] leading-snug">{t.beneficiariesPage.colEnrolledPrograms}</th>
                    <th className="py-3 px-2 w-[10%] leading-snug">{t.dashboard.colTotalReceived}</th>
                    <th className="no-print py-3 px-3 text-right w-[13%] leading-snug">{language === "bn" ? "অ্যাকশন / অবস্থা" : t.beneficiariesPage.colActions}</th>
                  </tr>
                </thead>
                <tbody className="text-slate-800">
                  {scopedBeneficiaries.map((b, rowIdx) => {
                    const activeCount = b.enrollments.filter(
                      (e) => e.status === "Active" || e.status === "Flagged"
                    ).length;
                    const totalAllowance = b.enrollments
                      .filter((e) => e.status === "Active" || e.status === "Flagged")
                      .reduce((sum, e) => sum + e.scheme.monthlyAmount, 0);

                    const ageVal = getAge(b.dateOfBirth);
                    const dobStr = b.dateOfBirth
                      ? new Date(b.dateOfBirth).toISOString().split("T")[0]
                      : null;
                    const serialNo = (currentPage - 1) * pageSize + rowIdx + 1;

                    return (
                      <tr
                        key={b.id}
                        className="group border-b-2 border-dotted border-slate-300/80 last:border-b-0 border-l-4 border-l-transparent hover:border-l-emerald-500 odd:bg-white even:bg-slate-50/50 hover:bg-emerald-50/80 hover:shadow-sm transition-all duration-200 align-top"
                      >
                        <td className="py-4 px-2 text-center">
                          <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-slate-100 text-slate-600 font-bold text-[11px] border border-slate-200/80 group-hover:bg-emerald-600 group-hover:text-white group-hover:border-emerald-600 group-hover:scale-110 transition-all duration-200">
                            {formatNumber(serialNo, language)}
                          </span>
                        </td>
                        <td className="py-4 px-3">
                          <div className="font-bold text-slate-900 text-sm group-hover:text-emerald-800 transition-colors">
                            {b.nameBn || b.fullName}
                          </div>
                          {b.nameEn && (
                            <div className="text-xs font-medium text-slate-600">
                              {b.nameEn}
                            </div>
                          )}
                          <div className="text-[11px] text-slate-500 mt-1 flex flex-wrap items-center gap-1.5">
                            <span>
                              <span className="font-semibold text-slate-600">{t.beneficiariesPage.fieldFatherName}:</span>{" "}
                              {b.fatherName || b.guardianName}
                            </span>
                            <span className="text-slate-300">•</span>
                            <span className="px-1.5 py-0.5 rounded-md bg-slate-100 text-slate-700 font-medium text-[10px]">
                              {b.gender === "Female"
                                ? t.common.female
                                : b.gender === "Male"
                                  ? t.common.male
                                  : t.common.other}
                            </span>
                            {dobStr && (
                              <>
                                <span className="text-slate-300">•</span>
                                <span className="inline-flex items-center gap-1 text-[10px] text-emerald-800 bg-emerald-50 px-1.5 py-0.5 rounded-md border border-emerald-200 font-semibold">
                                  <Calendar className="w-3 h-3 text-emerald-600" />
                                  {ageVal !== null
                                    ? `${formatNumber(ageVal, language)} ${t.beneficiariesPage.yearsOld}`
                                    : ""}
                                  {" "}({dobStr})
                                </span>
                              </>
                            )}
                          </div>
                        </td>

                        <td className="py-3.5 px-4 font-mono">
                          {b.nid ? (
                            <div>
                              <span className="font-semibold text-slate-900">
                                {language === "bn" ? "এনআইডি:" : "NID:"} {b.nid}
                              </span>
                              <div className="text-[10px] text-slate-400">
                                {b.nid.length === 10
                                  ? (language === "bn" ? "স্মার্টকার্ড" : "Smart Card")
                                  : b.nid.length === 17
                                    ? (language === "bn" ? "১৭ ডিজিট এনআইডি" : "Barcode NID")
                                    : (language === "bn" ? "পুরাতন এনআইডি" : "Legacy NID")}
                              </div>
                            </div>
                          ) : b.brn ? (
                            <span className="text-blue-800 font-semibold">
                              {language === "bn" ? "জন্ম নিবন্ধন:" : "BRN:"} {b.brn}
                            </span>
                          ) : (
                            <span className="text-slate-400 italic">
                              {language === "bn" ? "পরিচয়পত্র নেই" : "No National ID"}
                            </span>
                          )}
                        </td>

                        <td className="py-3.5 px-4">
                          <div className="font-semibold text-slate-900">
                            {b.upazilaName || "নেত্রকোণা সদর"}, {b.unionName}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {language === "bn" ? `ওয়ার্ড ${formatNumber(b.wardNo, language)}` : `Ward ${b.wardNo}`} • {b.district || "নেত্রকোণা"}
                          </div>
                          {b.mobile && (
                            <div className="text-[11px] font-mono text-slate-600 flex items-center gap-1 mt-0.5">
                              <Phone className="w-3 h-3 text-slate-400" />
                              {b.mobile}
                            </div>
                          )}
                        </td>

                        <td className="py-3.5 px-2.5 space-y-1 break-words">
                          {b.enrollments.map((enr) => {
                            const isEnrArchived = enr.isArchived || b.isArchived || enr.status === "Archived";
                            const noteText = enr.archiveNote || (b.isArchived ? b.archiveNote : null);
                            const reasonText = enr.archiveReason || (b.isArchived ? b.archiveReason : null);

                            return (
                              <div key={enr.id} className="mb-1.5 last:mb-0">
                                <div
                                  className={`inline-flex flex-wrap items-center gap-1 px-2 py-0.5 rounded text-[11px] border max-w-full ${isEnrArchived
                                    ? "bg-purple-50 border-purple-200"
                                    : "bg-slate-100 border-slate-200"
                                    }`}
                                >
                                  <span className="font-medium text-slate-800">
                                    {getSchemeName(enr.scheme, language)}
                                  </span>
                                  <span className="text-emerald-700 font-bold">
                                    {formatCurrency(enr.scheme.monthlyAmount, language)}
                                  </span>
                                  {enr.cardNumber && (
                                    <span className="text-[10px] text-slate-500 font-mono">
                                      #{enr.cardNumber}
                                    </span>
                                  )}
                                  <span
                                    className={`text-[9px] px-1 rounded uppercase font-bold ${enr.status === "PENDING"
                                      ? "bg-amber-100 text-amber-900 border border-amber-300"
                                      : enr.status === "REJECTED"
                                        ? "bg-red-100 text-red-900 border border-red-300"
                                        : isEnrArchived
                                          ? "bg-purple-200 text-purple-900 border border-purple-300"
                                          : enr.status === "Active"
                                            ? "bg-emerald-200 text-emerald-900"
                                            : enr.status === "Flagged"
                                              ? "bg-red-200 text-red-900"
                                              : "bg-slate-300 text-slate-700"
                                      }`}
                                  >
                                    {enr.status === "PENDING"
                                      ? (language === "bn" ? "অপেক্ষমান" : "Pending")
                                      : enr.status === "REJECTED"
                                        ? (language === "bn" ? "বাতিল আবেদন" : "Rejected")
                                        : isEnrArchived
                                          ? (language === "bn" ? "আর্কাইভকৃত" : "Archived")
                                          : enr.status === "Active"
                                            ? t.beneficiariesPage.statusActive
                                            : enr.status === "Suspended"
                                              ? t.beneficiariesPage.statusSuspended
                                              : enr.status}
                                  </span>
                                </div>
                                {enr.status === "REJECTED" && noteText && (
                                  <div className="mt-0.5 text-[10px] text-red-700 bg-red-50/80 rounded px-1.5 py-0.5 border border-red-200/80 flex items-center gap-1 max-w-[280px]">
                                    <X className="w-3 h-3 shrink-0 text-red-600" />
                                    <span className="truncate" title={noteText}>
                                      <span className="font-semibold">{language === "bn" ? "বাতিলের কারণ: " : "Rejection: "}</span>
                                      {noteText}
                                    </span>
                                  </div>
                                )}
                                {isEnrArchived && noteText && (
                                  <div className="mt-0.5 text-[10px] text-purple-700 bg-purple-50/80 rounded px-1.5 py-0.5 border border-purple-200/80 flex items-center gap-1 max-w-[280px]">
                                    <FolderArchive className="w-3 h-3 shrink-0 text-purple-600" />
                                    <span className="truncate" title={noteText}>
                                      <span className="font-semibold">
                                        {reasonText === "DECEASED"
                                          ? (language === "bn" ? "মৃত: " : "Deceased: ")
                                          : reasonText === "BENEFIT_EXPIRED"
                                            ? (language === "bn" ? "মেয়াদ শেষ: " : "Expired: ")
                                            : reasonText === "DEPT_REMOVAL"
                                              ? (language === "bn" ? "অপসারণ: " : "Removed: ")
                                              : (language === "bn" ? "নোট: " : "Note: ")}
                                      </span>
                                      {noteText}
                                    </span>
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </td>

                        <td className="py-3.5 px-4">
                          <div className="text-sm font-black text-slate-900">
                            {formatCurrency(totalAllowance, language)}
                            <span className="text-[10px] font-normal text-slate-500"> {t.common.perMonth}</span>
                          </div>
                          {activeCount > 1 ? (
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold text-red-700 bg-red-100 px-1.5 py-0.5 rounded mt-1">
                              <ShieldAlert className="w-3 h-3" />
                              {t.dashboard.crossDeptBadge} ({formatNumber(activeCount, language)})
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-[10px] font-medium text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded mt-1">
                              <CheckCircle2 className="w-3 h-3" />
                              {t.dashboard.primarySchemeTag}
                            </span>
                          )}
                        </td>

                        {/* Actions Column: Edit, Archive / Restore or Review Approval */}
                        <td className="no-print py-3.5 px-2.5 text-right">
                          <div className="flex flex-wrap items-center justify-end gap-1.5">
                          {(() => {
                            const pendingEnr = b.enrollments.find((e) => e.status === "PENDING");
                            const rejectedEnr = b.enrollments.find((e) => e.status === "REJECTED");

                            if (pendingEnr) {
                              if (isUnionViewer) {
                                return (
                                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-50 text-amber-800 border border-amber-300 text-xs font-semibold">
                                    <Clock className="w-3.5 h-3.5 text-amber-600" />
                                    <span>{language === "bn" ? "দপ্তরে অপেক্ষমান" : "Pending Approval"}</span>
                                  </span>
                                );
                              }
                              return (
                                <div className="inline-flex items-center gap-1.5">
                                  <button
                                    onClick={() => handleOpenReview(pendingEnr.id, "approve", b, pendingEnr)}
                                    title={language === "bn" ? "আবেদন অনুমোদন করুন" : "Approve Application"}
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs transition-colors cursor-pointer"
                                  >
                                    <Check className="w-3.5 h-3.5" />
                                    <span>{language === "bn" ? "অনুমোদন" : "Approve"}</span>
                                  </button>
                                  <button
                                    onClick={() => handleOpenReview(pendingEnr.id, "reject", b, pendingEnr)}
                                    title={language === "bn" ? "আবেদন বাতিল করুন" : "Reject Application"}
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-bold shadow-xs transition-colors cursor-pointer"
                                  >
                                    <X className="w-3.5 h-3.5" />
                                    <span>{language === "bn" ? "বাতিল" : "Reject"}</span>
                                  </button>
                                </div>
                              );
                            }

                            if (rejectedEnr && !b.enrollments.some((e) => e.status === "Active" || e.status === "Flagged")) {
                              return (
                                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-red-50 text-red-800 border border-red-200 text-xs font-medium">
                                  <X className="w-3.5 h-3.5 text-red-600" />
                                  <span>{language === "bn" ? "বাতিলকৃত আবেদন" : "Rejected"}</span>
                                </span>
                              );
                            }

                            const hasActiveForCard =
                              !b.isArchived &&
                              b.enrollments.some(
                                (e) => (e.status === "Active" || e.status === "ACTIVE") && !e.isArchived
                              );

                            if (isUnionViewer) {
                              return hasActiveForCard ? (
                                <button
                                  onClick={() => handleOpenBeneficiaryCard(b)}
                                  title={language === "bn" ? "ভাতা কার্ড দেখুন ও প্রিন্ট করুন" : "View & Print Allowance Card"}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold transition-all cursor-pointer shadow-xs"
                                >
                                  <CreditCard className="w-3.5 h-3.5" />
                                  <span>{language === "bn" ? "ভাতা কার্ড" : "Card"}</span>
                                </button>
                              ) : (
                                <span className="text-slate-400 text-xs font-mono">—</span>
                              );
                            }

                            return (
                              <>
                                {hasActiveForCard && (
                                  <button
                                    onClick={() => handleOpenBeneficiaryCard(b)}
                                    title={language === "bn" ? "স্মার্ট ভাতা কার্ড (সামনে ও পেছনে) দেখুন ও প্রিন্ট করুন" : "View & Print Smart Allowance Card"}
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold transition-all cursor-pointer shadow-xs"
                                  >
                                    <CreditCard className="w-3.5 h-3.5" />
                                    <span>{language === "bn" ? "ভাতা কার্ড" : "Card"}</span>
                                  </button>
                                )}

                                <button
                                  onClick={() => handleOpenEdit(b)}
                                  title={t.beneficiariesPage.btnEdit}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition-all cursor-pointer shadow-xs"
                                >
                                  <Edit2 className="w-3.5 h-3.5" />
                                  <span>{t.beneficiariesPage.btnEdit}</span>
                                </button>

                                {b.isArchived ? (
                                  <button
                                    onClick={() => handleRestoreFromArchive(b.id)}
                                    title={language === "bn" ? "আর্কাইভ থেকে সক্রিয় করুন" : "Restore from archive"}
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-all cursor-pointer shadow-xs"
                                  >
                                    <RotateCcw className="w-3.5 h-3.5" />
                                    <span>{language === "bn" ? "পুনরুদ্ধার" : "Restore"}</span>
                                  </button>
                                ) : (
                                  <button
                                    onClick={() => handleOpenArchive(b)}
                                    title={language === "bn" ? "নোট দিয়ে আর্কাইভ করুন" : "Archive with note"}
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold transition-all cursor-pointer shadow-xs"
                                  >
                                    <FolderArchive className="w-3.5 h-3.5" />
                                    <span>{language === "bn" ? "আর্কাইভ" : "Archive"}</span>
                                  </button>
                                )}
                              </>
                            );
                          })()}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Pagination Controls Bar */}
            <div className="p-4 bg-slate-50 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="text-xs text-slate-600 font-medium">
                {totalRecords > 0 ? (
                  language === "bn" ? (
                    <>
                      প্রদর্শিত হচ্ছে{" "}
                      <span className="font-bold text-slate-900">
                        {formatNumber((currentPage - 1) * pageSize + 1, language)}
                      </span>
                      {" - "}
                      <span className="font-bold text-slate-900">
                        {formatNumber(Math.min(currentPage * pageSize, totalRecords), language)}
                      </span>
                      {" (মোট "}
                      <span className="font-bold text-slate-900">
                        {formatNumber(totalRecords, language)}
                      </span>
                      {" জনের মধ্যে)"}
                    </>
                  ) : (
                    <>
                      Showing{" "}
                      <span className="font-bold text-slate-900">
                        {(currentPage - 1) * pageSize + 1}
                      </span>
                      {" - "}
                      <span className="font-bold text-slate-900">
                        {Math.min(currentPage * pageSize, totalRecords)}
                      </span>
                      {" of "}
                      <span className="font-bold text-slate-900">{totalRecords}</span>
                      {" beneficiaries"}
                    </>
                  )
                ) : (
                  <span>{language === "bn" ? "কোন তথ্য নেই" : "No records"}</span>
                )}
              </div>

              {totalPages > 1 && (
                <div className="flex items-center gap-1.5">
                  {/* First Page */}
                  <button
                    type="button"
                    onClick={() => setCurrentPage(1)}
                    disabled={currentPage === 1 || loading}
                    className="p-1.5 rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                    title={language === "bn" ? "প্রথম পৃষ্ঠা" : "First Page"}
                  >
                    <ChevronsLeft className="w-4 h-4" />
                  </button>

                  {/* Previous Page */}
                  <button
                    type="button"
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    disabled={currentPage === 1 || loading}
                    className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed text-xs font-semibold flex items-center gap-1 transition-colors"
                  >
                    <ChevronLeft className="w-4 h-4" />
                    <span className="hidden sm:inline">{language === "bn" ? "পূর্ববর্তী" : "Prev"}</span>
                  </button>

                  {/* Page Numbers */}
                  <div className="flex items-center gap-1">
                    {getPageNumbers().map((pg, idx) =>
                      pg === "..." ? (
                        <span key={`ellipsis-${idx}`} className="px-2 text-slate-400 text-xs">
                          ...
                        </span>
                      ) : (
                        <button
                          key={`page-${pg}`}
                          type="button"
                          onClick={() => setCurrentPage(Number(pg))}
                          disabled={loading}
                          className={`min-w-[32px] h-8 px-2 rounded-lg text-xs font-bold transition-all ${currentPage === pg
                            ? "bg-emerald-700 text-white shadow-xs"
                            : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-100"
                            }`}
                        >
                          {formatNumber(Number(pg), language)}
                        </button>
                      )
                    )}
                  </div>

                  {/* Next Page */}
                  <button
                    type="button"
                    onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                    disabled={currentPage === totalPages || loading}
                    className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed text-xs font-semibold flex items-center gap-1 transition-colors"
                  >
                    <span className="hidden sm:inline">{language === "bn" ? "পরবর্তী" : "Next"}</span>
                    <ChevronRight className="w-4 h-4" />
                  </button>

                  {/* Last Page */}
                  <button
                    type="button"
                    onClick={() => setCurrentPage(totalPages)}
                    disabled={currentPage === totalPages || loading}
                    className="p-1.5 rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                    title={language === "bn" ? "সর্বশেষ পৃষ্ঠা" : "Last Page"}
                  >
                    <ChevronsRight className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Create Beneficiary Modal */}
      {isCreateOpen && (
        <div className="no-print fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="bg-white rounded-2xl sm:rounded-3xl shadow-2xl border border-slate-200 w-[95vw] max-w-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between p-4 sm:p-5 border-b border-slate-100 bg-white sticky top-0 z-10">
              <div className="flex items-center gap-2">
                <Plus className="w-5 h-5 text-emerald-600" />
                <h3 className="font-bold text-slate-900 text-sm sm:text-base">
                  {isUnionViewer
                    ? (language === "bn" ? "নতুন সুবিধাভোগী আবেদন দাখিল করুন" : "Submit Beneficiary Application")
                    : t.beneficiariesPage.createModalTitle}
                </h3>
              </div>
              <button
                onClick={() => setIsCreateOpen(false)}
                className="text-slate-400 hover:text-slate-600 p-2 min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl hover:bg-slate-100 transition-colors cursor-pointer"
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveCreate} className="p-5 space-y-4">
              {createError && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{createError}</span>
                </div>
              )}

              {/* Smart NID Card Scanner Banner & Uploader */}
              <div className="rounded-2xl border border-emerald-200 bg-gradient-to-r from-emerald-50/90 via-teal-50/70 to-blue-50/90 p-3.5 sm:p-4 shadow-xs space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-xs">
                      <Camera className="w-5 h-5" />
                    </div>
                    <div>
                      <h4 className="text-xs sm:text-sm font-bold text-slate-900 flex items-center gap-1.5">
                        {language === "bn" ? "স্মার্ট এনআইডি স্ক্যানার (NID OCR)" : "Smart NID OCR Scanner"}
                        <span className="bg-emerald-100 text-emerald-800 text-[10px] font-bold px-2 py-0.5 rounded-full border border-emerald-300">
                          AI Auto-fill
                        </span>
                      </h4>
                      <p className="text-[11px] text-slate-600">
                        {language === "bn"
                          ? "এনআইডি কার্ডের সামনের পাতার ছবি আপলোড করলে নাম, পিতার নাম, জন্ম তারিখ ও নম্বর স্বয়ংক্রিয়ভাবে পূরণ হবে।"
                          : "Upload NID front page to automatically extract and fill beneficiary details."}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-center">
                    <button
                      type="button"
                      onClick={() => setShowApiKeyInput(!showApiKeyInput)}
                      className="p-1.5 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-white/80 transition-colors cursor-pointer"
                      title={language === "bn" ? "API Key সেটিংস" : "API Key Settings"}
                    >
                      <Key className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* API Key Drawer (collapsible) */}
                {showApiKeyInput && (
                  <div className="p-2.5 bg-white/90 rounded-xl border border-slate-200 text-xs space-y-1.5 animate-in fade-in duration-150">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-slate-700 text-[11px]">
                        {language === "bn" ? "Gemini API Key (ঐচ্ছিক / বিনামূল্যে):" : "Gemini API Key (Optional):"}
                      </span>
                      <a
                        href="https://aistudio.google.com/apikey"
                        target="_blank"
                        rel="noreferrer"
                        className="text-emerald-700 hover:underline text-[10px] font-medium"
                      >
                        {language === "bn" ? "কী সংগ্রহ করুন ↗" : "Get Free Key ↗"}
                      </a>
                    </div>
                    <input
                      type="password"
                      value={geminiApiKey}
                      onChange={(e) => handleApiKeyChange(e.target.value)}
                      placeholder="AIzaSy..."
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs font-mono focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                    />
                    <p className="text-[10px] text-slate-500">
                      {language === "bn"
                        ? "কী আপনার ব্রাউজারে সংরক্ষিত থাকবে অথবা সার্ভারের .env ফাইলে GEMINI_API_KEY ব্যবহার করতে পারেন।"
                        : "Key is saved locally in browser, or configure GEMINI_API_KEY in server .env."}
                    </p>
                  </div>
                )}

                {/* Dual Input: Live Mobile Camera & Gallery File Upload */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {/* Option 1: Live Mobile Camera */}
                  <label className="flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-700 to-teal-800 hover:from-emerald-800 hover:to-teal-900 text-white font-bold text-xs cursor-pointer shadow-xs transition-all active:scale-[0.98]">
                    <Camera className="w-4 h-4 text-emerald-200" />
                    <span>{language === "bn" ? "ক্যামেরা দিয়ে ছবি তুলুন" : "Take Photo with Camera"}</span>
                    <input
                      type="file"
                      accept="image/*"
                      capture="environment"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) handleScanNidImage(file);
                        e.target.value = "";
                      }}
                    />
                  </label>

                  {/* Option 2: Gallery File Browse */}
                  <label className="flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl bg-white hover:bg-slate-50 text-slate-800 font-bold text-xs cursor-pointer border-2 border-dashed border-emerald-300 shadow-xs transition-all active:scale-[0.98]">
                    <UploadCloud className="w-4 h-4 text-emerald-700" />
                    <span>{language === "bn" ? "গ্যালারি / ছবি ব্রাউজ করুন" : "Browse from Gallery"}</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) handleScanNidImage(file);
                        e.target.value = "";
                      }}
                    />
                  </label>
                </div>

                {nidImagePreview && (
                  <div className="flex items-center justify-between p-2.5 bg-slate-50 rounded-xl border border-slate-200">
                    <div className="flex items-center gap-2.5">
                      <div className="w-12 h-10 rounded-lg border border-slate-300 overflow-hidden bg-slate-100 relative shadow-xs">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={nidImagePreview}
                          alt="NID Preview"
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <span className="text-xs font-semibold text-slate-700">
                        {language === "bn" ? "এনআইডি কার্ডের ছবি সংযুক্ত রয়েছে" : "NID Card Attached"}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setNidImagePreview(null);
                        setNidScanSuccess(false);
                        setNidScanError(null);
                      }}
                      className="text-xs text-red-600 hover:text-red-800 font-semibold cursor-pointer px-2 py-1 rounded-lg hover:bg-red-50 transition-colors"
                    >
                      {language === "bn" ? "মুছে ফেলুন" : "Remove"}
                    </button>
                  </div>
                )}

                {/* Scan Status / Alerts */}
                {nidScanning && (
                  <div className="flex items-center gap-2 p-2.5 rounded-xl bg-blue-50 border border-blue-200 text-blue-800 text-xs font-medium animate-pulse">
                    <Loader2 className="w-4 h-4 animate-spin text-blue-600 shrink-0" />
                    <span>
                      {nidScanStatusText ||
                        (language === "bn"
                          ? "এনআইডি কার্ড স্ক্যান ও তথ্য বিশ্লেষণ করা হচ্ছে..."
                          : "Scanning and extracting NID card details...")}
                    </span>
                  </div>
                )}

                {nidScanSuccess && (
                  <div className="flex items-center gap-2 p-2.5 rounded-xl bg-emerald-100/90 border border-emerald-300 text-emerald-900 text-xs font-medium">
                    <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                    <span>
                      {language === "bn"
                        ? "✓ এনআইডি স্ক্যান সফল! নাম (বাংলা ও ইংরেজি), পিতার নাম, জন্ম তারিখ এবং এনআইডি নম্বর স্বয়ংক্রিয়ভাবে ফরমে পূরণ হয়েছে।"
                        : "✓ NID scanned successfully! Bengali/English name, father's name, DOB, and NID populated."}
                    </span>
                  </div>
                )}

                {nidScanError && (
                  <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-300 text-amber-900 text-xs space-y-1">
                    <div className="flex items-center gap-1.5 font-semibold">
                      <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                      <span>{language === "bn" ? "স্ক্যান করতে পারেনি:" : "Scan failed:"}</span>
                    </div>
                    <p className="text-[11px] text-amber-800 pl-5">{nidScanError}</p>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* Name (Bengali) */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {t.beneficiariesPage.fieldNameBn} *
                  </label>
                  <input
                    type="text"
                    required
                    value={createForm.nameBn}
                    onChange={(e) => setCreateForm({ ...createForm, nameBn: e.target.value })}
                    placeholder="যেমন: রহিমা খাতুন"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                  />
                </div>

                {/* Name (English) */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {t.beneficiariesPage.fieldNameEn}
                  </label>
                  <input
                    type="text"
                    value={createForm.nameEn}
                    onChange={(e) => setCreateForm({ ...createForm, nameEn: e.target.value })}
                    placeholder="e.g. Rahima Khatun"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                  />
                </div>

                {/* Father's Name (Only Bengali, no English field) */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {t.beneficiariesPage.fieldFatherName} *
                  </label>
                  <input
                    type="text"
                    required
                    value={createForm.fatherName}
                    onChange={(e) => setCreateForm({ ...createForm, fatherName: e.target.value })}
                    placeholder="যেমন: মোহাম্মদ আব্দুল করিম"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                  />
                </div>

                {/* Date of Birth & Dynamic Age preview */}
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-bold text-slate-700">
                      {t.beneficiariesPage.fieldDob}
                    </label>
                    {createForm.dateOfBirth && getAge(createForm.dateOfBirth) !== null && (
                      <span className="text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200">
                        {t.beneficiariesPage.fieldAge}: {formatNumber(getAge(createForm.dateOfBirth)!, language)} {t.beneficiariesPage.yearsOld}
                      </span>
                    )}
                  </div>
                  <input
                    type="date"
                    value={createForm.dateOfBirth}
                    onChange={(e) => setCreateForm({ ...createForm, dateOfBirth: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                  />
                </div>

                {/* Gender */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {t.beneficiariesPage.fieldGender} *
                  </label>
                  <select
                    value={createForm.gender}
                    onChange={(e) => setCreateForm({ ...createForm, gender: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                  >
                    <option value="Female">{t.common.female}</option>
                    <option value="Male">{t.common.male}</option>
                    <option value="Other">{t.common.other}</option>
                  </select>
                </div>

                {/* Mobile */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {t.beneficiariesPage.fieldMobile}
                  </label>
                  <input
                    type="text"
                    value={createForm.mobile}
                    onChange={(e) => setCreateForm({ ...createForm, mobile: e.target.value })}
                    placeholder="01XXXXXXXXX"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                  />
                </div>

                {/* NID */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {t.beneficiariesPage.fieldNid}
                  </label>
                  <input
                    type="text"
                    value={createForm.nid}
                    onChange={(e) => setCreateForm({ ...createForm, nid: e.target.value })}
                    placeholder="10, 13 or 17 digit NID"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-mono focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                  />
                </div>

                {/* BRN */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {t.beneficiariesPage.fieldBrn}
                  </label>
                  <input
                    type="text"
                    value={createForm.brn}
                    onChange={(e) => setCreateForm({ ...createForm, brn: e.target.value })}
                    placeholder="17 digit BRN"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-mono focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                  />
                </div>

                {/* District */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {t.beneficiariesPage.fieldDistrict} *
                  </label>
                  <input
                    type="text"
                    required
                    value={createForm.district}
                    onChange={(e) => setCreateForm({ ...createForm, district: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                    placeholder="যেমন: নেত্রকোণা"
                  />
                </div>

                {/* Upazila */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {t.beneficiariesPage.fieldUpazila} *
                  </label>
                  <select
                    required
                    value={createForm.upazilaName}
                    onChange={(e) => {
                      const newUp = e.target.value;
                      setCreateForm({
                        ...createForm,
                        upazilaName: newUp,
                        unionName: "",
                      });
                    }}
                    disabled={!isSuperAdmin && Boolean(currentUser.upazilaName)}
                    className={`w-full px-3 py-2 rounded-xl border text-xs bg-white font-medium focus:ring-2 focus:ring-emerald-500 focus:outline-none ${!isSuperAdmin && currentUser.upazilaName
                      ? "bg-slate-100 text-slate-600 cursor-not-allowed border-slate-300"
                      : "border-slate-300"
                      }`}
                  >
                    {NETROKONA_UPAZILAS.map((up) => (
                      <option key={up.key} value={up.nameBn}>
                        {language === "bn" ? up.nameBn : up.nameEn}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Union */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {t.beneficiariesPage.fieldUnion} *
                  </label>
                  <select
                    required
                    value={createForm.unionName}
                    onChange={(e) => setCreateForm({ ...createForm, unionName: e.target.value })}
                    disabled={isUnionViewer}
                    className={`w-full px-3 py-2 rounded-xl border text-xs bg-white focus:ring-2 focus:ring-emerald-500 focus:outline-none ${isUnionViewer ? "bg-slate-100 cursor-not-allowed border-slate-300" : "border-slate-300"
                      }`}
                  >
                    <option value="">
                      {language === "bn" ? "-- ইউনিয়ন নির্বাচন করুন --" : "-- Select Union --"}
                    </option>
                    {unionsForCreate.map((u) => (
                      <option key={u} value={u}>
                        {u}
                      </option>
                    ))}
                    {createForm.unionName && !unionsForCreate.includes(createForm.unionName) && (
                      <option value={createForm.unionName}>{createForm.unionName}</option>
                    )}
                  </select>
                </div>

                {/* Ward */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {t.beneficiariesPage.fieldWard} *
                  </label>
                  <input
                    type="text"
                    required
                    value={createForm.wardNo}
                    onChange={(e) => setCreateForm({ ...createForm, wardNo: e.target.value })}
                    placeholder="১ থেকে ৯"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                  />
                </div>

                {/* Department Selection (Available for Union Viewers & Admins) */}
                {!isDeptOfficer && (
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      {language === "bn" ? "সংশ্লিষ্ট দপ্তর" : "Department"} {isUnionViewer && "*"}
                    </label>
                    <select
                      value={createForm.departmentId}
                      onChange={(e) => {
                        const deptId = e.target.value;
                        setCreateForm({
                          ...createForm,
                          departmentId: deptId,
                          schemeId: "",
                        });
                      }}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                    >
                      <option value="">
                        {language === "bn" ? "-- সকল দপ্তর / নির্বাচন করুন --" : "-- All Departments --"}
                      </option>
                      {departments.map((d) => (
                        <option key={d.id} value={d.id}>
                          {getDepartmentName(d, language)}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {/* Welfare Scheme */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {t.beneficiariesPage.fieldScheme} {isUnionViewer && "*"}
                  </label>
                  <select
                    required={isUnionViewer}
                    value={createForm.schemeId}
                    onChange={(e) => {
                      const scId = e.target.value;
                      const sc = schemes.find((s) => s.id === scId);
                      setCreateForm({
                        ...createForm,
                        schemeId: scId,
                        departmentId: sc ? sc.departmentId : createForm.departmentId,
                      });
                    }}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                  >
                    <option value="">{t.beneficiariesPage.selectScheme}</option>
                    {(isDeptOfficer && currentUser.departmentId
                      ? schemes.filter((s) => s.departmentId === currentUser.departmentId)
                      : createForm.departmentId
                        ? schemes.filter((s) => s.departmentId === createForm.departmentId)
                        : schemes
                    ).map((s) => (
                      <option key={s.id} value={s.id}>
                        {getSchemeName(s, language)} ({getDepartmentName(s.department, language)})
                      </option>
                    ))}
                  </select>
                </div>

                {/* Card Number */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {t.beneficiariesPage.fieldCardNo}
                  </label>
                  <input
                    type="text"
                    value={createForm.cardNumber}
                    onChange={(e) => setCreateForm({ ...createForm, cardNumber: e.target.value })}
                    placeholder="SSN-CARD-XXXXX"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-mono focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                  />
                </div>

                {/* Enrollment Start Date */}
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {language === "bn" ? "ভাতা শুরুর তারিখ (Enrollment Start Date) *" : "Enrollment Start Date *"}
                  </label>
                  <input
                    type="date"
                    required
                    value={createForm.startDate}
                    onChange={(e) => setCreateForm({ ...createForm, startDate: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                  />
                  <p className="text-[11px] text-slate-500 mt-1">
                    {language === "bn"
                      ? "📌 নীতিগত নিয়ম: ডুপ্লিকেট ভাতা সনাক্তকরণের ক্ষেত্রে যে ভাতাটি পূর্বে চালু হয়েছে সেটি মূল ভাতা (Primary Benefit) এবং পরবর্তী সময়ে নেওয়া ভাতা অতিরিক্ত (Excess) হিসেবে বিবেচিত হবে।"
                      : "📌 Policy: Earliest enrolled scheme is the legitimate primary benefit; later enrolled schemes are deemed excess."}
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsCreateOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-300 text-slate-700 text-xs font-semibold hover:bg-slate-50 cursor-pointer"
                >
                  {t.beneficiariesPage.btnCancel}
                </button>
                <button
                  type="submit"
                  disabled={createSubmitting}
                  className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs transition-all disabled:opacity-50 cursor-pointer"
                >
                  {createSubmitting ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Check className="w-4 h-4" />
                  )}
                  {isUnionViewer
                    ? (language === "bn" ? "আবেদন দাখিল করুন" : "Submit Application")
                    : t.beneficiariesPage.btnSave}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Beneficiary Modal */}
      {editingBeneficiary && (
        <div className="no-print fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="bg-white rounded-2xl sm:rounded-3xl shadow-2xl border border-slate-200 w-[95vw] max-w-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between p-4 sm:p-5 border-b border-slate-100 bg-white sticky top-0 z-10">
              <div className="flex items-center gap-2">
                <Edit2 className="w-5 h-5 text-emerald-600" />
                <h3 className="font-bold text-slate-900 text-sm sm:text-base">
                  {t.beneficiariesPage.editModalTitle}
                </h3>
              </div>
              <button
                onClick={() => setEditingBeneficiary(null)}
                className="text-slate-400 hover:text-slate-600 p-2 min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl hover:bg-slate-100 transition-colors cursor-pointer"
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="p-5 space-y-4">
              {editError && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{editError}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* Name (Bengali) */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {t.beneficiariesPage.fieldNameBn} *
                  </label>
                  <input
                    type="text"
                    required
                    value={editForm.nameBn}
                    onChange={(e) => setEditForm({ ...editForm, nameBn: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                  />
                </div>

                {/* Name (English) */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {t.beneficiariesPage.fieldNameEn}
                  </label>
                  <input
                    type="text"
                    value={editForm.nameEn}
                    onChange={(e) => setEditForm({ ...editForm, nameEn: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                  />
                </div>

                {/* Father's Name (Only Bengali, no English field) */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {t.beneficiariesPage.fieldFatherName} *
                  </label>
                  <input
                    type="text"
                    required
                    value={editForm.fatherName}
                    onChange={(e) => setEditForm({ ...editForm, fatherName: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                  />
                </div>

                {/* Date of Birth & Dynamic Age preview */}
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-bold text-slate-700">
                      {t.beneficiariesPage.fieldDob}
                    </label>
                    {editForm.dateOfBirth && getAge(editForm.dateOfBirth) !== null && (
                      <span className="text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200">
                        {t.beneficiariesPage.fieldAge}: {formatNumber(getAge(editForm.dateOfBirth)!, language)} {t.beneficiariesPage.yearsOld}
                      </span>
                    )}
                  </div>
                  <input
                    type="date"
                    value={editForm.dateOfBirth}
                    onChange={(e) => setEditForm({ ...editForm, dateOfBirth: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                  />
                </div>

                {/* Gender */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {t.beneficiariesPage.fieldGender} *
                  </label>
                  <select
                    value={editForm.gender}
                    onChange={(e) => setEditForm({ ...editForm, gender: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                  >
                    <option value="Female">{t.common.female}</option>
                    <option value="Male">{t.common.male}</option>
                    <option value="Other">{t.common.other}</option>
                  </select>
                </div>

                {/* Mobile */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {t.beneficiariesPage.fieldMobile}
                  </label>
                  <input
                    type="text"
                    value={editForm.mobile}
                    onChange={(e) => setEditForm({ ...editForm, mobile: e.target.value })}
                    placeholder="01XXXXXXXXX"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                  />
                </div>

                {/* NID */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {t.beneficiariesPage.fieldNid}
                  </label>
                  <input
                    type="text"
                    value={editForm.nid}
                    onChange={(e) => setEditForm({ ...editForm, nid: e.target.value })}
                    placeholder="10 or 17 digit NID"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-mono focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                  />
                </div>

                {/* BRN */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {t.beneficiariesPage.fieldBrn}
                  </label>
                  <input
                    type="text"
                    value={editForm.brn}
                    onChange={(e) => setEditForm({ ...editForm, brn: e.target.value })}
                    placeholder="17 digit BRN"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-mono focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                  />
                </div>

                {/* District */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {t.beneficiariesPage.fieldDistrict} *
                  </label>
                  <input
                    type="text"
                    required
                    value={editForm.district}
                    onChange={(e) => setEditForm({ ...editForm, district: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                    placeholder="যেমন: নেত্রকোণা"
                  />
                </div>

                {/* Upazila */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {t.beneficiariesPage.fieldUpazila} *
                  </label>
                  <select
                    required
                    value={editForm.upazilaName}
                    onChange={(e) => {
                      const newUp = e.target.value;
                      setEditForm({
                        ...editForm,
                        upazilaName: newUp,
                        unionName: "",
                      });
                    }}
                    disabled={!isSuperAdmin && Boolean(currentUser.upazilaName)}
                    className={`w-full px-3 py-2 rounded-xl border text-xs bg-white font-medium focus:ring-2 focus:ring-emerald-500 focus:outline-none ${!isSuperAdmin && currentUser.upazilaName
                      ? "bg-slate-100 text-slate-600 cursor-not-allowed border-slate-300"
                      : "border-slate-300"
                      }`}
                  >
                    {NETROKONA_UPAZILAS.map((up) => (
                      <option key={up.key} value={up.nameBn}>
                        {language === "bn" ? up.nameBn : up.nameEn}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Union */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {t.beneficiariesPage.fieldUnion} *
                  </label>
                  <select
                    required
                    value={editForm.unionName}
                    onChange={(e) => setEditForm({ ...editForm, unionName: e.target.value })}
                    disabled={isUnionViewer}
                    className={`w-full px-3 py-2 rounded-xl border text-xs bg-white focus:ring-2 focus:ring-emerald-500 focus:outline-none ${isUnionViewer ? "bg-slate-100 cursor-not-allowed border-slate-300" : "border-slate-300"
                      }`}
                  >
                    <option value="">
                      {language === "bn" ? "-- ইউনিয়ন নির্বাচন করুন --" : "-- Select Union --"}
                    </option>
                    {unionsForEdit.map((u) => (
                      <option key={u} value={u}>
                        {u}
                      </option>
                    ))}
                    {editForm.unionName && !unionsForEdit.includes(editForm.unionName) && (
                      <option value={editForm.unionName}>{editForm.unionName}</option>
                    )}
                  </select>
                </div>

                {/* Ward */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {t.beneficiariesPage.fieldWard} *
                  </label>
                  <input
                    type="text"
                    required
                    value={editForm.wardNo}
                    onChange={(e) => setEditForm({ ...editForm, wardNo: e.target.value })}
                    placeholder="১ থেকে ৯"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                  />
                </div>

                {/* Card Number */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {t.beneficiariesPage.fieldCardNo}
                  </label>
                  <input
                    type="text"
                    value={editForm.cardNumber}
                    onChange={(e) => setEditForm({ ...editForm, cardNumber: e.target.value })}
                    placeholder="SSN-CARD-XXXXX"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-mono focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                  />
                </div>

                {/* Enrollment Start Date */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {language === "bn" ? "ভাতা শুরুর তারিখ (Enrollment Date)" : "Enrollment Start Date"}
                  </label>
                  <input
                    type="date"
                    value={editForm.startDate}
                    onChange={(e) => setEditForm({ ...editForm, startDate: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setEditingBeneficiary(null)}
                  className="px-4 py-2 rounded-xl border border-slate-300 text-slate-700 text-xs font-semibold hover:bg-slate-50 cursor-pointer"
                >
                  {t.beneficiariesPage.btnCancel}
                </button>
                <button
                  type="submit"
                  disabled={editSubmitting}
                  className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs transition-all disabled:opacity-50 cursor-pointer"
                >
                  {editSubmitting ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Check className="w-4 h-4" />
                  )}
                  {t.beneficiariesPage.btnSave}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Archive Modal */}
      {isArchiveOpen && archivingBeneficiary && (
        <div className="no-print fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="bg-white rounded-2xl sm:rounded-3xl shadow-2xl border border-slate-200 w-[95vw] max-w-lg max-h-[90vh] overflow-y-auto p-4 sm:p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-purple-100 text-purple-700 flex items-center justify-center">
                  <FolderArchive className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    {language === "bn" ? "সুবিধাভোগীর তথ্য আর্কাইভ করুন" : "Archive Beneficiary Record"}
                  </h3>
                  <p className="text-xs text-slate-500">
                    {language === "bn"
                      ? "মেয়াদ শেষ, মৃত্যু বা অপসারণের কারণে তথ্য সংরক্ষণ ও আর্কাইভ করা হচ্ছে"
                      : "Archive record due to expiration, demise or department removal"}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsArchiveOpen(false)}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {archiveError && (
              <div className="bg-red-50 border border-red-200 text-red-700 text-xs p-3 rounded-xl flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{archiveError}</span>
              </div>
            )}

            {/* Beneficiary Summary Card */}
            <div className="bg-slate-50 rounded-xl p-3 border border-slate-200 text-xs space-y-1.5">
              <div className="flex justify-between items-center">
                <span className="text-slate-500">{language === "bn" ? "নাম:" : "Name:"}</span>
                <span className="font-bold text-slate-900">{archivingBeneficiary.nameBn || archivingBeneficiary.fullName}</span>
              </div>
              {archivingBeneficiary.nid && (
                <div className="flex justify-between items-center">
                  <span className="text-slate-500">{language === "bn" ? "এনআইডি:" : "NID:"}</span>
                  <span className="font-mono text-slate-800">{archivingBeneficiary.nid}</span>
                </div>
              )}
              <div className="flex justify-between items-center">
                <span className="text-slate-500">{language === "bn" ? "পিতার নাম:" : "Father's Name:"}</span>
                <span className="text-slate-800">{archivingBeneficiary.fatherName || archivingBeneficiary.guardianName || "প্রযোজ্য নয়"}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-500">{language === "bn" ? "ঠিকানা:" : "Address:"}</span>
                <span className="text-slate-800">
                  {archivingBeneficiary.upazilaName}, {archivingBeneficiary.unionName} ({language === "bn" ? `ওয়ার্ড ${formatNumber(archivingBeneficiary.wardNo, language)}` : `Ward ${archivingBeneficiary.wardNo}`})
                </span>
              </div>
            </div>

            <form onSubmit={handleConfirmArchive} className="space-y-4">
              {/* If beneficiary has multiple enrollments, officer can choose specific enrollment or whole citizen */}
              {archivingBeneficiary.enrollments.length > 1 && (
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {language === "bn" ? "আর্কাইভের আওতা:" : "Archive Scope:"}
                  </label>
                  <select
                    value={archiveForm.enrollmentId}
                    onChange={(e) => setArchiveForm({ ...archiveForm, enrollmentId: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs focus:ring-2 focus:ring-purple-500 focus:outline-none bg-white font-medium"
                  >
                    <option value="">
                      {language === "bn" ? "সম্পূর্ণ নাগরিক প্রোফাইল আর্কাইভ করুন (সকল ভাতা)" : "Archive full citizen profile (all schemes)"}
                    </option>
                    {archivingBeneficiary.enrollments.map((enr) => (
                      <option key={enr.id} value={enr.id}>
                        {language === "bn" ? "শুধুমাত্র: " : "Only: "}
                        {getSchemeName(enr.scheme, language)} ({getDepartmentName(enr.scheme.department, language)})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* Archive Reason */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {language === "bn" ? "আর্কাইভের কারণ নির্বাচন করুন *" : "Select Reason *"}
                </label>
                <select
                  value={archiveForm.reason}
                  onChange={(e) => setArchiveForm({ ...archiveForm, reason: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs focus:ring-2 focus:ring-purple-500 focus:outline-none bg-white font-medium"
                >
                  <option value="BENEFIT_EXPIRED">
                    {language === "bn" ? "১. ভাতার/বেনিফিটের মেয়াদ শেষ হয়েছে" : "1. Benefit period expired"}
                  </option>
                  <option value="DECEASED">
                    {language === "bn" ? "২. সুবিধাভোগী মৃত্যুবরণ করেছেন (মারা গেছেন)" : "2. Beneficiary is deceased"}
                  </option>
                  <option value="DEPT_REMOVAL">
                    {language === "bn" ? "৩. দপ্তর কর্মকর্তা কর্তৃক তালিকা থেকে অপসারণ" : "3. Department officer removal"}
                  </option>
                  <option value="INELIGIBLE">
                    {language === "bn" ? "৪. সরকারি নীতিমালা অনুযায়ী অযোগ্য প্রমাণিত" : "4. Ineligible according to policy"}
                  </option>
                </select>
              </div>

              {/* Official Note */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {language === "bn" ? "দাপ্তরিক মন্তব্য / নোট (বাধ্যতামূলক) *" : "Official Note / Remarks (Required) *"}
                </label>
                <textarea
                  required
                  rows={3}
                  value={archiveForm.note}
                  onChange={(e) => setArchiveForm({ ...archiveForm, note: e.target.value })}
                  placeholder={
                    language === "bn"
                      ? "যেমন: ৩০ জুন ২০২৪ এ ভাতার মেয়াদ শেষ হয়েছে / গত ০৫ মে ২০২৪ এ মৃত্যুবরণ করেছেন / মেমোরেন্ডাম নং অনুসারে বাতিল ও আর্কাইভ করা হলো..."
                      : "Enter official remarks, expiration date, or reason..."
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs focus:ring-2 focus:ring-purple-500 focus:outline-none leading-relaxed"
                />
              </div>

              {/* Action Buttons */}
              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsArchiveOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-300 text-slate-700 text-xs font-semibold hover:bg-slate-50 cursor-pointer"
                >
                  {t.beneficiariesPage.btnCancel}
                </button>
                <button
                  type="submit"
                  disabled={archiveSubmitting}
                  className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-purple-700 hover:bg-purple-800 text-white text-xs font-bold shadow-xs transition-all disabled:opacity-50 cursor-pointer"
                >
                  {archiveSubmitting ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <FolderArchive className="w-4 h-4" />
                  )}
                  {language === "bn" ? "আর্কাইভ নিশ্চিত করুন" : "Confirm Archive"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Review Modal (Approve / Reject Pending Beneficiary Application) */}
      {reviewModalOpen && reviewTarget && (
        <div className="no-print fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="bg-white rounded-2xl sm:rounded-3xl shadow-2xl border border-slate-200 w-[95vw] max-w-lg max-h-[90vh] overflow-y-auto p-4 sm:p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div className="flex items-center gap-2.5">
                <div
                  className={`w-10 h-10 rounded-xl flex items-center justify-center ${reviewAction === "approve"
                    ? "bg-emerald-100 text-emerald-700"
                    : "bg-red-100 text-red-700"
                    }`}
                >
                  {reviewAction === "approve" ? (
                    <CheckCircle2 className="w-5 h-5" />
                  ) : (
                    <Ban className="w-5 h-5" />
                  )}
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    {reviewAction === "approve"
                      ? (language === "bn" ? "আবেদন অনুমোদন ও সক্রিয়করণ" : "Approve Application")
                      : (language === "bn" ? "আবেদন প্রত্যাখ্যান ও বাতিল" : "Reject Application")}
                  </h3>
                  <p className="text-xs text-slate-500">
                    {reviewAction === "approve"
                      ? (language === "bn"
                        ? "আবেদনটি অনুমোদনের পর সংশ্লিষ্ট দপ্তরের সক্রিয় সুবিধাভোগী তালিকায় যুক্ত হবে"
                        : "Application will be activated under your department's registry")
                      : (language === "bn"
                        ? "আবেদনটি প্রত্যাখ্যানের পর বাতিলকৃত আবেদনের তালিকায় সংরক্ষিত থাকবে"
                        : "Application will be marked as rejected and retained for auditing")}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setReviewModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {reviewError && (
              <div className="bg-red-50 border border-red-200 text-red-700 text-xs p-3 rounded-xl flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{reviewError}</span>
              </div>
            )}

            {/* Target Application Details */}
            <div className="bg-slate-50 rounded-xl p-3 border border-slate-200 text-xs space-y-1.5">
              <div className="flex justify-between items-center">
                <span className="text-slate-500">{language === "bn" ? "আবেদনকারীর নাম:" : "Applicant Name:"}</span>
                <span className="font-bold text-slate-900">{reviewTarget.beneficiaryName}</span>
              </div>
              {reviewTarget.nid && (
                <div className="flex justify-between items-center">
                  <span className="text-slate-500">{language === "bn" ? "এনআইডি নম্বর:" : "NID Number:"}</span>
                  <span className="font-mono text-slate-800">{reviewTarget.nid}</span>
                </div>
              )}
              <div className="flex justify-between items-center">
                <span className="text-slate-500">{language === "bn" ? "কর্মসূচি / স্কিম:" : "Scheme:"}</span>
                <span className="font-semibold text-emerald-800">{reviewTarget.schemeName}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-500">{language === "bn" ? "দপ্তর:" : "Department:"}</span>
                <span className="text-slate-800">{reviewTarget.departmentName}</span>
              </div>
            </div>

            <form onSubmit={handleSubmitReview} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {reviewAction === "approve"
                    ? (language === "bn" ? "দাপ্তরিক অনুমোদন নোট (ঐচ্ছিক)" : "Approval Remarks (Optional)")
                    : (language === "bn" ? "বাতিল বা প্রত্যাখ্যানের কারণ (বাধ্যতামূলক) *" : "Rejection Reason (Required) *")}
                </label>
                <textarea
                  required={reviewAction === "reject"}
                  rows={3}
                  value={reviewNote}
                  onChange={(e) => setReviewNote(e.target.value)}
                  placeholder={
                    reviewAction === "approve"
                      ? (language === "bn"
                        ? "যাচাইক্রমে সঠিক পাওয়া গেছে। দপ্তর প্রধান কর্তৃক অনুমোদিত।"
                        : "Verified and approved as eligible.")
                      : (language === "bn"
                        ? "যেমন: নীতিমালার শর্ত পূরণ করেনি / অন্য কর্মসূচি হতে ইতিমধ্যে ভাতা নিচ্ছেন / কাগজপত্র অসম্পূর্ণ..."
                        : "Enter reason for rejection...")
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs focus:ring-2 focus:ring-emerald-500 focus:outline-none leading-relaxed"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setReviewModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-300 text-slate-700 text-xs font-semibold hover:bg-slate-50 cursor-pointer"
                >
                  {t.beneficiariesPage.btnCancel}
                </button>
                <button
                  type="submit"
                  disabled={reviewSubmitting}
                  className={`inline-flex items-center gap-1.5 px-5 py-2 rounded-xl text-white text-xs font-bold shadow-xs transition-all disabled:opacity-50 cursor-pointer ${reviewAction === "approve"
                    ? "bg-emerald-600 hover:bg-emerald-700"
                    : "bg-red-600 hover:bg-red-700"
                    }`}
                >
                  {reviewSubmitting ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : reviewAction === "approve" ? (
                    <Check className="w-4 h-4" />
                  ) : (
                    <X className="w-4 h-4" />
                  )}
                  {reviewAction === "approve"
                    ? (language === "bn" ? "অনুমোদন ও সক্রিয় করুন" : "Approve & Activate")
                    : (language === "bn" ? "আবেদন বাতিল নিশ্চিত করুন" : "Confirm Rejection")}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Smart Allowance Card Modal (Single Front+Back & Bulk A4 Print) */}
      <BeneficiaryCardsModal
        mode={cardModalMode}
        onClose={() => setCardModalMode(null)}
        language={language}
        isUnionViewer={isUnionViewer}
        singleCards={singleModalCards}
        bulkFilters={{
          search,
          departmentId:
            isDeptOfficer && currentUser.departmentId
              ? currentUser.departmentId
              : selectedDeptId || undefined,
          schemeId: selectedSchemeId || undefined,
          upazila: upazila || undefined,
          union: union || undefined,
          ward: ward || undefined,
        }}
        onCardsUpdated={() => fetchBeneficiaries(currentPage, pageSize)}
      />
    </div>
  );
}
