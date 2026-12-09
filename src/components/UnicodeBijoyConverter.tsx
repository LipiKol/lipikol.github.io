import { useRef, useState } from "react";
import {
  Check,
  Copy,
  Download,
  FileDown,
  FileText,
  Info,
  Sparkles,
  Trash2,
  Wand2,
} from "lucide-react";
import {
  cleanBengaliWhitespace,
  computeTextStats,
  convertBengaliToEnglishDigits,
  convertBijoyToUnicode,
  convertEnglishToBengaliDigits,
  convertUnicodeToBijoy,
  fixBengaliPunctuation,
  normalizeBengaliText,
  stripInvisibleCharacters,
} from "../utils/bijoyToUnicode";
import {
  generateConverterDocxBlob,
  triggerBlobDownload,
  type DocxFontOption,
} from "../utils/docxGenerator";

const SAMPLE_UNICODE = `প্রথম ধাপে আমাদের সোনার বাংলা, আমি তোমায় ভালোবাসি।
যুক্তাক্ষর যাচাই: চাইল্ড, পরিচ্ছন্ন, শুরু, করুন, গুরুত্ব, গ্রাম, দ্রুত, ব্রাহ্মণ, শ্রম, ক্ষমা, জ্ঞান, মণ্ডলীর, বিস্তারিত, সিদ্ধান্ত, পর্যন্ত।
ইংরেজি ও বুলেট: • blur, slow zoom-in, slow pan (A-Z, a-z) — 1080p ২০২৬।`;

const QUICK_INSERT_CHARS = [
  { char: "।", label: "দাঁড়ি" },
  { char: "ৎ", label: "খণ্ড-ত" },
  { char: "ং", label: "অনুস্বার" },
  { char: "ঃ", label: "বিসর্গ" },
  { char: "ঁ", label: "চন্দ্রবিন্দু" },
  { char: "ক্ষ", label: "ক্ষ" },
  { char: "জ্ঞ", label: "জ্ঞ" },
  { char: "্র", label: "র-ফলা" },
  { char: "্য", label: "য-ফলা" },
  { char: "র্", label: "রেফ" },
  { char: "৳", label: "টাকা" },
];

