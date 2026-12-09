import { useEffect, useState } from "react";
import { Layers } from "lucide-react";
import { TopBar, type WorkspaceTab } from "./components/TopBar";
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

  const [activeTab, setActiveTab] = useState<WorkspaceTab>("shortcuts");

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

  const handleSelectTab = (tab: WorkspaceTab) => {
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <div
      id="top"
      className="min-h-screen flex flex-col bg-[#f8fafc] text-slate-900 dark:bg-[#090d16] dark:text-slate-100"
    >
      <TopBar
        theme={theme}
        activeTab={activeTab}
        onToggleTheme={() => setTheme((t) => (t === "dark" ? "light" : "dark"))}
        onSelectTab={handleSelectTab}
      />

      <main className="flex-1">
        <UnicodeBijoyConverter
          activeTab={activeTab}
          onSelectTab={handleSelectTab}
        />
      </main>

      <footer className="border-t border-slate-200/80 bg-white py-5 dark:border-slate-800/80 dark:bg-slate-900/70">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-4 px-4 text-xs text-slate-500 sm:px-6 lg:px-8 dark:text-slate-400">
          <div className="flex items-center gap-2">
            <Layers className="h-3.5 w-3.5 text-red-600 dark:text-red-400" aria-hidden="true" />
            <span className="font-semibold text-slate-800 dark:text-slate-100">
              LipiKol — লিপিকল
            </span>
          </div>
          <span>পিসি ব্যবহারকারী সহকারী · Shortcuts Hub &amp; Unicode ↔ Bijoy Converter</span>
        </div>
      </footer>
    </div>
  );
}
