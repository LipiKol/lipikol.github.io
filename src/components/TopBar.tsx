import { Moon, Sun } from "lucide-react";

interface TopBarProps {
  theme: "light" | "dark";
  onToggleTheme: () => void;
  onNavigateSection: (sectionId: string) => void;
}

export function TopBar({
  theme,
  onToggleTheme,
  onNavigateSection,
}: TopBarProps) {
  return (
    <header className="sticky top-0 z-30 w-full border-b border-slate-200 bg-white/95 backdrop-blur-xs dark:border-slate-800 dark:bg-slate-950/95">
      <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-4 px-4 py-3 sm:gap-8 sm:px-6 lg:px-8">
        {/* Zone 1: Brand wordmark */}
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            onNavigateSection("top");
          }}
          className="font-display text-base font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 sm:text-lg dark:text-slate-50"
        >
          LipiKol — লিপিকল
        </a>

        {/* Zone 2: Clean single-line utility navigation */}
        <nav
          aria-label="Converter and text utilities"
          className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-300"
        >
          <button
            type="button"
            onClick={() => onNavigateSection("converter-section")}
            className="hover:text-slate-900 hover:underline underline-offset-4 dark:hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Unicode ↔ Bijoy
          </button>
          <button
            type="button"
            onClick={() => onNavigateSection("tools-section")}
            className="hover:text-slate-900 hover:underline underline-offset-4 dark:hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Text Utilities
          </button>
          <button
            type="button"
            onClick={() => onNavigateSection("reference-section")}
            className="hover:text-slate-900 hover:underline underline-offset-4 dark:hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Typography Guide
          </button>
        </nav>

        {/* Zone 3: Dark/Light theme toggle */}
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
