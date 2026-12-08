import {
  CheckCircle2,
  Clock,
  Download,
  FileEdit,
  Loader2,
  Maximize2,
  Play,
  RotateCcw,
  XCircle,
} from "lucide-react";
import type { BatchItem, BatchStatus } from "../types/studio";

export type BatchFilterTab = "all" | "pending" | "completed" | "failed";

interface BatchListPanelProps {
  batches: BatchItem[];
  selectedBatchId: string | null;
  filter: BatchFilterTab;
  onFilterChange: (filter: BatchFilterTab) => void;
  onSelectBatch: (batchId: string) => void;
  onOpenPreviewModal: (batchId: string) => void;
  onProcessSingleBatch: (batchId: string) => void;
  onDownloadBatchDocx: (batch: BatchItem) => void;
  isQueueRunning: boolean;
}

function StatusLabel({ status }: { status: BatchStatus }) {
  switch (status) {
    case "completed":
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400 whitespace-nowrap shrink-0">
          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Completed</span>
        </span>
      );
    case "rendering":
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700 dark:text-amber-400 whitespace-nowrap shrink-0">
          <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
          <span>Rendering</span>
        </span>
      );
    case "processing":
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-700 dark:text-teal-400 whitespace-nowrap shrink-0">
          <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
          <span>Processing</span>
        </span>
      );
    case "failed":
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-700 dark:text-red-400 whitespace-nowrap shrink-0">
          <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Failed</span>
        </span>
      );
    case "pending":
    default:
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400 whitespace-nowrap shrink-0">
          <Clock className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Pending</span>
        </span>
      );
  }
}

export function BatchListPanel({
  batches,
  selectedBatchId,
  filter,
  onFilterChange,
  onSelectBatch,
  onOpenPreviewModal,
  onProcessSingleBatch,
  onDownloadBatchDocx,
  isQueueRunning,
}: BatchListPanelProps) {
  const counts = {
    all: batches.length,
    pending: batches.filter((b) => b.status === "pending" || b.status === "rendering" || b.status === "processing").length,
    completed: batches.filter((b) => b.status === "completed").length,
    failed: batches.filter((b) => b.status === "failed").length,
  };

  const filteredBatches = batches.filter((b) => {
    if (filter === "all") return true;
    if (filter === "pending") {
      return b.status === "pending" || b.status === "rendering" || b.status === "processing";
    }
    return b.status === filter;
  });

  return (
    <section
      id="batches-section"
      aria-label="PDF Batch Queue"
      className="flex flex-col rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
    >
      {/* Header + Segmented Filter Tabs */}
      <div className="border-b border-slate-200 p-4 dark:border-slate-800">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
            Batch Queue · ব্যাচ তালিকা
          </h2>
          <span className="font-mono-tabular text-xs text-slate-500 dark:text-slate-400">
            {counts.completed}/{counts.all} done
          </span>
        </div>

        <div className="mt-3 grid grid-cols-4 gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
          {(
            [
              { id: "all", label: "All", count: counts.all },
              { id: "pending", label: "Pending", count: counts.pending },
              { id: "completed", label: "Done", count: counts.completed },
              { id: "failed", label: "Failed", count: counts.failed },
            ] as Array<{ id: BatchFilterTab; label: string; count: number }>
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => onFilterChange(tab.id)}
              className={`rounded-md px-2 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                filter === tab.id
                  ? "bg-white text-slate-900 shadow-xs dark:bg-slate-950 dark:text-white"
                  : "text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
              }`}
            >
              {tab.label} <span className="font-mono-tabular">({tab.count})</span>
            </button>
          ))}
        </div>
      </div>

      {/* Batch List */}
      <div className="divide-y divide-slate-200 max-h-[680px] overflow-y-auto dark:divide-slate-800">
        {filteredBatches.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
            No batches match the selected filter.
          </div>
        ) : (
          filteredBatches.map((batch) => {
            const isSelected = batch.id === selectedBatchId;
            const pageCount = batch.endPage - batch.startPage + 1;
            const totalWords = batch.pages.reduce((acc, p) => {
              const trimmed = p.text.trim();
              return acc + (trimmed ? trimmed.split(/\s+/).length : 0);
            }, 0);
            const isActiveWorker = batch.status === "rendering" || batch.status === "processing";

            return (
              <div
                key={batch.id}
                className={`p-4 transition-colors ${
                  isSelected
                    ? "bg-teal-50/50 dark:bg-teal-950/20"
                    : "hover:bg-slate-50/80 dark:hover:bg-slate-800/40"
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => onSelectBatch(batch.id)}
                    className="min-w-0 flex-1 text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-teal-600 rounded"
                  >
                    <div className="flex items-center gap-2">
                      <span className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                        Batch {String(batch.batchNumber).padStart(2, "0")}
                      </span>
                      <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">
                        ·
                      </span>
                      <span className="font-mono-tabular text-xs font-medium text-slate-700 dark:text-slate-300">
                        Pages {batch.startPage}–{batch.endPage}
                      </span>
                    </div>

                    <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400">
                      <span className="font-mono-tabular">
                        {pageCount} {pageCount === 1 ? "page" : "pages"}
                      </span>
                      {batch.status === "completed" && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono-tabular">{totalWords} words</span>
                          {typeof batch.durationMs === "number" && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono-tabular">
                                {(batch.durationMs / 1000).toFixed(1)}s
                              </span>
                            </>
                          )}
                        </>
                      )}
                    </div>
                  </button>

                  <StatusLabel status={batch.status} />
                </div>

                {batch.status === "failed" && batch.errorMessage && (
                  <p className="mt-2 text-xs leading-relaxed text-red-700 dark:text-red-400">
                    {batch.errorMessage}
                  </p>
                )}

                <div className="mt-3 flex flex-wrap items-center gap-2">
                  {batch.status === "pending" && (
                    <button
                      type="button"
                      disabled={isQueueRunning || isActiveWorker}
                      onClick={() => onProcessSingleBatch(batch.id)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:hover:bg-slate-800"
                    >
                      <Play className="h-3.5 w-3.5 text-teal-700 dark:text-teal-400" aria-hidden="true" />
                      <span>Run Batch</span>
                    </button>
                  )}

                  {batch.status === "failed" && (
                    <button
                      type="button"
                      disabled={isQueueRunning || isActiveWorker}
                      onClick={() => onProcessSingleBatch(batch.id)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer dark:bg-red-600 dark:hover:bg-red-500"
                    >
                      <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Retry Batch</span>
                    </button>
                  )}

                  {batch.status === "completed" && (
                    <>
                      <button
                        type="button"
                        onClick={() => onSelectBatch(batch.id)}
                        className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          isSelected
                            ? "border-teal-600 bg-teal-700 text-white dark:border-teal-500 dark:bg-teal-600"
                            : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:hover:bg-slate-800"
                        }`}
                      >
                        <FileEdit className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{isSelected ? "Editing" : "Preview & Edit"}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => onOpenPreviewModal(batch.id)}
                        title="Open full editable preview modal"
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:hover:bg-slate-800"
                      >
                        <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span className="sm:hidden">Modal</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => onDownloadBatchDocx(batch)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:hover:bg-slate-800"
                      >
                        <Download className="h-3.5 w-3.5 text-teal-700 dark:text-teal-400" aria-hidden="true" />
                        <span>Download .DOCX</span>
                      </button>

                      <button
                        type="button"
                        disabled={isQueueRunning || isActiveWorker}
                        onClick={() => onProcessSingleBatch(batch.id)}
                        title="Re-run OCR on this batch"
                        className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-800 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                      >
                        <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Retry</span>
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </section>
  );
}
