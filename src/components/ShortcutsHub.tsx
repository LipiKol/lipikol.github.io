import { useEffect, useMemo, useRef, useState } from "react";
import { Check, Command, Copy, Search, Star, X } from "lucide-react";
import {
  SHORTCUT_CATEGORIES,
  SHORTCUTS_DATA,
  type ShortcutCategory,
  type ShortcutItem,
} from "../data/shortcutsData";

type ActiveCategory = "All" | "Pinned" | ShortcutCategory;

const PINNED_STORAGE_KEY = "lipikol-pinned-shortcuts";

function readPinnedShortcuts(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(PINNED_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((id): id is string => typeof id === "string")
      : [];
  } catch {
    return [];
  }
}

export function ShortcutsHub() {
  const [activeCategory, setActiveCategory] = useState<ActiveCategory>("All");
  const [searchQuery, setSearchQuery] = useState("");
  const [pinnedIds, setPinnedIds] = useState<string[]>(() => readPinnedShortcuts());
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [copiedLabel, setCopiedLabel] = useState<string | null>(null);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      localStorage.setItem(PINNED_STORAGE_KEY, JSON.stringify(pinnedIds));
    } catch {
      // Ignore storage quota or private-mode restrictions
    }
  }, [pinnedIds]);

  const pinnedSet = useMemo(() => new Set(pinnedIds), [pinnedIds]);

  const togglePin = (id: string) => {
    setPinnedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const filteredShortcuts = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    const compactQuery = query.replace(/\s*\+\s*/g, "+").replace(/\s+/g, " ");
    return SHORTCUTS_DATA.filter((item) => {
      if (activeCategory === "Pinned" && !pinnedSet.has(item.id)) {
        return false;
      }
      if (
        activeCategory !== "All" &&
        activeCategory !== "Pinned" &&
        item.category !== activeCategory
      ) {
        return false;
      }
      if (!query) return true;
      const keysLower = item.keys.toLowerCase();
      const compactKeys = keysLower.replace(/\s*\+\s*/g, "+");
      const spaceKeys = compactKeys.replace(/\+/g, " ");
      return (
        keysLower.includes(query) ||
        compactKeys.includes(compactQuery) ||
        spaceKeys.includes(compactQuery) ||
        item.title.toLowerCase().includes(query) ||
        item.descriptionBn.toLowerCase().includes(query) ||
        item.category.toLowerCase().includes(query)
      );
    });
  }, [activeCategory, pinnedSet, searchQuery]);

  const handleCopyShortcut = async (item: ShortcutItem) => {
    let copied = false;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(item.keys);
        copied = true;
      }
    } catch {
      copied = false;
    }

    if (!copied && typeof document !== "undefined") {
      try {
        const helper = document.createElement("textarea");
        helper.value = item.keys;
        helper.setAttribute("readonly", "");
        helper.style.position = "fixed";
        helper.style.opacity = "0";
        document.body.appendChild(helper);
        helper.select();
        copied = document.execCommand("copy");
        document.body.removeChild(helper);
      } catch {
        copied = false;
      }
    }

    if (copied) {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
      setCopiedId(item.id);
      setCopiedLabel(item.keys);
      timerRef.current = window.setTimeout(() => {
        setCopiedId(null);
        setCopiedLabel(null);
      }, 1600);
    }
  };

  const categoryTabs: Array<{ id: ActiveCategory; label: string }> = [
    SHORTCUT_CATEGORIES[0],
    { id: "Pinned", label: "Pinned" },
    ...SHORTCUT_CATEGORIES.slice(1),
  ];

  return (
    <section
      id="shortcuts-hub"
      aria-labelledby="shortcuts-hub-heading"
      className="rounded-2xl border border-slate-200/90 bg-white p-5 sm:p-6 shadow-[0_10px_30px_-16px_rgba(15,23,42,0.1)] dark:border-slate-800 dark:bg-slate-900 dark:shadow-[0_14px_34px_-14px_rgba(0,0,0,0.55)]"
    >
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4 dark:border-slate-800/90">
        <div className="flex items-start gap-2.5">
          <Command
            className="mt-0.5 h-4 w-4 shrink-0 text-red-600 dark:text-red-400"
            aria-hidden="true"
          />
          <div>
            <h2
              id="shortcuts-hub-heading"
              className="font-display text-[15px] font-semibold text-slate-900 dark:text-slate-50"
            >
              Shortcuts Hub · প্রয়োজনীয় সফটওয়্যার শর্টকাট হাব
            </h2>
            <p className="mt-0.5 font-bengali text-xs text-slate-500 dark:text-slate-400">
              ক্যাটাগরি বা সার্চ করে শর্টকাট খুঁজুন — কার্ডে ক্লিকে কপি হবে ও স্টার (★) আইকনে পিন করতে পারবেন।
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 text-xs">
          {copiedLabel ? (
            <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-700 dark:text-emerald-400">
              <Check className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Copied: {copiedLabel}</span>
            </span>
          ) : (
            <span className="font-mono-tabular text-slate-500 dark:text-slate-400">
              {filteredShortcuts.length} shortcuts
              {activeCategory !== "All" ? ` · ${activeCategory}` : ""}
            </span>
          )}
        </div>
      </div>

      {/* Category Tabs & Search Toolbar */}
      <div className="mt-4 flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
        <div
          role="tablist"
          aria-label="Shortcut software categories"
          className="flex flex-wrap items-center gap-1 rounded-xl border border-slate-200/75 bg-slate-100/90 p-1 dark:border-slate-700/75 dark:bg-slate-800"
        >
          {categoryTabs.map((category) => {
            const isActive = activeCategory === category.id;
            const isPinnedTab = category.id === "Pinned";
            return (
              <button
                key={category.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setActiveCategory(category.id)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-red-600 ${
                  isActive
                    ? "bg-red-600 text-white shadow-xs dark:bg-red-600 dark:text-white"
                    : "text-slate-600 hover:bg-white/80 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-900/70 dark:hover:text-white"
                }`}
              >
                {isPinnedTab && (
                  <Star
                    className={`h-3 w-3 shrink-0 ${
                      isActive
                        ? "fill-current text-white"
                        : pinnedIds.length > 0
                        ? "fill-amber-400 text-amber-500"
                        : "text-slate-400 dark:text-slate-400"
                    }`}
                    aria-hidden="true"
                  />
                )}
                <span>{category.label}</span>
                {isPinnedTab && (
                  <span
                    className={`font-mono-tabular text-[11px] ${
                      isActive ? "text-red-100" : "text-slate-400 dark:text-slate-400"
                    }`}
                  >
                    ({pinnedIds.length})
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div className="relative w-full xl:w-80 shrink-0">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400 dark:text-slate-500"
            aria-hidden="true"
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape" && searchQuery) {
                setSearchQuery("");
              }
            }}
            aria-label="Search keyboard shortcuts"
            placeholder="খুঁজুন (যেমন: ctrl+c, bold, sum, layer)..."
            className="w-full rounded-xl border border-slate-200/90 bg-slate-50/75 py-2 pr-8 pl-9 font-bengali text-xs text-slate-900 placeholder:text-slate-400 focus:border-red-500/80 focus:bg-white focus:outline-none focus:ring-3 focus:ring-red-500/10 dark:border-slate-700/80 dark:bg-slate-950/75 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-red-500/70 dark:focus:bg-slate-950"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              aria-label="Clear shortcut search"
              className="absolute top-1/2 right-2 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700 transition-colors cursor-pointer dark:hover:bg-slate-800 dark:hover:text-slate-200"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {/* Shortcuts Grid or Empty State */}
      {filteredShortcuts.length > 0 ? (
        <div className="mt-5 grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
          {filteredShortcuts.map((item) => {
            const isCopied = copiedId === item.id;
            const isPinned = pinnedSet.has(item.id);
            return (
              <div key={item.id} className="relative h-full">
                <button
                  type="button"
                  onClick={() => void handleCopyShortcut(item)}
                  aria-label={`Copy ${item.keys} for ${item.title}`}
                  className={`group flex h-full w-full flex-col justify-between gap-2 rounded-xl border p-3.5 text-left transition-all duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-red-600 ${
                    isCopied
                      ? "border-emerald-400/80 bg-emerald-50/60 dark:border-emerald-500/50 dark:bg-emerald-950/30"
                      : isPinned
                      ? "border-amber-200/90 bg-amber-50/25 hover:border-red-300 hover:bg-red-50/40 dark:border-amber-500/25 dark:bg-amber-950/10 dark:hover:border-red-500/45 dark:hover:bg-red-950/20"
                      : "border-slate-200/85 bg-slate-50/55 hover:border-red-300 hover:bg-red-50/40 dark:border-slate-800 dark:bg-slate-950/55 dark:hover:border-red-500/45 dark:hover:bg-red-950/20"
                  }`}
                >
                  <div className="flex w-full items-center justify-between gap-2 pr-9">
                    <kbd className="font-mono-tabular inline-flex items-center rounded-lg border border-slate-200/90 bg-white px-2.5 py-1 text-xs font-semibold text-slate-900 shadow-2xs dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100">
                      {item.keys}
                    </kbd>

                    <span
                      className={`inline-flex items-center gap-1 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                        isCopied
                          ? "text-emerald-700 dark:text-emerald-400"
                          : "text-slate-400 group-hover:text-red-600 dark:text-slate-500 dark:group-hover:text-red-400"
                      }`}
                    >
                      {isCopied ? (
                        <>
                          <Check className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Copy</span>
                        </>
                      )}
                    </span>
                  </div>

                  <div>
                    <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                      <span className="text-[13px] font-semibold text-slate-900 dark:text-slate-100">
                        {item.title}
                      </span>
                      {(activeCategory === "All" || activeCategory === "Pinned") && (
                        <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                          · {item.category}
                        </span>
                      )}
                    </div>
                    <p className="mt-1 font-bengali text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                      {item.descriptionBn}
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => togglePin(item.id)}
                  aria-pressed={isPinned}
                  aria-label={isPinned ? `Unpin ${item.title}` : `Pin ${item.title}`}
                  title={isPinned ? "পিন সরান (Unpin)" : "পিন করুন (Pin)"}
                  className={`absolute top-3 right-3 z-10 inline-flex h-7 w-7 items-center justify-center rounded-lg border transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-red-600 ${
                    isPinned
                      ? "border-amber-300/90 bg-amber-50 text-amber-500 hover:bg-amber-100 dark:border-amber-500/40 dark:bg-amber-950/60 dark:text-amber-400 dark:hover:bg-amber-900/60"
                      : "border-transparent bg-transparent text-slate-400 hover:border-slate-200 hover:bg-white hover:text-amber-500 dark:text-slate-500 dark:hover:border-slate-700 dark:hover:bg-slate-900 dark:hover:text-amber-400"
                  }`}
                >
                  <Star
                    className={`h-3.5 w-3.5 ${isPinned ? "fill-current" : ""}`}
                    aria-hidden="true"
                  />
                </button>
              </div>
            );
          })}
        </div>
      ) : activeCategory === "Pinned" && pinnedIds.length === 0 ? (
        <div className="mt-5 flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/50 px-4 py-10 text-center dark:border-slate-800 dark:bg-slate-950/40">
          <Star className="h-6 w-6 text-amber-400" aria-hidden="true" />
          <p className="mt-2 font-bengali text-sm font-semibold text-slate-800 dark:text-slate-200">
            এখনো কোনো শর্টকাট পিন করা হয়নি
          </p>
          <p className="mt-1 font-bengali text-xs text-slate-500 dark:text-slate-400">
            যেকোনো শর্টকাট কার্ডের ডান কোণের স্টার (★) আইকনে ক্লিক করে এখানে সংরক্ষণ করুন।
          </p>
          <button
            type="button"
            onClick={() => {
              setSearchQuery("");
              setActiveCategory("All");
            }}
            className="mt-3.5 rounded-xl bg-red-600 px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-red-700 transition-colors cursor-pointer"
          >
            সব শর্টকাট দেখুন · Show All
          </button>
        </div>
      ) : (
        <div className="mt-5 flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/50 px-4 py-10 text-center dark:border-slate-800 dark:bg-slate-950/40">
          <p className="font-bengali text-sm font-semibold text-slate-800 dark:text-slate-200">
            কোনো শর্টকাট পাওয়া যায়নি
          </p>
          <p className="mt-1 font-bengali text-xs text-slate-500 dark:text-slate-400">
            অন্য শব্দ দিয়ে খুঁজুন অথবা সব শর্টকাট দেখার জন্য রিসেট করুন।
          </p>
          <button
            type="button"
            onClick={() => {
              setSearchQuery("");
              setActiveCategory("All");
            }}
            className="mt-3.5 rounded-xl bg-red-600 px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-red-700 transition-colors cursor-pointer"
          >
            সব শর্টকাট দেখুন · Show All
          </button>
        </div>
      )}
    </section>
  );
}
