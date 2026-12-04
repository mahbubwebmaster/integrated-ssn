"use client";

import React, { useEffect, useState } from "react";
import QRCode from "qrcode";
import { getDepartmentCardTheme, DepartmentCardTheme } from "@/lib/card-theme";

export interface AllowanceCardRecord {
  enrollmentId: string;
  cardNumber: string | null;
  status: string;
  startDate: string;
  beneficiary: {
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
    districtName?: string | null;
    upazilaName?: string | null;
    unionName: string;
    wardNo: string;
  };
  scheme: {
    id: string;
    name: string;
    nameBn?: string | null;
    nameEn?: string | null;
    monthlyAmount: number;
    frequency: string;
    benefitType?: string;
    commodityNameBn?: string | null;
    commodityNameEn?: string | null;
    commodityQuantity?: number | null;
    commodityUnitBn?: string | null;
    commodityUnitEn?: string | null;
  };
  department: {
    id: string;
    name: string;
    nameBn?: string | null;
    nameEn?: string | null;
  };
}

interface AllowanceCardProps {
  card: AllowanceCardRecord;
  language?: "bn" | "en";
  origin?: string;
  forPrint?: boolean;
}

function toBengaliDigits(input: string | number): string {
  const map = ["০", "১", "২", "৩", "৪", "৫", "৬", "৭", "৮", "৯"];
  return String(input).replace(/\d/g, (d) => map[Number(d)]);
}

function formatWardBn(wardNo?: string | null): string {
  if (!wardNo) return "—";
  const cleaned = wardNo
    .replace(/^(?:ward|ওয়ার্ড|ওয়ার্ড)\s*(?:no\.?|নং\.?)?\s*[-:\s]*/i, "")
    .trim();
  return toBengaliDigits(cleaned || wardNo);
}

function useCardQrDataUrl(cardNumber: string | null, origin?: string): string {
  const [qrDataUrl, setQrDataUrl] = useState<string>("");

  const verifyUrl = cardNumber
    ? `${origin || (typeof window !== "undefined" ? window.location.origin : "")}/verify/${encodeURIComponent(cardNumber)}`
    : "";

  useEffect(() => {
    let active = true;
    if (!verifyUrl) {
      setQrDataUrl("");
      return;
    }
    QRCode.toDataURL(verifyUrl, {
      width: 260,
      margin: 1,
      errorCorrectionLevel: "M",
      color: {
        dark: "#0f172a",
        light: "#ffffff",
      },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl("");
      });
    return () => {
      active = false;
    };
  }, [verifyUrl]);

  return qrDataUrl;
}

/**
 * Standard Code 39 Full-Width Barcode SVG encoder (scannable by any 1D barcode scanner)
 */
const CODE39_MAP: Record<string, string> = {
  "0": "nnnwwnwnn",
  "1": "wnnwnnnnw",
  "2": "nnwwnnnnw",
  "3": "wnwwnnnnn",
  "4": "nnnwwnnnw",
  "5": "wnnwwnnnn",
  "6": "nnwwwnnnn",
  "7": "nnnwnnwnw",
  "8": "wnnwnnwnn",
  "9": "nnwwnnwnn",
  A: "wnnnnwnnw",
  B: "nnwnnwnnw",
  C: "wnwnnwnnn",
  D: "nnnnwwnnw",
  E: "wnnnwwnnn",
  F: "nnwnwwnnn",
  G: "nnnnnwwnw",
  H: "wnnnnwwnn",
  I: "nnwnnwwnn",
  J: "nnnnwwwnn",
  K: "wnnnnnnww",
  L: "nnwnnnnww",
  M: "wnwnnnnwn",
  N: "nnnnwnnww",
  O: "wnnnwnnwn",
  P: "nnwnwnnwn",
  Q: "nnnnnnwww",
  R: "wnnnnnwwn",
  S: "nnwnnnwwn",
  T: "nnnnwnwwn",
  U: "wwnnnnnnw",
  V: "nwwnnnnnw",
  W: "wwwnnnnnn",
  X: "nwnnwnnnw",
  Y: "wwnnwnnnn",
  Z: "nwwnwnnnn",
  "-": "nwnnnnwnw",
  ".": "wwnnnnwnn",
  " ": "nwwnnnwnn",
  "*": "nwnnwnwnn",
};

