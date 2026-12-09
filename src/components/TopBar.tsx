import { Moon, Sun } from "lucide-react";
import { PWAInstallButton } from "./PWAInstallButton";

export type WorkspaceTab =
  | "home"
  | "converter"
  | "shortcuts"
  | "utilities"
  | "guide";

interface TopBarProps {
  theme: "light" | "dark";
  onToggleTheme: () => void;
  onSelectHome: () => void;
}

export function TopBar({
  theme,
  onToggleTheme,
  onSelectHome,
}: TopBarProps) {
  return (
    <header className="sticky top-0 z-30 w-full border-b border-white/12 bg-gradient-to-r from-[#7f0a0a] via-[#a91515] to-[#c81e1e] text-white shadow-[0_4px_20px_-6px_rgba(127,10,10,0.45)] backdrop-blur-md dark:border-white/10 dark:from-[#310606] dark:via-[#4c0b0b] dark:to-[#681010]">
      <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
        {/* Left: Brand Logo (Returns to Home Feature Overview) */}
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            onSelectHome();
          }}
          aria-label="LipiKol — লিপিকল (হোম)"
          title="হোমে ফিরে যান"
          className="inline-flex h-10 w-[118px] sm:h-11 sm:w-[132px] items-center justify-center overflow-hidden rounded-xl bg-white shadow-[0_2px_10px_rgba(0,0,0,0.16)] ring-1 ring-white/40 transition-opacity hover:opacity-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white shrink-0"
        >
          <img
            src="./assets/aistudio/logo.jpg_9f72fc6d.jpeg"
            alt="LipiKol — লিপিকল"
            referrerPolicy="no-referrer"
            className="h-[72px] sm:h-[78px] w-auto max-w-none object-contain select-none"
          />
        </a>

        {/* Right: Install App CTA & Dark/Light theme toggle */}
        <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
          <PWAInstallButton />

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
            className="inline-flex items-center gap-2 rounded-xl border border-white/25 bg-white/12 px-3.5 py-2 text-xs font-semibold tracking-wide text-white shadow-xs backdrop-blur-xs hover:bg-white/22 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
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
