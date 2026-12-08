import { useEffect, useState } from "react";
import { Check, Copy, Download, X, ZoomIn, ZoomOut } from "lucide-react";
import type { BatchItem, DocxFontOption } from "../types/studio";

interface BatchPreviewModalProps {
  batch: BatchItem | null;
  isOpen: boolean;
  onClose: () => void;
  docxFont: DocxFontOption;
  onUpdatePageText: (batchId: string, pageNumber: number, newText: string) => void;
  onDownloadBatchDocx: (batch: BatchItem) => void;
}

export function BatchPreviewModal({
  batch,
  isOpen,
  onClose,
  docxFont,
  onUpdatePageText,
  onDownloadBatchDocx,
}: BatchPreviewModalProps) {
  const [activePageNumber, setActivePageNumber] = useState<number | null>(null);
  const [zoomed, setZoomed] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!batch || batch.pages.length === 0) {
      setActivePageNumber(null);
      return;
    }
    setActivePageNumber((prev) =>
      prev && batch.pages.some((p) => p.pageNumber === prev)
        ? prev
        : batch.pages[0].pageNumber
    );
  }, [batch]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || !batch) return null;

  const activePage =
    batch.pages.find((p) => p.pageNumber === activePageNumber) ?? batch.pages[0] ?? null;

  const handleCopyAllBatchText = async () => {
    const joined = batch.pages
      .map((p) => `--- Page ${p.pageNumber} ---\n${p.text}`)
      .join("\n\n");
    try {
      await navigator.clipboard.writeText(joined);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Batch ${batch.batchNumber} Editable Preview`}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-3 backdrop-blur-xs sm:p-6"
    >
      <div className="flex h-[90vh] w-full max-w-6xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900">
        {/* Modal Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-50">
                Batch {String(batch.batchNumber).padStart(2, "0")} · Editable Preview
              </h2>
              <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">
                ·
              </span>
              <span className="font-mono-tabular text-xs text-slate-600 dark:text-slate-300">
                Pages {batch.startPage}–{batch.endPage}
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              সংশোধন করা টেক্সট সরাসরি .DOCX ফাইলে সংরক্ষিত হবে · Font: {docxFont}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCopyAllBatchText}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                  <span>Copied Batch</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Copy Batch Text</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => onDownloadBatchDocx(batch)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-teal-800 transition-colors cursor-pointer dark:bg-teal-600 dark:hover:bg-teal-500"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Download .DOCX</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close preview modal"
              className="inline-flex items-center justify-center rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors cursor-pointer dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Page Tabs */}
        {batch.pages.length > 0 && (
          <div className="flex items-center gap-1.5 overflow-x-auto border-b border-slate-200 px-5 py-2.5 dark:border-slate-800">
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

        {/* Modal Body */}
        {activePage ? (
          <div className="grid flex-1 min-h-0 grid-cols-1 divide-y lg:grid-cols-2 lg:divide-x lg:divide-y-0 divide-slate-200 dark:divide-slate-800">
            <div className="flex flex-col min-h-0 bg-slate-50 p-4 dark:bg-slate-950/60">
              <div className="mb-2 flex items-center justify-between">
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

              <div className="flex-1 overflow-auto rounded-lg border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-950">
                {activePage.imageDataUrl ? (
                  <img
                    src={activePage.imageDataUrl}
                    alt={`Page ${activePage.pageNumber}`}
                    className={
                      zoomed ? "w-[150%] max-w-none h-auto" : "w-full h-auto object-contain"
                    }
                  />
                ) : (
                  <div className="flex h-full min-h-[240px] items-center justify-center p-6 text-xs text-slate-400">
                    Page image not rendered in Fast Text mode.
                  </div>
                )}
              </div>
            </div>

            <div className="flex flex-col min-h-0 p-4">
              <div className="mb-2 flex items-center justify-between">
                <label
                  htmlFor={`modal-editor-${activePage.pageNumber}`}
                  className="text-xs font-medium text-slate-600 dark:text-slate-400"
                >
                  Editable Unicode Bengali · সংশোধন করুন
                </label>
                <span className="font-mono-tabular text-xs text-slate-400">
                  {activePage.text.length} chars
                </span>
              </div>
              <textarea
                id={`modal-editor-${activePage.pageNumber}`}
                value={activePage.text}
                onChange={(e) =>
                  onUpdatePageText(batch.id, activePage.pageNumber, e.target.value)
                }
                spellCheck={false}
                className="font-bengali flex-1 w-full resize-none rounded-lg border border-slate-200 bg-white p-4 text-[15px] leading-[1.8] text-slate-900 focus-visible:outline-2 focus-visible:outline-teal-600 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>
          </div>
        ) : (
          <div className="flex flex-1 items-center justify-center p-8 text-sm text-slate-500">
            No transcribed pages available in this batch yet.
          </div>
        )}
      </div>
    </div>
  );
}