function FullWidthBarcodeSvg({ value }: { value: string }) {
  const clean = `*${(value || "SSN-NETROKONA")
    .toUpperCase()
    .replace(/[^0-9A-Z\-. ]/g, "-")}*`;

  const bars: Array<{ x: number; w: number }> = [];
  let cursor = 6;
  const narrow = 1.25;
  const wide = 2.9;

  for (let i = 0; i < clean.length; i++) {
    const pattern = CODE39_MAP[clean[i]] || CODE39_MAP["-"];
    for (let j = 0; j < pattern.length; j++) {
      const w = pattern[j] === "w" ? wide : narrow;
      if (j % 2 === 0) {
        bars.push({ x: cursor, w });
      }
      cursor += w;
    }
    cursor += narrow;
  }

  const totalWidth = cursor + 6;

  return (
    <svg
      viewBox={`0 0 ${totalWidth} 28`}
      className="w-full h-[25px] block"
      preserveAspectRatio="none"
      aria-label={`Barcode ${value}`}
    >
      {bars.map((b, idx) => (
        <rect key={idx} x={b.x} y={0} width={b.w} height={28} fill="#0f172a" />
      ))}
    </svg>
  );
}

/**
 * Meaningful, card-harmonized Department & Social Welfare Vector Artworks
 */
