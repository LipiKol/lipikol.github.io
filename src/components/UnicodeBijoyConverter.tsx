import { type DragEvent, useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  ArrowRightLeft,
  BookOpen,
  Check,
  Command,
  Copy,
  Download,
  FileDown,
  FileText,
  Info,
  Keyboard,
  LayoutGrid,
  Minus,
  Plus,
  Sparkles,
  Trash2,
  Upload,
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
import { extractTextFromUploadedFile } from "../utils/fileReader";
import { ShortcutsHub } from "./ShortcutsHub";
import type { WorkspaceTab } from "./TopBar";

const STORAGE_KEYS = {
  unicode: "lipikol-draft-unicode",
  bijoy: "lipikol-draft-bijoy",
  active: "lipikol-draft-active",
  bijoyFontSize: "lipikol-bijoy-font-size",
  unicodeFontSize: "lipikol-unicode-font-size",
  preserveEnglish: "lipikol-preserve-english",
  docxFont: "lipikol-docx-font",
} as const;

function readStorageString(key: string, fallback = ""): string {
  if (typeof window === "undefined") return fallback;
  try {
    return localStorage.getItem(key) ?? fallback;
  } catch {
    return fallback;
  }
}

function readStorageNumber(
  key: string,
  fallback: number,
  min: number,
  max: number
): number {
  const raw = readStorageString(key);
  if (!raw) return fallback;
  const parsed = Number(raw);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(max, Math.max(min, parsed));
}

function writeStorageString(key: string, value: string): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(key, value);
  } catch {
    // Ignore quota or private-mode restrictions
  }
}

function removeDraftStorage(): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.removeItem(STORAGE_KEYS.unicode);
    localStorage.removeItem(STORAGE_KEYS.bijoy);
    localStorage.removeItem(STORAGE_KEYS.active);
  } catch {
    // Ignore storage restrictions
  }
}

