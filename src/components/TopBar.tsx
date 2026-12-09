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
    <header className="sticky top-0 z-30 w-full border-b border-red-900/20 bg-gradient-to-r from-[#880808] via-[#b91c1c] to-[#dc2626] text-white shadow-xs dark:border-red-950/60 dark:from-[#450707] dark:via-[#6b1010] dark:to-[#8f1616]">
      <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-4 px-4 py-2.5 sm:gap-8 sm:px-6 lg:px-8">
        {/* Zone 1: Brand Logo */}
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            onNavigateSection("top");
          }}
          aria-label="LipiKol — লিপিকল"
          className="inline-flex h-10 w-[116px] sm:h-11 sm:w-[128px] items-center justify-center overflow-hidden rounded-lg bg-white shadow-sm ring-1 ring-black/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white shrink-0 dark:ring-white/20"
        >
          <img
            src="./assets/aistudio/logo.jpg_9f72fc6d.jpeg"
            alt="LipiKol — লিপিকল"
            referrerPolicy="no-referrer"
            className="h-[72px] sm:h-[78px] w-auto max-w-none object-contain select-none"
          />
        </a>

        {/* Zone 2: Clean single-line utility navigation */}
        <nav
          aria-label="Converter and text utilities"
          className="hidden md:flex items-center gap-6 text-sm font-medium text-red-50/90"
        >
          <button
            type="button"
            onClick={() => onNavigateSection("converter-section")}
            className="hover:text-white hover:underline decoration-white/85 underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Unicode ↔ Bijoy
          </button>
          <button
            type="button"
            onClick={() => onNavigateSection("tools-section")}
            className="hover:text-white hover:underline decoration-white/85 underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Text Utilities
          </button>
          <button
            type="button"
            onClick={() => onNavigateSection("reference-section")}
            className="hover:text-white hover:underline decoration-white/85 underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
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
            className="inline-flex items-center gap-2 rounded-lg border border-white/25 bg-white/15 px-3 py-2 text-xs font-medium text-white backdrop-blur-xs hover:bg-white/25 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {theme === "dark" ? (
              <>
                <Sun className="h-4 w-4 text-amber-300" aria-hidden="true" />
                <span className="hidden sm:inline">Light</span>
              </>
            ) : (
              <>
                <Moon className="h-4 w-4 text-white" aria-hidden="true" />
                <span className="hidden sm:inline">Dark</span>
              </>
            )}
          </button>
        </div>
      </div>
    </header>
  );
}