function DepartmentWelfareArtwork({ theme }: { theme: DepartmentCardTheme }) {
  return (
    <svg
      viewBox="0 0 110 110"
      className="w-[78px] h-[78px] shrink-0"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`art-grad-${theme.code}`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={theme.headerBg} stopOpacity="0.16" />
          <stop offset="100%" stopColor={theme.accentColor} stopOpacity="0.30" />
        </linearGradient>
      </defs>

      {/* Outer official guilloche seal */}
      <circle
        cx="55"
        cy="55"
        r="51"
        fill={`url(#art-grad-${theme.code})`}
        stroke={theme.borderColor}
        strokeWidth="1.5"
        strokeDasharray="3.5 2"
      />
      <circle
        cx="55"
        cy="55"
        r="44"
        fill="#ffffff"
        fillOpacity="0.92"
        stroke={theme.accentColor}
        strokeWidth="1.3"
      />

      {/* DSS: Social Services — Two caring hands cradling elderly/citizens & heart */}
      {theme.code === "DSS" && (
        <g fill="none" stroke={theme.accentColor} strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
          {/* Warm heart crest */}
          <path
            d="M55 31 C51.5 26, 44 27.5, 44 33 C44 39, 55 45, 55 45 C55 45, 66 39, 66 33 C66 27.5, 58.5 26, 55 31 Z"
            fill={theme.badgeBg}
          />
          {/* Citizen figures (elderly & support) */}
          <circle cx="43" cy="52" r="4" fill={theme.accentColor} stroke="none" />
          <circle cx="67" cy="52" r="4" fill={theme.accentColor} stroke="none" />
          <circle cx="55" cy="49" r="4.6" fill={theme.accentColor} stroke="none" />
          <path d="M36 66 C36 60, 40 58, 43 58 C46 58, 48 60, 48 63" />
          <path d="M74 66 C74 60, 70 58, 67 58 C64 58, 62 60, 62 63" />
          <path d="M46 67 C46 59, 50 56, 55 56 C60 56, 64 59, 64 67" fill={theme.badgeBg} />
          {/* Two protective cradling hands */}
          <path d="M23 64 C28 73, 40 79, 55 79 C70 79, 82 73, 87 64" strokeWidth="2.6" />
          <path d="M27 72 C36 82, 46 86, 55 86 C64 86, 74 82, 83 72" strokeWidth="2" opacity="0.7" />
        </g>
      )}

      {/* DWA: Women Affairs — Mother & Child embrace inside blooming lotus */}
      {theme.code === "DWA" && (
        <g fill="none" stroke={theme.accentColor} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          {/* Lotus aura petals */}
          <path d="M55 21 C63 32, 65 44, 55 56 C45 44, 47 32, 55 21 Z" fill={theme.badgeBg} fillOpacity="0.55" />
          <path d="M55 58 C41 53, 30 43, 31 32 C41 36, 48 45, 55 58 Z" fill={theme.badgeBg} fillOpacity="0.45" />
          <path d="M55 58 C69 53, 80 43, 79 32 C69 36, 62 45, 55 58 Z" fill={theme.badgeBg} fillOpacity="0.45" />
          {/* Mother & child silhouettes */}
          <circle cx="49" cy="43" r="5" fill={theme.accentColor} stroke="none" />
          <circle cx="62" cy="50" r="3.6" fill={theme.accentColor} stroke="none" />
          <path d="M38 72 C39 58, 45 53, 52 53 C57 53, 60 56, 61 61" strokeWidth="2.6" />
          <path d="M54 71 C55 61, 59 57, 64 57 C69 57, 72 61, 72 71" strokeWidth="2.4" />
          {/* Gentle base arc */}
          <path d="M29 76 Q55 86 81 76" strokeWidth="2.4" />
        </g>
      )}

      {/* FOOD: Food Directorate — Golden paddy sheaves & full grain bowl */}
      {theme.code === "FOOD" && (
        <g fill="none" stroke={theme.accentColor} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          {/* Curved paddy stalks (ধানের শীষ) */}
          <path d="M40 62 C33 48, 35 33, 45 23" />
          <path d="M70 62 C77 48, 75 33, 65 23" />
          <path d="M55 60 V22" />
          {/* Grain kernels */}
          <ellipse cx="48" cy="31" rx="3.2" ry="5" transform="rotate(-25 48 31)" fill={theme.badgeBg} />
          <ellipse cx="62" cy="31" rx="3.2" ry="5" transform="rotate(25 62 31)" fill={theme.badgeBg} />
          <ellipse cx="46" cy="43" rx="3.2" ry="5" transform="rotate(-25 46 43)" fill={theme.badgeBg} />
          <ellipse cx="64" cy="43" rx="3.2" ry="5" transform="rotate(25 64 43)" fill={theme.badgeBg} />
          <ellipse cx="55" cy="28" rx="3" ry="5" fill={theme.badgeBg} />
          {/* Full rice bowl */}
          <path d="M31 62 H79 C77 75, 67 82, 55 82 C43 82, 33 75, 31 62 Z" fill={theme.badgeBg} strokeWidth="2.4" />
          <path d="M41 85 H69" strokeWidth="2.5" />
        </g>
      )}

      {/* DDM: Disaster Management — Protective shelter & rising sun over waves */}
      {theme.code === "DDM" && (
        <g fill="none" stroke={theme.accentColor} strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
          <path d="M55 22 L78 31 V52 C78 67, 68 77, 55 83 C42 77, 32 67, 32 52 V31 L55 22 Z" fill={theme.badgeBg} fillOpacity="0.6" />
          {/* Shelter roof */}
          <path d="M40 53 L55 40 L70 53" strokeWidth="2.6" />
          <path d="M44 52 V63 H66 V52" strokeWidth="2.2" />
          {/* Calm water waves below */}
          <path d="M38 69 Q46 65, 55 69 T72 69" strokeWidth="2" />
        </g>
      )}

      {/* TCB / SSN: Essential Family Goods Basket & National Protection Shield */}
      {(theme.code === "TCB" || theme.code === "SSN") && (
        <g fill="none" stroke={theme.accentColor} strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
          <path d="M55 21 L78 30 V52 C78 67, 68 77, 55 83 C42 77, 32 67, 32 52 V30 L55 21 Z" fill={theme.badgeBg} fillOpacity="0.55" />
          {/* Family goods basket */}
          <path d="M41 52 H69 L65 68 H45 L41 52 Z" fill="#ffffff" strokeWidth="2.3" />
          <path d="M46 52 C46 43, 64 43, 64 52" strokeWidth="2.2" />
          {/* Star emblem */}
          <polygon
            points="55,31 57,36 62,36.5 58,39.8 59.2,44.5 55,41.8 50.8,44.5 52,39.8 48,36.5 53,36"
            fill={theme.accentColor}
            stroke="none"
          />
        </g>
      )}
    </svg>
  );
}

/**
 * FRONT SIDE OF CR80 (85.6mm x 54mm) SMART ALLOWANCE CARD
 */
