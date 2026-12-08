import { useMemo, useRef, useState } from "react";
import {
  ArrowLeftRight,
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

type ConversionDirection = "unicode-to-bijoy" | "bijoy-to-unicode";

const SAMPLE_UNICODE = `আমার সোনার বাংলা, আমি তোমায় ভালোবাসি।
যুক্তাক্ষর যাচাই: চাইল্ড, পরিচ্ছন্ন, শুরু, গুরুত্ব, সেকেন্ড, ব্যাকগ্রাউন্ড, মুভমেন্ট, মণ্ডলী, স্ক্রিন, চিত্রাঙ্কন, লক্ষ্মী, বৈচিত্র্য, সর্বোচ্চ।
ইংরেজি ও বুলেট: • blur, slow zoom-in, slow pan (A-Z, a-z) — 1080p ২০২৬।`;

const SAMPLE_BIJOY = convertUnicodeToBijoy(SAMPLE_UNICODE);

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
  const [direction, setDirection] = useState<ConversionDirection>("unicode-to-bijoy");
  const [inputText, setInputText] = useState("");
  const [preserveEnglish, setPreserveEnglish] = useState(true);
  const [docxFont, setDocxFont] = useState<DocxFontOption>("Kalpurush");
  const [previewSize, setPreviewSize] = useState<15 | 18 | 22>(15);
  const [copied, setCopied] = useState(false);
  const [toolFeedback, setToolFeedback] = useState<string | null>(null);
  const [isDownloadingDocx, setIsDownloadingDocx] = useState(false);

  const inputTextareaRef = useRef<HTMLTextAreaElement | null>(null);

  const outputText = useMemo(() => {
    if (!inputText) return "";
    return direction === "unicode-to-bijoy"
      ? convertUnicodeToBijoy(inputText)
      : convertBijoyToUnicode(inputText, { preserveEnglish });
  }, [inputText, direction, preserveEnglish]);

  const inputStats = useMemo(() => computeTextStats(inputText), [inputText]);
  const outputStats = useMemo(() => computeTextStats(outputText), [outputText]);

  const isUnicodeToBijoy = direction === "unicode-to-bijoy";
  const previewUnicodeText = isUnicodeToBijoy ? inputText : outputText;

  const showFeedback = (msg: string) => {
    setToolFeedback(msg);
    setTimeout(() => setToolFeedback(null), 1800);
  };

  const handleSwapDirection = () => {
    const nextDir: ConversionDirection = isUnicodeToBijoy
      ? "bijoy-to-unicode"
      : "unicode-to-bijoy";
    if (outputText.trim().length > 0) {
      setInputText(outputText);
    }
    setDirection(nextDir);
  };

  const handleLoadSample = () => {
    setInputText(isUnicodeToBijoy ? SAMPLE_UNICODE : SAMPLE_BIJOY);
  };

  const handleCopy = async () => {
    if (!outputText) return;
    try {
      await navigator.clipboard.writeText(outputText);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleClear = () => {
    setInputText("");
    setCopied(false);
  };

  const handleDownloadTxt = () => {
    if (!outputText.trim()) return;
    const blob = new Blob([outputText], { type: "text/plain;charset=utf-8" });
    const filename = isUnicodeToBijoy
      ? "lipikol_bijoy_ansi.txt"
      : "lipikol_unicode_bengali.txt";
    triggerBlobDownload(blob, filename);
  };

  const handleDownloadDocx = async () => {
    if (!outputText.trim()) return;
    setIsDownloadingDocx(true);
    try {
      const targetFont: DocxFontOption = isUnicodeToBijoy
        ? "SutonnyMJ"
        : docxFont;
      const title = isUnicodeToBijoy
        ? "LipiKol - Bijoy ANSI Document"
        : "LipiKol - Unicode Bengali Document";
      const blob = await generateConverterDocxBlob(outputText, targetFont, title);
      const filename = isUnicodeToBijoy
        ? "lipikol_bijoy_sutonnymj.docx"
        : "lipikol_unicode_bengali.docx";
      triggerBlobDownload(blob, filename);
    } finally {
      setIsDownloadingDocx(false);
    }
  };

  const applyInputUtility = (fn: (s: string) => string, label: string) => {
    if (!inputText.trim()) return;
    setInputText((prev) => fn(prev));
    showFeedback(label);
  };

  const handleInsertChar = (char: string) => {
    const el = inputTextareaRef.current;
    if (!el) {
      setInputText((prev) => prev + char);
      return;
    }
    const start = el.selectionStart ?? inputText.length;
    const end = el.selectionEnd ?? inputText.length;
    const next = inputText.slice(0, start) + char + inputText.slice(end);
    setInputText(next);
    requestAnimationFrame(() => {
      el.focus();
      const pos = start + char.length;
      el.setSelectionRange(pos, pos);
    });
  };

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-8 sm:px-6 lg:px-8 space-y-8">
      {/* Hero Intro & Primary Actions */}
      <section id="converter-section">
        <div className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-3xl">
            <p className="text-xs font-semibold tracking-wide text-teal-700 dark:text-teal-400">
              LipiKol — লিপিকল · Smart Bengali Typography &amp; Text Studio
            </p>
            <h1 className="mt-1.5 font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-slate-50 text-balance">
              Unicode ↔ Bijoy Converter &amp; Bengali Text Utilities
            </h1>
            <p className="mt-2 font-bengali text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              ইউনিকোড বাংলা ও ক্লাসিক বিজয় (SutonnyMJ) টেক্সটের নির্ভুল দুই-মুখী রূপান্তর—কার, রেফ, য-ফলা, র-ফলা ও যুক্তাক্ষরসহ।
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
              <span>Swap Direction · অদলবদল</span>
            </button>
          </div>
        </div>

        {/* Mode Switch & Export Toolbar */}
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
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

          <div className="flex flex-wrap items-center gap-3">
            {isUnicodeToBijoy ? (
              <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
                DOCX Font: <span className="font-semibold text-slate-900 dark:text-slate-100">SutonnyMJ</span>
              </span>
            ) : (
              <>
                <label className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={preserveEnglish}
                    onChange={(e) => setPreserveEnglish(e.target.checked)}
                    className="rounded border-slate-300 text-teal-700 focus:ring-teal-600"
                  />
                  <span>Keep English Words</span>
                </label>

                <div className="flex items-center gap-1.5">
                  <label
                    htmlFor="converter-docx-font"
                    className="text-xs font-medium text-slate-600 dark:text-slate-400 whitespace-nowrap"
                  >
                    DOCX Font:
                  </label>
                  <select
                    id="converter-docx-font"
                    value={docxFont}
                    onChange={(e) => setDocxFont(e.target.value as DocxFontOption)}
                    className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 focus-visible:outline-2 focus-visible:outline-teal-600 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  >
                    <option value="Kalpurush">Kalpurush</option>
                    <option value="Nikosh">Nikosh</option>
                    <option value="SolaimanLipi">SolaimanLipi</option>
                    <option value="Noto Sans Bengali">Noto Sans Bengali</option>
                    <option value="Vrinda">Vrinda</option>
                  </select>
                </div>
              </>
            )}

            <button
              type="button"
              disabled={!outputText.trim() || isDownloadingDocx}
              onClick={handleDownloadDocx}
              className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-45 transition-colors whitespace-nowrap shrink-0 cursor-pointer dark:bg-teal-600 dark:hover:bg-teal-500"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{isUnicodeToBijoy ? "Download Bijoy .DOCX" : "Download Unicode .DOCX"}</span>
            </button>
          </div>
        </div>

        {/* Helpful Usage Recommendation Notice */}
        <div className="mb-5 flex items-start gap-2.5 rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs leading-relaxed text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-teal-700 dark:text-teal-400" aria-hidden="true" />
          <p className="font-bengali">
            <span className="font-semibold text-slate-900 dark:text-slate-100">পরামর্শ:</span>{" "}
            Google Docs, ইমেইল বা ওয়েবে নিরাপদ কাজের জন্য সবসময়{" "}
            <span className="font-semibold text-slate-900 dark:text-slate-100">Unicode</span> ব্যবহার করা সবচেয়ে ভালো;{" "}
            <span className="font-semibold text-slate-900 dark:text-slate-100">Bijoy (ANSI)</span>{" "}
            টেক্সট শুধুমাত্র Bijoy / SutonnyMJ উপযোগী ডেস্কটপ সফটওয়্যারে (যেমন MS Word বা Photoshop-এ SutonnyMJ ফন্ট সিলেক্ট করে) ব্যবহার করা উচিত।
          </p>
        </div>

        {/* Side-by-Side Converter Panels */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 items-stretch">
          {/* Source Input */}
          <section className="flex flex-col rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-3 dark:border-slate-800">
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
              <div className="flex items-center gap-3">
                <span className="font-mono-tabular text-xs text-slate-500 dark:text-slate-400">
                  {inputStats.words} words · {inputStats.chars} chars
                </span>
                <button
                  type="button"
                  disabled={!inputText}
                  onClick={handleClear}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-45 transition-colors whitespace-nowrap shrink-0 cursor-pointer dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  <Trash2 className="h-3 w-3" aria-hidden="true" />
                  <span>Clear</span>
                </button>
              </div>
            </div>

            <textarea
              ref={inputTextareaRef}
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              spellCheck={false}
              placeholder={
                isUnicodeToBijoy
                  ? "এখানে ইউনিকোড বাংলা লিখুন বা পেস্ট করুন..."
                  : "Avgvi †mvbvi evsjv... এখানে বিজয় টেক্সট পেস্ট করুন"
              }
              className={`min-h-[340px] w-full flex-1 resize-y rounded-b-xl bg-white p-4 text-[15px] leading-[1.8] text-slate-900 focus:outline-none dark:bg-slate-900 dark:text-slate-100 ${
                isUnicodeToBijoy ? "font-bengali" : "font-mono"
              }`}
            />
          </section>

          {/* Converted Output Box with Copy, Clear, and .txt Download */}
          <section className="flex flex-col rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-3 dark:border-slate-800">
              <div>
                <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {isUnicodeToBijoy
                    ? "Bijoy (ANSI) Output · বিজয় আউটপুট"
                    : "Unicode Bengali Output · ইউনিকোড আউটপুট"}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {isUnicodeToBijoy
                    ? "Use SutonnyMJ font in Word, Illustrator, or Photoshop"
                    : `Ready for ${docxFont}, Google Docs, web & Word`}
                </p>
              </div>
              <div className="font-mono-tabular text-xs text-slate-500 dark:text-slate-400">
                {outputStats.words} words · {outputStats.chars} chars · {outputStats.paragraphs} paras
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
              className={`min-h-[300px] w-full flex-1 resize-y bg-slate-50/70 p-4 text-[15px] leading-[1.8] text-slate-900 focus:outline-none dark:bg-slate-950/60 dark:text-slate-100 ${
                isUnicodeToBijoy ? "font-mono" : "font-bengali"
              }`}
            />

            {/* Output Box Action Footer: Copy, Clear, .txt Download */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-b-xl border-t border-slate-200 bg-slate-50/80 px-4 py-2.5 dark:border-slate-800 dark:bg-slate-950/80">
              <span className="text-xs text-slate-500 dark:text-slate-400">
                {isUnicodeToBijoy
                  ? "Bijoy ANSI (SutonnyMJ)"
                  : "Clean UTF-8 Unicode"}
              </span>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={!outputText}
                  onClick={handleCopy}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-100 disabled:opacity-45 transition-colors whitespace-nowrap shrink-0 cursor-pointer dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
                >
                  {copied ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                      <span>Copied · কপি হয়েছে</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5 text-teal-700 dark:text-teal-400" aria-hidden="true" />
                      <span>Copy</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  disabled={!inputText}
                  onClick={handleClear}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-45 transition-colors whitespace-nowrap shrink-0 cursor-pointer dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Clear</span>
                </button>

                <button
                  type="button"
                  disabled={!outputText.trim()}
                  onClick={handleDownloadTxt}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-100 disabled:opacity-45 transition-colors whitespace-nowrap shrink-0 cursor-pointer dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
                >
                  <FileDown className="h-3.5 w-3.5 text-teal-700 dark:text-teal-400" aria-hidden="true" />
                  <span>.txt</span>
                </button>

                <button
                  type="button"
                  disabled={!outputText.trim() || isDownloadingDocx}
                  onClick={handleDownloadDocx}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-45 transition-colors whitespace-nowrap shrink-0 cursor-pointer dark:bg-teal-600 dark:hover:bg-teal-500"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{isUnicodeToBijoy ? "Bijoy .DOCX" : "Unicode .DOCX"}</span>
                </button>
              </div>
            </div>
          </section>
        </div>
      </section>

      {/* Bengali Text Utilities & Quick Character Insert */}
      <section
        id="tools-section"
        className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <Wand2 className="h-4 w-4 text-teal-700 dark:text-teal-400" aria-hidden="true" />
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
            disabled={!inputText.trim()}
            onClick={() =>
              applyInputUtility(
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
            disabled={!inputText.trim()}
            onClick={() =>
              applyInputUtility(
                normalizeBengaliText,
                "Normalized য়/ড়/ঢ় & vowel signs"
              )
            }
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-800 hover:bg-slate-100 disabled:opacity-45 transition-colors whitespace-nowrap shrink-0 cursor-pointer dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <Sparkles className="h-3.5 w-3.5 text-teal-700 dark:text-teal-400" aria-hidden="true" />
            <span>Normalize য় / ড় / ঢ় / ো</span>
          </button>

          <button
            type="button"
            disabled={!inputText.trim()}
            onClick={() =>
              applyInputUtility(fixBengaliPunctuation, "Fixed Bengali দাঁড়ি (।)")
            }
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-800 hover:bg-slate-100 disabled:opacity-45 transition-colors whitespace-nowrap shrink-0 cursor-pointer dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <span>Fix দাঁড়ি (| → ।)</span>
          </button>

          <button
            type="button"
            disabled={!inputText.trim()}
            onClick={() =>
              applyInputUtility(cleanBengaliWhitespace, "Cleaned extra spaces & blank lines")
            }
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-800 hover:bg-slate-100 disabled:opacity-45 transition-colors whitespace-nowrap shrink-0 cursor-pointer dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <span>Clean Extra Spaces</span>
          </button>

          <button
            type="button"
            disabled={!inputText.trim()}
            onClick={() =>
              applyInputUtility(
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
            disabled={!inputText.trim()}
            onClick={() =>
              applyInputUtility(
                convertBengaliToEnglishDigits,
                "Converted ০-৯ to 0-9"
              )
            }
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-800 hover:bg-slate-100 disabled:opacity-45 transition-colors whitespace-nowrap shrink-0 cursor-pointer dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <span className="font-mono-tabular">০-৯ → 0-9</span>
          </button>
        </div>

        {/* Quick Character Insert */}
        {isUnicodeToBijoy && (
          <div className="mt-5 border-t border-slate-200 pt-4 dark:border-slate-800">
            <p className="text-xs font-medium text-slate-600 dark:text-slate-400">
              Quick Insert into Input · প্রয়োজনীয় বর্ণ ও যুক্তাক্ষর যোগ করুন:
            </p>
            <div className="mt-2.5 flex flex-wrap items-center gap-2">
              {QUICK_INSERT_CHARS.map((item) => (
                <button
                  key={item.char}
                  type="button"
                  onClick={() => handleInsertChar(item.char)}
                  title={`Insert ${item.label}`}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:border-teal-600 hover:text-teal-800 transition-colors cursor-pointer dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:hover:border-teal-500 dark:hover:text-teal-300"
                >
                  <span className="font-bengali text-sm font-semibold">{item.char}</span>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    {item.label}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Typography Preview & Usage Reference */}
      <section
        id="reference-section"
        className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start"
      >
        <div className="lg:col-span-7 rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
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
                      ? "bg-white text-slate-900 shadow-xs dark:bg-slate-950 dark:text-white"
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
            {previewUnicodeText.trim()
              ? previewUnicodeText
              : "এখানে আপনার বাংলা লেখাটি চূড়ান্ত রিডিং প্রিভিউ হিসেবে দেখা যাবে। উপরের বক্সে লিখুন অথবা ‘নমুনা দেখুন’ বাটনে ক্লিক করুন।"}
          </div>
        </div>

        <div className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-5 space-y-4 dark:border-slate-800 dark:bg-slate-900">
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
                Bijoy ANSI (SutonnyMJ Only)
              </p>
              <p className="mt-0.5">
                Use Bijoy ANSI output strictly in desktop software with the <span className="font-semibold">SutonnyMJ</span> font selected (such as MS Word, Photoshop, or Illustrator).
              </p>
            </div>

            <div className="border-t border-slate-200 pt-3 dark:border-slate-800">
              <p className="font-semibold text-slate-800 dark:text-slate-200">
                Text Statistics (Input)
              </p>
              <p className="mt-0.5 font-mono-tabular">
                {inputStats.bengaliChars} Bengali chars · {inputStats.charsNoSpaces} non-space chars · {inputStats.paragraphs} paragraphs
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
