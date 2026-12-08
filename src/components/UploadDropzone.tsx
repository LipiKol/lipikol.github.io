import { useRef, useState } from "react";
import { FileUp, AlertCircle, SlidersHorizontal, CheckCircle2 } from "lucide-react";
import type {
  BatchSizeOption,
  DocxFontOption,
  ProcessingMode,
  RenderScaleOption,
} from "../types/studio";

interface UploadDropzoneProps {
  onFileSelected: (file: File) => void;
  isLoadingPdf: boolean;
  loadError: string | null;
  batchSize: BatchSizeOption;
  onChangeBatchSize: (size: BatchSizeOption) => void;
  processingMode: ProcessingMode;
  onChangeProcessingMode: (mode: ProcessingMode) => void;
  renderScale: RenderScaleOption;
  onChangeRenderScale: (scale: RenderScaleOption) => void;
  docxFont: DocxFontOption;
  onChangeDocxFont: (font: DocxFontOption) => void;
  keyConfigured: boolean | null;
}

export function UploadDropzone({
  onFileSelected,
  isLoadingPdf,
  loadError,
  batchSize,
  onChangeBatchSize,
  processingMode,
  onChangeProcessingMode,
  renderScale,
  onChangeRenderScale,
  docxFont,
  onChangeDocxFont,
  keyConfigured,
}: UploadDropzoneProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const handleFiles = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const file = files[0];
    if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
      return;
    }
    onFileSelected(file);
  };

  return (
    <div id="upload-section" className="mx-auto max-w-[1440px] px-4 py-8 sm:px-6 lg:px-8 lg:py-10">
      {/* Hero Headline & Bilingual Subtitle */}
      <div className="mb-8 max-w-3xl">
        <p className="text-xs font-semibold tracking-wide text-teal-700 dark:text-teal-400">
          LipiKol — লিপিকল · Smart Bengali PDF to DOCX, AI Vision OCR &amp; Unicode ↔ Bijoy Converter
        </p>
        <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl dark:text-slate-50 text-balance">
          Convert Scanned &amp; Bijoy Bengali PDFs into Clean Unicode Word Files
        </h1>
        <p className="mt-3 font-bengali text-base leading-relaxed text-slate-600 dark:text-slate-300">
          স্ক্যান করা পিডিএফ, ছবিনির্ভর ডকুমেন্ট বা বিজয় (SutonnyMJ) বাংলা পিডিএফকে ব্যাচ আকারে নিখুঁত ইউনিকোড বাংলা ওয়ার্ড (.docx) ফাইলে রূপান্তর করুন।
        </p>
      </div>

      {keyConfigured === false && (
        <div
          role="alert"
          className="mb-6 flex items-start gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950 dark:border-amber-800/70 dark:bg-amber-950/40 dark:text-amber-200"
        >
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
          <div>
            <p className="font-semibold">
              AI Vision OCR Key Not Configured · এআই ভিশন কী সেট করা নেই
            </p>
            <p className="mt-1 text-amber-900 dark:text-amber-200/90">
              Set <span className="font-mono-tabular font-medium">GEMINI_API_KEY</span> in{" "}
              <span className="font-semibold">Settings &gt; Secrets</span> to enable AI Vision OCR for scanned and image-based PDFs. Local{" "}
              <span className="font-medium">Fast Text + Bijoy Converter</span> mode remains available for digital PDFs with selectable text.
            </p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-stretch">
        {/* Main Dropzone */}
        <div className="lg:col-span-7 flex flex-col">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              handleFiles(e.dataTransfer.files);
            }}
            className={`flex flex-1 flex-col items-center justify-center rounded-xl border-2 border-dashed p-8 text-center transition-colors min-h-[340px] ${
              isDragging
                ? "border-teal-600 bg-teal-50/70 dark:border-teal-400 dark:bg-teal-950/30"
                : "border-slate-300 bg-white hover:border-slate-400 dark:border-slate-700 dark:bg-slate-900 dark:hover:border-slate-600"
            }`}
          >
            <input
              ref={inputRef}
              type="file"
              accept=".pdf,application/pdf"
              className="sr-only"
              onChange={(e) => {
                handleFiles(e.target.files);
                e.target.value = "";
              }}
            />

            <div className="flex h-14 w-14 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-teal-700 dark:border-slate-800 dark:bg-slate-800 dark:text-teal-400">
              <FileUp className="h-7 w-7" aria-hidden="true" />
            </div>

            <h2 className="mt-5 font-display text-xl font-semibold text-slate-900 dark:text-slate-100">
              {isLoadingPdf ? "Analyzing PDF Pages..." : "Drop your Bengali PDF here"}
            </h2>
            <p className="mt-1.5 font-bengali text-sm text-slate-600 dark:text-slate-300">
              এখানে পিডিএফ ফাইল ড্র্যাগ করে ছাড়ুন অথবা নিচের বাটন থেকে ফাইল নির্বাচন করুন
            </p>

            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                disabled={isLoadingPdf}
                onClick={() => inputRef.current?.click()}
                className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer dark:bg-teal-600 dark:hover:bg-teal-500"
              >
                <FileUp className="h-4 w-4" aria-hidden="true" />
                <span>{isLoadingPdf ? "Loading PDF..." : "Select PDF File"}</span>
              </button>
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
              <span>Scanned PDFs</span>
              <span aria-hidden="true">·</span>
              <span>Image-Based Books &amp; Deeds</span>
              <span aria-hidden="true">·</span>
              <span>Classic Bijoy / SutonnyMJ</span>
              <span aria-hidden="true">·</span>
              <span>Multi-Batch Export</span>
            </div>

            {loadError && (
              <div
                role="alert"
                className="mt-5 flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-medium text-red-700 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-300"
              >
                <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{loadError}</span>
              </div>
            )}
          </div>
        </div>

        {/* Pre-Upload Studio Settings Panel */}
        <div className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-2.5 border-b border-slate-200 pb-4 dark:border-slate-800">
            <SlidersHorizontal className="h-4 w-4 text-teal-700 dark:text-teal-400" aria-hidden="true" />
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              Conversion Settings · কনভার্সন সেটিংস
            </h2>
          </div>

          <div className="mt-5 space-y-5">
            {/* Batch Size */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                Pages per Batch · প্রতি ব্যাচে পৃষ্ঠা সংখ্যা
              </label>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Smaller batches prevent timeouts on large scanned documents.
              </p>
              <div className="mt-2 grid grid-cols-3 gap-2 rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
                {([1, 5, 10] as BatchSizeOption[]).map((size) => (
                  <button
                    key={size}
                    type="button"
                    onClick={() => onChangeBatchSize(size)}
                    className={`rounded-md px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      batchSize === size
                        ? "bg-white text-slate-900 shadow-xs dark:bg-slate-950 dark:text-white"
                        : "text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
                    }`}
                  >
                    {size} {size === 1 ? "Page" : "Pages"}
                  </button>
                ))}
              </div>
            </div>

            {/* OCR Extraction Mode */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                Extraction Engine · টেক্সট এক্সট্র্যাকশন মোড
              </label>
              <div className="mt-2 grid grid-cols-1 gap-2">
                {(
                  [
                    {
                      id: "smart",
                      title: "Smart Auto (AI Vision + Bijoy Hint)",
                      desc: "Best overall accuracy for mixed, scanned, and SutonnyMJ PDFs.",
                    },
                    {
                      id: "vision",
                      title: "Pure AI Vision OCR",
                      desc: "Ignores broken PDF font layers and reads directly from high-res page images.",
                    },
                    {
                      id: "fast_text",
                      title: "Fast Text + Bijoy Converter",
                      desc: "Converts selectable Unicode/Bijoy text locally; falls back to Vision OCR for scanned pages.",
                    },
                  ] as Array<{ id: ProcessingMode; title: string; desc: string }>
                ).map((mode) => (
                  <button
                    key={mode.id}
                    type="button"
                    onClick={() => onChangeProcessingMode(mode.id)}
                    className={`flex items-start gap-3 rounded-lg border p-3 text-left transition-colors cursor-pointer ${
                      processingMode === mode.id
                        ? "border-teal-600 bg-teal-50/50 dark:border-teal-500 dark:bg-teal-950/30"
                        : "border-slate-200 bg-white hover:border-slate-300 dark:border-slate-800 dark:bg-slate-950/50 dark:hover:border-slate-700"
                    }`}
                  >
                    <CheckCircle2
                      className={`mt-0.5 h-4 w-4 shrink-0 ${
                        processingMode === mode.id
                          ? "text-teal-700 dark:text-teal-400"
                          : "text-slate-300 dark:text-slate-700"
                      }`}
                      aria-hidden="true"
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                        {mode.title}
                      </div>
                      <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        {mode.desc}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* Render Quality & DOCX Font */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="pre-render-scale"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-200"
                >
                  Page Render Resolution
                </label>
                <select
                  id="pre-render-scale"
                  value={renderScale}
                  onChange={(e) => onChangeRenderScale(Number(e.target.value) as RenderScaleOption)}
                  className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-800 focus-visible:outline-2 focus-visible:outline-teal-600 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                >
                  <option value={2.25}>High Detail (2.25x · Conjuncts)</option>
                  <option value={1.75}>Standard (1.75x · Faster)</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="pre-docx-font"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-200"
                >
                  DOCX Bengali Font
                </label>
                <select
                  id="pre-docx-font"
                  value={docxFont}
                  onChange={(e) => onChangeDocxFont(e.target.value as DocxFontOption)}
                  className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-800 focus-visible:outline-2 focus-visible:outline-teal-600 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                >
                  <option value="Kalpurush">Kalpurush (Default)</option>
                  <option value="Nikosh">Nikosh</option>
                  <option value="SolaimanLipi">SolaimanLipi</option>
                  <option value="Noto Sans Bengali">Noto Sans Bengali</option>
                  <option value="Vrinda">Vrinda</option>
                </select>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Concise 3-Column Studio Capabilities Overview */}
      <div className="mt-10 grid grid-cols-1 gap-6 border-t border-slate-200 pt-8 md:grid-cols-3 dark:border-slate-800">
        <div id="workflow-section">
          <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
            01. Resilient Batch Splitting
          </h3>
          <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
            Large 50–300 page PDFs are automatically split into 1, 5, or 10 page batches. Retry any failed batch individually without losing completed pages.
          </p>
        </div>

        <div id="accuracy-section">
          <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
            02. Conjunct &amp; Bijoy Accuracy
          </h3>
          <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
            Strict Bengali OCR preserves যুক্তাক্ষর, কার-চিহ্ন, রেফ/ফলা, দাঁড়ি (।), and classic Bijoy typography, with side-by-side image and text editing before export.
          </p>
        </div>

        <div id="export-info-section">
          <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
            03. Ready-to-Edit .DOCX &amp; ZIP
          </h3>
          <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
            Download individual batch Word files formatted in Kalpurush, Nikosh, or SolaimanLipi, export all batches as a ZIP, or merge into one .DOCX.
          </p>
        </div>
      </div>
    </div>
  );
}
