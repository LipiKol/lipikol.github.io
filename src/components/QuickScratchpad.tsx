import { useEffect, useState } from "react";
import { Check, ChevronDown, ChevronUp, Copy, StickyNote, Trash2 } from "lucide-react";

const SCRATCHPAD_STORAGE_KEY = "lipikol-quick-scratchpad";
const SCRATCHPAD_OPEN_KEY = "lipikol-quick-scratchpad-open";

function readNoteStorage(): string {
  if (typeof window === "undefined") return "";
  try {
    return localStorage.getItem(SCRATCHPAD_STORAGE_KEY) ?? "";
  } catch {
    return "";
  }
}

function readOpenStorage(): boolean {
  if (typeof window === "undefined") return true;
  try {
    const saved = localStorage.getItem(SCRATCHPAD_OPEN_KEY);
    return saved === null ? true : saved === "true";
  } catch {
    return true;
  }
}

export function QuickScratchpad() {
  const [noteText, setNoteText] = useState<string>(() => readNoteStorage());
  const [isOpen, setIsOpen] = useState<boolean>(() => readOpenStorage());
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      if (noteText) {
        localStorage.setItem(SCRATCHPAD_STORAGE_KEY, noteText);
      } else {
        localStorage.removeItem(SCRATCHPAD_STORAGE_KEY);
      }
    } catch {
      // Ignore storage quota or private-mode restrictions
    }
  }, [noteText]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      localStorage.setItem(SCRATCHPAD_OPEN_KEY, String(isOpen));
    } catch {
      // Ignore storage restrictions
    }
  }, [isOpen]);

  const trimmed = noteText.trim();
  const wordCount = trimmed ? trimmed.split(/\s+/).length : 0;
  const charCount = noteText.length;

  const handleCopy = async () => {
    if (!noteText) return;
    let success = false;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(noteText);
        success = true;
      }
    } catch {
      success = false;
    }

    if (!success && typeof document !== "undefined") {
      try {
        const helper = document.createElement("textarea");
        helper.value = noteText;
        helper.setAttribute("readonly", "");
        helper.style.position = "fixed";
        helper.style.opacity = "0";
        document.body.appendChild(helper);
        helper.select();
        success = document.execCommand("copy");
        document.body.removeChild(helper);
      } catch {
        success = false;
      }
    }

    if (success) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    }
  };

  const handleClear = () => {
    setNoteText("");
    setCopied(false);
  };

  return (
    <section
      aria-label="Quick Scratchpad"
      className="rounded-2xl border border-slate-200/85 bg-white shadow-[0_10px_28px_-16px_rgba(15,23,42,0.1)] dark:border-slate-800/90 dark:bg-slate-900 dark:shadow-[0_14px_34px_-14px_rgba(0,0,0,0.55)] overflow-hidden"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-5 bg-slate-50/60 dark:bg-slate-900/90">
        <button
          type="button"
          onClick={() => setIsOpen((v) => !v)}
          aria-expanded={isOpen}
          className="flex items-center gap-2.5 text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600 rounded-lg"
        >
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-red-100 bg-red-50 text-red-600 dark:border-red-500/25 dark:bg-red-950/50 dark:text-red-400">
            <StickyNote className="h-4 w-4" aria-hidden="true" />
          </span>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-display text-[14px] font-semibold text-slate-900 dark:text-slate-50">
                Quick Scratchpad · অটো-সেভ নোট বক্স
              </h2>
              <span className="font-mono-tabular text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                Auto-save
              </span>
            </div>
            {!isOpen && trimmed && (
              <p className="mt-0.5 max-w-md truncate font-bengali text-xs text-slate-500 dark:text-slate-400">
                {trimmed}
              </p>
            )}
          </div>
        </button>

        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono-tabular text-xs font-medium text-slate-500 dark:text-slate-400 mr-1">
            {wordCount}w · {charCount}c
          </span>

          <button
            type="button"
            disabled={!noteText}
            onClick={() => void handleCopy()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 shadow-2xs hover:border-red-300 hover:bg-red-50/50 disabled:opacity-40 transition-colors whitespace-nowrap shrink-0 cursor-pointer dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:hover:border-red-500/40 dark:hover:bg-slate-800"
          >
            {copied ? (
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
            disabled={!noteText}
            onClick={handleClear}
            className="inline-flex items-center gap-1.5 rounded-xl border border-transparent px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:border-slate-200 hover:bg-white hover:text-slate-900 disabled:opacity-40 transition-colors whitespace-nowrap shrink-0 cursor-pointer dark:text-slate-300 dark:hover:border-slate-700 dark:hover:bg-slate-950 dark:hover:text-white"
          >
            <Trash2 className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
            <span>Clear</span>
          </button>

          <button
            type="button"
            onClick={() => setIsOpen((v) => !v)}
            aria-label={isOpen ? "Collapse scratchpad" : "Expand scratchpad"}
            className="inline-flex items-center justify-center rounded-xl border border-slate-200/80 bg-white p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800 transition-colors cursor-pointer dark:border-slate-700 dark:bg-slate-950 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            {isOpen ? (
              <ChevronUp className="h-4 w-4" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {isOpen && (
        <div className="border-t border-slate-100 dark:border-slate-800/90">
          <textarea
            value={noteText}
            onChange={(e) => setNoteText(e.target.value)}
            spellCheck={false}
            rows={4}
            aria-label="Quick Scratchpad note input"
            placeholder="দ্রুত নোট, দরকারি লিংক, বা যেকোনো লেখা এখানে টুকে রাখুন—আপনার ব্রাউজারে স্বয়ংক্রিয়ভাবে সেভ থাকবে..."
            className="font-bengali block w-full resize-y bg-white px-4 py-3.5 sm:px-5 text-sm leading-relaxed text-slate-900 placeholder:text-slate-400 focus:outline-none dark:bg-slate-900 dark:text-slate-100 dark:placeholder:text-slate-500"
          />
        </div>
      )}
    </section>
  );
}
