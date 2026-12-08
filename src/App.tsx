import { useCallback, useEffect, useRef, useState } from "react";
import type { PDFDocumentProxy } from "pdfjs-dist";
import {
  AlertCircle,
  Archive,
  FilePlus2,
  FileText,
  Layers,
  Loader2,
  Pause,
  Play,
  RotateCcw,
} from "lucide-react";
import { TopBar, type StudioTab } from "./components/TopBar";
import { UploadDropzone } from "./components/UploadDropzone";
import { BatchListPanel, type BatchFilterTab } from "./components/BatchListPanel";
import { BatchEditorPanel } from "./components/BatchEditorPanel";
import { BatchPreviewModal } from "./components/BatchPreviewModal";
import { UnicodeBijoyConverter } from "./components/UnicodeBijoyConverter";
import { formatBytes, loadPdfDocument, renderPdfPage } from "./utils/pdfProcessor";
import {
  generateBatchDocxBlob,
  generateBatchesZipBlob,
  generateMergedDocxBlob,
  toBengaliDigits,
  triggerBlobDownload,
} from "./utils/docxGenerator";
import type {
  BatchItem,
  BatchSizeOption,
  DocxExportOptions,
  DocxFontOption,
  PageResult,
  PdfDocumentMeta,
  ProcessingMode,
  RenderScaleOption,
} from "./types/studio";

function buildBatches(totalPages: number, batchSize: BatchSizeOption): BatchItem[] {
  const batches: BatchItem[] = [];
  let batchNumber = 1;
  for (let start = 1; start <= totalPages; start += batchSize) {
    const end = Math.min(start + batchSize - 1, totalPages);
    batches.push({
      id: `batch-${batchNumber}-${start}-${end}`,
      batchNumber,
      startPage: start,
      endPage: end,
      status: "pending",
      pages: [],
    });
    batchNumber++;
  }
  return batches;
}

function formatBilingualError(code: string | undefined, fallbackMsg: string): string {
  switch (code) {
    case "API_KEY_MISSING":
      return "সার্ভারে Gemini API কী সেট করা নেই (Settings > Secrets-এ GEMINI_API_KEY যোগ করুন)। · " + fallbackMsg;
    case "API_KEY_INVALID":
      return "API কী-টি সঠিক নয় বা অনুমতি নেই। · " + fallbackMsg;
    case "RATE_LIMITED":
      return "API রেট লিমিট পূর্ণ হয়েছে, কিছুক্ষণ পর আবার Retry করুন। · " + fallbackMsg;
    case "UPSTREAM_UNAVAILABLE":
      return "নেটওয়ার্ক বা OCR সার্ভিস সাময়িকভাবে ব্যস্ত আছে, অনুগ্রহ করে Retry করুন। · " + fallbackMsg;
    default:
      return fallbackMsg;
  }
}

