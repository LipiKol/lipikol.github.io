import { useMemo, useState } from "react";
import {
  ArrowLeftRight,
  Check,
  Copy,
  Download,
  FileText,
  Trash2,
} from "lucide-react";
import {
  convertBijoyToUnicode,
  convertUnicodeToBijoy,
} from "../utils/bijoyToUnicode";
import {
  generateConverterDocxBlob,
  triggerBlobDownload,
} from "../utils/docxGenerator";
import type { DocxFontOption } from "../types/studio";

type ConversionDirection = "unicode-to-bijoy" | "bijoy-to-unicode";

interface UnicodeBijoyConverterProps {
  defaultDocxFont: DocxFontOption;
}

const SAMPLE_UNICODE = `আমার সোনার বাংলা, আমি তোমায় ভালোবাসি।
চিরদিন তোমার আকাশ, তোমার বাতাস, আমার প্রাণে বাজায় বাঁশি।

যুক্তাক্ষর ও বানান যাচাই: ক্ষমা, জ্ঞান, তত্ত্ব, শ্রম, ধর্ম, সূর্য, বিজ্ঞান, স্বাধীনতা, রাষ্ট্রভাষা বাংলা চাই।`;

const SAMPLE_BIJOY = convertUnicodeToBijoy(SAMPLE_UNICODE);

