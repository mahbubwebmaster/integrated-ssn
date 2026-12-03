export interface FieldInvestigationReport {
  inspectionDate: string; // YYYY-MM-DD
  inspectorName: string;
  inspectorDesignation?: string;
  attachmentDataUrl?: string | null;
  attachmentName?: string | null;
}

const REPORT_MARKER = "\n---FIELD_REPORT_JSON---\n";

/**
 * Encodes a removal request reason together with an optional Field Investigation Report
 * into a backward-compatible string for storage in RemovalRequest.requestReason.
 */
export function encodeReasonWithFieldReport(
  reasonText: string,
  fieldReport?: FieldInvestigationReport | null
): string {
  const cleanReason = (reasonText || "").trim();
  if (!fieldReport) return cleanReason;

  const hasData =
    Boolean(fieldReport.inspectionDate) ||
    Boolean(fieldReport.inspectorName) ||
    Boolean(fieldReport.attachmentDataUrl);

  if (!hasData) return cleanReason;

  const payload: FieldInvestigationReport = {
    inspectionDate: fieldReport.inspectionDate || new Date().toISOString().split("T")[0],
    inspectorName: (fieldReport.inspectorName || "").trim(),
    inspectorDesignation: (fieldReport.inspectorDesignation || "").trim() || undefined,
    attachmentDataUrl: fieldReport.attachmentDataUrl || null,
    attachmentName: fieldReport.attachmentName || null,
  };

  return `${cleanReason}${REPORT_MARKER}${JSON.stringify(payload)}`;
}

/**
 * Parses RemovalRequest.requestReason back into plain reason text + structured Field Report.
 * 100% backward-compatible with legacy plain-text reasons.
 */
export function parseReasonWithFieldReport(raw?: string | null): {
  reasonText: string;
  fieldReport: FieldInvestigationReport | null;
} {
  if (!raw) return { reasonText: "", fieldReport: null };

  const idx = raw.indexOf(REPORT_MARKER);
  if (idx === -1) {
    return { reasonText: raw, fieldReport: null };
  }

  const reasonText = raw.slice(0, idx).trim();
  const jsonPart = raw.slice(idx + REPORT_MARKER.length).trim();

  try {
    const parsed = JSON.parse(jsonPart) as FieldInvestigationReport;
    return { reasonText, fieldReport: parsed };
  } catch {
    return { reasonText, fieldReport: null };
  }
}

/**
 * Compresses an uploaded report image on the client (max 1000px JPEG ~80-120 KB)
 * for fast storage and crisp viewing in UNO Approval Inbox.
 */
export function compressReportImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (evt) => {
      const rawDataUrl = evt.target?.result as string;
      const img = new Image();
      img.onload = () => {
        const MAX_DIM = 1000;
        let { width, height } = img;
        if (width > MAX_DIM || height > MAX_DIM) {
          if (width > height) {
            height = Math.round((height * MAX_DIM) / width);
            width = MAX_DIM;
          } else {
            width = Math.round((width * MAX_DIM) / height);
            height = MAX_DIM;
          }
        }
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (ctx) {
          ctx.drawImage(img, 0, 0, width, height);
          resolve(canvas.toDataURL("image/jpeg", 0.78));
        } else {
          resolve(rawDataUrl);
        }
      };
      img.onerror = () => resolve(rawDataUrl);
      img.src = rawDataUrl;
    };
    reader.onerror = () => reject(new Error("Failed to read file"));
    reader.readAsDataURL(file);
  });
}
