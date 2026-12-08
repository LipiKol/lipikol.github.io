import { Moon, Sun } from "lucide-react";

export type StudioTab = "pdf-ocr" | "converter";

interface TopBarProps {
  theme: "light" | "dark";
  onToggleTheme: () => void;
  activeTab: StudioTab;
  onChangeTab: (tab: StudioTab) => void;
}

export function TopBar({
  theme,
  onToggleTheme,
  activeTab,
  onChangeTab,
}: TopBarProps) {
  return (
    <header className="sticky top-0 z-30 w-full border-b border-slate-200 bg-white/95 backdrop-blur-xs dark:border-slate-800 dark:bg-slate-950/95">
      <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-4 px-4 py-3 sm:gap-8 sm:px-6 lg:px-8">
        {/* Zone 1: Single-element brand wordmark */}
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            window.scrollTo({ top: 0, behavior: "smooth" });
          }}
          className="font-display text-base font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 sm:text-lg dark:text-slate-50"
        >
          LipiKol — লিপিকল
        </a>

        {/* Zone 2: Two main mode tabs */}
        <nav
          aria-label="Primary studio modes"
          className="flex items-center gap-1 rounded-lg bg-slate-100 p-1 overflow-x-auto dark:bg-slate-900"
        >
          <button
            type="button"
            onClick={() => onChangeTab("pdf-ocr")}
            aria-current={activeTab === "pdf-ocr" ? "page" : undefined}
            className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer sm:px-3.5 ${
              activeTab === "pdf-ocr"
                ? "bg-white text-teal-800 shadow-xs dark:bg-slate-800 dark:text-teal-300"
                : "text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
            }`}
          >
            <span className="hidden md:inline">PDF to DOCX (OCR &amp; Batch)</span>
            <span className="md:hidden">PDF to DOCX</span>
          </button>

          <button
            type="button"
            onClick={() => onChangeTab("converter")}
            aria-current={activeTab === "converter" ? "page" : undefined}
            className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer sm:px-3.5 ${
              activeTab === "converter"
                ? "bg-white text-teal-800 shadow-xs dark:bg-slate-800 dark:text-teal-300"
                : "text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
            }`}
          >
            <span className="hidden md:inline">Unicode ↔ Bijoy Converter</span>
            <span className="md:hidden">Unicode ↔ Bijoy</span>
          </button>
        </nav>

        {/* Zone 3: Theme toggle */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 transition-colors whitespace-nowrap shrink-0 cursor-pointer dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            {theme === "dark" ? (
              <>
                <Sun className="h-4 w-4 text-amber-400" aria-hidden="true" />
                <span className="hidden sm:inline">Light</span>
              </>
            ) : (
              <>
                <Moon className="h-4 w-4 text-slate-600" aria-hidden="true" />
                <span className="hidden sm:inline">Dark</span>
              </>
            )}
          </button>
        </div>
      </div>
    </header>
  );
}
