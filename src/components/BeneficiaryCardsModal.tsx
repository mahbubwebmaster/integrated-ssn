"use client";

import React, { useState, useEffect, useCallback } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import {
  X,
  Printer,
  Sparkles,
  QrCode,
  ExternalLink,
  Loader2,
  CheckCircle2,
  FileStack,
  CreditCard,
} from "lucide-react";
import {
  AllowanceCard,
  AllowanceCardBack,
  AllowanceCardRecord,
} from "@/components/AllowanceCard";

interface BeneficiaryCardsModalProps {
  mode: "SINGLE" | "BULK" | null;
  onClose: () => void;
  language: "bn" | "en";
  isUnionViewer: boolean;
  singleCards?: AllowanceCardRecord[];
  bulkFilters?: {
    search?: string;
    departmentId?: string;
    schemeId?: string;
    upazila?: string;
    union?: string;
    ward?: string;
  };
  onCardsUpdated?: () => void;
}

/**
 * Wraps a CR80 card with professional printer corner crop/cutting marks
 * and subtle dashed cut borders so lamination cutting is exact.
 */
function CutMarkCardFrame({ children }: { children: React.ReactNode }) {
  return (
    <div
      style={{
        position: "relative",
        padding: "2mm",
        border: "0.3mm dashed #94a3b8",
        borderRadius: "2mm",
        breakInside: "avoid",
        pageBreakInside: "avoid",
      }}
    >
      {/* Top-Left Corner Crop Mark */}
      <span
        style={{
          position: "absolute",
          top: "-1.5mm",
          left: "-1.5mm",
          width: "3.5mm",
          height: "3.5mm",
          borderTop: "0.45mm solid #334155",
          borderLeft: "0.45mm solid #334155",
        }}
      />
      {/* Top-Right Corner Crop Mark */}
      <span
        style={{
          position: "absolute",
          top: "-1.5mm",
          right: "-1.5mm",
          width: "3.5mm",
          height: "3.5mm",
          borderTop: "0.45mm solid #334155",
          borderRight: "0.45mm solid #334155",
        }}
      />
      {/* Bottom-Left Corner Crop Mark */}
      <span
        style={{
          position: "absolute",
          bottom: "-1.5mm",
          left: "-1.5mm",
          width: "3.5mm",
          height: "3.5mm",
          borderBottom: "0.45mm solid #334155",
          borderLeft: "0.45mm solid #334155",
        }}
      />
      {/* Bottom-Right Corner Crop Mark */}
      <span
        style={{
          position: "absolute",
          bottom: "-1.5mm",
          right: "-1.5mm",
          width: "3.5mm",
          height: "3.5mm",
          borderBottom: "0.45mm solid #334155",
          borderRight: "0.45mm solid #334155",
        }}
      />
      {children}
    </div>
  );
}