const SAMPLE_UNICODE = `থেকে, মেঘ, দেশ, খেলাধুলা ও ছেলেমেয়ে — আমাদের সোনার বাংলা, আমি তোমায় ভালোবাসি।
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

const BIJOY_BASIC_SHORTCUTS = [
  { key: "g", desc: "হসন্ত / যুক্তাক্ষর লিংক (্)" },
  { key: "c", desc: "এ-কার (ে)" },
  { key: "Shift + C", desc: "ঐ-কার (ৈ)" },
  { key: "Shift + A", desc: "রেফ (র্)" },
  { key: "z / Shift+Z", desc: "র-ফলা (্র) ও য-ফলা (্য)" },
  { key: "Shift+F, f / |", desc: "আ এবং দাঁড়ি (।)" },
];

const BIJOY_CONJUNCT_SHORTCUTS = [
  { key: "j + g + Shift+N", desc: "ক্ষ (ক + ্ + ষ)" },
  { key: "j + g + k", desc: "ক্ত (ক + ্ + ত)" },
  { key: "u + g + i", desc: "জ্ঞ (জ + ্ + ঞ)" },
  { key: "b + g + l", desc: "ন্দ (ন + ্ + দ)" },
  { key: "n + g + k", desc: "স্ত (স + ্ + ত)" },
  { key: "v + g + Shift+Z", desc: "র‍্য (র + ্ + য)" },
];

interface UnicodeBijoyConverterProps {
  activeTab: WorkspaceTab;
  onSelectTab: (tab: WorkspaceTab) => void;
}

export function UnicodeBijoyConverter({
  activeTab,
  onSelectTab,
}: UnicodeBijoyConverterProps) {
  const [unicodeText, setUnicodeText] = useState(() =>
    readStorageString(STORAGE_KEYS.unicode, "")
  );
  const [bijoyText, setBijoyText] = useState(() =>
    readStorageString(STORAGE_KEYS.bijoy, "")
  );
  const [activeEditor, setActiveEditor] = useState<"unicode" | "bijoy">(() =>
    readStorageString(STORAGE_KEYS.active) === "bijoy" ? "bijoy" : "unicode"
  );
  const [preserveEnglish, setPreserveEnglish] = useState(() =>
    readStorageString(STORAGE_KEYS.preserveEnglish, "true") !== "false"
  );
  const [docxFont, setDocxFont] = useState<DocxFontOption>(() => {
    const saved = readStorageString(STORAGE_KEYS.docxFont, "Kalpurush");
    const allowed: DocxFontOption[] = [
      "Kalpurush",
      "Nikosh",
      "SolaimanLipi",
      "Noto Sans Bengali",
      "Vrinda",
    ];
    return allowed.includes(saved as DocxFontOption)
      ? (saved as DocxFontOption)
      : "Kalpurush";
  });
  const [unicodeFontSize, setUnicodeFontSize] = useState(() =>
    readStorageNumber(STORAGE_KEYS.unicodeFontSize, 16, 13, 26)
  );
  const [bijoyFontSize, setBijoyFontSize] = useState(() =>
    readStorageNumber(STORAGE_KEYS.bijoyFontSize, 20, 15, 32)
  );
  const [previewSize, setPreviewSize] = useState<15 | 18 | 22>(15);
  const [showBijoyAnsiCode, setShowBijoyAnsiCode] = useState(false);
  const [copiedTarget, setCopiedTarget] = useState<"unicode" | "bijoy" | null>(null);
  const [toolFeedback, setToolFeedback] = useState<string | null>(null);
  const [downloadingTarget, setDownloadingTarget] = useState<"unicode" | "bijoy" | null>(null);
  const [dragTarget, setDragTarget] = useState<"unicode" | "bijoy" | null>(null);
  const [uploadNotice, setUploadNotice] = useState<{
    target: "unicode" | "bijoy";
    message: string;
    isError?: boolean;
  } | null>(null);

  const unicodeTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  const bijoyTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  const unicodeFileInputRef = useRef<HTMLInputElement | null>(null);
  const bijoyFileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (typeof document !== "undefined" && "fonts" in document) {
      void document.fonts.load(`${bijoyFontSize}px "SutonnyMJ"`);
    }
  }, [bijoyFontSize]);

  // Auto-save text drafts & editor preferences cleanly in LocalStorage
  useEffect(() => {
    if (!unicodeText && !bijoyText) {
      removeDraftStorage();
      return;
    }
    writeStorageString(STORAGE_KEYS.unicode, unicodeText);
    writeStorageString(STORAGE_KEYS.bijoy, bijoyText);
    writeStorageString(STORAGE_KEYS.active, activeEditor);
  }, [unicodeText, bijoyText, activeEditor]);

  useEffect(() => {
    writeStorageString(STORAGE_KEYS.unicodeFontSize, String(unicodeFontSize));
  }, [unicodeFontSize]);

  useEffect(() => {
    writeStorageString(STORAGE_KEYS.bijoyFontSize, String(bijoyFontSize));
  }, [bijoyFontSize]);

  useEffect(() => {
    writeStorageString(STORAGE_KEYS.preserveEnglish, String(preserveEnglish));
  }, [preserveEnglish]);

  useEffect(() => {
    writeStorageString(STORAGE_KEYS.docxFont, docxFont);
  }, [docxFont]);

  const unicodeStats = computeTextStats(unicodeText);
  const bijoyStats = computeTextStats(bijoyText);
  const hasAnyText = unicodeText.length > 0 || bijoyText.length > 0;

  const showFeedback = (msg: string) => {
    setToolFeedback(msg);
    setTimeout(() => setToolFeedback(null), 1800);
  };

  const showBoxNotice = (
    target: "unicode" | "bijoy",
    message: string,
    isError = false
  ) => {
    setUploadNotice({ target, message, isError });
    setTimeout(() => {
      setUploadNotice((curr) =>
        curr && curr.target === target && curr.message === message ? null : curr
      );
    }, 3200);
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
    setUploadNotice(null);
    removeDraftStorage();
    if (focusTarget === "unicode") {
      requestAnimationFrame(() => unicodeTextareaRef.current?.focus());
    } else if (focusTarget === "bijoy") {
      requestAnimationFrame(() => bijoyTextareaRef.current?.focus());
    }
  };

  const handleFileImport = async (file: File, targetBox: "unicode" | "bijoy") => {
    try {
      const extracted = await extractTextFromUploadedFile(file);
      if (!extracted.text.trim()) {
        showBoxNotice(targetBox, "ফাইলটিতে কোনো লেখা পাওয়া যায়নি।", true);
        return;
      }

      if (extracted.detectedEncoding === "bijoy") {
        handleBijoyChange(extracted.text);
      } else if (extracted.detectedEncoding === "unicode") {
        handleUnicodeChange(extracted.text);
      } else if (targetBox === "bijoy") {
        handleBijoyChange(extracted.text);
      } else {
        handleUnicodeChange(extracted.text);
      }

      showBoxNotice(targetBox, `লোড হয়েছে: ${extracted.fileName}`);
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : "ফাইলটি পড়া যায়নি। অনুগ্রহ করে .txt বা .docx ফাইল দিন।";
      showBoxNotice(targetBox, message, true);
    }
  };

  const handleBoxDragEnterOrOver = (
    e: DragEvent<HTMLElement>,
    target: "unicode" | "bijoy"
  ) => {
    e.preventDefault();
    e.stopPropagation();
    if (dragTarget !== target) {
      setDragTarget(target);
    }
  };

  const handleBoxDragLeave = (
    e: DragEvent<HTMLElement>,
    target: "unicode" | "bijoy"
  ) => {
    e.preventDefault();
    e.stopPropagation();
    const nextTarget = e.relatedTarget as Node | null;
    if (nextTarget && e.currentTarget.contains(nextTarget)) {
      return;
    }
    if (dragTarget === target) {
      setDragTarget(null);
    }
  };

  const handleBoxDrop = (
    e: DragEvent<HTMLElement>,
    target: "unicode" | "bijoy"
  ) => {
    e.preventDefault();
    e.stopPropagation();
    setDragTarget(null);
    const file = e.dataTransfer?.files?.[0];
    if (file) {
      void handleFileImport(file, target);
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
    <div className="pb-12">
      {/* Compact Deep Red Gradient Hero Banner with Layered Soft Wave */}
      <div className="relative overflow-hidden bg-gradient-to-br from-[#7f0a0a] via-[#b91c1c] to-[#dc2626] text-white dark:from-[#310606] dark:via-[#580d0d] dark:to-[#7c1414]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(255,255,255,0.16),transparent_55%),radial-gradient(ellipse_at_bottom_left,rgba(255,255,255,0.08),transparent_50%)]"
        />
        <div className="relative mx-auto max-w-[1440px] px-4 pt-6 pb-14 sm:px-6 sm:pt-7 sm:pb-16 lg:px-8">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold tracking-wide text-red-100/90">
                LipiKol — লিপিকল · কীবোর্ড শর্টকাট, অফিস ও বাংলা টেক্সট সহকারী
              </p>
              <h1 className="mt-1.5 font-display text-2xl font-bold tracking-tight text-white sm:text-[28px] leading-snug text-balance">
                পিসি ব্যবহারকারী সহকারী • PC User Assistant
              </h1>
              <p className="mt-1.5 font-bengali text-xs sm:text-[14.5px] leading-relaxed text-red-50/90">
                উইন্ডোজ, MS Word, Excel, PowerPoint, Photoshop ও Illustrator-এর প্রয়োজনীয় শর্টকাট এবং{" "}
                <span className="font-semibold text-white">Unicode ↔ Bijoy Classic (SutonnyMJ)</span>{" "}
                লাইভ বাংলা কনভার্টার ও টেক্সট ইউটিলিটিজ—সব প্রয়োজনীয় টুল একসাথে।
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 shrink-0">
              {activeTab === "home" ? (
                <>
                  <button
                    type="button"
                    onClick={() => onSelectTab("converter")}
                    className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-xs font-semibold text-red-700 shadow-[0_4px_14px_rgba(0,0,0,0.14)] hover:bg-red-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white transition-all whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <ArrowRightLeft className="h-3.5 w-3.5 text-red-600" aria-hidden="true" />
                    <span>Unicode ↔ Bijoy বক্স</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onSelectTab("shortcuts")}
                    className="inline-flex items-center gap-2 rounded-xl border border-white/30 bg-white/10 px-4 py-2.5 text-xs font-medium text-white backdrop-blur-xs hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Command className="h-3.5 w-3.5 text-white/90" aria-hidden="true" />
                    <span>Shortcuts Hub</span>
                  </button>
                </>
              ) : activeTab === "shortcuts" ? (
                <>
                  <button
                    type="button"
                    onClick={() => onSelectTab("home")}
                    className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-xs font-semibold text-red-700 shadow-[0_4px_14px_rgba(0,0,0,0.14)] hover:bg-red-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white transition-all whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <LayoutGrid className="h-3.5 w-3.5 text-red-600" aria-hidden="true" />
                    <span>Home (সব ফিচার)</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onSelectTab("converter")}
                    className="inline-flex items-center gap-2 rounded-xl border border-white/30 bg-white/10 px-4 py-2.5 text-xs font-medium text-white backdrop-blur-xs hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <ArrowRightLeft className="h-3.5 w-3.5 text-white/90" aria-hidden="true" />
                    <span>Unicode ↔ Bijoy বক্স</span>
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={handleLoadSample}
                    className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-xs font-semibold text-red-700 shadow-[0_4px_14px_rgba(0,0,0,0.14)] hover:bg-red-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white transition-all whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <FileText className="h-3.5 w-3.5 text-red-600" aria-hidden="true" />
                    <span>নমুনা দেখুন · Load Sample</span>
                  </button>

                  <button
                    type="button"
                    disabled={!hasAnyText}
                    onClick={() => handleClearAll()}
                    className="inline-flex items-center gap-2 rounded-xl border border-white/30 bg-white/10 px-4 py-2.5 text-xs font-medium text-white backdrop-blur-xs hover:bg-white/20 disabled:opacity-45 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5 text-white/90" aria-hidden="true" />
                    <span>সব মুছুন · Clear All</span>
                  </button>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Gentle Layered Wave Transition into Workspace Canvas */}
        <svg
          aria-hidden="true"
          viewBox="0 0 1440 56"
          preserveAspectRatio="none"
          className="pointer-events-none absolute bottom-0 left-0 h-8 w-full sm:h-10 fill-white/10 dark:fill-white/5"
        >
          <path d="M0,26 C360,52 720,4 1080,28 C1260,40 1375,30 1440,18 L1440,56 L0,56 Z" />
        </svg>
        <svg
          aria-hidden="true"
          viewBox="0 0 1440 52"
          preserveAspectRatio="none"
          className="pointer-events-none absolute bottom-0 left-0 h-7 w-full sm:h-9 fill-[#f8fafc] dark:fill-[#090d16]"
        >
          <path d="M0,20 C340,48 700,4 1080,28 C1260,40 1375,32 1440,18 L1440,52 L0,52 Z" />
        </svg>
      </div>

      {/* Main Content Container Pulled Gently Above the Fold */}
      <div className="relative z-10 mx-auto -mt-7 max-w-[1440px] px-4 sm:-mt-9 sm:px-6 lg:px-8 space-y-7">
        {/* Primary 5-Tab Workspace Navigation Bar (Visible on Desktop & Mobile) */}
        <div className="flex items-center justify-between gap-4">
          <div
            role="tablist"
            aria-label="Workspace tabs"
            className="inline-flex w-full lg:w-auto items-center gap-1.5 overflow-x-auto rounded-2xl border border-slate-200/90 bg-white/95 p-1.5 shadow-[0_10px_28px_-14px_rgba(15,23,42,0.14)] backdrop-blur-sm dark:border-slate-800 dark:bg-slate-900/95"
          >
            {(
              [
                { id: "home", label: "Home (সব ফিচার)", icon: LayoutGrid },
                { id: "converter", label: "Unicode ↔ Bijoy", icon: ArrowRightLeft },
                { id: "shortcuts", label: "Shortcuts Hub", icon: Command },
                { id: "utilities", label: "Text Utilities", icon: Wand2 },
                { id: "guide", label: "Typography Guide", icon: BookOpen },
              ] as const
            ).map((tab) => {
              const isActive = activeTab === tab.id;
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => onSelectTab(tab.id)}
                  className={`inline-flex flex-1 lg:flex-initial items-center justify-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-red-600 ${
                    isActive
                      ? "bg-red-600 text-white shadow-xs"
                      : "text-slate-600 hover:bg-slate-100/80 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* View 1 (Default): Home Feature Overview Card Grid */}
        {activeTab === "home" && (
          <section
            aria-label="All LipiKol features"
            className="grid grid-cols-1 gap-5 md:grid-cols-2"
          >
            {/* Card 1: Unicode <-> Bijoy Classic Converter */}
            <button
              type="button"
              onClick={() => onSelectTab("converter")}
              className="group flex flex-col justify-between gap-5 rounded-2xl border border-slate-200/90 bg-white p-6 text-left shadow-[0_10px_30px_-16px_rgba(15,23,42,0.1)] transition-all duration-150 hover:-translate-y-0.5 hover:border-red-300 hover:shadow-[0_16px_36px_-16px_rgba(220,38,38,0.18)] focus-visible:outline-2 focus-visible:outline-red-600 cursor-pointer dark:border-slate-800 dark:bg-slate-900 dark:shadow-[0_14px_34px_-14px_rgba(0,0,0,0.55)] dark:hover:border-red-500/45"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-red-100 bg-red-50/80 text-red-600 dark:border-red-500/25 dark:bg-red-950/45 dark:text-red-400">
                    <ArrowRightLeft className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <span className="font-mono-tabular text-xs font-medium text-slate-500 dark:text-slate-400">
                    {hasAnyText
                      ? `Draft saved · ${unicodeStats.words}w`
                      : "Live sync · .txt / .docx"}
                  </span>
                </div>

                <div>
                  <h2 className="font-display text-base font-bold tracking-tight text-slate-900 group-hover:text-red-700 transition-colors dark:text-slate-50 dark:group-hover:text-red-400">
                    Unicode ↔ Bijoy Classic (SutonnyMJ) Converter
                  </h2>
                  <p className="mt-1 font-bengali text-xs font-medium text-slate-500 dark:text-slate-400">
                    লাইভ বাংলা কনভার্টার ও .txt/.docx এক্সপোর্ট
                  </p>
                  <p className="mt-2.5 font-bengali text-[13px] leading-relaxed text-slate-600 dark:text-slate-300">
                    যেকোনো বক্সে লিখুন, পেস্ট করুন বা ফাইল ড্রপ করুন—অন্য বক্সে সঙ্গে সঙ্গে রূপান্তর হবে। আসল{" "}
                    <span className="font-semibold text-slate-800 dark:text-slate-100">SutonnyMJ</span>{" "}
                    বাংলা প্রিভিউ, ফন্ট সাইজ জুম এবং স্বয়ংক্রিয় খসড়া সংরক্ষণ সুবিধা।
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between border-t border-slate-100 pt-3.5 text-xs font-semibold text-red-700 dark:border-slate-800/90 dark:text-red-400">
                <span>কনভার্টার খুলুন · Open Converter</span>
                <ArrowRight
                  className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-1"
                  aria-hidden="true"
                />
              </div>
            </button>

            {/* Card 2: Shortcuts Hub */}
            <button
              type="button"
              onClick={() => onSelectTab("shortcuts")}
              className="group flex flex-col justify-between gap-5 rounded-2xl border border-slate-200/90 bg-white p-6 text-left shadow-[0_10px_30px_-16px_rgba(15,23,42,0.1)] transition-all duration-150 hover:-translate-y-0.5 hover:border-red-300 hover:shadow-[0_16px_36px_-16px_rgba(220,38,38,0.18)] focus-visible:outline-2 focus-visible:outline-red-600 cursor-pointer dark:border-slate-800 dark:bg-slate-900 dark:shadow-[0_14px_34px_-14px_rgba(0,0,0,0.55)] dark:hover:border-red-500/45"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-red-100 bg-red-50/80 text-red-600 dark:border-red-500/25 dark:bg-red-950/45 dark:text-red-400">
                    <Command className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <span className="font-mono-tabular text-xs font-medium text-slate-500 dark:text-slate-400">
                    73 shortcuts · 6 categories
                  </span>
                </div>

                <div>
                  <h2 className="font-display text-base font-bold tracking-tight text-slate-900 group-hover:text-red-700 transition-colors dark:text-slate-50 dark:group-hover:text-red-400">
                    Shortcuts Hub (সফটওয়্যার ও পিসি শর্টকাট)
                  </h2>
                  <p className="mt-1 font-bengali text-xs font-medium text-slate-500 dark:text-slate-400">
                    PC/Windows, MS Word, Excel, PowerPoint, Photoshop ও Illustrator শর্টকাট
                  </p>
                  <p className="mt-2.5 font-bengali text-[13px] leading-relaxed text-slate-600 dark:text-slate-300">
                    দৈনন্দিন পিসি ও অফিস-ডিজাইন কাজের সবচেয়ে দরকারি কীবোর্ড শর্টকাট। ক্যাটাগরি ফিল্টার ও দ্রুত সার্চ করে যেকোনো শর্টকাটে ক্লিক করলেই কপি হবে।
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between border-t border-slate-100 pt-3.5 text-xs font-semibold text-red-700 dark:border-slate-800/90 dark:text-red-400">
                <span>শর্টকাট হাব খুলুন · Open Shortcuts Hub</span>
                <ArrowRight
                  className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-1"
                  aria-hidden="true"
                />
              </div>
            </button>

            {/* Card 3: Bengali Text Utilities */}
            <button
              type="button"
              onClick={() => onSelectTab("utilities")}
              className="group flex flex-col justify-between gap-5 rounded-2xl border border-slate-200/90 bg-white p-6 text-left shadow-[0_10px_30px_-16px_rgba(15,23,42,0.1)] transition-all duration-150 hover:-translate-y-0.5 hover:border-red-300 hover:shadow-[0_16px_36px_-16px_rgba(220,38,38,0.18)] focus-visible:outline-2 focus-visible:outline-red-600 cursor-pointer dark:border-slate-800 dark:bg-slate-900 dark:shadow-[0_14px_34px_-14px_rgba(0,0,0,0.55)] dark:hover:border-red-500/45"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-red-100 bg-red-50/80 text-red-600 dark:border-red-500/25 dark:bg-red-950/45 dark:text-red-400">
                    <Wand2 className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <span className="font-mono-tabular text-xs font-medium text-slate-500 dark:text-slate-400">
                    6 tools · Quick insert
                  </span>
                </div>

                <div>
                  <h2 className="font-display text-base font-bold tracking-tight text-slate-900 group-hover:text-red-700 transition-colors dark:text-slate-50 dark:group-hover:text-red-400">
                    Bengali Text Utilities
                  </h2>
                  <p className="mt-1 font-bengali text-xs font-medium text-slate-500 dark:text-slate-400">
                    অদৃশ্য চিহ্ন মোছা, টেক্সট পরিমার্জন ও যুক্তাক্ষর ইনসার্ট
                  </p>
                  <p className="mt-2.5 font-bengali text-[13px] leading-relaxed text-slate-600 dark:text-slate-300">
                    ভাঙা ও অদৃশ্য ক্যারেক্টার মোছা,{" "}
                    <span className="font-semibold text-slate-800 dark:text-slate-100">য়/ড়/ঢ়/ো</span>{" "}
                    স্বাভাবিক করা, দাঁড়ি (<span className="font-semibold text-slate-800 dark:text-slate-100">।</span>) ও স্পেস পরিষ্কার এবং <span className="font-mono-tabular">0-9 ↔ ০-৯</span> রূপান্তর।
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between border-t border-slate-100 pt-3.5 text-xs font-semibold text-red-700 dark:border-slate-800/90 dark:text-red-400">
                <span>টেক্সট ইউটিলিটিজ খুলুন · Open Utilities</span>
                <ArrowRight
                  className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-1"
                  aria-hidden="true"
                />
              </div>
            </button>

            {/* Card 4: Typography & Bijoy Guide */}
            <button
              type="button"
              onClick={() => onSelectTab("guide")}
              className="group flex flex-col justify-between gap-5 rounded-2xl border border-slate-200/90 bg-white p-6 text-left shadow-[0_10px_30px_-16px_rgba(15,23,42,0.1)] transition-all duration-150 hover:-translate-y-0.5 hover:border-red-300 hover:shadow-[0_16px_36px_-16px_rgba(220,38,38,0.18)] focus-visible:outline-2 focus-visible:outline-red-600 cursor-pointer dark:border-slate-800 dark:bg-slate-900 dark:shadow-[0_14px_34px_-14px_rgba(0,0,0,0.55)] dark:hover:border-red-500/45"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-red-100 bg-red-50/80 text-red-600 dark:border-red-500/25 dark:bg-red-950/45 dark:text-red-400">
                    <BookOpen className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <span className="font-mono-tabular text-xs font-medium text-slate-500 dark:text-slate-400">
                    SutonnyMJ · Keymaps
                  </span>
                </div>

                <div>
                  <h2 className="font-display text-base font-bold tracking-tight text-slate-900 group-hover:text-red-700 transition-colors dark:text-slate-50 dark:group-hover:text-red-400">
                    Typography &amp; Bijoy Guide
                  </h2>
                  <p className="mt-1 font-bengali text-xs font-medium text-slate-500 dark:text-slate-400">
                    বাংলা টাইপিং ও যুক্তাক্ষর নির্দেশিকা
                  </p>
                  <p className="mt-2.5 font-bengali text-[13px] leading-relaxed text-slate-600 dark:text-slate-300">
                    Unicode ও Bijoy Classic (
                    <span className="font-semibold text-slate-800 dark:text-slate-100">SutonnyMJ</span>
                    ) ফন্ট ব্যবহারের নিয়ম, জরুরি কার-ফলা ও যুক্তাক্ষরের কীবোর্ড শর্টকাট এবং লাইভ প্রিন্ট প্রিভিউ।
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between border-t border-slate-100 pt-3.5 text-xs font-semibold text-red-700 dark:border-slate-800/90 dark:text-red-400">
                <span>টাইপোগ্রাফি গাইড দেখুন · Open Guide</span>
                <ArrowRight
                  className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-1"
                  aria-hidden="true"
                />
              </div>
            </button>
          </section>
        )}

        {/* View 2: Shortcuts Hub */}
        {activeTab === "shortcuts" && <ShortcutsHub />}

        {/* View 3: Dual Converter Workspace (100% Intact) */}
        {activeTab === "converter" && (
          <div className="space-y-6">
            <section id="converter-section" className="space-y-5">
              {/* Options Bar (No Mode Tabs — Both Editors Always Live) */}
              <div className="flex flex-wrap items-center justify-between gap-3.5 rounded-2xl border border-slate-200/85 bg-white/95 px-5 py-3 shadow-[0_10px_28px_-14px_rgba(15,23,42,0.1)] backdrop-blur-sm dark:border-slate-800/90 dark:bg-slate-900/95 dark:shadow-[0_12px_30px_-14px_rgba(0,0,0,0.6)]">
            <div className="flex items-center gap-2.5 text-xs text-slate-600 dark:text-slate-300">
              <Info className="h-4 w-4 shrink-0 text-red-600 dark:text-red-400" aria-hidden="true" />
              <span className="font-bengali leading-relaxed">
                ইংরেজি, সংখ্যা, লিংক/ইমেইল, আরবি ও অন্য ভাষা অক্ষত থাকে · ব্রাউজারে লেখা স্বয়ংক্রিয় সেভ থাকে।
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-4">
              <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={preserveEnglish}
                  onChange={(e) => handleTogglePreserveEnglish(e.target.checked)}
                  className="h-3.5 w-3.5 rounded border-slate-300 accent-red-600 text-red-600 focus:ring-red-600 dark:border-slate-600"
                />
                <span>Keep English &amp; Other Languages</span>
              </label>

              <div className="flex items-center gap-2">
                <label
                  htmlFor="converter-docx-font"
                  className="text-xs font-medium text-slate-500 dark:text-slate-400 whitespace-nowrap"
                >
                  Unicode DOCX Font:
                </label>
                <select
                  id="converter-docx-font"
                  value={docxFont}
                  onChange={(e) => setDocxFont(e.target.value as DocxFontOption)}
                  className="rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-1.5 text-xs font-semibold text-slate-800 hover:border-slate-300 focus-visible:outline-2 focus-visible:outline-red-600 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:hover:border-slate-600"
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
            <section
              onDragEnter={(e) => handleBoxDragEnterOrOver(e, "unicode")}
              onDragOver={(e) => handleBoxDragEnterOrOver(e, "unicode")}
              onDragLeave={(e) => handleBoxDragLeave(e, "unicode")}
              onDrop={(e) => handleBoxDrop(e, "unicode")}
              className={`relative flex flex-col overflow-hidden rounded-2xl border bg-white shadow-[0_14px_36px_-16px_rgba(15,23,42,0.12)] transition-all duration-200 focus-within:border-red-500/75 focus-within:ring-4 focus-within:ring-red-500/10 dark:bg-slate-900 dark:shadow-[0_16px_38px_-14px_rgba(0,0,0,0.65)] dark:focus-within:border-red-500/65 dark:focus-within:ring-red-500/15 ${
                dragTarget === "unicode"
                  ? "border-red-500 ring-4 ring-red-500/15"
                  : "border-slate-200/90 dark:border-slate-800"
              }`}
            >
              <input
                ref={unicodeFileInputRef}
                type="file"
                accept=".txt,.docx,text/plain,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void handleFileImport(file, "unicode");
                  e.target.value = "";
                }}
                className="hidden"
              />

              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-slate-50/55 px-5 py-3.5 dark:border-slate-800/90 dark:bg-slate-900/90">
                <div>
                  <h2 className="font-display text-[15px] font-semibold tracking-tight text-slate-900 dark:text-slate-50">
                    Unicode · ইউনিকোড
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    লিখুন, পেস্ট করুন বা .txt / .docx ফাইল ড্রপ করুন
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <div
                    role="group"
                    aria-label="Unicode box font size"
                    className="inline-flex items-center gap-0.5 rounded-xl border border-slate-200/70 bg-slate-100/90 p-0.5 dark:border-slate-700/70 dark:bg-slate-800"
                  >
                    <button
                      type="button"
                      disabled={unicodeFontSize <= 13}
                      onClick={() => setUnicodeFontSize((s) => Math.max(13, s - 1))}
                      aria-label="Decrease Unicode font size"
                      title="ফন্ট ছোট করুন"
                      className="rounded-lg p-1 text-slate-600 hover:bg-white hover:text-slate-900 disabled:opacity-40 transition-colors cursor-pointer dark:text-slate-300 dark:hover:bg-slate-950 dark:hover:text-white"
                    >
                      <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <span className="px-1.5 font-mono-tabular text-[11px] font-semibold text-slate-700 dark:text-slate-200">
                      {unicodeFontSize}px
                    </span>
                    <button
                      type="button"
                      disabled={unicodeFontSize >= 26}
                      onClick={() => setUnicodeFontSize((s) => Math.min(26, s + 1))}
                      aria-label="Increase Unicode font size"
                      title="ফন্ট বড় করুন"
                      className="rounded-lg p-1 text-slate-600 hover:bg-white hover:text-slate-900 disabled:opacity-40 transition-colors cursor-pointer dark:text-slate-300 dark:hover:bg-slate-950 dark:hover:text-white"
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>

                  <span className="font-mono-tabular text-xs font-medium text-slate-500 dark:text-slate-400">
                    {unicodeStats.words}w · {unicodeStats.chars}c
                  </span>
                </div>
              </div>

              <div className="relative flex flex-1 flex-col">
                <textarea
                  ref={unicodeTextareaRef}
                  value={unicodeText}
                  onChange={(e) => handleUnicodeChange(e.target.value)}
                  spellCheck={false}
                  style={{ fontSize: `${unicodeFontSize}px` }}
                  placeholder="এখানে ইউনিকোড বাংলা লিখুন, পেস্ট করুন অথবা .txt / .docx ফাইল ড্র্যাগ করে ছেড়ে দিন..."
                  className="font-bengali min-h-[330px] sm:min-h-[360px] w-full flex-1 resize-y bg-white p-5 leading-[1.85] text-slate-900 placeholder:text-slate-400 focus:outline-none dark:bg-slate-900 dark:text-slate-100 dark:placeholder:text-slate-500"
                />

                {dragTarget === "unicode" && (
                  <div className="pointer-events-none absolute inset-3 flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-red-500 bg-red-50/90 text-center backdrop-blur-[1px] dark:bg-red-950/85">
                    <Upload className="h-6 w-6 text-red-600 dark:text-red-400" aria-hidden="true" />
                    <p className="mt-2 font-bengali text-sm font-semibold text-red-800 dark:text-red-200">
                      এখানে .txt বা .docx ফাইল ছেড়ে দিন
                    </p>
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-slate-100 bg-slate-50/75 px-5 py-3 dark:border-slate-800/90 dark:bg-slate-950/70">
                <span
                  className={`text-xs font-medium ${
                    uploadNotice?.target === "unicode"
                      ? uploadNotice.isError
                        ? "text-red-600 dark:text-red-400"
                        : "text-emerald-700 dark:text-emerald-400"
                      : "text-slate-500 dark:text-slate-400"
                  }`}
                >
                  {uploadNotice?.target === "unicode"
                    ? uploadNotice.message
                    : `UTF-8 Unicode (${docxFont})`}
                </span>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => unicodeFileInputRef.current?.click()}
                    title="Upload .txt or .docx file"
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-2xs hover:border-red-300 hover:bg-red-50/50 transition-colors whitespace-nowrap shrink-0 cursor-pointer dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-red-500/40 dark:hover:bg-slate-800"
                  >
                    <Upload className="h-3.5 w-3.5 text-red-600 dark:text-red-400" aria-hidden="true" />
                    <span>Upload</span>
                  </button>

                  <button
                    type="button"
                    disabled={!unicodeText}
                    onClick={() => handleClearAll("unicode")}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-transparent bg-transparent px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:border-slate-200 hover:bg-white hover:text-slate-900 disabled:opacity-40 transition-colors whitespace-nowrap shrink-0 cursor-pointer dark:text-slate-300 dark:hover:border-slate-700 dark:hover:bg-slate-900 dark:hover:text-white"
                  >
                    <Trash2 className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                    <span>Clear</span>
                  </button>

                  <button
                    type="button"
                    disabled={!unicodeText}
                    onClick={() => handleCopy("unicode")}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 shadow-2xs hover:border-red-300 hover:bg-red-50/50 disabled:opacity-40 transition-colors whitespace-nowrap shrink-0 cursor-pointer dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:border-red-500/40 dark:hover:bg-slate-800"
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
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-2xs hover:border-slate-300 hover:bg-slate-50 disabled:opacity-40 transition-colors whitespace-nowrap shrink-0 cursor-pointer dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-slate-600 dark:hover:bg-slate-800"
                  >
                    <FileDown className="h-3.5 w-3.5 text-slate-500 dark:text-slate-400" aria-hidden="true" />
                    <span>.txt</span>
                  </button>

                  <button
                    type="button"
                    disabled={!unicodeText.trim() || downloadingTarget === "unicode"}
                    onClick={() => handleDownloadDocx("unicode")}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white shadow-xs hover:bg-slate-800 disabled:opacity-40 transition-colors whitespace-nowrap shrink-0 cursor-pointer dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white"
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Unicode .DOCX</span>
                  </button>
                </div>
              </div>
            </section>

            {/* Box 2: Bijoy Classic (SutonnyMJ) */}
            <section
              onDragEnter={(e) => handleBoxDragEnterOrOver(e, "bijoy")}
              onDragOver={(e) => handleBoxDragEnterOrOver(e, "bijoy")}
              onDragLeave={(e) => handleBoxDragLeave(e, "bijoy")}
              onDrop={(e) => handleBoxDrop(e, "bijoy")}
              className={`relative flex flex-col overflow-hidden rounded-2xl border bg-white shadow-[0_14px_36px_-16px_rgba(15,23,42,0.12)] transition-all duration-200 focus-within:border-red-500/75 focus-within:ring-4 focus-within:ring-red-500/10 dark:bg-slate-900 dark:shadow-[0_16px_38px_-14px_rgba(0,0,0,0.65)] dark:focus-within:border-red-500/65 dark:focus-within:ring-red-500/15 ${
                dragTarget === "bijoy"
                  ? "border-red-500 ring-4 ring-red-500/15"
                  : "border-slate-200/90 dark:border-slate-800"
              }`}
            >
              <input
                ref={bijoyFileInputRef}
                type="file"
                accept=".txt,.docx,text/plain,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void handleFileImport(file, "bijoy");
                  e.target.value = "";
                }}
                className="hidden"
              />

              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-slate-50/55 px-5 py-3.5 dark:border-slate-800/90 dark:bg-slate-900/90">
                <div>
                  <h2 className="font-display text-[15px] font-semibold tracking-tight text-slate-900 dark:text-slate-50">
                    Bijoy Classic (SutonnyMJ) · বিজয় ক্লাসিক
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    {showBijoyAnsiCode
                      ? "Raw SutonnyMJ ANSI কোড — পেস্ট বা .txt/.docx আপলোড করুন"
                      : "SutonnyMJ বাংলা প্রিভিউ — বিজয় ANSI পেস্ট বা ফাইল ড্রপ করুন"}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div
                    role="group"
                    aria-label="Bijoy box view mode"
                    className="flex items-center gap-0.5 rounded-xl border border-slate-200/70 bg-slate-100/90 p-0.5 dark:border-slate-700/70 dark:bg-slate-800"
                  >
                    <button
                      type="button"
                      onClick={() => setShowBijoyAnsiCode(false)}
                      className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap cursor-pointer ${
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
                      className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                        showBijoyAnsiCode
                          ? "bg-white text-red-700 shadow-xs dark:bg-slate-950 dark:text-red-400"
                          : "text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
                      }`}
                    >
                      ANSI কোড
                    </button>
                  </div>

                  <div
                    role="group"
                    aria-label="Bijoy SutonnyMJ font size"
                    className="inline-flex items-center gap-0.5 rounded-xl border border-slate-200/70 bg-slate-100/90 p-0.5 dark:border-slate-700/70 dark:bg-slate-800"
                  >
                    <button
                      type="button"
                      disabled={bijoyFontSize <= 15}
                      onClick={() => setBijoyFontSize((s) => Math.max(15, s - 2))}
                      aria-label="Decrease Bijoy preview font size"
                      title="SutonnyMJ ফন্ট ছোট করুন"
                      className="rounded-lg p-1 text-slate-600 hover:bg-white hover:text-slate-900 disabled:opacity-40 transition-colors cursor-pointer dark:text-slate-300 dark:hover:bg-slate-950 dark:hover:text-white"
                    >
                      <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <span className="px-1.5 font-mono-tabular text-[11px] font-semibold text-slate-700 dark:text-slate-200">
                      {bijoyFontSize}px
                    </span>
                    <button
                      type="button"
                      disabled={bijoyFontSize >= 32}
                      onClick={() => setBijoyFontSize((s) => Math.min(32, s + 2))}
                      aria-label="Increase Bijoy preview font size"
                      title="SutonnyMJ ফন্ট বড় করুন"
                      className="rounded-lg p-1 text-slate-600 hover:bg-white hover:text-slate-900 disabled:opacity-40 transition-colors cursor-pointer dark:text-slate-300 dark:hover:bg-slate-950 dark:hover:text-white"
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>

                  <span className="font-mono-tabular text-xs font-medium text-slate-500 dark:text-slate-400">
                    {bijoyStats.words}w · {bijoyStats.chars}c
                  </span>
                </div>
              </div>

              <div className="relative flex flex-1 flex-col">
                <textarea
                  ref={bijoyTextareaRef}
                  value={bijoyText}
                  onChange={(e) => handleBijoyChange(e.target.value)}
                  spellCheck={false}
                  style={
                    showBijoyAnsiCode
                      ? undefined
                      : { fontSize: `${bijoyFontSize}px` }
                  }
                  placeholder="এখানে Bijoy (SutonnyMJ) টেক্সট পেস্ট করুন, .txt / .docx ড্রপ করুন অথবা ইউনিকোড বক্সে লিখুন..."
                  className={`min-h-[330px] sm:min-h-[360px] w-full flex-1 resize-y bg-slate-50/45 p-5 text-slate-900 placeholder:text-slate-400 focus:outline-none dark:bg-slate-950/55 dark:text-slate-100 dark:placeholder:text-slate-500 ${
                    showBijoyAnsiCode
                      ? "font-mono text-[14.5px] leading-[1.8]"
                      : "font-sutonnymj leading-[1.85]"
                  }`}
                />

                {dragTarget === "bijoy" && (
                  <div className="pointer-events-none absolute inset-3 flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-red-500 bg-red-50/90 text-center backdrop-blur-[1px] dark:bg-red-950/85">
                    <Upload className="h-6 w-6 text-red-600 dark:text-red-400" aria-hidden="true" />
                    <p className="mt-2 font-bengali text-sm font-semibold text-red-800 dark:text-red-200">
                      এখানে Bijoy / Unicode (.txt বা .docx) ফাইল ছেড়ে দিন
                    </p>
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-slate-100 bg-slate-50/75 px-5 py-3 dark:border-slate-800/90 dark:bg-slate-950/70">
                <span
                  className={`text-xs font-medium ${
                    uploadNotice?.target === "bijoy"
                      ? uploadNotice.isError
                        ? "text-red-600 dark:text-red-400"
                        : "text-emerald-700 dark:text-emerald-400"
                      : "text-slate-500 dark:text-slate-400"
                  }`}
                >
                  {uploadNotice?.target === "bijoy"
                    ? uploadNotice.message
                    : showBijoyAnsiCode
                    ? "Raw Bijoy ANSI (SutonnyMJ)"
                    : "SutonnyMJ প্রিভিউ · কপি/ডাউনলোডে ANSI যাবে"}
                </span>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => bijoyFileInputRef.current?.click()}
                    title="Upload .txt or .docx file"
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-2xs hover:border-red-300 hover:bg-red-50/50 transition-colors whitespace-nowrap shrink-0 cursor-pointer dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-red-500/40 dark:hover:bg-slate-800"
                  >
                    <Upload className="h-3.5 w-3.5 text-red-600 dark:text-red-400" aria-hidden="true" />
                    <span>Upload</span>
                  </button>

                  <button
                    type="button"
                    disabled={!bijoyText}
                    onClick={() => handleClearAll("bijoy")}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-transparent bg-transparent px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:border-slate-200 hover:bg-white hover:text-slate-900 disabled:opacity-40 transition-colors whitespace-nowrap shrink-0 cursor-pointer dark:text-slate-300 dark:hover:border-slate-700 dark:hover:bg-slate-900 dark:hover:text-white"
                  >
                    <Trash2 className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                    <span>Clear</span>
                  </button>

                  <button
                    type="button"
                    disabled={!bijoyText}
                    onClick={() => handleCopy("bijoy")}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 shadow-2xs hover:border-red-300 hover:bg-red-50/50 disabled:opacity-40 transition-colors whitespace-nowrap shrink-0 cursor-pointer dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:border-red-500/40 dark:hover:bg-slate-800"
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
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-2xs hover:border-slate-300 hover:bg-slate-50 disabled:opacity-40 transition-colors whitespace-nowrap shrink-0 cursor-pointer dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-slate-600 dark:hover:bg-slate-800"
                  >
                    <FileDown className="h-3.5 w-3.5 text-slate-500 dark:text-slate-400" aria-hidden="true" />
                    <span>.txt</span>
                  </button>

                  <button
                    type="button"
                    disabled={!bijoyText.trim() || downloadingTarget === "bijoy"}
                    onClick={() => handleDownloadDocx("bijoy")}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-red-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow-xs hover:bg-red-700 disabled:opacity-40 transition-colors whitespace-nowrap shrink-0 cursor-pointer dark:bg-red-600 dark:hover:bg-red-500"
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Bijoy .DOCX</span>
                  </button>
                </div>
              </div>
            </section>
          </div>
        </section>
          </div>
        )}

        {/* View 3: Bengali Text Utilities & Synced Unicode Editor */}
        {activeTab === "utilities" && (
          <div className="space-y-6">
            {/* Bengali Text Utilities & Quick Character Insert */}
            <section
              id="tools-section"
              className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-[0_10px_30px_-16px_rgba(15,23,42,0.1)] dark:border-slate-800 dark:bg-slate-900 dark:shadow-[0_14px_34px_-14px_rgba(0,0,0,0.55)]"
            >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4 dark:border-slate-800/90">
            <div className="flex items-center gap-2.5">
              <Wand2 className="h-4 w-4 text-red-600 dark:text-red-400" aria-hidden="true" />
              <h2 className="font-display text-[15px] font-semibold text-slate-900 dark:text-slate-50">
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
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200/90 bg-slate-50/80 px-3.5 py-2 text-xs font-medium text-slate-700 hover:border-red-300 hover:bg-red-50/50 hover:text-red-800 disabled:opacity-45 transition-colors whitespace-nowrap shrink-0 cursor-pointer dark:border-slate-800 dark:bg-slate-950/70 dark:text-slate-200 dark:hover:border-red-500/40 dark:hover:bg-red-950/30 dark:hover:text-red-300"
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
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200/90 bg-slate-50/80 px-3.5 py-2 text-xs font-medium text-slate-700 hover:border-red-300 hover:bg-red-50/50 hover:text-red-800 disabled:opacity-45 transition-colors whitespace-nowrap shrink-0 cursor-pointer dark:border-slate-800 dark:bg-slate-950/70 dark:text-slate-200 dark:hover:border-red-500/40 dark:hover:bg-red-950/30 dark:hover:text-red-300"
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
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200/90 bg-slate-50/80 px-3.5 py-2 text-xs font-medium text-slate-700 hover:border-red-300 hover:bg-red-50/50 hover:text-red-800 disabled:opacity-45 transition-colors whitespace-nowrap shrink-0 cursor-pointer dark:border-slate-800 dark:bg-slate-950/70 dark:text-slate-200 dark:hover:border-red-500/40 dark:hover:bg-red-950/30 dark:hover:text-red-300"
            >
              <span>Fix দাঁড়ি (| → ।)</span>
            </button>

            <button
              type="button"
              disabled={!unicodeText.trim()}
              onClick={() =>
                applyUnicodeUtility(cleanBengaliWhitespace, "Cleaned extra spaces & blank lines")
              }
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200/90 bg-slate-50/80 px-3.5 py-2 text-xs font-medium text-slate-700 hover:border-red-300 hover:bg-red-50/50 hover:text-red-800 disabled:opacity-45 transition-colors whitespace-nowrap shrink-0 cursor-pointer dark:border-slate-800 dark:bg-slate-950/70 dark:text-slate-200 dark:hover:border-red-500/40 dark:hover:bg-red-950/30 dark:hover:text-red-300"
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
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200/90 bg-slate-50/80 px-3.5 py-2 text-xs font-medium text-slate-700 hover:border-red-300 hover:bg-red-50/50 hover:text-red-800 disabled:opacity-45 transition-colors whitespace-nowrap shrink-0 cursor-pointer dark:border-slate-800 dark:bg-slate-950/70 dark:text-slate-200 dark:hover:border-red-500/40 dark:hover:bg-red-950/30 dark:hover:text-red-300"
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
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200/90 bg-slate-50/80 px-3.5 py-2 text-xs font-medium text-slate-700 hover:border-red-300 hover:bg-red-50/50 hover:text-red-800 disabled:opacity-45 transition-colors whitespace-nowrap shrink-0 cursor-pointer dark:border-slate-800 dark:bg-slate-950/70 dark:text-slate-200 dark:hover:border-red-500/40 dark:hover:bg-red-950/30 dark:hover:text-red-300"
            >
              <span className="font-mono-tabular">০-৯ → 0-9</span>
            </button>
          </div>

          {/* Quick Character Insert into Unicode Box */}
          <div className="mt-5 border-t border-slate-100 pt-4 dark:border-slate-800/90">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Quick Insert into Unicode Box · প্রয়োজনীয় বর্ণ ও যুক্তাক্ষর যোগ করুন:
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              {QUICK_INSERT_CHARS.map((item) => (
                <button
                  key={item.char}
                  type="button"
                  onClick={() => handleInsertChar(item.char)}
                  title={`Insert ${item.label}`}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 shadow-2xs hover:border-red-500 hover:text-red-700 active:scale-[0.98] transition-all cursor-pointer dark:border-slate-800 dark:bg-slate-950 dark:text-slate-100 dark:hover:border-red-500/60 dark:hover:text-red-400"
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

            <section className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-stretch">
              <div className="lg:col-span-7 flex flex-col overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-[0_10px_30px_-16px_rgba(15,23,42,0.1)] dark:border-slate-800 dark:bg-slate-900 dark:shadow-[0_14px_34px_-14px_rgba(0,0,0,0.55)]">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-slate-50/55 px-5 py-3.5 dark:border-slate-800/90 dark:bg-slate-900/90">
                  <div>
                    <h2 className="font-display text-[15px] font-semibold text-slate-900 dark:text-slate-50">
                      Unicode Scratchpad · টেক্সট এডিটর
                    </h2>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                      এখানে লেখা পেস্ট করে উপরের ক্লিনআপ বাটন ব্যবহার করুন—Bijoy বক্সেও আপডেট হবে
                    </p>
                  </div>
                  <span className="font-mono-tabular text-xs font-medium text-slate-500 dark:text-slate-400">
                    {unicodeStats.words}w · {unicodeStats.chars}c
                  </span>
                </div>

                <textarea
                  ref={unicodeTextareaRef}
                  value={unicodeText}
                  onChange={(e) => handleUnicodeChange(e.target.value)}
                  spellCheck={false}
                  style={{ fontSize: `${unicodeFontSize}px` }}
                  placeholder="এখানে বাংলা ইউনিকোড লেখা পেস্ট করুন বা লিখুন..."
                  className="font-bengali min-h-[250px] w-full flex-1 resize-y bg-white p-5 leading-[1.85] text-slate-900 placeholder:text-slate-400 focus:outline-none dark:bg-slate-900 dark:text-slate-100 dark:placeholder:text-slate-500"
                />

                <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-slate-100 bg-slate-50/75 px-5 py-3 dark:border-slate-800/90 dark:bg-slate-950/70">
                  <button
                    type="button"
                    onClick={() => onSelectTab("converter")}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-700 hover:text-red-800 dark:text-red-400 dark:hover:text-red-300 cursor-pointer"
                  >
                    <span>Bijoy রূপান্তর দেখুন</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={!unicodeText}
                      onClick={() => handleClearAll("unicode")}
                      className="inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-white hover:text-slate-900 disabled:opacity-40 transition-colors cursor-pointer dark:text-slate-300 dark:hover:bg-slate-900 dark:hover:text-white"
                    >
                      <Trash2 className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                      <span>Clear</span>
                    </button>

                    <button
                      type="button"
                      disabled={!unicodeText}
                      onClick={() => handleCopy("unicode")}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 shadow-2xs hover:border-red-300 hover:bg-red-50/50 disabled:opacity-40 transition-colors cursor-pointer dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:border-red-500/40 dark:hover:bg-slate-800"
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
                      disabled={!unicodeText.trim() || downloadingTarget === "unicode"}
                      onClick={() => handleDownloadDocx("unicode")}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-red-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow-xs hover:bg-red-700 disabled:opacity-40 transition-colors cursor-pointer"
                    >
                      <Download className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Unicode .DOCX</span>
                    </button>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-5 rounded-2xl border border-slate-200/90 bg-white p-6 shadow-[0_10px_30px_-16px_rgba(15,23,42,0.1)] dark:border-slate-800 dark:bg-slate-900 dark:shadow-[0_14px_34px_-14px_rgba(0,0,0,0.55)]">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3.5 dark:border-slate-800/90">
                  <h2 className="font-display text-[15px] font-semibold text-slate-900 dark:text-slate-50">
                    Clean Preview · প্রিভিউ
                  </h2>
                  <span className="font-mono-tabular text-xs text-slate-500 dark:text-slate-400">
                    {unicodeStats.bengaliChars} Bengali chars · {unicodeStats.paragraphs} para
                  </span>
                </div>
                <div
                  style={{ fontSize: `${previewSize}px` }}
                  className="font-bengali mt-4 min-h-[200px] whitespace-pre-wrap leading-[1.9] text-slate-800 dark:text-slate-200"
                >
                  {unicodeText.trim()
                    ? unicodeText
                    : "এখানে আপনার পরিষ্কার করা বাংলা লেখাটি প্রিভিউ হিসেবে দেখা যাবে।"}
                </div>
              </div>
            </section>
          </div>
        )}

        {/* View 5: Typography & Bijoy Guide */}
        {activeTab === "guide" && (
        <section
          id="reference-section"
          className="space-y-6"
        >
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
            <div className="lg:col-span-7 rounded-2xl border border-slate-200/90 bg-white p-6 shadow-[0_10px_30px_-16px_rgba(15,23,42,0.1)] dark:border-slate-800 dark:bg-slate-900 dark:shadow-[0_14px_34px_-14px_rgba(0,0,0,0.55)]">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3.5 dark:border-slate-800/90">
                <h2 className="font-display text-[15px] font-semibold text-slate-900 dark:text-slate-50">
                  Live Unicode Readability Preview · প্রিন্ট ও ডকুমেন্ট প্রিভিউ
                </h2>

                <div className="flex items-center gap-1 rounded-xl border border-slate-200/70 bg-slate-100/90 p-1 dark:border-slate-700/70 dark:bg-slate-800">
                  {([15, 18, 22] as const).map((sz) => (
                    <button
                      key={sz}
                      type="button"
                      onClick={() => setPreviewSize(sz)}
                      className={`rounded-lg px-2.5 py-1 font-mono-tabular text-xs font-medium transition-colors cursor-pointer ${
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
                className="font-bengali mt-4 min-h-[150px] whitespace-pre-wrap leading-[1.9] text-slate-800 dark:text-slate-200"
              >
                {unicodeText.trim()
                  ? unicodeText
                  : "এখানে আপনার বাংলা লেখাটি চূড়ান্ত রিডিং প্রিভিউ হিসেবে দেখা যাবে। উপরের যেকোনো বক্সে লিখুন অথবা ‘নমুনা দেখুন’ বাটনে ক্লিক করুন।"}
              </div>
            </div>

            <div className="lg:col-span-5 rounded-2xl border border-slate-200/90 bg-white p-6 shadow-[0_10px_30px_-16px_rgba(15,23,42,0.1)] space-y-4 dark:border-slate-800 dark:bg-slate-900 dark:shadow-[0_14px_34px_-14px_rgba(0,0,0,0.55)]">
              <h2 className="font-display text-[15px] font-semibold text-slate-900 dark:text-slate-50">
                Font &amp; Usage Guide · ফন্ট নির্দেশিকা
              </h2>

              <div className="space-y-3.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                <div>
                  <p className="font-semibold text-slate-800 dark:text-slate-100">
                    Unicode (Google Docs, Web &amp; Modern Office)
                  </p>
                  <p className="mt-1">
                    Use Unicode output for Google Docs, web publishing, emails, and modern documents formatted in <span className="font-semibold text-slate-800 dark:text-slate-200">{docxFont}</span>, Nikosh, or SolaimanLipi.
                  </p>
                </div>

                <div className="border-t border-slate-100 pt-3.5 dark:border-slate-800/90">
                  <p className="font-semibold text-slate-800 dark:text-slate-100">
                    Bijoy Classic (SutonnyMJ Only)
                  </p>
                  <p className="mt-1">
                    Use Bijoy ANSI output strictly in desktop software with the <span className="font-semibold text-slate-800 dark:text-slate-200">SutonnyMJ</span> font selected (such as MS Word, Photoshop, or Illustrator).
                  </p>
                </div>

                <div className="border-t border-slate-100 pt-3.5 dark:border-slate-800/90">
                  <p className="font-semibold text-slate-800 dark:text-slate-100">
                    Text Statistics (Unicode)
                  </p>
                  <p className="mt-1 font-mono-tabular text-slate-600 dark:text-slate-300">
                    {unicodeStats.bengaliChars} Bengali chars · {unicodeStats.charsNoSpaces} non-space chars · {unicodeStats.paragraphs} paragraphs
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Lightweight Bijoy & Unicode Shortcut / Help Guide */}
          <div className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-[0_10px_30px_-16px_rgba(15,23,42,0.1)] dark:border-slate-800 dark:bg-slate-900 dark:shadow-[0_14px_34px_-14px_rgba(0,0,0,0.55)]">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3.5 dark:border-slate-800/90">
              <div className="flex items-center gap-2.5">
                <Keyboard className="h-4 w-4 text-red-600 dark:text-red-400" aria-hidden="true" />
                <h2 className="font-display text-[15px] font-semibold text-slate-900 dark:text-slate-50">
                  Quick Shortcut &amp; Usage Help · বিজয় ও ইউনিকোড জরুরি শর্টকাট
                </h2>
              </div>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                Bijoy Classic &amp; Converter Tips
              </span>
            </div>

            <div className="mt-5 grid grid-cols-1 gap-6 md:grid-cols-3 md:divide-x md:divide-slate-100 dark:md:divide-slate-800/90">
              <div className="space-y-2.5">
                <h3 className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                  বিজয় কার-ফলা ও চিহ্ন (Bijoy Keys)
                </h3>
                <ul className="space-y-2 text-xs text-slate-600 dark:text-slate-400">
                  {BIJOY_BASIC_SHORTCUTS.map((item) => (
                    <li
                      key={item.key}
                      className="flex items-center justify-between gap-3"
                    >
                      <span className="font-bengali">{item.desc}</span>
                      <kbd className="font-mono-tabular shrink-0 rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-semibold text-slate-800 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200">
                        {item.key}
                      </kbd>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="space-y-2.5 md:pl-6">
                <h3 className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                  জরুরি যুক্তাক্ষর শর্টকাট (Conjuncts)
                </h3>
                <ul className="space-y-2 text-xs text-slate-600 dark:text-slate-400">
                  {BIJOY_CONJUNCT_SHORTCUTS.map((item) => (
                    <li
                      key={item.key}
                      className="flex items-center justify-between gap-3"
                    >
                      <span className="font-bengali">{item.desc}</span>
                      <kbd className="font-mono-tabular shrink-0 rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-semibold text-slate-800 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200">
                        {item.key}
                      </kbd>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="space-y-2.5 md:pl-6">
                <h3 className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                  LipiKol দ্রুত ব্যবহারের নিয়ম
                </h3>
                <ul className="space-y-2 font-bengali text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  <li>• যেকোনো বক্সে টাইপ বা পেস্ট করলে অন্য বক্সে তাৎক্ষণিক রূপান্তর হয়।</li>
                  <li>• বক্সের উপরে <span className="font-semibold text-slate-800 dark:text-slate-200">− / +</span> বাটন দিয়ে <span className="font-semibold text-slate-800 dark:text-slate-200">SutonnyMJ</span> প্রিভিউ ফন্ট বড়-ছোট করা যায়।</li>
                  <li>• <span className="font-semibold text-slate-800 dark:text-slate-200">.txt</span> বা <span className="font-semibold text-slate-800 dark:text-slate-200">.docx</span> ফাইল সরাসরি ড্র্যাগ-অ্যান্ড-ড্রপ বা Upload করা যায়।</li>
                  <li>• আপনার লেখা স্বয়ংক্রিয়ভাবে ব্রাউজারে সেভ থাকে; Clear চাপলে মুছে যায়।</li>
                </ul>
              </div>
            </div>
          </div>
        </section>
        )}
      </div>
    </div>
  );
}
