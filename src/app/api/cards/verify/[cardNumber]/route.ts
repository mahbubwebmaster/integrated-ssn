import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { maskIdentifier, maskMobile } from "@/lib/card-theme";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ cardNumber: string }> }
) {
  try {
    const ip = getClientIp(request);
    const limit = checkRateLimit(`card_verify:${ip}`, 30, 60 * 1000);
    if (!limit.allowed) {
      return NextResponse.json(
        {
          success: false,
          valid: false,
          error: "অতিরিক্ত যাচাই অনুরোধ করা হয়েছে। অনুগ্রহ করে ১ মিনিট পর আবার চেষ্টা করুন।",
        },
        {
          status: 429,
          headers: { "Retry-After": String(limit.retryAfterSeconds) },
        }
      );
    }

    const { cardNumber } = await params;
    const decoded = decodeURIComponent(cardNumber || "").trim();

    if (!decoded || decoded.length > 64) {
      return NextResponse.json(
        { success: false, valid: false, error: "অবৈধ কার্ড নম্বর (Invalid card number)." },
        { status: 400 }
      );
    }

    const enrollment = await prisma.enrollment.findFirst({
      where: {
        cardNumber: { equals: decoded, mode: "insensitive" },
      },
      include: {
        beneficiary: {
          select: {
            fullName: true,
            nameBn: true,
            nameEn: true,
            fatherName: true,
            guardianName: true,
            gender: true,
            nid: true,
            brn: true,
            mobile: true,
            district: true,
            districtName: true,
            upazilaName: true,
            unionName: true,
            wardNo: true,
          },
        },
        scheme: {
          select: {
            name: true,
            nameBn: true,
            nameEn: true,
            monthlyAmount: true,
            frequency: true,
            benefitType: true,
            commodityNameBn: true,
            commodityNameEn: true,
            commodityQuantity: true,
            commodityUnitBn: true,
            commodityUnitEn: true,
            department: {
              select: {
                id: true,
                name: true,
                nameBn: true,
                nameEn: true,
              },
            },
          },
        },
      },
    });

    if (!enrollment) {
      return NextResponse.json(
        {
          success: true,
          found: false,
          valid: false,
          error: "এই কার্ড নম্বরটি সরকারি সামাজিক নিরাপত্তা ডাটাবেজে পাওয়া যায়নি।",
        },
        { status: 404 }
      );
    }

    const normalizedStatus = (enrollment.status || "").toUpperCase();
    const isActive =
      (normalizedStatus === "ACTIVE") && !enrollment.isArchived;

    return NextResponse.json(
      {
        success: true,
        found: true,
        valid: isActive,
        status: enrollment.isArchived ? "ARCHIVED" : normalizedStatus,
        card: {
          cardNumber: enrollment.cardNumber,
          issuedAt: enrollment.startDate.toISOString(),
          beneficiaryNameBn: enrollment.beneficiary.nameBn || enrollment.beneficiary.fullName,
          beneficiaryNameEn: enrollment.beneficiary.nameEn || null,
          guardianName: enrollment.beneficiary.fatherName || enrollment.beneficiary.guardianName,
          gender: enrollment.beneficiary.gender,
          maskedNid: enrollment.beneficiary.nid ? maskIdentifier(enrollment.beneficiary.nid) : null,
          maskedBrn: enrollment.beneficiary.brn ? maskIdentifier(enrollment.beneficiary.brn) : null,
          maskedMobile: maskMobile(enrollment.beneficiary.mobile),
          district: enrollment.beneficiary.districtName || enrollment.beneficiary.district || "নেত্রকোণা",
          upazilaName: enrollment.beneficiary.upazilaName,
          unionName: enrollment.beneficiary.unionName,
          wardNo: enrollment.beneficiary.wardNo,
          scheme: enrollment.scheme,
          department: enrollment.scheme.department,
        },
      },
      {
        headers: {
          "Cache-Control": "no-store",
        },
      }
    );
  } catch (error: unknown) {
    console.error("Card verification error:", error);
    const message = error instanceof Error ? error.message : "Internal Server Error";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
