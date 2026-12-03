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
 * Custom Department & Welfare Vector Artwork for the Back Side of the Card
 */
function DepartmentWelfareArtwork({ theme }: { theme: DepartmentCardTheme }) {
  return (
    <svg
      viewBox="0 0 100 100"
      className="w-[68px] h-[68px] shrink-0"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`art-grad-${theme.code}`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={theme.headerBg} stopOpacity="0.16" />
          <stop offset="100%" stopColor={theme.accentColor} stopOpacity="0.32" />
        </linearGradient>
      </defs>

      {/* Outer decorative guilloche rings */}
      <circle
        cx="50"
        cy="50"
        r="46"
        fill={`url(#art-grad-${theme.code})`}
        stroke={theme.borderColor}
        strokeWidth="1.5"
        strokeDasharray="3 2"
      />
      <circle
        cx="50"
        cy="50"
        r="39"
        fill="#ffffff"
        fillOpacity="0.88"
        stroke={theme.accentColor}
        strokeWidth="1.2"
      />

      {/* Department-specific emblem artwork */}
      {theme.code === "DSS" && (
        <g fill="none" stroke={theme.accentColor} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
          {/* Caring hands & heart/community emblem */}
          <path d="M50 31 C45 24, 34 26, 34 35 C34 44, 50 53, 50 53 C50 53, 66 44, 66 35 C66 26, 55 24, 50 31 Z" fill={theme.badgeBg} />
          <path d="M24 58 C29 54, 36 56, 42 61 L50 61" />
          <path d="M76 58 C71 54, 64 56, 58 61 L50 61" />
          <path d="M27 66 C35 72, 65 72, 73 66" strokeWidth="2.2" />
        </g>
      )}

      {theme.code === "DWA" && (
        <g fill="none" stroke={theme.accentColor} strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
          {/* Empowering lotus & wellness emblem */}
          <path d="M50 26 C56 36, 56 48, 50 58 C44 48, 44 36, 50 26 Z" fill={theme.badgeBg} />
          <path d="M50 58 C38 52, 30 42, 32 32 C41 36, 46 46, 50 58 Z" fill={theme.badgeBg} fillOpacity="0.65" />
          <path d="M50 58 C62 52, 70 42, 68 32 C59 36, 54 46, 50 58 Z" fill={theme.badgeBg} fillOpacity="0.65" />
          <path d="M28 65 Q50 75 72 65" />
        </g>
      )}

      {theme.code === "FOOD" && (
        <g fill="none" stroke={theme.accentColor} strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
          {/* Golden grain / wheat sheaves & bowl */}
          <path d="M50 24 L50 56" />
          <path d="M50 32 C42 30, 39 25, 42 22 C47 23, 50 28, 50 32 Z" fill={theme.badgeBg} />
          <path d="M50 32 C58 30, 61 25, 58 22 C53 23, 50 28, 50 32 Z" fill={theme.badgeBg} />
          <path d="M50 42 C41 40, 37 35, 40 31 C46 33, 50 38, 50 42 Z" fill={theme.badgeBg} />
          <path d="M50 42 C59 40, 63 35, 60 31 C54 33, 50 38, 50 42 Z" fill={theme.badgeBg} />
          <path d="M30 58 H70 C68 68, 60 73, 50 73 C40 73, 32 68, 30 58 Z" fill={theme.badgeBg} />
        </g>
      )}

      {theme.code === "DDM" && (
        <g fill="none" stroke={theme.accentColor} strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
          {/* Protective relief shield & sun */}
          <path d="M50 23 L70 31 V49 C70 62, 61 70, 50 75 C39 70, 30 62, 30 49 V31 L50 23 Z" fill={theme.badgeBg} />
          <path d="M41 49 L47 55 L60 42" strokeWidth="3" />
        </g>
      )}

      {(theme.code === "TCB" || theme.code === "SSN") && (
        <g fill="none" stroke={theme.accentColor} strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
          {/* Social Safety Net shield & star */}
          <path d="M50 23 L70 31 V49 C70 62, 61 70, 50 75 C39 70, 30 62, 30 49 V31 L50 23 Z" fill={theme.badgeBg} />
          <polygon points="50,35 53.5,43 62,43.8 55.5,49.5 57.5,58 50,53.5 42.5,58 44.5,49.5 38,43.8 46.5,43" fill={theme.accentColor} stroke="none" />
        </g>
      )}
    </svg>
  );
}