export function UnicodeBijoyConverter() {
  const [unicodeText, setUnicodeText] = useState("");
  const [bijoyText, setBijoyText] = useState("");
  const [activeEditor, setActiveEditor] = useState<"unicode" | "bijoy">("unicode");
  const [preserveEnglish, setPreserveEnglish] = useState(true);
  const [docxFont, setDocxFont] = useState<DocxFontOption>("Kalpurush");
  const [previewSize, setPreviewSize] = useState<15 | 18 | 22>(15);
  const [showBijoyAnsiCode, setShowBijoyAnsiCode] = useState(false);
  const [copiedTarget, setCopiedTarget] = useState<"unicode" | "bijoy" | null>(null);
  const [toolFeedback, setToolFeedback] = useState<string | null>(null);
  const [downloadingTarget, setDownloadingTarget] = useState<"unicode" | "bijoy" | null>(null);

  const unicodeTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  const bijoyTextareaRef = useRef<HTMLTextAreaElement | null>(null);

  const unicodeStats = computeTextStats(unicodeText);
  const bijoyStats = computeTextStats(bijoyText);
  const hasAnyText = unicodeText.length > 0 || bijoyText.length > 0;

  const showFeedback = (msg: string) => {
    setToolFeedback(msg);
    setTimeout(() => setToolFeedback(null), 1800);
  };

  const handleUnicodeChange = (nextUnicode: string) => {
    setActiveEditor("unicode");
    setUnicodeText(nextUnicode);
    setBijoyText(nextUnicode ? convertUnicodeToBijoy(nextUnicode) : "");
  };

  const handleBijoyChange = (nextBijoy: string) => {
    setActiveEditor("bijoy");
    setBijoyText(nextBijoy);
    setUnicodeText(
      nextBijoy ? convertBijoyToUnicode(nextBijoy, { preserveEnglish }) : ""
    );
  };

  const handleTogglePreserveEnglish = (checked: boolean) => {
    setPreserveEnglish(checked);
    if (activeEditor === "bijoy" && bijoyText) {
      setUnicodeText(convertBijoyToUnicode(bijoyText, { preserveEnglish: checked }));
    }
  };

  const handleLoadSample = () => {
    handleUnicodeChange(SAMPLE_UNICODE);
  };

  const handleClearAll = (focusTarget?: "unicode" | "bijoy") => {
    setUnicodeText("");
    setBijoyText("");
    setCopiedTarget(null);
    if (focusTarget === "unicode") {
      requestAnimationFrame(() => unicodeTextareaRef.current?.focus());
    } else if (focusTarget === "bijoy") {
      requestAnimationFrame(() => bijoyTextareaRef.current?.focus());
    }
  };

  const handleCopy = async (target: "unicode" | "bijoy") => {
    const textToCopy = target === "unicode" ? unicodeText : bijoyText;
    if (!textToCopy) return;
    try {
      await navigator.clipboard.writeText(textToCopy);
      setCopiedTarget(target);
      setTimeout(() => setCopiedTarget(null), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleDownloadTxt = (target: "unicode" | "bijoy") => {
    const textToSave = target === "unicode" ? unicodeText : bijoyText;
    if (!textToSave.trim()) return;
    const blob = new Blob([textToSave], { type: "text/plain;charset=utf-8" });
    const filename =
      target === "unicode"
        ? "lipikol_unicode_bengali.txt"
        : "lipikol_bijoy_ansi.txt";
    triggerBlobDownload(blob, filename);
  };

  const handleDownloadDocx = async (target: "unicode" | "bijoy") => {
    const textToSave = target === "unicode" ? unicodeText : bijoyText;
    if (!textToSave.trim()) return;
    setDownloadingTarget(target);
    try {
      const targetFont: DocxFontOption =
        target === "bijoy" ? "SutonnyMJ" : docxFont;
      const title =
        target === "bijoy"
          ? "LipiKol - Bijoy ANSI Document"
          : "LipiKol - Unicode Bengali Document";
      const blob = await generateConverterDocxBlob(textToSave, targetFont, title);
      const filename =
        target === "bijoy"
          ? "lipikol_bijoy_sutonnymj.docx"
          : "lipikol_unicode_bengali.docx";
      triggerBlobDownload(blob, filename);
    } finally {
      setDownloadingTarget(null);
    }
  };

  const applyUnicodeUtility = (fn: (s: string) => string, label: string) => {
    if (!unicodeText.trim()) return;
    const nextUnicode = fn(unicodeText);
    handleUnicodeChange(nextUnicode);
    showFeedback(label);
  };

  const handleInsertChar = (char: string) => {
    const el = unicodeTextareaRef.current;
    if (!el) {
      handleUnicodeChange(unicodeText + char);
      return;
    }
    const start = el.selectionStart ?? unicodeText.length;
    const end = el.selectionEnd ?? unicodeText.length;
    const nextUnicode = unicodeText.slice(0, start) + char + unicodeText.slice(end);
    handleUnicodeChange(nextUnicode);
    requestAnimationFrame(() => {
      el.focus();
      const pos = start + char.length;
      el.setSelectionRange(pos, pos);
    });
  };

  return (
    <div className="pb-10">
      {/* Compact Deep Red Gradient Hero Banner with Smooth Bottom Wave */}
      <div className="relative overflow-hidden bg-gradient-to-br from-[#880808] via-[#b91c1c] to-[#dc2626] text-white dark:from-[#450707] dark:via-[#6b1010] dark:to-[#8f1616]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(255,255,255,0.14),transparent_55%)]"
        />
        <div className="relative mx-auto max-w-[1440px] px-4 pt-5 pb-12 sm:px-6 sm:pt-6 sm:pb-14 lg:px-8">
          <div className="flex flex-col gap-3.5 lg:flex-row lg:items-center lg:justify-between">
            <div className="max-w-3xl">
              <p className="text-xs font-semibold tracking-wide text-red-100/90">
                LipiKol — লিপিকল · Smart Bengali Typography &amp; Live Converter
              </p>
              <h1 className="mt-1 font-display text-xl font-bold tracking-tight text-white sm:text-2xl text-balance">
                Live Unicode ↔ Bijoy Classic (SutonnyMJ) Converter
              </h1>
              <p className="mt-1 font-bengali text-xs sm:text-sm leading-relaxed text-red-50/90">
                যেকোনো বক্সে লিখুন বা পেস্ট করুন—অন্য বক্সে সঙ্গে সঙ্গে রূপান্তর হবে। ডান পাশের বক্সে সরাসরি{" "}
                <span className="font-semibold text-white">SutonnyMJ</span>{" "}
                বাংলা প্রিভিউ এবং কপি/ডাউনলোডে আসল Bijoy ANSI কোড পাবেন।
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={handleLoadSample}
                className="inline-flex items-center gap-1.5 rounded-lg bg-white px-4 py-2 text-xs font-semibold text-red-700 shadow-sm hover:bg-red-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <FileText className="h-3.5 w-3.5 text-red-600" aria-hidden="true" />
                <span>নমুনা দেখুন · Load Sample</span>
              </button>

              <button
                type="button"
                disabled={!hasAnyText}
                onClick={() => handleClearAll()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/30 bg-white/10 px-4 py-2 text-xs font-medium text-white hover:bg-white/20 disabled:opacity-45 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5 text-white/90" aria-hidden="true" />
                <span>সব মুছুন · Clear All</span>
              </button>
            </div>
          </div>
        </div>

        {/* Gentle Wave Transition into Workspace Canvas */}
        <svg
          aria-hidden="true"
          viewBox="0 0 1440 48"
          preserveAspectRatio="none"
          className="pointer-events-none absolute bottom-0 left-0 h-7 w-full sm:h-9 fill-slate-50 dark:fill-slate-950"
        >
          <path d="M0,18 C320,46 680,2 1060,26 C1250,38 1365,30 1440,16 L1440,48 L0,48 Z" />
        </svg>
      </div>

      {/* Main Content Container Pulled Slightly Upward for Immediate Above-the-Fold Access */}
      <div className="relative z-10 mx-auto -mt-6 max-w-[1440px] px-4 sm:-mt-8 sm:px-6 lg:px-8 space-y-7">
        {/* Dual Converter Workspace */}
        <section id="converter-section" className="space-y-4">
          {/* Options Bar (No Mode Tabs — Both Editors Always Live) */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200/90 bg-white px-4 py-2.5 shadow-[0_8px_24px_-12px_rgba(15,23,42,0.12)] dark:border-slate-800 dark:bg-slate-900 dark:shadow-[0_10px_24px_-12px_rgba(0,0,0,0.5)]">
            <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
              <Info className="h-4 w-4 shrink-0 text-red-600 dark:text-red-400" aria-hidden="true" />
              <span className="font-bengali">
                ইংরেজি, সংখ্যা, লিংক/ইমেইল, আরবি ও অন্য ভাষার লেখা রূপান্তরের সময় অক্ষত থাকে।
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-4">
              <label className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={preserveEnglish}
                  onChange={(e) => handleTogglePreserveEnglish(e.target.checked)}
                  className="rounded border-slate-300 accent-red-600 text-red-600 focus:ring-red-600"
                />
                <span>Keep English &amp; Other Languages</span>
              </label>

              <div className="flex items-center gap-1.5">
                <label
                  htmlFor="converter-docx-font"
                  className="text-xs font-medium text-slate-600 dark:text-slate-400 whitespace-nowrap"
                >
                  Unicode DOCX Font:
                </label>
                <select
                  id="converter-docx-font"
                  value={docxFont}
                  onChange={(e) => setDocxFont(e.target.value as DocxFontOption)}
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 focus-visible:outline-2 focus-visible:outline-red-600 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                >
                  <option value="Kalpurush">Kalpurush</option>
                  <option value="Nikosh">Nikosh</option>
                  <option value="SolaimanLipi">SolaimanLipi</option>
                  <option value="Noto Sans Bengali">Noto Sans Bengali</option>
                  <option value="Vrinda">Vrinda</option>
                </select>
              </div>
            </div>
          </div>

          {/* Dual Live Bidirectional Converter Boxes */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 items-stretch">
            {/* Box 1: Unicode */}
            <section className="flex flex-col rounded-xl border border-slate-200/90 bg-white shadow-[0_12px_30px_-12px_rgba(15,23,42,0.1)] transition-colors focus-within:border-red-500/70 focus-within:ring-2 focus-within:ring-red-500/15 dark:border-slate-800 dark:bg-slate-900 dark:shadow-[0_12px_30px_-12px_rgba(0,0,0,0.5)] dark:focus-within:border-red-500/60 dark:focus-within:ring-red-500/15">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-3 dark:border-slate-800">
                <div>
                  <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                    Unicode · ইউনিকোড
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    এখানে লিখুন বা পেস্ট করুন — পাশে সাথে সাথে Bijoy-এ রূপান্তর হবে
                  </p>
                </div>
                <span className="font-mono-tabular text-xs text-slate-500 dark:text-slate-400">
                  {unicodeStats.words} words · {unicodeStats.chars} chars
                </span>
              </div>

              <textarea
                ref={unicodeTextareaRef}
                value={unicodeText}
                onChange={(e) => handleUnicodeChange(e.target.value)}
                spellCheck={false}
                placeholder="এখানে ইউনিকোড বাংলা লিখুন বা পেস্ট করুন..."
                className="font-bengali min-h-[300px] sm:min-h-[320px] w-full flex-1 resize-y bg-white p-4 text-[15px] leading-[1.8] text-slate-900 focus:outline-none dark:bg-slate-900 dark:text-slate-100"
              />

            <div className="flex flex-wrap items-center justify-between gap-2 rounded-b-xl border-t border-slate-200 bg-slate-50/80 px-4 py-2.5 dark:border-slate-800 dark:bg-slate-950/80">
              <span className="text-xs text-slate-500 dark:text-slate-400">
                UTF-8 Unicode ({docxFont})
              </span>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={!unicodeText}
                  onClick={() => handleClearAll("unicode")}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-red-300 hover:bg-red-50/50 disabled:opacity-45 transition-colors whitespace-nowrap shrink-0 cursor-pointer dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-red-500/40 dark:hover:bg-slate-800"
                >
                  <Trash2 className="h-3.5 w-3.5 text-slate-500 dark:text-slate-400" aria-hidden="true" />
                  <span>Clear</span>
                </button>

                <button
                  type="button"
                  disabled={!unicodeText}
                  onClick={() => handleCopy("unicode")}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:border-red-300 hover:bg-red-50/50 disabled:opacity-45 transition-colors whitespace-nowrap shrink-0 cursor-pointer dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:border-red-500/40 dark:hover:bg-slate-800"
                >
                  {copiedTarget === "unicode" ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5 text-red-600 dark:text-red-400" aria-hidden="true" />
                      <span>Copy</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  disabled={!unicodeText.trim()}
                  onClick={() => handleDownloadTxt("unicode")}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:border-red-300 hover:bg-red-50/50 disabled:opacity-45 transition-colors whitespace-nowrap shrink-0 cursor-pointer dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:border-red-500/40 dark:hover:bg-slate-800"
                >
                  <FileDown className="h-3.5 w-3.5 text-red-600 dark:text-red-400" aria-hidden="true" />
                  <span>.txt</span>
                </button>

                <button
                  type="button"
                  disabled={!unicodeText.trim() || downloadingTarget === "unicode"}
                  onClick={() => handleDownloadDocx("unicode")}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:border-red-300 hover:bg-red-50/50 disabled:opacity-45 transition-colors whitespace-nowrap shrink-0 cursor-pointer dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:border-red-500/40 dark:hover:bg-slate-800"
                >
                  <Download className="h-3.5 w-3.5 text-red-600 dark:text-red-400" aria-hidden="true" />
                  <span>Unicode .DOCX</span>
                </button>
              </div>
            </div>
          </section>

          {/* Box 2: Bijoy Classic (SutonnyMJ) */}
          <section className="flex flex-col rounded-xl border border-slate-200/90 bg-white shadow-[0_12px_30px_-12px_rgba(15,23,42,0.1)] transition-colors focus-within:border-red-500/70 focus-within:ring-2 focus-within:ring-red-500/15 dark:border-slate-800 dark:bg-slate-900 dark:shadow-[0_12px_30px_-12px_rgba(0,0,0,0.5)] dark:focus-within:border-red-500/60 dark:focus-within:ring-red-500/15">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-3 dark:border-slate-800">
              <div>
                <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Bijoy Classic (SutonnyMJ) · বিজয় ক্লাসিক
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {showBijoyAnsiCode
                    ? "Raw SutonnyMJ ANSI কোড — এখানে পেস্ট/লিখলেও Unicode হবে"
                    : "SutonnyMJ বাংলা প্রিভিউ — এখানে বিজয় ANSI পেস্ট করলে Unicode হবে"}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <div
                  role="group"
                  aria-label="Bijoy box view mode"
                  className="flex items-center gap-0.5 rounded-lg bg-slate-100 p-0.5 dark:bg-slate-800"
                >
                  <button
                    type="button"
                    onClick={() => setShowBijoyAnsiCode(false)}
                    className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                      !showBijoyAnsiCode
                        ? "bg-white text-red-700 shadow-xs dark:bg-slate-950 dark:text-red-400"
                        : "text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
                    }`}
                  >
                    বাংলা প্রিভিউ
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowBijoyAnsiCode(true)}
                    className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                      showBijoyAnsiCode
                        ? "bg-white text-red-700 shadow-xs dark:bg-slate-950 dark:text-red-400"
                        : "text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
                    }`}
                  >
                    ANSI কোড
                  </button>
                </div>

                <span className="font-mono-tabular text-xs text-slate-500 dark:text-slate-400">
                  {bijoyStats.words} words · {bijoyStats.chars} chars
                </span>
              </div>
            </div>

            <textarea
              ref={bijoyTextareaRef}
              value={bijoyText}
              onChange={(e) => handleBijoyChange(e.target.value)}
              spellCheck={false}
              placeholder="এখানে Bijoy (SutonnyMJ) টেক্সট পেস্ট করুন অথবা ইউনিকোড বক্সে লিখুন..."
              className={`min-h-[300px] sm:min-h-[320px] w-full flex-1 resize-y bg-slate-50/70 p-4 text-slate-900 focus:outline-none dark:bg-slate-950/60 dark:text-slate-100 ${
                showBijoyAnsiCode
                  ? "font-mono text-[15px] leading-[1.8]"
                  : "font-sutonnymj text-[19px] leading-[1.75]"
              }`}
            />

            <div className="flex flex-wrap items-center justify-between gap-2 rounded-b-xl border-t border-slate-200 bg-slate-50/80 px-4 py-2.5 dark:border-slate-800 dark:bg-slate-950/80">
              <span className="text-xs text-slate-500 dark:text-slate-400">
                {showBijoyAnsiCode
                  ? "Raw Bijoy ANSI (SutonnyMJ)"
                  : "SutonnyMJ প্রিভিউ · কপি/ডাউনলোডে আসল ANSI কোড যাবে"}
              </span>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={!bijoyText}
                  onClick={() => handleClearAll("bijoy")}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-red-300 hover:bg-red-50/50 disabled:opacity-45 transition-colors whitespace-nowrap shrink-0 cursor-pointer dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-red-500/40 dark:hover:bg-slate-800"
                >
                  <Trash2 className="h-3.5 w-3.5 text-slate-500 dark:text-slate-400" aria-hidden="true" />
                  <span>Clear</span>
                </button>

                <button
                  type="button"
                  disabled={!bijoyText}
                  onClick={() => handleCopy("bijoy")}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:border-red-300 hover:bg-red-50/50 disabled:opacity-45 transition-colors whitespace-nowrap shrink-0 cursor-pointer dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:border-red-500/40 dark:hover:bg-slate-800"
                >
                  {copiedTarget === "bijoy" ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5 text-red-600 dark:text-red-400" aria-hidden="true" />
                      <span>Copy</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  disabled={!bijoyText.trim()}
                  onClick={() => handleDownloadTxt("bijoy")}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:border-red-300 hover:bg-red-50/50 disabled:opacity-45 transition-colors whitespace-nowrap shrink-0 cursor-pointer dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:border-red-500/40 dark:hover:bg-slate-800"
                >
                  <FileDown className="h-3.5 w-3.5 text-red-600 dark:text-red-400" aria-hidden="true" />
                  <span>.txt</span>
                </button>

                <button
                  type="button"
                  disabled={!bijoyText.trim() || downloadingTarget === "bijoy"}
                  onClick={() => handleDownloadDocx("bijoy")}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white shadow-xs hover:bg-red-700 disabled:opacity-45 transition-colors whitespace-nowrap shrink-0 cursor-pointer dark:bg-red-600 dark:hover:bg-red-500"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Bijoy .DOCX</span>
                </button>
              </div>
            </div>
          </section>
          </div>
        </section>

      {/* Bengali Text Utilities & Quick Character Insert */}
      <section
        id="tools-section"
        className="rounded-xl border border-slate-200/90 bg-white p-5 shadow-[0_8px_24px_-12px_rgba(15,23,42,0.08)] dark:border-slate-800 dark:bg-slate-900 dark:shadow-[0_10px_24px_-12px_rgba(0,0,0,0.45)]"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <Wand2 className="h-4 w-4 text-red-600 dark:text-red-400" aria-hidden="true" />
            <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
              Bengali Text Utilities · বাংলা টেক্সট পরিমার্জন ও ক্লিনআপ টুলস
            </h2>
          </div>

          {toolFeedback && (
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
              <Check className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{toolFeedback}</span>
            </span>
          )}
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={!unicodeText.trim()}
            onClick={() =>
              applyUnicodeUtility(
                stripInvisibleCharacters,
                "Cleaned invisible & broken characters"
              )
            }
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-800 hover:bg-slate-100 disabled:opacity-45 transition-colors whitespace-nowrap shrink-0 cursor-pointer dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <span>Clean Invisible Chars · অদৃশ্য চিহ্ন মুছুন</span>
          </button>

          <button
            type="button"
            disabled={!unicodeText.trim()}
            onClick={() =>
              applyUnicodeUtility(
                normalizeBengaliText,
                "Normalized য়/ড়/ঢ় & vowel signs"
              )
            }
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-800 hover:bg-slate-100 disabled:opacity-45 transition-colors whitespace-nowrap shrink-0 cursor-pointer dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <Sparkles className="h-3.5 w-3.5 text-red-600 dark:text-red-400" aria-hidden="true" />
            <span>Normalize য় / ড় / ঢ় / ো</span>
          </button>

          <button
            type="button"
            disabled={!unicodeText.trim()}
            onClick={() =>
              applyUnicodeUtility(fixBengaliPunctuation, "Fixed Bengali দাঁড়ি (।)")
            }
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-800 hover:bg-slate-100 disabled:opacity-45 transition-colors whitespace-nowrap shrink-0 cursor-pointer dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <span>Fix দাঁড়ি (| → ।)</span>
          </button>

          <button
            type="button"
            disabled={!unicodeText.trim()}
            onClick={() =>
              applyUnicodeUtility(cleanBengaliWhitespace, "Cleaned extra spaces & blank lines")
            }
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-800 hover:bg-slate-100 disabled:opacity-45 transition-colors whitespace-nowrap shrink-0 cursor-pointer dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <span>Clean Extra Spaces</span>
          </button>

          <button
            type="button"
            disabled={!unicodeText.trim()}
            onClick={() =>
              applyUnicodeUtility(
                convertEnglishToBengaliDigits,
                "Converted 0-9 to ০-৯"
              )
            }
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-800 hover:bg-slate-100 disabled:opacity-45 transition-colors whitespace-nowrap shrink-0 cursor-pointer dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <span className="font-mono-tabular">0-9 → ০-৯</span>
          </button>

          <button
            type="button"
            disabled={!unicodeText.trim()}
            onClick={() =>
              applyUnicodeUtility(
                convertBengaliToEnglishDigits,
                "Converted ০-৯ to 0-9"
              )
            }
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-800 hover:bg-slate-100 disabled:opacity-45 transition-colors whitespace-nowrap shrink-0 cursor-pointer dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <span className="font-mono-tabular">০-৯ → 0-9</span>
          </button>
        </div>

        {/* Quick Character Insert into Unicode Box */}
        <div className="mt-5 border-t border-slate-200 pt-4 dark:border-slate-800">
          <p className="text-xs font-medium text-slate-600 dark:text-slate-400">
            Quick Insert into Unicode Box · প্রয়োজনীয় বর্ণ ও যুক্তাক্ষর যোগ করুন:
          </p>
          <div className="mt-2.5 flex flex-wrap items-center gap-2">
            {QUICK_INSERT_CHARS.map((item) => (
              <button
                key={item.char}
                type="button"
                onClick={() => handleInsertChar(item.char)}
                title={`Insert ${item.label}`}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:border-red-600 hover:text-red-700 transition-colors cursor-pointer dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:hover:border-red-500 dark:hover:text-red-400"
              >
                <span className="font-bengali text-sm font-semibold">{item.char}</span>
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  {item.label}
                </span>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Typography Preview & Usage Reference */}
      <section
        id="reference-section"
        className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start"
      >
        <div className="lg:col-span-7 rounded-xl border border-slate-200/90 bg-white p-5 shadow-[0_8px_24px_-12px_rgba(15,23,42,0.08)] dark:border-slate-800 dark:bg-slate-900 dark:shadow-[0_10px_24px_-12px_rgba(0,0,0,0.45)]">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3 dark:border-slate-800">
            <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
              Live Unicode Readability Preview · প্রিন্ট ও ডকুমেন্ট প্রিভিউ
            </h2>

            <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
              {([15, 18, 22] as const).map((sz) => (
                <button
                  key={sz}
                  type="button"
                  onClick={() => setPreviewSize(sz)}
                  className={`rounded-md px-2.5 py-1 font-mono-tabular text-xs font-medium transition-colors cursor-pointer ${
                    previewSize === sz
                      ? "bg-white text-red-700 shadow-xs dark:bg-slate-950 dark:text-red-400"
                      : "text-slate-600 hover:text-slate-900 dark:text-slate-300"
                  }`}
                >
                  {sz}px
                </button>
              ))}
            </div>
          </div>

          <div
            style={{ fontSize: `${previewSize}px` }}
            className="font-bengali mt-4 min-h-[140px] whitespace-pre-wrap leading-[1.85] text-slate-800 dark:text-slate-200"
          >
            {unicodeText.trim()
              ? unicodeText
              : "এখানে আপনার বাংলা লেখাটি চূড়ান্ত রিডিং প্রিভিউ হিসেবে দেখা যাবে। উপরের যেকোনো বক্সে লিখুন অথবা ‘নমুনা দেখুন’ বাটনে ক্লিক করুন।"}
          </div>
        </div>

        <div className="lg:col-span-5 rounded-xl border border-slate-200/90 bg-white p-5 shadow-[0_8px_24px_-12px_rgba(15,23,42,0.08)] space-y-4 dark:border-slate-800 dark:bg-slate-900 dark:shadow-[0_10px_24px_-12px_rgba(0,0,0,0.45)]">
          <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
            Font &amp; Usage Guide · ফন্ট নির্দেশিকা
          </h2>

          <div className="space-y-3 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
            <div>
              <p className="font-semibold text-slate-800 dark:text-slate-200">
                Unicode (Google Docs, Web &amp; Modern Office)
              </p>
              <p className="mt-0.5">
                Use Unicode output for Google Docs, web publishing, emails, and modern documents formatted in <span className="font-semibold">{docxFont}</span>, Nikosh, or SolaimanLipi.
              </p>
            </div>

            <div className="border-t border-slate-200 pt-3 dark:border-slate-800">
              <p className="font-semibold text-slate-800 dark:text-slate-200">
                Bijoy Classic (SutonnyMJ Only)
              </p>
              <p className="mt-0.5">
                Use Bijoy ANSI output strictly in desktop software with the <span className="font-semibold">SutonnyMJ</span> font selected (such as MS Word, Photoshop, or Illustrator).
              </p>
            </div>

            <div className="border-t border-slate-200 pt-3 dark:border-slate-800">
              <p className="font-semibold text-slate-800 dark:text-slate-200">
                Text Statistics (Unicode)
              </p>
              <p className="mt-0.5 font-mono-tabular">
                {unicodeStats.bengaliChars} Bengali chars · {unicodeStats.charsNoSpaces} non-space chars · {unicodeStats.paragraphs} paragraphs
              </p>
            </div>
          </div>
        </div>
      </section>
      </div>
    </div>
  );
}