export function BeneficiaryCardsModal({
  mode,
  onClose,
  language,
  isUnionViewer,
  singleCards = [],
  bulkFilters,
  onCardsUpdated,
}: BeneficiaryCardsModalProps) {
  const isBn = language === "bn";

  const [cards, setCards] = useState<AllowanceCardRecord[]>([]);
  const [activeIndex, setActiveIndex] = useState(0);
  const [loading, setLoading] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [bulkLayout, setBulkLayout] = useState<"FRONT_BACK_4" | "FRONT_ONLY_8">("FRONT_BACK_4");
  const [isPrinting, setIsPrinting] = useState(false);

  const loadBulkCards = useCallback(async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      if (bulkFilters?.search) params.set("search", bulkFilters.search);
      if (bulkFilters?.departmentId) params.set("departmentId", bulkFilters.departmentId);
      if (bulkFilters?.schemeId && bulkFilters.schemeId !== "all") params.set("schemeId", bulkFilters.schemeId);
      if (bulkFilters?.upazila && bulkFilters.upazila !== "all") params.set("upazila", bulkFilters.upazila);
      if (bulkFilters?.union) params.set("union", bulkFilters.union);
      if (bulkFilters?.ward) params.set("ward", bulkFilters.ward);
      params.set("all", "true");

      const res = await fetch(`/api/cards?${params.toString()}`);
      const json = await res.json();
      if (json.success && Array.isArray(json.cards)) {
        setCards(json.cards);
      }
    } catch {
      setMessage({ type: "error", text: "কার্ড তালিকা লোড করতে সমস্যা হয়েছে।" });
    } finally {
      setLoading(false);
    }
  }, [bulkFilters]);

  useEffect(() => {
    if (!mode) return;
    setMessage(null);
    setActiveIndex(0);
    if (mode === "SINGLE") {
      setCards(singleCards);
    } else if (mode === "BULK") {
      loadBulkCards();
    }
  }, [mode, singleCards, loadBulkCards]);

  // Toggle body class for clean multi-page static portal printing (fixes Chromium position:fixed repeat bug!)
  useEffect(() => {
    if (isPrinting) {
      document.body.classList.add("printing-smart-cards");
    } else {
      document.body.classList.remove("printing-smart-cards");
    }
    return () => {
      document.body.classList.remove("printing-smart-cards");
    };
  }, [isPrinting]);

  useEffect(() => {
    const onAfterPrint = () => setIsPrinting(false);
    window.addEventListener("afterprint", onAfterPrint);
    return () => window.removeEventListener("afterprint", onAfterPrint);
  }, []);

  if (!mode) return null;

  const activeSingleCard = cards[activeIndex] || cards[0] || null;
  const generatedCards = cards.filter((c) => Boolean(c.cardNumber));
  const pendingCards = cards.filter((c) => !c.cardNumber);

  const handleGenerate = async (enrollmentIds?: string[], generateAllMissing?: boolean) => {
    if (isUnionViewer) return;
    try {
      setGenerating(true);
      setMessage(null);
      const res = await fetch("/api/cards/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          enrollmentIds,
          generateAllMissing,
          departmentId: bulkFilters?.departmentId || undefined,
          schemeId: bulkFilters?.schemeId !== "all" ? bulkFilters?.schemeId : undefined,
          upazila: bulkFilters?.upazila || undefined,
        }),
      });
      const json = await res.json();
      if (json.success) {
        setMessage({ type: "success", text: json.message || "কার্ড নম্বর তৈরি সম্পন্ন হয়েছে।" });
        if (Array.isArray(json.generated) && json.generated.length > 0) {
          const map = new Map<string, string>(
            json.generated.map((g: { enrollmentId: string; cardNumber: string }) => [g.enrollmentId, g.cardNumber])
          );
          setCards((prev) =>
            prev.map((c) => (map.has(c.enrollmentId) ? { ...c, cardNumber: map.get(c.enrollmentId)! } : c))
          );
        } else if (mode === "BULK") {
          await loadBulkCards();
        }
        onCardsUpdated?.();
      } else {
        setMessage({ type: "error", text: json.error || "কার্ড নম্বর তৈরি ব্যর্থ হয়েছে।" });
      }
    } catch {
      setMessage({ type: "error", text: "সার্ভারের সাথে সংযোগ ব্যর্থ হয়েছে।" });
    } finally {
      setGenerating(false);
    }
  };

  const triggerPrint = () => {
    setIsPrinting(true);
    setTimeout(() => {
      window.print();
    }, 500);
  };

  // Chunk bulk cards into exact A4 sheets (4 pairs = 8 faces, or 8 fronts)
  const cardsForBulkPrint = generatedCards.length > 0 ? generatedCards : cards;
  const chunkSize = bulkLayout === "FRONT_BACK_4" ? 4 : 8;
  const a4Pages: AllowanceCardRecord[][] = [];
  for (let i = 0; i < cardsForBulkPrint.length; i += chunkSize) {
    a4Pages.push(cardsForBulkPrint.slice(i, i + chunkSize));
  }

  // Render print portal directly on document.body with position: static so multi-page A4 never overlaps!
  const printPortal =
    isPrinting && typeof document !== "undefined"
      ? createPortal(
          <div id="smart-card-print-portal">
            <style>{`
              @media print {
                @page {
                  size: A4 portrait;
                  margin: 8mm;
                }
                body.printing-smart-cards > *:not(#smart-card-print-portal) {
                  display: none !important;
                }
                #smart-card-print-portal {
                  display: block !important;
                  position: static !important;
                  width: 100% !important;
                  background: #ffffff !important;
                  color: #0f172a !important;
                  -webkit-print-color-adjust: exact !important;
                  print-color-adjust: exact !important;
                }
                .smart-card-a4-page {
                  width: 100%;
                  page-break-after: always;
                  break-after: page;
                }
                .smart-card-a4-page:last-child {
                  page-break-after: auto;
                  break-after: auto;
                }
              }
              @media screen {
                #smart-card-print-portal {
                  display: none !important;
                }
              }
            `}</style>

            {mode === "SINGLE" && activeSingleCard && (
              <div style={{ paddingTop: "6mm" }}>
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    fontSize: "9px",
                    color: "#475569",
                    borderBottom: "0.3mm solid #cbd5e1",
                    paddingBottom: "2mm",
                    marginBottom: "6mm",
                  }}
                >
                  <span style={{ fontWeight: 700, color: "#0f172a" }}>
                    স্মার্ট ভাতা কার্ড (সামনে ও পেছনের পাতা • CR80 সাইজ 85.6mm × 54mm)
                  </span>
                  <span>✂ কোণার কাটিং মার্ক বরাবর কেটে ভাঁজ ও ল্যামিনেট করুন</span>
                </div>
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(2, auto)",
                    gap: "5mm",
                    justifyContent: "center",
                  }}
                >
                  <CutMarkCardFrame>
                    <AllowanceCard card={activeSingleCard} language={language} forPrint />
                  </CutMarkCardFrame>
                  <CutMarkCardFrame>
                    <AllowanceCardBack card={activeSingleCard} language={language} forPrint />
                  </CutMarkCardFrame>
                </div>
              </div>
            )}

            {mode === "BULK" &&
              a4Pages.map((pageCards, pIdx) => (
                <div key={pIdx} className="smart-card-a4-page">
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      fontSize: "8.5px",
                      color: "#475569",
                      borderBottom: "0.3mm solid #cbd5e1",
                      paddingBottom: "1.5mm",
                      marginBottom: "4mm",
                    }}
                  >
                    <span style={{ fontWeight: 700, color: "#0f172a" }}>
                      সমন্বিত সামাজিক নিরাপত্তা স্মার্ট ভাতা কার্ড শীট (নেত্রকোণা জেলা) • ✂ কোণার কাটিং মার্ক বরাবর কাটুন
                    </span>
                    <span style={{ fontWeight: 700 }}>
                      পৃষ্ঠা {pIdx + 1} / {a4Pages.length} • মোট {cardsForBulkPrint.length}টি কার্ড
                    </span>
                  </div>

                  {bulkLayout === "FRONT_BACK_4" ? (
                    <div style={{ display: "flex", flexDirection: "column", gap: "4.5mm" }}>
                      {pageCards.map((c) => (
                        <div
                          key={c.enrollmentId}
                          style={{
                            display: "grid",
                            gridTemplateColumns: "repeat(2, auto)",
                            gap: "5mm",
                            justifyContent: "center",
                            breakInside: "avoid",
                            pageBreakInside: "avoid",
                          }}
                        >
                          <CutMarkCardFrame>
                            <AllowanceCard card={c} language={language} forPrint />
                          </CutMarkCardFrame>
                          <CutMarkCardFrame>
                            <AllowanceCardBack card={c} language={language} forPrint />
                          </CutMarkCardFrame>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div
                      style={{
                        display: "grid",
                        gridTemplateColumns: "repeat(2, auto)",
                        gap: "4.5mm 5mm",
                        justifyContent: "center",
                      }}
                    >
                      {pageCards.map((c) => (
                        <CutMarkCardFrame key={c.enrollmentId}>
                          <AllowanceCard card={c} language={language} forPrint />
                        </CutMarkCardFrame>
                      ))}
                    </div>
                  )}
                </div>
              ))}
          </div>,
          document.body
        )
      : null;

  return (
    <>
      {printPortal}

      {/* ON-SCREEN MODAL UI */}
      <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-xs p-3 sm:p-4">
        <div className="bg-white rounded-3xl max-w-4xl w-full max-h-[92vh] overflow-hidden flex flex-col shadow-2xl border border-slate-200">
          {/* Modal Header */}
          <div className="bg-slate-900 text-white px-6 py-4 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-500/20 border border-emerald-400/40 flex items-center justify-center text-emerald-300">
                <CreditCard className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-black">
                  {mode === "SINGLE"
                    ? isBn
                      ? "স্মার্ট ভাতা কার্ড (সামনে ও পেছনের পাতা)"
                      : "Smart Allowance Card (Front & Back)"
                    : isBn
                    ? "A4 বাল্ক স্মার্ট ভাতা কার্ড জেনারেশন ও প্রিন্ট"
                    : "Bulk A4 Smart Allowance Card Generation & Print"}
                </h3>
                <p className="text-[11px] text-slate-300">
                  {isBn
                    ? "CR80 স্ট্যান্ডার্ড সাইজ (85.6mm × 54mm) • বড় QR কোড, দপ্তর আর্টওয়ার্ক ও কাটিং মার্কসহ"
                    : "CR80 Standard Size (85.6mm × 54mm) • Front QR Code, Dept Artwork & Crop Marks"}
                </p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="p-2 rounded-full hover:bg-white/10 text-slate-300 hover:text-white transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Modal Body */}
          <div className="p-5 sm:p-6 overflow-y-auto space-y-5 flex-1 bg-slate-50">
            {message && (
              <div
                className={`p-3 rounded-xl border text-xs font-bold flex items-center gap-2 ${
                  message.type === "success"
                    ? "bg-emerald-50 border-emerald-200 text-emerald-900"
                    : "bg-red-50 border-red-200 text-red-900"
                }`}
              >
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{message.text}</span>
              </div>
            )}

            {loading ? (
              <div className="py-16 text-center space-y-3">
                <Loader2 className="w-8 h-8 animate-spin text-emerald-600 mx-auto" />
                <p className="text-xs font-bold text-slate-600">
                  {isBn ? "সক্রিয় ভাতা কার্ড প্রস্তুত হচ্ছে..." : "Loading active allowance cards..."}
                </p>
              </div>
            ) : mode === "SINGLE" ? (
              activeSingleCard ? (
                <div className="space-y-4">
                  {cards.length > 1 && (
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-bold text-slate-600">
                        {isBn ? "কর্মসূচি নির্বাচন করুন:" : "Select Scheme:"}
                      </span>
                      {cards.map((c, idx) => (
                        <button
                          key={c.enrollmentId}
                          onClick={() => setActiveIndex(idx)}
                          className={`px-3 py-1 rounded-lg text-xs font-bold border ${
                            idx === activeIndex
                              ? "bg-slate-900 text-white border-slate-900"
                              : "bg-white text-slate-700 border-slate-300 hover:bg-slate-100"
                          }`}
                        >
                          {c.scheme.nameBn || c.scheme.name}
                        </button>
                      ))}
                    </div>
                  )}

                  {/* Front & Back Side-by-Side Preview */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-start justify-items-center">
                    <div className="space-y-2 w-full flex flex-col items-center">
                      <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                        {isBn ? "সামনের পাতা (Front Side — QR কোডসহ)" : "Front Side (with QR)"}
                      </span>
                      <AllowanceCard card={activeSingleCard} language={language} />
                    </div>
                    <div className="space-y-2 w-full flex flex-col items-center">
                      <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                        {isBn ? "পেছনের পাতা (Back Side — দপ্তর আর্টওয়ার্ক)" : "Back Side (Dept Artwork)"}
                      </span>
                      <AllowanceCardBack card={activeSingleCard} language={language} />
                    </div>
                  </div>
                </div>
              ) : (
                <div className="py-12 text-center text-sm font-bold text-slate-500">
                  {isBn ? "এই উপকারভোগীর কোনো সক্রিয় ভাতা পাওয়া যায়নি।" : "No active enrollment found."}
                </div>
              )
            ) : (
              /* BULK MODE */
              <div className="space-y-4">
                <div className="grid grid-cols-3 gap-3">
                  <div className="bg-white rounded-xl p-3 border border-slate-200 text-center">
                    <div className="text-[11px] font-bold text-slate-500">
                      {isBn ? "মোট সক্রিয় কার্ড" : "Total Active"}
                    </div>
                    <div className="text-xl font-black text-slate-900">{cards.length}</div>
                  </div>
                  <div className="bg-emerald-50 rounded-xl p-3 border border-emerald-200 text-center">
                    <div className="text-[11px] font-bold text-emerald-700">
                      {isBn ? "কার্ড নং প্রস্তুত" : "Generated"}
                    </div>
                    <div className="text-xl font-black text-emerald-800">{generatedCards.length}</div>
                  </div>
                  <div className="bg-amber-50 rounded-xl p-3 border border-amber-200 text-center">
                    <div className="text-[11px] font-bold text-amber-700">
                      {isBn ? "কার্ড নং অপেক্ষমাণ" : "Pending ID"}
                    </div>
                    <div className="text-xl font-black text-amber-800">{pendingCards.length}</div>
                  </div>
                </div>

                {/* Layout Selector */}
                <div className="bg-white rounded-2xl p-3.5 border border-slate-200 flex flex-wrap items-center justify-between gap-3">
                  <span className="text-xs font-bold text-slate-700">
                    {isBn ? "A4 প্রিন্ট লেআউট নির্বাচন করুন:" : "Select A4 Print Layout:"}
                  </span>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setBulkLayout("FRONT_BACK_4")}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-all cursor-pointer ${
                        bulkLayout === "FRONT_BACK_4"
                          ? "bg-emerald-700 text-white border-emerald-700"
                          : "bg-slate-50 text-slate-700 border-slate-300 hover:bg-slate-100"
                      }`}
                    >
                      {isBn ? "সামনে + পেছনে একসাথে (৪ জোড়া / A4 পেজ)" : "Front + Back Pairs (4/page)"}
                    </button>
                    <button
                      type="button"
                      onClick={() => setBulkLayout("FRONT_ONLY_8")}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-all cursor-pointer ${
                        bulkLayout === "FRONT_ONLY_8"
                          ? "bg-emerald-700 text-white border-emerald-700"
                          : "bg-slate-50 text-slate-700 border-slate-300 hover:bg-slate-100"
                      }`}
                    >
                      {isBn ? "শুধু সামনের পাতা (৮টি কার্ড / A4 পেজ)" : "Front Only (8/page)"}
                    </button>
                  </div>
                </div>

                {/* Sample Preview of first card Front & Back */}
                {cards.length > 0 && (
                  <div className="space-y-2">
                    <div className="text-xs font-bold text-slate-500">
                      {isBn
                        ? `নমুনা প্রিভিউ (মোট ${cards.length}টি কার্ড • ${a4Pages.length}টি A4 পৃষ্ঠা):`
                        : `Sample Preview (${cards.length} cards • ${a4Pages.length} A4 pages):`}
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 justify-items-center">
                      <AllowanceCard card={cards[0]} language={language} />
                      <AllowanceCardBack card={cards[0]} language={language} />
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Modal Footer Actions */}
          <div className="px-6 py-4 bg-white border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              {mode === "SINGLE" && activeSingleCard && !activeSingleCard.cardNumber && !isUnionViewer && (
                <button
                  onClick={() => handleGenerate([activeSingleCard.enrollmentId])}
                  disabled={generating}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs cursor-pointer"
                >
                  {generating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                  <span>{isBn ? "স্বয়ংক্রিয় কার্ড নং তৈরি করুন" : "Auto-Generate Card ID"}</span>
                </button>
              )}

              {mode === "SINGLE" && activeSingleCard?.cardNumber && (
                <Link
                  href={`/verify/${encodeURIComponent(activeSingleCard.cardNumber)}`}
                  target="_blank"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-bold"
                >
                  <QrCode className="w-4 h-4 text-emerald-700" />
                  <span>{isBn ? "QR ভেরিফিকেশন পেজ" : "QR Verify Page"}</span>
                  <ExternalLink className="w-3.5 h-3.5 text-slate-400" />
                </Link>
              )}

              {mode === "BULK" && pendingCards.length > 0 && !isUnionViewer && (
                <button
                  onClick={() => handleGenerate(undefined, true)}
                  disabled={generating}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs cursor-pointer"
                >
                  {generating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                  <span>
                    {isBn
                      ? `সব কার্ড নং তৈরি করুন (${pendingCards.length}টি)`
                      : `Generate All Missing (${pendingCards.length})`}
                  </span>
                </button>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={onClose}
                className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                {isBn ? "বন্ধ করুন" : "Close"}
              </button>
              <button
                onClick={triggerPrint}
                disabled={cards.length === 0 || loading}
                className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-extrabold shadow-md disabled:opacity-40 cursor-pointer"
              >
                {mode === "SINGLE" ? <Printer className="w-4 h-4" /> : <FileStack className="w-4 h-4" />}
                <span>
                  {mode === "SINGLE"
                    ? isBn
                      ? "একক কার্ড প্রিন্ট (সামনে ও পেছনে)"
                      : "Print Single Card (Front & Back)"
                    : isBn
                    ? `A4 বাল্ক প্রিন্ট (${cardsForBulkPrint.length}টি)`
                    : `Bulk A4 Print (${cardsForBulkPrint.length})`}
                </span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