export function AllowanceCard({
  card,
  language = "bn",
  origin = "",
  forPrint = false,
}: AllowanceCardProps) {
  const qrDataUrl = useCardQrDataUrl(card.cardNumber, origin);
  const theme = getDepartmentCardTheme(card.department);

  const deptTitle = card.department.nameBn || card.department.name;
  const schemeTitle = card.scheme.nameBn || card.scheme.name;
  const citizenNameBn = card.beneficiary.nameBn || card.beneficiary.fullName;
  const guardianName = card.beneficiary.fatherName || card.beneficiary.guardianName;
  const idLabel = card.beneficiary.nid ? "এনআইডি" : "জন্ম নিবন্ধন";
  const idValue = card.beneficiary.nid || card.beneficiary.brn || "—";
  const upazila = card.beneficiary.upazilaName || "নেত্রকোণা সদর";
  const district = card.beneficiary.districtName || card.beneficiary.district || "নেত্রকোণা";

  const benefitDisplay =
    card.scheme.benefitType === "COMMODITY" && card.scheme.commodityNameBn
      ? `${card.scheme.commodityQuantity ? toBengaliDigits(card.scheme.commodityQuantity) : ""} ${card.scheme.commodityUnitBn || ""} ${card.scheme.commodityNameBn}`.trim()
      : `৳ ${toBengaliDigits(card.scheme.monthlyAmount)} / মাস`;

  const parsedIssueDate = new Date(card.startDate);
  const issueDate = !isNaN(parsedIssueDate.getTime())
    ? (() => {
      const dd = String(parsedIssueDate.getDate()).padStart(2, "0");
      const mm = String(parsedIssueDate.getMonth() + 1).padStart(2, "0");
      const yyyy = String(parsedIssueDate.getFullYear());
      const formatted = `${dd}/${mm}/${yyyy}`;
      return language === "bn" ? toBengaliDigits(formatted) : formatted;
    })()
    : "—";

  return (
    <div
      className="allowance-cr80-card relative overflow-hidden bg-white select-none flex flex-col justify-between"
      style={{
        width: forPrint ? "85.6mm" : "100%",
        maxWidth: forPrint ? "85.6mm" : "360px",
        height: forPrint ? "54mm" : "227px",
        borderRadius: forPrint ? "2.8mm" : "12px",
        border: `1.5px solid ${theme.borderColor}`,
        boxShadow: forPrint ? "none" : "0 10px 26px -8px rgba(15, 23, 42, 0.2)",
        WebkitPrintColorAdjust: "exact",
        printColorAdjust: "exact",
      }}
    >
      {/* Subtle Guilloche Geometric Background + Gov Watermark */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          backgroundImage: `radial-gradient(${theme.borderColor}18 0.8px, transparent 0.8px)`,
          backgroundSize: "8px 8px",
        }}
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute inset-0 flex items-center justify-center opacity-[0.06]"
        aria-hidden="true"
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/bd-gov-logo.webp"
          alt=""
          className="w-28 h-28 object-contain"
        />
      </div>

      {/* Top Government & Department Header */}
      <div
        className="relative z-10 px-2.5 py-1.5 text-white flex items-center gap-2 border-b-2 border-amber-300/70"
        style={{
          background: theme.headerGradient,
          WebkitPrintColorAdjust: "exact",
          printColorAdjust: "exact",
        }}
      >
        <div className="w-8 h-8 rounded-full bg-white p-0.5 flex items-center justify-center shrink-0 shadow-xs border border-amber-200 overflow-hidden">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/bd-gov-logo.webp"
            alt="বাংলাদেশ সরকার"
            className="w-full h-full object-contain"
          />
        </div>

        <div className="min-w-0 flex-1 leading-tight">
          <div className="text-[7.5px] font-semibold tracking-wide text-amber-100">
            গণপ্রজাতন্ত্রী বাংলাদেশ সরকার • জেলা প্রশাসন, {district}
          </div>
          <div className="text-[10.5px] font-extrabold text-white">
            {deptTitle}, {upazila}
          </div>
          <div className="text-[8.5px] font-bold text-white/95 truncate">
            {schemeTitle}
          </div>
        </div>

        <div className="shrink-0 text-right">
          <span
            className="inline-block px-1.5 py-0.5 rounded text-[7.5px] font-black uppercase tracking-wider"
            style={{
              backgroundColor: "rgba(255,255,255,0.22)",
              color: "#ffffff",
              border: "1px solid rgba(255,255,255,0.4)",
            }}
          >
            {theme.code}
          </span>
        </div>
      </div>

      {/* Accent Strip with Card Number */}
      <div
        className="relative z-10 px-2.5 py-0.5 flex items-center justify-between text-[8.5px] font-bold border-b"
        style={{
          backgroundColor: theme.accentLight,
          borderColor: `${theme.borderColor}40`,
          color: theme.badgeText,
        }}
      >
        <span className="truncate">
          ভাতা কার্ড নং:{" "}
          <span className="font-mono font-black tracking-wide text-slate-950">
            {card.cardNumber || "অপেক্ষমাণ (Pending)"}
          </span>
        </span>
        <span
          className="px-1.5 py-0.2 rounded-full text-[7.5px] font-extrabold shrink-0"
          style={{
            backgroundColor: theme.badgeBg,
            color: theme.badgeText,
          }}
        >
          ● সক্রিয়
        </span>
      </div>

      {/* Main Card Body */}
      <div className="relative z-10 flex-1 px-2.5 py-1.5 flex items-stretch justify-between gap-2 text-slate-800">
        {/* Citizen Details */}
        <div className="flex-1 min-w-0 flex flex-col justify-between text-[8.5px] leading-[1.3]">
          <div>
            <div className="text-[11.5px] font-black text-slate-950 truncate leading-tight">
              {citizenNameBn}
            </div>
            {card.beneficiary.nameEn && (
              <div className="text-[7.5px] font-semibold text-slate-500 uppercase truncate">
                {card.beneficiary.nameEn}
              </div>
            )}
            {card.beneficiary.mobile && (
              <div className="text-[8.5px] font-bold text-slate-700 truncate">
                <span className="text-slate-500 font-semibold">মোবাইল:</span>{" "}
                <span className="font-mono">{card.beneficiary.mobile}</span>
              </div>
            )}
          </div>

          <div className="space-y-0.5 mt-0.5">
            <div className="truncate text-[9.5px] leading-tight">
              <span className="text-slate-500 font-semibold">পিতা/স্বামী:</span>{" "}
              <span className="font-bold text-slate-900">{guardianName}</span>
            </div>
            <div className="truncate text-[8.5px]">
              <span className="text-slate-500 font-semibold">{idLabel}:</span>{" "}
              <span className="font-mono font-bold text-slate-900">{idValue}</span>
            </div>
            <div className="truncate text-[9.5px] leading-tight">
              <span className="text-slate-500 font-semibold">ঠিকানা:</span>{" "}
              <span className="font-semibold text-slate-800">
                {card.beneficiary.unionName}, ওয়ার্ড: {formatWardBn(card.beneficiary.wardNo)}, {upazila}
              </span>
            </div>
            <div className="truncate text-[8.5px]">
              <span className="text-slate-500 font-semibold">ভাতা:</span>{" "}
              <span className="font-extrabold" style={{ color: theme.accentColor }}>
                {benefitDisplay}
              </span>
            </div>
          </div>
        </div>

        {/* Right Larger High-Contrast QR Code Column (Front Only) */}
        <div className="w-[82px] shrink-0 flex flex-col items-center justify-center border-l border-slate-200/80 pl-1.5 gap-0.5">
          <div
            className="w-[74px] h-[74px] rounded-lg bg-white p-0.5 flex items-center justify-center shadow-xs"
            style={{ border: `1.2px solid ${theme.borderColor}80` }}
          >
            {qrDataUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={qrDataUrl}
                alt={`QR ${card.cardNumber}`}
                className="w-full h-full object-contain"
              />
            ) : (
              <span className="text-[7px] text-center text-slate-400 font-semibold leading-tight px-1">
                কার্ড নং তৈরি করুন
              </span>
            )}
          </div>
          <div className="text-[6.5px] text-center font-extrabold leading-tight" style={{ color: theme.badgeText }}>
            স্ক্যান করে যাচাই করুন
          </div>
        </div>
      </div>

      {/* Bottom Footer with Issue Date & Signature Line */}
      <div
        className="relative z-10 px-2.5 py-1 flex items-end justify-between text-[7px] text-slate-600 border-t"
        style={{
          borderColor: `${theme.borderColor}35`,
          backgroundColor: "#f8fafc",
        }}
      >
        <div>
          ইস্যু তারিখ: <span className="font-bold text-slate-800">{issueDate}</span>
        </div>
      </div>
    </div>
  );
}

