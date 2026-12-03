export interface DepartmentCardTheme {
  code: string;
  key: string;
  headerBg: string;
  headerGradient: string;
  accentColor: string;
  accentLight: string;
  borderColor: string;
  badgeBg: string;
  badgeText: string;
  stripeColor: string;
  watermarkColor: string;
  labelBn: string;
  labelEn: string;
}

const THEMES: Record<string, DepartmentCardTheme> = {
  DSS: {
    code: "DSS",
    key: "DSS",
    headerBg: "#065f46",
    headerGradient: "linear-gradient(135deg, #064e3b 0%, #047857 60%, #0d9488 100%)",
    accentColor: "#047857",
    accentLight: "#ecfdf5",
    borderColor: "#10b981",
    badgeBg: "#d1fae5",
    badgeText: "#065f46",
    stripeColor: "#059669",
    watermarkColor: "rgba(5, 150, 105, 0.06)",
    labelBn: "সমাজসেবা অধিদপ্তর",
    labelEn: "Department of Social Services",
  },
  DWA: {
    code: "DWA",
    key: "DWA",
    headerBg: "#881337",
    headerGradient: "linear-gradient(135deg, #831843 0%, #be185d 60%, #7e22ce 100%)",
    accentColor: "#be185d",
    accentLight: "#fdf2f8",
    borderColor: "#ec4899",
    badgeBg: "#fce7f3",
    badgeText: "#831843",
    stripeColor: "#db2777",
    watermarkColor: "rgba(190, 24, 93, 0.06)",
    labelBn: "মহিলা বিষয়ক অধিদপ্তর",
    labelEn: "Department of Women Affairs",
  },
  FOOD: {
    code: "FOOD",
    key: "FOOD",
    headerBg: "#92400e",
    headerGradient: "linear-gradient(135deg, #78350f 0%, #b45309 60%, #d97706 100%)",
    accentColor: "#b45309",
    accentLight: "#fffbeb",
    borderColor: "#f59e0b",
    badgeBg: "#fef3c7",
    badgeText: "#78350f",
    stripeColor: "#d97706",
    watermarkColor: "rgba(180, 83, 9, 0.06)",
    labelBn: "খাদ্য অধিদপ্তর",
    labelEn: "Directorate General of Food",
  },
  DDM: {
    code: "DDM",
    key: "DDM",
    headerBg: "#1e3a8a",
    headerGradient: "linear-gradient(135deg, #172554 0%, #1d4ed8 60%, #0284c7 100%)",
    accentColor: "#1d4ed8",
    accentLight: "#eff6ff",
    borderColor: "#3b82f6",
    badgeBg: "#dbeafe",
    badgeText: "#1e3a8a",
    stripeColor: "#2563eb",
    watermarkColor: "rgba(29, 78, 216, 0.06)",
    labelBn: "দুর্যোগ ব্যবস্থাপনা ও ত্রাণ",
    labelEn: "Disaster Management & Relief",
  },
  TCB: {
    code: "TCB",
    key: "TCB",
    headerBg: "#155e75",
    headerGradient: "linear-gradient(135deg, #0f172a 0%, #155e75 60%, #0891b2 100%)",
    accentColor: "#0e7490",
    accentLight: "#ecfeff",
    borderColor: "#06b6d4",
    badgeBg: "#cffafe",
    badgeText: "#155e75",
    stripeColor: "#0891b2",
    watermarkColor: "rgba(14, 116, 144, 0.06)",
    labelBn: "ট্রেডিং কর্পোরেশন (টিসিবি)",
    labelEn: "Trading Corporation of Bangladesh",
  },
  DEFAULT: {
    code: "SSN",
    key: "DEFAULT",
    headerBg: "#312e81",
    headerGradient: "linear-gradient(135deg, #1e1b4b 0%, #4338ca 60%, #0f766e 100%)",
    accentColor: "#4338ca",
    accentLight: "#eef2ff",
    borderColor: "#6366f1",
    badgeBg: "#e0e7ff",
    badgeText: "#312e81",
    stripeColor: "#4f46e5",
    watermarkColor: "rgba(67, 56, 202, 0.06)",
    labelBn: "সামাজিক নিরাপত্তা কর্মসূচি",
    labelEn: "Social Safety Net Program",
  },
};

export function getDepartmentCardTheme(dept?: {
  name?: string | null;
  nameBn?: string | null;
  nameEn?: string | null;
}): DepartmentCardTheme {
  const combined = `${dept?.name || ""} ${dept?.nameBn || ""} ${dept?.nameEn || ""}`.toLowerCase();

  if (combined.includes("social") || combined.includes("সমাজসেবা") || combined.includes("dss")) {
    return THEMES.DSS;
  }
  if (combined.includes("women") || combined.includes("মহিলা") || combined.includes("dwa")) {
    return THEMES.DWA;
  }
  if (combined.includes("food") || combined.includes("খাদ্য") || combined.includes("ffp")) {
    return THEMES.FOOD;
  }
  if (combined.includes("disaster") || combined.includes("relief") || combined.includes("দুর্যোগ") || combined.includes("ত্রাণ")) {
    return THEMES.DDM;
  }
  if (combined.includes("tcb") || combined.includes("trading") || combined.includes("টিসিবি")) {
    return THEMES.TCB;
  }

  return THEMES.DEFAULT;
}

export function getDepartmentShortCode(dept?: {
  name?: string | null;
  nameBn?: string | null;
  nameEn?: string | null;
}): string {
  const theme = getDepartmentCardTheme(dept);
  if (theme.code !== "SSN") return theme.code;

  const en = (dept?.nameEn || dept?.name || "").replace(/[^A-Za-z\s]/g, "").trim();
  if (en) {
    const initials = en
      .split(/\s+/)
      .filter((w) => w.length > 2 && !["of", "and", "the", "for"].includes(w.toLowerCase()))
      .map((w) => w[0].toUpperCase())
      .join("")
      .slice(0, 4);
    if (initials.length >= 2) return initials;
  }
  return "SSN";
}

export function maskIdentifier(value?: string | null): string {
  if (!value) return "—";
  const clean = String(value).trim();
  if (clean.length <= 6) return "****";
  return `${clean.slice(0, 4)}${"*".repeat(Math.max(3, clean.length - 8))}${clean.slice(-4)}`;
}

export function maskMobile(mobile?: string | null): string {
  if (!mobile) return "—";
  const clean = String(mobile).trim();
  if (clean.length < 7) return "****";
  return `${clean.slice(0, 3)}****${clean.slice(-4)}`;
}