/**
 * FRONT SIDE OF CR80 (85.6mm x 54mm) SMART ALLOWANCE CARD
 * Upgraded Premium Design with Larger Front QR Code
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

  const issueDate = new Date(card.startDate).toLocaleDateString(
    language === "bn" ? "bn-BD" : "en-GB"
  );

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
        {/* Top-Left Official Bangladesh Government Logo */}
        <div className="w-8 h-8 rounded-full bg-white p-0.5 flex items-center justify-center shrink-0 shadow-xs border border-amber-200 overflow-hidden">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/bd-gov-logo.webp"
            alt="বাংলাদেশ সরকার"
            className="w-full h-full object-contain"
          />
        </div>

        <div className="min-w-0 flex-1 leading-tight">
          <div className="text-[7.5px] font-semibold tracking-wide text-amber-100 truncate">
            গণপ্রজাতন্ত্রী বাংলাদেশ সরকার • জেলা প্রশাসন, {district}
          </div>
          <div className="text-[10.5px] font-extrabold text-white truncate">
            {deptTitle}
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
        <div className="flex-1 min-w-0 flex flex-col justify-between text-[8.5px] leading-[1.35]">
          <div>
            <div className="text-[11px] font-black text-slate-950 truncate leading-tight">
              {citizenNameBn}
            </div>
            {card.beneficiary.nameEn && (
              <div className="text-[7.5px] font-semibold text-slate-500 uppercase truncate">
                {card.beneficiary.nameEn}
              </div>
            )}
          </div>

          <div className="space-y-0.5 mt-0.5">
            <div className="truncate">
              <span className="text-slate-500 font-semibold">পিতা/স্বামী:</span>{" "}
              <span className="font-bold text-slate-900">{guardianName}</span>
            </div>
            <div className="truncate">
              <span className="text-slate-500 font-semibold">{idLabel}:</span>{" "}
              <span className="font-mono font-bold text-slate-900">{idValue}</span>
            </div>
            <div className="truncate">
              <span className="text-slate-500 font-semibold">ঠিকানা:</span>{" "}
              <span className="font-semibold text-slate-800">
                {card.beneficiary.unionName}, ওয়ার্ড-{toBengaliDigits(card.beneficiary.wardNo)}, {upazila}
              </span>
            </div>
            <div className="flex items-center justify-between gap-1 pt-0.5">
              <span className="truncate">
                <span className="text-slate-500 font-semibold">ভাতা:</span>{" "}
                <span className="font-extrabold" style={{ color: theme.accentColor }}>
                  {benefitDisplay}
                </span>
              </span>
              {card.beneficiary.mobile && (
                <span className="font-mono text-[7.5px] font-bold text-slate-700 shrink-0">
                  {card.beneficiary.mobile}
                </span>
              )}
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
          ইস্যু: <span className="font-bold text-slate-800">{issueDate}</span>
        </div>
        <div className="text-right">
          <div className="w-22 border-t border-slate-500 pt-0.5 font-bold text-slate-800 text-center">
            দপ্তর কর্মকর্তার স্বাক্ষর
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * BACK SIDE OF CR80 (85.6mm x 54mm) SMART ALLOWANCE CARD
 * Features Department & Welfare Artwork (No duplicate QR code)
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

      {/* Back Body: Official Terms + Bespoke Department & Welfare Artwork */}
      <div className="relative z-10 flex-1 px-2.5 py-2 flex items-center justify-between gap-2.5 text-slate-800">
        <div className="flex-1 min-w-0 flex flex-col justify-between h-full">
          <ol className="text-[7.5px] leading-[1.45] text-slate-700 space-y-1 list-decimal pl-3 font-medium">
            <li>এই ভাতা কার্ডটি সম্পূর্ণ ব্যক্তিগত ও হস্তান্তরযোগ্য নয়।</li>
            <li>ভাতা বা সহায়তা উত্তোলনের সময় এই কার্ড ও মূল এনআইডি প্রদর্শন বাধ্যতামূলক।</li>
            <li>কার্ডটি হারানো বা নষ্ট হলে অবিলম্বে সংশ্লিষ্ট উপজেলা দপ্তরে অবহিত করুন।</li>
            <li>সামনের পাতার QR কোড মোবাইল দিয়ে স্ক্যান করে কার্ডের বৈধতা যাচাই করা যাবে।</li>
          </ol>

          <div
            className="mt-1.5 px-2 py-1 rounded text-[7px] font-bold leading-tight border"
            style={{
              backgroundColor: theme.accentLight,
              borderColor: `${theme.borderColor}45`,
              color: theme.badgeText,
            }}
          >
            ইস্যুকারী: {deptTitle}, {upazila}, {district}।
          </div>
        </div>

        {/* Right Department & Allowance Artwork Emblem */}
        <div
          className="w-[84px] shrink-0 h-full flex flex-col items-center justify-center border-l pl-2 gap-1 text-center"
          style={{ borderColor: `${theme.borderColor}35` }}
        >
          <DepartmentWelfareArtwork theme={theme} />
          <div className="leading-tight">
            <div className="text-[7px] font-black truncate max-w-[78px]" style={{ color: theme.accentColor }}>
              {schemeTitle}
            </div>
            <div className="text-[6px] font-bold text-slate-500">
              সামাজিক নিরাপত্তা কর্মসূচি
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Official Return Footer */}
      <div
        className="relative z-10 px-2.5 py-1 flex items-center justify-between text-[7px] text-slate-600 border-t"
        style={{
          borderColor: `${theme.borderColor}35`,
          backgroundColor: "#f8fafc",
        }}
      >
        <span className="font-semibold">
          পাওয়া গেলে নিকটস্থ উপজেলা নির্বাহী অফিসারের কার্যালয়ে জমা দিন।
        </span>
        <span className="font-black" style={{ color: theme.accentColor }}>
          SSN-{theme.code}
        </span>
      </div>
    </div>
  );
}
