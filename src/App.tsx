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
      className="min-h-screen flex flex-col bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100"
    >
      <TopBar
        theme={theme}
        onToggleTheme={() => setTheme((t) => (t === "dark" ? "light" : "dark"))}
        onNavigateSection={handleNavigateSection}
      />

      <main className="flex-1">
        <UnicodeBijoyConverter />
      </main>

      <footer className="border-t border-slate-200 bg-white py-4 dark:border-slate-800 dark:bg-slate-950">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-4 px-4 text-xs text-slate-500 sm:px-6 lg:px-8 dark:text-slate-400">
          <div className="flex items-center gap-2">
            <Layers className="h-3.5 w-3.5 text-teal-700 dark:text-teal-400" aria-hidden="true" />
            <span className="font-semibold text-slate-700 dark:text-slate-200">
              LipiKol — লিপিকল
            </span>
          </div>
          <span>Unicode ↔ Bijoy Converter · Bengali Text Utilities &amp; .DOCX Export</span>
        </div>
      </footer>
    </div>
  );
}