export default function App() {
  const [theme, setTheme] = useState<"light" | "dark">(() => {
    if (typeof window !== "undefined") {
      try {
        const saved = localStorage.getItem("bangla-ocr-theme");
        if (saved === "dark" || saved === "light") return saved;
      } catch {
        // Ignore storage restrictions
      }
      if (window.matchMedia?.("(prefers-color-scheme: dark)").matches) return "dark";
    }
    return "light";
  });

  const [activeTab, setActiveTab] = useState<StudioTab>("pdf-ocr");
  const [keyConfigured, setKeyConfigured] = useState<boolean | null>(null);
  const [isStaticHost, setIsStaticHost] = useState(false);
  const [pdfDoc, setPdfDoc] = useState<PDFDocumentProxy | null>(null);
  const [pdfMeta, setPdfMeta] = useState<PdfDocumentMeta | null>(null);
  const [isLoadingPdf, setIsLoadingPdf] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [batchSize, setBatchSize] = useState<BatchSizeOption>(5);
  const [processingMode, setProcessingMode] = useState<ProcessingMode>("smart");
  const [renderScale, setRenderScale] = useState<RenderScaleOption>(2.25);
  const [docxFont, setDocxFont] = useState<DocxFontOption>("Kalpurush");
  const [includePageHeadings, setIncludePageHeadings] = useState(true);
  const [pageBreakBetweenPages, setPageBreakBetweenPages] = useState(true);

  const [batches, setBatches] = useState<BatchItem[]>([]);
  const [selectedBatchId, setSelectedBatchId] = useState<string | null>(null);
  const [modalBatchId, setModalBatchId] = useState<string | null>(null);
  const [filterTab, setFilterTab] = useState<BatchFilterTab>("all");

  const [isQueueRunning, setIsQueueRunning] = useState(false);
  const [isExportingZip, setIsExportingZip] = useState(false);
  const [isExportingMerged, setIsExportingMerged] = useState(false);
  const [globalError, setGlobalError] = useState<string | null>(null);

  const pauseRequestedRef = useRef(false);
  const pdfDestroyRef = useRef<(() => Promise<void>) | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === "dark") {
      root.classList.add("dark");
    } else {
      root.classList.remove("dark");
    }
    try {
      localStorage.setItem("bangla-ocr-theme", theme);
    } catch {
      // Ignore storage restrictions
    }
  }, [theme]);

  useEffect(() => {
    fetch("./api/health")
      .then(async (res) => {
        const ct = res.headers.get("content-type") || "";
        if (!res.ok || !ct.includes("application/json")) {
          setIsStaticHost(true);
          setKeyConfigured(null);
          return;
        }
        const data = (await res.json()) as { keyConfigured?: boolean };
        setIsStaticHost(false);
        setKeyConfigured(Boolean(data.keyConfigured));
      })
      .catch(() => {
        setKeyConfigured(null);
      });
  }, []);

  useEffect(() => {
    return () => {
      if (pdfDestroyRef.current) {
        pdfDestroyRef.current().catch(() => {});
      }
    };
  }, []);

  const exportOptions: DocxExportOptions = {
    fontFamily: docxFont,
    includeBatchHeading: true,
    includePageHeadings,
    pageBreakBetweenPages,
  };

  const handleFileSelected = async (file: File) => {
    setIsLoadingPdf(true);
    setLoadError(null);
    setGlobalError(null);
    pauseRequestedRef.current = true;
    setIsQueueRunning(false);

    try {
      if (pdfDestroyRef.current) {
        await pdfDestroyRef.current().catch(() => {});
        pdfDestroyRef.current = null;
      }

      const loaded = await loadPdfDocument(file);
      pdfDestroyRef.current = loaded.destroy;
      setPdfDoc(loaded.doc);
      setPdfMeta(loaded.meta);

      const initialBatches = buildBatches(loaded.meta.totalPages, batchSize);
      setBatches(initialBatches);
      setSelectedBatchId(initialBatches[0]?.id ?? null);
      setModalBatchId(null);
      setFilterTab("all");
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : "পিডিএফ ফাইলটি পড়া যায়নি। অনুগ্রহ করে সঠিক পিডিএফ ফাইল নির্বাচন করুন। (Could not read this PDF file.)";
      setLoadError(msg);
    } finally {
      setIsLoadingPdf(false);
    }
  };

  const handleChangeBatchSize = (newSize: BatchSizeOption) => {
    setBatchSize(newSize);
    if (!pdfMeta) return;
    const hasCompletedOrRunning = batches.some((b) => b.status !== "pending");
    if (!hasCompletedOrRunning) {
      const next = buildBatches(pdfMeta.totalPages, newSize);
      setBatches(next);
      setSelectedBatchId(next[0]?.id ?? null);
    }
  };

  const handleRebatchDocument = () => {
    if (!pdfMeta || isQueueRunning) return;
    const next = buildBatches(pdfMeta.totalPages, batchSize);
    setBatches(next);
    setSelectedBatchId(next[0]?.id ?? null);
    setModalBatchId(null);
    setFilterTab("all");
    setGlobalError(null);
  };

  const runBatchExecution = useCallback(
    async (batch: BatchItem): Promise<{ ok: boolean; fatalStop?: boolean }> => {
      if (!pdfDoc) return { ok: false, fatalStop: true };
      const startedAt = performance.now();

      setBatches((prev) =>
        prev.map((b) =>
          b.id === batch.id
            ? {
                ...b,
                status: "rendering",
                errorMessage: undefined,
                errorCode: undefined,
              }
            : b
        )
      );

      try {
        const renderedPages = [];
        for (let pageNum = batch.startPage; pageNum <= batch.endPage; pageNum++) {
          const rendered = await renderPdfPage(pdfDoc, pageNum, renderScale);
          renderedPages.push(rendered);
        }

        if (processingMode === "fast_text") {
          const localResults = new Map<number, PageResult>();
          const visionQueue = [];

          for (const rp of renderedPages) {
            if (rp.textHintType === "unicode" || rp.textHintType === "bijoy") {
              localResults.set(rp.pageNumber, {
                pageNumber: rp.pageNumber,
                text: rp.extractedText,
                imageDataUrl: rp.imageDataUrl,
                scriptDetected: rp.textHintType === "bijoy" ? "Bijoy → Unicode" : "Bengali Unicode",
                extractionSource:
                  rp.textHintType === "bijoy" ? "bijoy-converted" : "unicode-text",
              });
            } else {
              visionQueue.push(rp);
            }
          }

          if (visionQueue.length > 0) {
            setBatches((prev) =>
              prev.map((b) => (b.id === batch.id ? { ...b, status: "processing" } : b))
            );

            const res = await fetch("./api/ocr-batch", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                batchIndex: batch.batchNumber,
                mode: "vision",
                pages: visionQueue.map((p) => ({
                  pageNumber: p.pageNumber,
                  imageBase64: p.imageBase64,
                  mimeType: p.mimeType,
                })),
              }),
            });

            const ct = res.headers.get("content-type") || "";
            if (!ct.includes("application/json")) {
              throw Object.assign(
                new Error(
                  "এই স্ট্যাটিক হোস্টিংয়ে (GitHub Pages) AI Vision OCR সার্ভার চালু নেই। ডিজিটাল/বিজয় PDF-এর জন্য Fast Text + Bijoy মোড বা Unicode ↔ Bijoy কনভার্টার ব্যবহার করুন।"
                ),
                { code: "STATIC_HOST", retryable: false, fatalStop: true }
              );
            }

            const data = (await res.json()) as {
              error?: string;
              code?: string;
              retryable?: boolean;
              pages?: Array<{ pageNumber: number; text: string; scriptDetected?: string }>;
            };

            if (!res.ok || !data.pages) {
              const fatalStop =
                data.code === "API_KEY_MISSING" || data.code === "API_KEY_INVALID";
              throw Object.assign(
                new Error(formatBilingualError(data.code, data.error || "OCR request failed.")),
                {
                  code: data.code,
                  retryable: data.retryable ?? true,
                  fatalStop,
                }
              );
            }

            for (const p of data.pages) {
              const matchingRender = visionQueue.find((r) => r.pageNumber === p.pageNumber);
              localResults.set(p.pageNumber, {
                pageNumber: p.pageNumber,
                text: p.text,
                imageDataUrl: matchingRender?.imageDataUrl,
                scriptDetected: p.scriptDetected || "Bengali",
                extractionSource: "vision",
              });
            }
          }

          const orderedPages = renderedPages.map(
            (rp) =>
              localResults.get(rp.pageNumber) ?? {
                pageNumber: rp.pageNumber,
                text: "",
                imageDataUrl: rp.imageDataUrl,
                extractionSource: "unicode-text" as const,
              }
          );

          const durationMs = Math.round(performance.now() - startedAt);
          setBatches((prev) =>
            prev.map((b) =>
              b.id === batch.id
                ? {
                    ...b,
                    status: "completed",
                    pages: orderedPages,
                    durationMs,
                    errorMessage: undefined,
                  }
                : b
            )
          );
          return { ok: true };
        }

        setBatches((prev) =>
          prev.map((b) => (b.id === batch.id ? { ...b, status: "processing" } : b))
        );

        const res = await fetch("./api/ocr-batch", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            batchIndex: batch.batchNumber,
            mode: processingMode === "vision" ? "vision" : "smart",
            pages: renderedPages.map((p) => ({
              pageNumber: p.pageNumber,
              imageBase64: p.imageBase64,
              mimeType: p.mimeType,
              extractedText: processingMode === "smart" ? p.extractedText : undefined,
              textHintType: processingMode === "smart" ? p.textHintType : "none",
            })),
          }),
        });

        const ct = res.headers.get("content-type") || "";
        if (!ct.includes("application/json")) {
          throw Object.assign(
            new Error(
              "এই স্ট্যাটিক হোস্টিংয়ে (GitHub Pages) AI Vision OCR সার্ভার চালু নেই। ডিজিটাল/বিজয় PDF-এর জন্য Fast Text + Bijoy মোড বা Unicode ↔ Bijoy কনভার্টার ব্যবহার করুন।"
            ),
            { code: "STATIC_HOST", retryable: false, fatalStop: true }
          );
        }

        const data = (await res.json()) as {
          error?: string;
          code?: string;
          retryable?: boolean;
          pages?: Array<{ pageNumber: number; text: string; scriptDetected?: string }>;
        };

        if (!res.ok || !data.pages) {
          const fatalStop =
            data.code === "API_KEY_MISSING" || data.code === "API_KEY_INVALID";
          throw Object.assign(
            new Error(
              formatBilingualError(
                data.code,
                data.error || "Vision OCR failed for this batch."
              )
            ),
            {
              code: data.code,
              retryable: data.retryable ?? true,
              fatalStop,
            }
          );
        }

        const resultPages: PageResult[] = renderedPages.map((rp) => {
          const ocrPage = data.pages?.find((p) => p.pageNumber === rp.pageNumber);
          return {
            pageNumber: rp.pageNumber,
            text: ocrPage?.text ?? "",
            imageDataUrl: rp.imageDataUrl,
            scriptDetected: ocrPage?.scriptDetected || "Bengali",
            extractionSource: "vision",
          };
        });

        const durationMs = Math.round(performance.now() - startedAt);
        setBatches((prev) =>
          prev.map((b) =>
            b.id === batch.id
              ? {
                  ...b,
                  status: "completed",
                  pages: resultPages,
                  durationMs,
                  errorMessage: undefined,
                }
              : b
          )
        );
        return { ok: true };
      } catch (err) {
        const errorObj = err as Error & {
          code?: string;
          retryable?: boolean;
          fatalStop?: boolean;
        };
        const message =
          errorObj.message ||
          "নেটওয়ার্ক বা সার্ভার ত্রুটির কারণে ব্যাচটি সম্পন্ন হয়নি। অনুগ্রহ করে Retry করুন। (Unexpected error while processing this batch.)";

        setBatches((prev) =>
          prev.map((b) =>
            b.id === batch.id
              ? {
                  ...b,
                  status: "failed",
                  errorMessage: message,
                  errorCode: errorObj.code,
                  retryable: errorObj.retryable ?? true,
                }
              : b
          )
        );

        if (errorObj.fatalStop) {
          setGlobalError(message);
        }
        return { ok: false, fatalStop: Boolean(errorObj.fatalStop) };
      }
    },
    [pdfDoc, processingMode, renderScale]
  );

  const handleProcessSingleBatch = async (batchId: string) => {
    const target = batches.find((b) => b.id === batchId);
    if (!target || isQueueRunning) return;
    setSelectedBatchId(batchId);
    setGlobalError(null);
    await runBatchExecution(target);
  };

  const handleStartQueue = async () => {
    if (!pdfDoc || isQueueRunning) return;
    const queue = batches.filter((b) => b.status === "pending" || b.status === "failed");
    if (queue.length === 0) return;

    pauseRequestedRef.current = false;
    setIsQueueRunning(true);
    setGlobalError(null);

    for (const batch of queue) {
      if (pauseRequestedRef.current) break;
      setSelectedBatchId(batch.id);
      const outcome = await runBatchExecution(batch);
      if (outcome.fatalStop) {
        break;
      }
    }

    setIsQueueRunning(false);
    pauseRequestedRef.current = false;
  };

  const handlePauseQueue = () => {
    pauseRequestedRef.current = true;
  };

  const handleUpdatePageText = (batchId: string, pageNumber: number, newText: string) => {
    setBatches((prev) =>
      prev.map((batch) => {
        if (batch.id !== batchId) return batch;
        return {
          ...batch,
          pages: batch.pages.map((p) =>
            p.pageNumber === pageNumber
              ? { ...p, text: newText, extractionSource: "edited" }
              : p
          ),
        };
      })
    );
  };

  const handleDownloadBatchDocx = async (batch: BatchItem) => {
    if (!pdfMeta) return;
    const cleanName = pdfMeta.fileName.replace(/\.pdf$/i, "");
    const blob = await generateBatchDocxBlob(batch, cleanName, exportOptions);
    const pad = String(batch.batchNumber).padStart(2, "0");
    triggerBlobDownload(
      blob,
      `${cleanName}_batch-${pad}_pages-${batch.startPage}-${batch.endPage}.docx`
    );
  };

  const handleDownloadAllZip = async () => {
    if (!pdfMeta) return;
    setIsExportingZip(true);
    try {
      const cleanName = pdfMeta.fileName.replace(/\.pdf$/i, "");
      const blob = await generateBatchesZipBlob(batches, cleanName, exportOptions);
      triggerBlobDownload(blob, `${cleanName}_unicode_docx_batches.zip`);
    } finally {
      setIsExportingZip(false);
    }
  };

  const handleDownloadMergedDocx = async () => {
    if (!pdfMeta) return;
    setIsExportingMerged(true);
    try {
      const cleanName = pdfMeta.fileName.replace(/\.pdf$/i, "");
      const blob = await generateMergedDocxBlob(batches, cleanName, exportOptions);
      triggerBlobDownload(blob, `${cleanName}_merged_unicode.docx`);
    } finally {
      setIsExportingMerged(false);
    }
  };

  const completedBatchesCount = batches.filter((b) => b.status === "completed").length;
  const failedBatchesCount = batches.filter((b) => b.status === "failed").length;
  const pendingOrFailedCount = batches.filter(
    (b) => b.status === "pending" || b.status === "failed"
  ).length;
  const completedPagesCount = batches
    .filter((b) => b.status === "completed")
    .reduce((acc, b) => acc + (b.endPage - b.startPage + 1), 0);
  const progressPercent = pdfMeta
    ? Math.round((completedPagesCount / pdfMeta.totalPages) * 100)
    : 0;

  const selectedBatch = batches.find((b) => b.id === selectedBatchId) ?? null;
  const modalBatch = batches.find((b) => b.id === modalBatchId) ?? null;
  const hasStartedAnyBatch = batches.some((b) => b.status !== "pending");

  return (
    <div id="top" className="min-h-screen flex flex-col bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <TopBar
        theme={theme}
        onToggleTheme={() => setTheme((t) => (t === "dark" ? "light" : "dark"))}
        activeTab={activeTab}
        onChangeTab={setActiveTab}
      />

      <main className="flex-1">
        {activeTab === "converter" ? (
          <UnicodeBijoyConverter defaultDocxFont={docxFont} />
        ) : !pdfMeta ? (
          <UploadDropzone
            onFileSelected={handleFileSelected}
            isLoadingPdf={isLoadingPdf}
            loadError={loadError}
            batchSize={batchSize}
            onChangeBatchSize={setBatchSize}
            processingMode={processingMode}
            onChangeProcessingMode={setProcessingMode}
            renderScale={renderScale}
            onChangeRenderScale={setRenderScale}
            docxFont={docxFont}
            onChangeDocxFont={setDocxFont}
            keyConfigured={keyConfigured}
          />
        ) : (
          <div className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6 lg:px-8 space-y-6">
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,application/pdf"
              className="sr-only"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handleFileSelected(file);
                e.target.value = "";
              }}
            />

            {isStaticHost && processingMode !== "fast_text" && (
              <div
                role="status"
                className="flex items-start gap-3 rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-800 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
              >
                <AlertCircle
                  className="mt-0.5 h-5 w-5 shrink-0 text-teal-700 dark:text-teal-400"
                  aria-hidden="true"
                />
                <div>
                  <p className="font-semibold">
                    Static Hosting Mode · স্ট্যাটিক ওয়েব মোড
                  </p>
                  <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                    Digital &amp; Bijoy PDF extraction (<span className="font-semibold">Fast Text + Bijoy</span>) and the <span className="font-semibold">Unicode ↔ Bijoy Converter</span> run directly in your browser. AI Vision OCR for scanned images requires running the backend server.
                  </p>
                </div>
              </div>
            )}

            {keyConfigured === false && processingMode !== "fast_text" && (
              <div
                role="alert"
                className="flex items-start gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950 dark:border-amber-800/70 dark:bg-amber-950/40 dark:text-amber-200"
              >
                <AlertCircle
                  className="mt-0.5 h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400"
                  aria-hidden="true"
                />
                <div>
                  <p className="font-semibold">
                    GEMINI_API_KEY সার্ভারে সেট করা নেই · AI Vision OCR Key Not Configured
                  </p>
                  <p className="mt-0.5 text-xs text-amber-900 dark:text-amber-200/90">
                    AI Vision OCR চালাতে <span className="font-semibold">Settings &gt; Secrets</span>-এ{" "}
                    <span className="font-mono-tabular font-medium">GEMINI_API_KEY</span> যোগ করুন, অথবা ডিজিটাল পিডিএফের জন্য{" "}
                    <span className="font-semibold">Fast Text + Bijoy</span> মোড ব্যবহার করুন।
                  </p>
                </div>
              </div>
            )}

            {globalError && (
              <div
                role="alert"
                className="flex items-start justify-between gap-3 rounded-xl border border-red-300 bg-red-50 p-4 text-sm text-red-900 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-200"
              >
                <div className="flex items-start gap-3">
                  <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-600 dark:text-red-400" aria-hidden="true" />
                  <div>
                    <p className="font-semibold">OCR প্রসেসিং থামানো হয়েছে · OCR Processing Stopped</p>
                    <p className="mt-0.5 text-xs">{globalError}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setGlobalError(null)}
                  className="text-xs font-semibold underline cursor-pointer shrink-0"
                >
                  Dismiss
                </button>
              </div>
            )}

            {/* Document Metadata & Workspace Action Bar */}
            <section
              id="upload-section"
              aria-label="Document Summary and Export Controls"
              className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                <div className="min-w-0">
                  <h1 className="font-display text-lg font-bold text-slate-900 truncate dark:text-slate-50">
                    {pdfMeta.fileName}
                  </h1>
                  <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                    <span className="font-mono-tabular">{formatBytes(pdfMeta.fileSize)}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-tabular">
                      {pdfMeta.totalPages} pages ({toBengaliDigits(pdfMeta.totalPages)} পৃষ্ঠা)
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-tabular">
                      {batches.length} {batches.length === 1 ? "batch" : "batches"} ({batchSize} pages/batch)
                    </span>
                    {failedBatchesCount > 0 && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-semibold text-red-600 dark:text-red-400">
                          {failedBatchesCount} failed
                        </span>
                      </>
                    )}
                  </div>
                </div>

                <div
                  id="export-section"
                  className="flex flex-wrap items-center gap-2.5 shrink-0"
                >
                  {isQueueRunning ? (
                    <button
                      type="button"
                      onClick={handlePauseQueue}
                      className="inline-flex items-center gap-2 rounded-lg border border-amber-300 bg-amber-50 px-4 py-2 text-xs font-semibold text-amber-900 hover:bg-amber-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer dark:border-amber-700 dark:bg-amber-950/60 dark:text-amber-200"
                    >
                      <Pause className="h-4 w-4" aria-hidden="true" />
                      <span>Pause After Current</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={pendingOrFailedCount === 0}
                      onClick={handleStartQueue}
                      className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer dark:bg-teal-600 dark:hover:bg-teal-500"
                    >
                      <Play className="h-4 w-4" aria-hidden="true" />
                      <span>
                        {completedBatchesCount > 0 && pendingOrFailedCount > 0
                          ? `Process Remaining (${pendingOrFailedCount})`
                          : pendingOrFailedCount === 0
                          ? "All Batches Completed"
                          : "Start Batch OCR"}
                      </span>
                    </button>
                  )}

                  <button
                    type="button"
                    disabled={completedBatchesCount === 0 || isExportingZip}
                    onClick={handleDownloadAllZip}
                    className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-45 transition-colors whitespace-nowrap shrink-0 cursor-pointer dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:hover:bg-slate-800"
                  >
                    {isExportingZip ? (
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    ) : (
                      <Archive className="h-4 w-4 text-teal-700 dark:text-teal-400" aria-hidden="true" />
                    )}
                    <span>Download All as ZIP</span>
                  </button>

                  <button
                    type="button"
                    disabled={completedBatchesCount === 0 || isExportingMerged}
                    onClick={handleDownloadMergedDocx}
                    className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-45 transition-colors whitespace-nowrap shrink-0 cursor-pointer dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:hover:bg-slate-800"
                  >
                    {isExportingMerged ? (
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    ) : (
                      <FileText className="h-4 w-4 text-teal-700 dark:text-teal-400" aria-hidden="true" />
                    )}
                    <span>Merge All into Single .DOCX</span>
                  </button>

                  <button
                    type="button"
                    disabled={isQueueRunning}
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer dark:border-slate-800 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                  >
                    <FilePlus2 className="h-4 w-4" aria-hidden="true" />
                    <span>New PDF</span>
                  </button>
                </div>
              </div>

              {/* Progress Bar */}
              <div className="mt-5">
                <div className="mb-1.5 flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-600 dark:text-slate-300">
                    Conversion Progress · কনভার্সন অগ্রগতি
                  </span>
                  <span className="font-mono-tabular font-semibold text-slate-900 dark:text-slate-100">
                    {completedPagesCount}/{pdfMeta.totalPages} pages ({progressPercent}%)
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                  <div
                    className="h-full rounded-full bg-teal-600 transition-all duration-300 dark:bg-teal-500"
                    style={{ width: `${progressPercent}%` }}
                  />
                </div>
              </div>

              {/* Studio Configuration Strip */}
              <div className="mt-5 grid grid-cols-1 gap-4 border-t border-slate-200 pt-4 sm:grid-cols-2 lg:grid-cols-5 dark:border-slate-800">
                <div>
                  <span className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                    Batch Size
                  </span>
                  <div className="mt-1.5 flex items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
                    {([1, 5, 10] as BatchSizeOption[]).map((size) => (
                      <button
                        key={size}
                        type="button"
                        disabled={isQueueRunning || hasStartedAnyBatch}
                        onClick={() => handleChangeBatchSize(size)}
                        title={
                          hasStartedAnyBatch
                            ? "Reset batches to change batch size"
                            : `Set batch size to ${size}`
                        }
                        className={`flex-1 rounded-md px-2 py-1 text-xs font-semibold transition-colors disabled:opacity-60 whitespace-nowrap cursor-pointer ${
                          batchSize === size
                            ? "bg-white text-slate-900 shadow-xs dark:bg-slate-950 dark:text-white"
                            : "text-slate-600 hover:text-slate-900 dark:text-slate-300"
                        }`}
                      >
                        {size}p
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="ws-ocr-mode"
                    className="block text-xs font-medium text-slate-600 dark:text-slate-400"
                  >
                    Extraction Engine
                  </label>
                  <select
                    id="ws-ocr-mode"
                    disabled={isQueueRunning}
                    value={processingMode}
                    onChange={(e) => setProcessingMode(e.target.value as ProcessingMode)}
                    className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 focus-visible:outline-2 focus-visible:outline-teal-600 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  >
                    <option value="smart">Smart Auto (Vision + Bijoy)</option>
                    <option value="vision">Pure AI Vision OCR</option>
                    <option value="fast_text">Fast Text + Bijoy</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="ws-render-scale"
                    className="block text-xs font-medium text-slate-600 dark:text-slate-400"
                  >
                    Render Quality
                  </label>
                  <select
                    id="ws-render-scale"
                    disabled={isQueueRunning}
                    value={renderScale}
                    onChange={(e) => setRenderScale(Number(e.target.value) as RenderScaleOption)}
                    className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 focus-visible:outline-2 focus-visible:outline-teal-600 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  >
                    <option value={2.25}>High Detail (2.25x)</option>
                    <option value={1.75}>Standard (1.75x)</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="ws-docx-font"
                    className="block text-xs font-medium text-slate-600 dark:text-slate-400"
                  >
                    DOCX Font Family
                  </label>
                  <select
                    id="ws-docx-font"
                    value={docxFont}
                    onChange={(e) => setDocxFont(e.target.value as DocxFontOption)}
                    className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 focus-visible:outline-2 focus-visible:outline-teal-600 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  >
                    <option value="Kalpurush">Kalpurush</option>
                    <option value="Nikosh">Nikosh</option>
                    <option value="SolaimanLipi">SolaimanLipi</option>
                    <option value="Noto Sans Bengali">Noto Sans Bengali</option>
                    <option value="Vrinda">Vrinda</option>
                  </select>
                </div>

                <div className="flex flex-col justify-between">
                  <span className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                    DOCX Formatting
                  </span>
                  <div className="mt-1.5 flex items-center justify-between gap-2">
                    <label className="inline-flex items-center gap-1.5 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={includePageHeadings}
                        onChange={(e) => setIncludePageHeadings(e.target.checked)}
                        className="rounded border-slate-300 text-teal-700 focus:ring-teal-600"
                      />
                      <span>Headings</span>
                    </label>

                    <label className="inline-flex items-center gap-1.5 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={pageBreakBetweenPages}
                        onChange={(e) => setPageBreakBetweenPages(e.target.checked)}
                        className="rounded border-slate-300 text-teal-700 focus:ring-teal-600"
                      />
                      <span>Page Breaks</span>
                    </label>

                    {hasStartedAnyBatch && !isQueueRunning && (
                      <button
                        type="button"
                        onClick={handleRebatchDocument}
                        title="Reset all batches to change batch size or restart"
                        className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200 cursor-pointer"
                      >
                        <RotateCcw className="h-3 w-3" aria-hidden="true" />
                        <span>Reset</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </section>

            {/* Two-Column Batch Queue + Live Page Inspector */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
              <div className="lg:col-span-5">
                <BatchListPanel
                  batches={batches}
                  selectedBatchId={selectedBatchId}
                  filter={filterTab}
                  onFilterChange={setFilterTab}
                  onSelectBatch={setSelectedBatchId}
                  onOpenPreviewModal={(batchId) => {
                    setSelectedBatchId(batchId);
                    setModalBatchId(batchId);
                  }}
                  onProcessSingleBatch={handleProcessSingleBatch}
                  onDownloadBatchDocx={handleDownloadBatchDocx}
                  isQueueRunning={isQueueRunning}
                />
              </div>

              <div className="lg:col-span-7">
                <BatchEditorPanel
                  batch={selectedBatch}
                  docxFont={docxFont}
                  onUpdatePageText={handleUpdatePageText}
                  onDownloadBatchDocx={handleDownloadBatchDocx}
                  onProcessSingleBatch={handleProcessSingleBatch}
                  onOpenModal={(batchId) => setModalBatchId(batchId)}
                  isQueueRunning={isQueueRunning}
                />
              </div>
            </div>
          </div>
        )}
      </main>

      <BatchPreviewModal
        batch={modalBatch}
        isOpen={Boolean(modalBatchId)}
        onClose={() => setModalBatchId(null)}
        docxFont={docxFont}
        onUpdatePageText={handleUpdatePageText}
        onDownloadBatchDocx={handleDownloadBatchDocx}
      />

      <footer className="border-t border-slate-200 bg-white py-4 dark:border-slate-800 dark:bg-slate-950">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-4 px-4 text-xs text-slate-500 sm:px-6 lg:px-8 dark:text-slate-400">
          <div className="flex items-center gap-2">
            <Layers className="h-3.5 w-3.5 text-teal-700 dark:text-teal-400" aria-hidden="true" />
            <span className="font-semibold text-slate-700 dark:text-slate-200">
              LipiKol — লিপিকল
            </span>
          </div>
          <span>Smart Bengali PDF to DOCX, AI Vision OCR &amp; Unicode ↔ Bijoy Converter</span>
        </div>
      </footer>
    </div>
  );
}
