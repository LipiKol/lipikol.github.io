export type BatchSizeOption = 1 | 5 | 10;

export type ProcessingMode = "smart" | "vision" | "fast_text";

export type DocxFontOption =
  | "Kalpurush"
  | "Nikosh"
  | "SolaimanLipi"
  | "Noto Sans Bengali"
  | "Vrinda";

export type RenderScaleOption = 1.75 | 2.25;

export type BatchStatus =
  | "pending"
  | "rendering"
  | "processing"
  | "completed"
  | "failed";

export interface PageResult {
  pageNumber: number;
  text: string;
  imageDataUrl?: string;
  scriptDetected?: string;
  extractionSource: "vision" | "unicode-text" | "bijoy-converted" | "edited";
}

export interface BatchItem {
  id: string;
  batchNumber: number;
  startPage: number;
  endPage: number;
  status: BatchStatus;
  pages: PageResult[];
  errorMessage?: string;
  errorCode?: string;
  retryable?: boolean;
  durationMs?: number;
}

export interface PdfDocumentMeta {
  fileName: string;
  fileSize: number;
  totalPages: number;
}

export interface DocxExportOptions {
  fontFamily: DocxFontOption;
  includeBatchHeading: boolean;
  includePageHeadings: boolean;
  pageBreakBetweenPages: boolean;
}
