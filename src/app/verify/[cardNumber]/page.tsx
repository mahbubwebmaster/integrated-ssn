"use client";

import React, { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import {
  CheckCircle2,
  XCircle,
  AlertTriangle,
  ShieldCheck,
  Building2,
  MapPin,
  CreditCard,
  Calendar,
  User,
  Phone,
  Loader2,
  ArrowLeft,
} from "lucide-react";
import { getDepartmentCardTheme } from "@/lib/card-theme";

interface VerifyResponse {
  success: boolean;
  found?: boolean;
  valid?: boolean;
  status?: string;
  error?: string;
  card?: {
    cardNumber: string;
    issuedAt: string;
    beneficiaryNameBn: string;
    beneficiaryNameEn: string | null;
    guardianName: string;
    gender: string;
    maskedNid: string | null;
    maskedBrn: string | null;
    maskedMobile: string;
    district: string;
    upazilaName: string;
    unionName: string;
    wardNo: string;
    scheme: {
      name: string;
      nameBn?: string | null;
      nameEn?: string | null;
      monthlyAmount: number;
      frequency: string;
      benefitType?: string;
      commodityNameBn?: string | null;
      commodityQuantity?: number | null;
      commodityUnitBn?: string | null;
    };
    department: {
      id: string;
      name: string;
      nameBn?: string | null;
      nameEn?: string | null;
    };
  };
}

export default function VerifyAllowanceCardPage() {
  const params = useParams();
  const cardNumber = typeof params?.cardNumber === "string" ? decodeURIComponent(params.cardNumber) : "";

  const [loading, setLoading] = useState(true);
  const [result, setResult] = useState<VerifyResponse | null>(null);

  useEffect(() => {
    if (!cardNumber) {
      setLoading(false);
      return;
    }

    fetch(`/api/cards/verify/${encodeURIComponent(cardNumber)}`, { cache: "no-store" })
      .then((res) => res.json())
      .then((data: VerifyResponse) => {
        setResult(data);
      })
      .catch(() => {
        setResult({
          success: false,
          valid: false,
          error: "যাচাইকরণ সার্ভারের সাথে সংযোগ করা যায়নি। অনুগ্রহ করে পুনরায় চেষ্টা করুন।",
        });
      })
      .finally(() => setLoading(false));
  }, [cardNumber]);

  const theme = getDepartmentCardTheme(result?.card?.department);

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-900 via-slate-800 to-slate-900 py-8 px-4 flex flex-col items-center justify-center">
      <div className="w-full max-w-lg space-y-4">
        {/* Official Government Top Banner */}
        <div className="text-center text-white space-y-2 pb-2">
          <div className="w-16 h-16 rounded-full bg-white p-1.5 mx-auto shadow-xl border-2 border-emerald-400/60 flex items-center justify-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/bd-gov-logo.webp"
              alt="গণপ্রজাতন্ত্রী বাংলাদেশ সরকার"
              className="w-full h-full object-contain"
            />
          </div>
          <p className="text-xs font-semibold text-emerald-300 tracking-wide">
            গণপ্রজাতন্ত্রী বাংলাদেশ সরকার • জেলা প্রশাসন, নেত্রকোণা
          </p>
          <h1 className="text-xl font-black tracking-tight">
            স্মার্ট ভাতা কার্ড অনলাইন যাচাইকরণ
          </h1>
        </div>

        {/* Main Verification Card */}
        <div className="bg-white rounded-3xl shadow-2xl overflow-hidden border border-slate-200">
          {loading ? (
            <div className="p-12 text-center space-y-3">
              <Loader2 className="w-10 h-10 animate-spin text-emerald-600 mx-auto" />
              <p className="text-sm font-bold text-slate-700">
                সরকারি ডাটাবেজে কার্ডটি যাচাই করা হচ্ছে...
              </p>
              <p className="text-xs font-mono text-slate-500">{cardNumber}</p>
            </div>
          ) : !result?.found || !result.card ? (
            <div className="p-8 text-center space-y-4">
              <div className="w-16 h-16 rounded-full bg-red-100 text-red-600 mx-auto flex items-center justify-center">
                <XCircle className="w-10 h-10" />
              </div>
              <div className="space-y-1">
                <h2 className="text-lg font-black text-red-700">
                  কার্ডটি পাওয়া যায়নি (Invalid Card)
                </h2>
                <p className="text-xs text-slate-600">
                  {result?.error || "প্রদত্ত কার্ড নম্বরটি সরকারি সামাজিক নিরাপত্তা ডাটাবেজে নিবন্ধিত নয়।"}
                </p>
              </div>
              <div className="inline-block px-3 py-1.5 rounded-xl bg-slate-100 font-mono text-xs font-bold text-slate-700">
                {cardNumber || "—"}
              </div>
            </div>
          ) : (
            <>
              {/* Department Header */}
              <div
                className="p-5 text-white flex items-center justify-between gap-3"
                style={{ background: theme.headerGradient }}
              >
                <div>
                  <div className="text-[11px] font-semibold text-white/85 flex items-center gap-1.5">
                    <Building2 className="w-3.5 h-3.5" />
                    <span>{result.card.department.nameBn || result.card.department.name}</span>
                  </div>
                  <div className="text-base font-black mt-0.5">
                    {result.card.scheme.nameBn || result.card.scheme.name}
                  </div>
                </div>
                <span className="px-2.5 py-1 rounded-lg bg-white/20 border border-white/30 text-xs font-black">
                  {theme.code}
                </span>
              </div>

              {/* Authenticity Status Banner */}
              <div
                className={`px-5 py-4 flex items-center gap-3 border-b ${
                  result.valid
                    ? "bg-emerald-50 border-emerald-200 text-emerald-900"
                    : "bg-red-50 border-red-200 text-red-900"
                }`}
              >
                {result.valid ? (
                  <CheckCircle2 className="w-8 h-8 text-emerald-600 shrink-0" />
                ) : (
                  <AlertTriangle className="w-8 h-8 text-red-600 shrink-0" />
                )}
                <div>
                  <div className="text-sm font-black">
                    {result.valid
                      ? "বৈধ ও সক্রিয় ভাতা কার্ড (Verified Active)"
                      : result.status === "SUSPENDED"
                      ? "এই ভাতা কার্ডটি স্থগিত করা হয়েছে (Suspended)"
                      : result.status === "ARCHIVED"
                      ? "এই ভাতা কার্ডটি আর্কাইভকৃত (Archived)"
                      : `কার্ডের অবস্থা: ${result.status}`}
                  </div>
                  <div className="text-xs opacity-80">
                    {result.valid
                      ? "সমন্বিত সামাজিক নিরাপত্তা ডাটাবেজ দ্বারা সরাসরি যাচাইকৃত।"
                      : "এই কার্ডের মাধ্যমে বর্তমানে কোনো ভাতা প্রযোজ্য নয়।"}
                  </div>
                </div>
              </div>

              {/* Card Details */}
              <div className="p-5 space-y-3 text-xs">
                <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-200">
                  <span className="text-slate-500 font-bold flex items-center gap-1.5">
                    <CreditCard className="w-4 h-4 text-slate-400" />
                    ভাতা কার্ড নম্বর
                  </span>
                  <span className="font-mono font-black text-slate-900 text-sm">
                    {result.card.cardNumber}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                    <div className="text-[10px] font-bold text-slate-400 uppercase flex items-center gap-1">
                      <User className="w-3 h-3" /> সুবিধাভোগীর নাম
                    </div>
                    <div className="font-black text-slate-900 text-sm mt-0.5">
                      {result.card.beneficiaryNameBn}
                    </div>
                    {result.card.beneficiaryNameEn && (
                      <div className="text-[11px] text-slate-500">
                        {result.card.beneficiaryNameEn}
                      </div>
                    )}
                  </div>

                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                    <div className="text-[10px] font-bold text-slate-400 uppercase">
                      পিতা / স্বামীর নাম
                    </div>
                    <div className="font-bold text-slate-900 text-sm mt-0.5">
                      {result.card.guardianName}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                    <div className="text-[10px] font-bold text-slate-400 uppercase">
                      {result.card.maskedNid ? "এনআইডি (সুরক্ষিত)" : "জন্ম নিবন্ধন"}
                    </div>
                    <div className="font-mono font-bold text-slate-800 mt-0.5">
                      {result.card.maskedNid || result.card.maskedBrn || "—"}
                    </div>
                  </div>

                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                    <div className="text-[10px] font-bold text-slate-400 uppercase flex items-center gap-1">
                      <Phone className="w-3 h-3" /> মোবাইল (সুরক্ষিত)
                    </div>
                    <div className="font-mono font-bold text-slate-800 mt-0.5">
                      {result.card.maskedMobile}
                    </div>
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-slate-50 border border-slate-100 flex items-start gap-2">
                  <MapPin className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <div>
                    <div className="text-[10px] font-bold text-slate-400 uppercase">ঠিকানা</div>
                    <div className="font-bold text-slate-800">
                      {result.card.unionName}, ওয়ার্ড নং-{result.card.wardNo},{" "}
                      {result.card.upazilaName}, {result.card.district}
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-[11px] text-slate-500">
                  <span className="flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5" />
                    ইস্যু তারিখ:{" "}
                    <strong className="text-slate-700">
                      {new Date(result.card.issuedAt).toLocaleDateString("bn-BD")}
                    </strong>
                  </span>
                  <span className="flex items-center gap-1 text-emerald-700 font-bold">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    সমন্বিত SSN পোর্টাল
                  </span>
                </div>
              </div>
            </>
          )}
        </div>

        {/* Footer Back Link */}
        <div className="text-center">
          <Link
            href="/login"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-300 hover:text-white transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>অফিসিয়াল পোর্টাল লগইন</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