/**
 * BACK SIDE OF CR80 (85.6mm x 54mm) SMART ALLOWANCE CARD
 * Classic layout with Missing/Return Info in upper space & Full-Width Barcode at bottom
 */
export function AllowanceCardBack({
  card,
  forPrint = false,
}: AllowanceCardProps) {
  const theme = getDepartmentCardTheme(card.department);
  const deptTitle = card.department.nameBn || card.department.name;
  const schemeTitle = card.scheme.nameBn || card.scheme.name;
  const upazila = card.beneficiary.upazilaName || "নেত্রকোণা সদর";
  const district = card.beneficiary.districtName || card.beneficiary.district || "নেত্রকোণা";

  const instructions = [
    "এই ভাতা কার্ডটি সম্পূর্ণ ব্যক্তিগত ও হস্তান্তরযোগ্য নয়।",
    "ভাতা বা সহায়তা উত্তোলনের সময় এই কার্ড ও মূল এনআইডি প্রদর্শন বাধ্যতামূলক।",
    "কার্ডটি হারানো বা নষ্ট হলে অবিলম্বে সংশ্লিষ্ট উপজেলা দপ্তরে অবহিত করুন।",
    "সামনের পাতার QR কোড মোবাইল দিয়ে স্ক্যান করে কার্ডের বৈধতা যাচাই করা যাবে।",
  ];

  return (
    <div
      className="allowance-cr80-card relative overflow-hidden bg-white select-none flex flex-col justify-between"
      style={{
        width: forPrint ? "85.6mm" : "100%",
        maxWidth: forPrint ? "85.6mm" : "360px",
        height: forPrint ? "54mm" : "227px",
        borderRadius: forPrint ? "2.8mm" : "12px",
        border: `1.5px solid ${theme.borderColor}`,
        boxShadow: forPrint ? "none" : "0 10px 26px -8px rgba(15, 23, 42, 0.2)",
        WebkitPrintColorAdjust: "exact",
        printColorAdjust: "exact",
      }}
    >
      {/* Decorative Subtle Pattern */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          backgroundImage: `radial-gradient(${theme.borderColor}18 0.8px, transparent 0.8px)`,
          backgroundSize: "8px 8px",
        }}
        aria-hidden="true"
      />

      {/* Top Official Accent Header */}
      <div
        className="relative z-10 px-2.5 py-1.5 text-white flex items-center justify-between border-b-2 border-amber-300/70"
        style={{
          background: theme.headerGradient,
          WebkitPrintColorAdjust: "exact",
          printColorAdjust: "exact",
        }}
      >
        <div className="text-[8.5px] font-extrabold tracking-wide">
          ভাতা কার্ড ব্যবহারের নির্দেশাবলী ও শর্তাবলী
        </div>
        <div className="font-mono text-[8px] font-black bg-white/20 px-1.5 py-0.5 rounded border border-white/35">
          {card.cardNumber || "PENDING"}
        </div>
      </div>

      {/* Back Body: Official Terms + Missing/Return Notice + Bespoke Department Artwork */}
      <div className="relative z-10 flex-1 px-2.5 py-1.5 flex items-center justify-between gap-2.5 text-slate-800">
        <div className="flex-1 min-w-0 flex flex-col justify-between h-full">
          <ol className="text-[7.2px] leading-[1.38] text-slate-700 space-y-0.5 list-none pl-0 font-medium">
            {instructions.map((text, idx) => (
              <li key={idx} className="flex items-start gap-1">
                <span className="font-extrabold text-slate-900 shrink-0">
                  {toBengaliDigits(idx + 1)}.
                </span>
                <span>{text}</span>
              </li>
            ))}
          </ol>

          <div className="space-y-1 mt-1">
            <div
              className="px-2 py-0.5 rounded text-[6.8px] font-bold leading-tight border truncate"
              style={{
                backgroundColor: theme.accentLight,
                borderColor: `${theme.borderColor}45`,
                color: theme.badgeText,
              }}
            >
              ইস্যুকারী প্রতিষ্ঠান: {deptTitle}, {upazila}, {district}।
            </div>
            <div className="text-[6.6px] font-semibold text-slate-600 leading-tight px-0.5">
              আপনি যদি কার্ডটি অরক্ষিদ অবস্থায় পেয়ে থাকেন তাহলে নিকটস্থ উপজেলা নির্বাহী অফিসারের কার্যালয়ে জমা দিন।
            </div>
          </div>
        </div>

        {/* Right Department & Allowance Artwork Emblem */}
        <div
          className="w-[90px] shrink-0 h-full flex flex-col items-center justify-center border-l pl-1.5 gap-0.5 text-center"
          style={{ borderColor: `${theme.borderColor}35` }}
        >
          <DepartmentWelfareArtwork theme={theme} />
          <div className="leading-tight w-full">
            <div className="text-[7px] font-black truncate" style={{ color: theme.accentColor }}>
              {schemeTitle}
            </div>
            <div className="text-[6px] font-bold text-slate-500">
              সামাজিক নিরাপত্তা কর্মসূচি
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Full-Width Barcode Strip */}
      <div
        className="relative z-10 px-2.5 py-1 border-t bg-white"
        style={{
          borderColor: `${theme.borderColor}35`,
        }}
      >
        <FullWidthBarcodeSvg value={card.cardNumber || `SSN-${theme.code}`} />
      </div>
    </div>
  );
}