export function UnicodeBijoyConverter({
  defaultDocxFont,
}: UnicodeBijoyConverterProps) {
  const [direction, setDirection] = useState<ConversionDirection>("unicode-to-bijoy");
  const [inputText, setInputText] = useState("");
  const [copied, setCopied] = useState(false);
  const [isDownloadingDocx, setIsDownloadingDocx] = useState(false);

  const outputText = useMemo(() => {
    if (!inputText) return "";
    return direction === "unicode-to-bijoy"
      ? convertUnicodeToBijoy(inputText)
      : convertBijoyToUnicode(inputText);
  }, [inputText, direction]);

  const inputStats = useMemo(() => {
    const trimmed = inputText.trim();
    return {
      chars: inputText.length,
      words: trimmed ? trimmed.split(/\s+/).length : 0,
    };
  }, [inputText]);

  const outputStats = useMemo(() => {
    const trimmed = outputText.trim();
    return {
      chars: outputText.length,
      words: trimmed ? trimmed.split(/\s+/).length : 0,
    };
  }, [outputText]);

  const handleSwapDirection = () => {
    const nextDir: ConversionDirection =
      direction === "unicode-to-bijoy" ? "bijoy-to-unicode" : "unicode-to-bijoy";
    if (outputText.trim().length > 0) {
      setInputText(outputText);
    }
    setDirection(nextDir);
  };

  const handleLoadSample = () => {
    setInputText(
      direction === "unicode-to-bijoy" ? SAMPLE_UNICODE : SAMPLE_BIJOY
    );
  };

  const handleCopy = async () => {
    if (!outputText) return;
    try {
      await navigator.clipboard.writeText(outputText);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard blocked fallback ignored
    }
  };

  const handleClear = () => {
    setInputText("");
    setCopied(false);
  };

  const handleDownloadDocx = async () => {
    if (!outputText.trim()) return;
    setIsDownloadingDocx(true);
    try {
      const targetFont =
        direction === "unicode-to-bijoy" ? "SutonnyMJ" : defaultDocxFont;
      const title =
        direction === "unicode-to-bijoy"
          ? "LipiKol - Bijoy ANSI Document"
          : "LipiKol - Unicode Bengali Document";
      const blob = await generateConverterDocxBlob(outputText, targetFont, title);
      const filename =
        direction === "unicode-to-bijoy"
          ? "lipikol_bijoy_sutonnymj.docx"
          : "lipikol_unicode_bengali.docx";
      triggerBlobDownload(blob, filename);
    } finally {
      setIsDownloadingDocx(false);
    }
  };

  const isUnicodeToBijoy = direction === "unicode-to-bijoy";

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-8 sm:px-6 lg:px-8">
      {/* Header Intro */}
      <div className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-slate-50 text-balance">
            Unicode ↔ Bijoy Converter · ইউনিকোড ও বিজয় কনভার্টার
          </h1>
          <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300">
            Instant, accurate two-way conversion preserving Bengali kar reordering (কার বিন্যাস), conjuncts (যুক্তাক্ষর), reph, and phala.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handleLoadSample}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <FileText className="h-3.5 w-3.5 text-teal-700 dark:text-teal-400" aria-hidden="true" />
            <span>Load Sample · নমুনা দেখুন</span>
          </button>

          <button
            type="button"
            onClick={handleSwapDirection}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
          >
            <ArrowLeftRight className="h-3.5 w-3.5 text-teal-700 dark:text-teal-400" aria-hidden="true" />
            <span>Swap Direction</span>
          </button>
        </div>
      </div>

      {/* Mode Switch Toolbar */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
          <button
            type="button"
            onClick={() => setDirection("unicode-to-bijoy")}
            className={`rounded-md px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              isUnicodeToBijoy
                ? "bg-white text-teal-800 shadow-xs dark:bg-slate-950 dark:text-teal-300"
                : "text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
            }`}
          >
            Unicode → Bijoy (ANSI)
          </button>
          <button
            type="button"
            onClick={() => setDirection("bijoy-to-unicode")}
            className={`rounded-md px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              !isUnicodeToBijoy
                ? "bg-white text-teal-800 shadow-xs dark:bg-slate-950 dark:text-teal-300"
                : "text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
            }`}
          >
            Bijoy (ANSI) → Unicode
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={!inputText}
            onClick={handleClear}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-45 transition-colors whitespace-nowrap shrink-0 cursor-pointer dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Clear · মুছুন</span>
          </button>

          <button
            type="button"
            disabled={!outputText}
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-45 transition-colors whitespace-nowrap shrink-0 cursor-pointer dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:hover:bg-slate-800"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                <span>Copied · কপি হয়েছে</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5 text-teal-700 dark:text-teal-400" aria-hidden="true" />
                <span>Copy Text · কপি করুন</span>
              </>
            )}
          </button>

          <button
            type="button"
            disabled={!outputText.trim() || isDownloadingDocx}
            onClick={handleDownloadDocx}
            className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-45 transition-colors whitespace-nowrap shrink-0 cursor-pointer dark:bg-teal-600 dark:hover:bg-teal-500"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Download as .DOCX</span>
          </button>
        </div>
      </div>

      {/* Side-by-Side Converter Panels */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 items-stretch">
        {/* Source Input */}
        <section className="flex flex-col rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between gap-2 border-b border-slate-200 px-4 py-3 dark:border-slate-800">
            <div>
              <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                {isUnicodeToBijoy
                  ? "Unicode Bengali Input · ইউনিকোড বাংলা"
                  : "Bijoy (ANSI) Input · বিজয় (SutonnyMJ)"}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {isUnicodeToBijoy
                  ? "Paste or type Avro / Unicode Bengali text here"
                  : "Paste SutonnyMJ / Bijoy Classic encoded text here"}
              </p>
            </div>
            <div className="font-mono-tabular text-xs text-slate-500 dark:text-slate-400">
              {inputStats.words}w · {inputStats.chars}c
            </div>
          </div>

          <textarea
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            spellCheck={false}
            placeholder={
              isUnicodeToBijoy
                ? "এখানে ইউনিকোড বাংলা লিখুন বা পেস্ট করুন..."
                : "Avgvi †mvbvi evsjv... এখানে বিজয় টেক্সট পেস্ট করুন"
            }
            className={`min-h-[380px] w-full flex-1 resize-y rounded-b-xl bg-white p-4 text-[15px] leading-[1.8] text-slate-900 focus:outline-none dark:bg-slate-900 dark:text-slate-100 ${
              isUnicodeToBijoy ? "font-bengali" : "font-mono"
            }`}
          />
        </section>

        {/* Converted Output */}
        <section className="flex flex-col rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between gap-2 border-b border-slate-200 px-4 py-3 dark:border-slate-800">
            <div>
              <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                {isUnicodeToBijoy
                  ? "Bijoy (ANSI) Output · বিজয় আউটপুট"
                  : "Unicode Bengali Output · ইউনিকোড আউটপুট"}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {isUnicodeToBijoy
                  ? "Use SutonnyMJ font in Word, Illustrator, or Photoshop"
                  : "Ready for Kalpurush, Nikosh, SolaimanLipi, web & DOCX"}
              </p>
            </div>
            <div className="font-mono-tabular text-xs text-slate-500 dark:text-slate-400">
              {outputStats.words}w · {outputStats.chars}c
            </div>
          </div>

          <textarea
            readOnly
            value={outputText}
            spellCheck={false}
            placeholder={
              isUnicodeToBijoy
                ? "Converted Bijoy ANSI text will appear here instantaneously..."
                : "রূপান্তরিত ইউনিকোড বাংলা এখানে সাথে সাথে দেখা যাবে..."
            }
            className={`min-h-[380px] w-full flex-1 resize-y rounded-b-xl bg-slate-50/70 p-4 text-[15px] leading-[1.8] text-slate-900 focus:outline-none dark:bg-slate-950/60 dark:text-slate-100 ${
              isUnicodeToBijoy ? "font-mono" : "font-bengali"
            }`}
          />
        </section>
      </div>

      {/* Helpful Usage Notes */}
      <div className="mt-6 grid grid-cols-1 gap-6 border-t border-slate-200 pt-6 md:grid-cols-2 dark:border-slate-800">
        <div>
          <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
            Unicode → Bijoy (SutonnyMJ)
          </h3>
          <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
            Automatically reorders pre-base vowel signs (ি, ে, ৈ, ো, ৌ), repositions reph (র্ → ©), and maps conjunct ligatures. After copying or downloading as .DOCX, select the <span className="font-semibold">SutonnyMJ</span> font in your desktop editor.
          </p>
        </div>
        <div>
          <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
            Bijoy (ANSI) → Unicode (UTF-8)
          </h3>
          <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
            Converts legacy SutonnyMJ / Bijoy Classic documents into standard UTF-8 Unicode Bengali compatible with Google Docs, Microsoft Word (<span className="font-semibold">{defaultDocxFont}</span>), websites, and mobile devices.
          </p>
        </div>
      </div>
    </div>
  );
}
