import { useEffect, useState } from "react";
import {
  Check,
  Columns2,
  Copy,
  Download,
  Eye,
  FileText,
  Loader2,
  Maximize2,
  RotateCcw,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import type { BatchItem, DocxFontOption } from "../types/studio";

interface BatchEditorPanelProps {
  batch: BatchItem | null;
  docxFont: DocxFontOption;
  onUpdatePageText: (batchId: string, pageNumber: number, newText: string) => void;
  onDownloadBatchDocx: (batch: BatchItem) => void;
  onProcessSingleBatch: (batchId: string) => void;
  onOpenModal: (batchId: string) => void;
  isQueueRunning: boolean;
}

type InspectorViewMode = "split" | "text" | "image";

function formatExtractionSource(source: string): string {
  switch (source) {
    case "vision":
      return "AI Vision OCR";
    case "bijoy-converted":
      return "Bijoy → Unicode";
    case "unicode-text":
      return "PDF Unicode Layer";
    case "edited":
      return "Edited Manually";
    default:
      return "Extracted";
  }
}

export function BatchEditorPanel({
  batch,
  docxFont,
  onUpdatePageText,
  onDownloadBatchDocx,
  onProcessSingleBatch,
  onOpenModal,
  isQueueRunning,
}: BatchEditorPanelProps) {
  const [activePageNumber, setActivePageNumber] = useState<number | null>(null);
  const [viewMode, setViewMode] = useState<InspectorViewMode>("split");
  const [copied, setCopied] = useState(false);
  const [zoomed, setZoomed] = useState(false);

  useEffect(() => {
    if (!batch) {
      setActivePageNumber(null);
      return;
    }
    if (batch.pages.length > 0) {
      setActivePageNumber((prev) => {
        if (prev && batch.pages.some((p) => p.pageNumber === prev)) {
          return prev;
        }
        return batch.pages[0].pageNumber;
      });
    } else {
      setActivePageNumber(batch.startPage);
    }
  }, [batch]);

  if (!batch) {
    return (
      <section
        id="editor-section"
        className="flex min-h-[480px] flex-col items-center justify-center rounded-xl border border-slate-200 bg-white p-8 text-center dark:border-slate-800 dark:bg-slate-900"
      >
        <FileText className="h-10 w-10 text-slate-300 dark:text-slate-700" aria-hidden="true" />
        <h2 className="mt-4 font-display text-base font-semibold text-slate-900 dark:text-slate-100">
          Select a Batch to Inspect or Edit
        </h2>
        <p className="mt-1.5 max-w-md text-sm text-slate-500 dark:text-slate-400">
          Choose any batch from the queue on the left to review extracted Unicode Bengali text alongside the rendered PDF page before exporting to .DOCX.
        </p>
      </section>
    );
  }

  const activePage =
    batch.pages.find((p) => p.pageNumber === activePageNumber) ?? batch.pages[0] ?? null;

  const handleCopyBatchOrPage = async () => {
    if (!activePage) return;
    try {
      await navigator.clipboard.writeText(activePage.text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard fallback ignored if blocked
    }
  };

  const charCount = activePage?.text.length ?? 0;
  const wordCount = activePage?.text.trim() ? activePage.text.trim().split(/\s+/).length : 0;

  return (
    <section
      id="editor-section"
      aria-label="Batch Preview and Unicode Editor"
      className="flex flex-col rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
    >
      {/* Top Editor Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 p-4 dark:border-slate-800">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
              Batch {String(batch.batchNumber).padStart(2, "0")} Inspector
            </h2>
            <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">
              ·
            </span>
            <span className="font-mono-tabular text-xs text-slate-600 dark:text-slate-300">
              Pages {batch.startPage}–{batch.endPage}
            </span>
          </div>
          {activePage && (
            <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400">
              <span>{formatExtractionSource(activePage.extractionSource)}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-tabular">{wordCount} words</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-tabular">{charCount} chars</span>
              <span aria-hidden="true">·</span>
              <span>Export font: {docxFont}</span>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* View Mode Segmented Buttons */}
          <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => setViewMode("split")}
              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                viewMode === "split"
                  ? "bg-white text-slate-900 shadow-xs dark:bg-slate-950 dark:text-white"
                  : "text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
              }`}
            >
              <Columns2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Split</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode("text")}
              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                viewMode === "text"
                  ? "bg-white text-slate-900 shadow-xs dark:bg-slate-950 dark:text-white"
                  : "text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
              }`}
            >
              <FileText className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Text</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode("image")}
              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                viewMode === "image"
                  ? "bg-white text-slate-900 shadow-xs dark:bg-slate-950 dark:text-white"
                  : "text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
              }`}
            >
              <Eye className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Page</span>
            </button>
          </div>

          {activePage && (
            <button
              type="button"
              onClick={handleCopyBatchOrPage}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Copy Page</span>
                </>
              )}
            </button>
          )}

          {batch.status === "completed" && (
            <>
              <button
                type="button"
                onClick={() => onOpenModal(batch.id)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Modal</span>
              </button>

              <button
                type="button"
                onClick={() => onDownloadBatchDocx(batch)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer dark:bg-teal-600 dark:hover:bg-teal-500"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Download .DOCX</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Page Selector Strip */}
      {batch.pages.length > 0 && (
        <div className="flex items-center gap-1.5 overflow-x-auto border-b border-slate-200 px-4 py-2.5 dark:border-slate-800">
          {batch.pages.map((p) => (
            <button
              key={p.pageNumber}
              type="button"
              onClick={() => setActivePageNumber(p.pageNumber)}
              className={`rounded-md px-3 py-1.5 font-mono-tabular text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activePage?.pageNumber === p.pageNumber
                  ? "bg-teal-700 text-white dark:bg-teal-600"
                  : "bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
              }`}
            >
              Page {p.pageNumber}
            </button>
          ))}
        </div>
      )}

      {/* Body States */}
      {batch.status === "pending" && batch.pages.length === 0 && (
        <div className="flex min-h-[420px] flex-col items-center justify-center p-8 text-center">
          <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
            Batch {batch.batchNumber} (Pages {batch.startPage}–{batch.endPage}) has not been processed yet.
          </p>
          <p className="mt-1 font-bengali text-xs text-slate-500 dark:text-slate-400">
            এই ব্যাচটি প্রসেস করতে নিচের বাটনে ক্লিক করুন অথবা &ldquo;Start Processing&rdquo; ব্যবহার করুন।
          </p>
          <button
            type="button"
            disabled={isQueueRunning}
            onClick={() => onProcessSingleBatch(batch.id)}
            className="mt-4 inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-50 transition-colors cursor-pointer dark:bg-teal-600 dark:hover:bg-teal-500"
          >
            <span>Process This Batch</span>
          </button>
        </div>
      )}

      {(batch.status === "rendering" || batch.status === "processing") && (
        <div className="flex min-h-[420px] flex-col items-center justify-center p-8 text-center">
          <Loader2 className="h-8 w-8 animate-spin text-teal-700 dark:text-teal-400" aria-hidden="true" />
          <p className="mt-4 text-sm font-semibold text-slate-900 dark:text-slate-100">
            {batch.status === "rendering"
              ? `Rendering PDF pages ${batch.startPage}–${batch.endPage} at high resolution...`
              : `Running Bengali Vision OCR on pages ${batch.startPage}–${batch.endPage}...`}
          </p>
          <p className="mt-1 font-bengali text-xs text-slate-500 dark:text-slate-400">
            যুক্তাক্ষর এবং কার-চিহ্ন সংরক্ষণের জন্য পেজগুলো যাচাই করা হচ্ছে
          </p>
        </div>
      )}

      {batch.status === "failed" && (
        <div className="flex min-h-[420px] flex-col items-center justify-center p-8 text-center">
          <p className="text-sm font-semibold text-red-700 dark:text-red-400">
            Batch {batch.batchNumber} Failed
          </p>
          <p className="mt-2 max-w-md text-xs leading-relaxed text-slate-600 dark:text-slate-300">
            {batch.errorMessage || "An error occurred while transcribing this batch."}
          </p>
          <button
            type="button"
            disabled={isQueueRunning}
            onClick={() => onProcessSingleBatch(batch.id)}
            className="mt-5 inline-flex items-center gap-2 rounded-lg bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-50 transition-colors cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Retry Batch {batch.batchNumber}</span>
          </button>
        </div>
      )}

      {activePage && batch.status === "completed" && (
        <div
          className={`grid gap-0 divide-y lg:divide-y-0 lg:divide-x divide-slate-200 dark:divide-slate-800 ${
            viewMode === "split" ? "grid-cols-1 lg:grid-cols-2" : "grid-cols-1"
          }`}
        >
          {/* Rendered Page Image Preview */}
          {(viewMode === "split" || viewMode === "image") && (
            <div className="flex flex-col bg-slate-50/70 p-4 dark:bg-slate-950/60">
              <div className="mb-2.5 flex items-center justify-between">
                <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
                  Original PDF Page {activePage.pageNumber}
                </span>
                {activePage.imageDataUrl && (
                  <button
                    type="button"
                    onClick={() => setZoomed((z) => !z)}
                    className="inline-flex items-center gap-1 rounded px-2 py-1 text-xs font-medium text-slate-600 hover:bg-slate-200/70 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    {zoomed ? (
                      <>
                        <ZoomOut className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Fit</span>
                      </>
                    ) : (
                      <>
                        <ZoomIn className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Zoom</span>
                      </>
                    )}
                  </button>
                )}
              </div>

              <div className="max-h-[560px] overflow-auto rounded-lg border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-950">
                {activePage.imageDataUrl ? (
                  <img
                    src={activePage.imageDataUrl}
                    alt={`Rendered preview of PDF page ${activePage.pageNumber}`}
                    className={
                      zoomed ? "w-[150%] max-w-none h-auto" : "w-full h-auto object-contain"
                    }
                  />
                ) : (
                  <div className="flex h-72 items-center justify-center p-6 text-xs text-slate-400">
                    Page image was skipped in Fast Text mode.
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Editable Unicode Bengali Textarea */}
          {(viewMode === "split" || viewMode === "text") && (
            <div className="flex flex-col p-4">
              <div className="mb-2.5 flex items-center justify-between">
                <label
                  htmlFor={`page-editor-${activePage.pageNumber}`}
                  className="text-xs font-medium text-slate-600 dark:text-slate-400"
                >
                  Editable Unicode Bengali · সংশোধনযোগ্য ইউনিকোড টেক্সট
                </label>
                <span className="text-xs text-slate-400 dark:text-slate-500">
                  Auto-saved to DOCX export
                </span>
              </div>

              <textarea
                id={`page-editor-${activePage.pageNumber}`}
                value={activePage.text}
                onChange={(e) =>
                  onUpdatePageText(batch.id, activePage.pageNumber, e.target.value)
                }
                spellCheck={false}
                placeholder="No text detected on this page. You can type or paste Unicode Bengali here..."
                className="font-bengali min-h-[500px] w-full flex-1 resize-y rounded-lg border border-slate-200 bg-white p-4 text-[15px] leading-[1.8] text-slate-900 focus-visible:outline-2 focus-visible:outline-teal-600 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>
          )}
        </div>
      )}
    </section>
  );
}
