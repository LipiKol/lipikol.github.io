import { useEffect, useState } from "react";
import { Layers } from "lucide-react";
import { TopBar } from "./components/TopBar";
import { UnicodeBijoyConverter } from "./components/UnicodeBijoyConverter";

export default function App() {
  const [theme, setTheme] = useState<"light" | "dark">(() => {
    if (typeof window !== "undefined") {
      try {
        const saved = localStorage.getItem("lipikol-theme");
        if (saved === "dark" || saved === "light") return saved;
      } catch {
        // Ignore storage restrictions
      }
      if (window.matchMedia?.("(prefers-color-scheme: dark)").matches) return "dark";
    }
    return "light";
  });

  useEffect(() => {
    const root = document.documentElement;
    if (theme === "dark") {
      root.classList.add("dark");
    } else {
      root.classList.remove("dark");
    }
    try {
      localStorage.setItem("lipikol-theme", theme);
    } catch {
      // Ignore storage restrictions
    }
  }, [theme]);

  const handleNavigateSection = (sectionId: string) => {
    if (sectionId === "top") {
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  return (
    <div
      id="top"
      className="min-h-screen flex flex-col bg-[#f8fafc] text-slate-900 dark:bg-[#090d16] dark:text-slate-100"
    >
      <TopBar
        theme={theme}
        onToggleTheme={() => setTheme((t) => (t === "dark" ? "light" : "dark"))}
        onNavigateSection={handleNavigateSection}
      />

      <main className="flex-1">
        <UnicodeBijoyConverter />
      </main>

      <footer className="border-t border-slate-200/80 bg-white py-5 dark:border-slate-800/80 dark:bg-slate-900/70">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-4 px-4 text-xs text-slate-500 sm:px-6 lg:px-8 dark:text-slate-400">
          <div className="flex items-center gap-2">
            <Layers className="h-3.5 w-3.5 text-red-600 dark:text-red-400" aria-hidden="true" />
            <span className="font-semibold text-slate-800 dark:text-slate-100">
              LipiKol — লিপিকল
            </span>
          </div>
          <span>Unicode ↔ Bijoy Converter · Bengali Text Utilities &amp; .DOCX Export</span>
        </div>
      </footer>
    </div>
  );
}
