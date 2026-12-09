import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { CheckCircle2, Download, Monitor, Smartphone, X } from "lucide-react";
import { usePWAInstall } from "../hooks/usePWAInstall";

export function PWAInstallButton() {
  const { isInstallable, isInstalled, isStandalone, isIOS, install } =
    usePWAInstall();
  const [showGuideModal, setShowGuideModal] = useState(false);

  useEffect(() => {
    if (!showGuideModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setShowGuideModal(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [showGuideModal]);

  // Hide inside already-installed standalone window
  if (isStandalone) {
    return null;
  }

  // Show crisp Installed status when installed in the current browser session
  if (isInstalled) {
    return (
      <span
        aria-label="App installed"
        className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300/40 bg-emerald-500/20 px-3 py-2 text-xs font-semibold text-white backdrop-blur-xs whitespace-nowrap shrink-0"
      >
        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-200" aria-hidden="true" />
        <span>Installed</span>
      </span>
    );
  }

  const handleInstallClick = async () => {
    if (isInstallable) {
      const outcome = await install();
      if (outcome === "accepted") {
        setShowGuideModal(false);
        return;
      }
      if (outcome === "unavailable") {
        setShowGuideModal(true);
      }
      return;
    }
    setShowGuideModal(true);
  };

  return (
    <>
      <button
        type="button"
        onClick={() => void handleInstallClick()}
        aria-label="Install App • অ্যাপ ইনস্টল করুন"
        title="ব্রাউজার থেকে LipiKol অ্যাপ/শর্টকাট হিসেবে ইনস্টল করুন"
        className="inline-flex items-center gap-1.5 rounded-xl border border-white/80 bg-white px-3 py-2 text-xs font-semibold text-red-700 shadow-[0_3px_12px_rgba(0,0,0,0.16)] hover:bg-red-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white transition-all whitespace-nowrap shrink-0 cursor-pointer dark:border-white/25 dark:bg-slate-900 dark:text-white dark:hover:bg-slate-800"
      >
        <Download
          className="h-3.5 w-3.5 shrink-0 text-red-600 dark:text-red-400"
          aria-hidden="true"
        />
        <span className="hidden sm:inline">Install App • অ্যাপ ইনস্টল করুন</span>
        <span className="sm:hidden">Install App</span>
      </button>

      {showGuideModal &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="pwa-install-guide-title"
            onClick={() => setShowGuideModal(false)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 text-slate-900 shadow-2xl dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100"
            >
              <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3.5 dark:border-slate-800">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-red-50 text-red-600 dark:bg-red-950/60 dark:text-red-400">
                    <Download className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div>
                    <h3
                      id="pwa-install-guide-title"
                      className="font-display text-[15px] font-bold text-slate-900 dark:text-slate-50"
                    >
                      অ্যাপ / শর্টকাট হিসেবে ইনস্টল করুন
                    </h3>
                    <p className="font-bengali text-xs text-slate-500 dark:text-slate-400">
                      LipiKol — লিপিকল সরাসরি পিসি বা মোবাইলে সেভ করুন
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setShowGuideModal(false)}
                  aria-label="Close install guide"
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition-colors cursor-pointer dark:hover:bg-slate-800 dark:hover:text-slate-200"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              <div className="mt-4 space-y-3.5 font-bengali text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                {/* Desktop Chrome / Edge Instructions */}
                <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-950/60">
                  <div className="flex items-center gap-2 font-semibold text-slate-900 dark:text-slate-100">
                    <Monitor className="h-4 w-4 text-red-600 dark:text-red-400" aria-hidden="true" />
                    <span>পিসি / ল্যাপটপ (Google Chrome বা Microsoft Edge)</span>
                  </div>
                  <ol className="mt-2 list-decimal space-y-1.5 pl-4">
                    <li>
                      ব্রাউজারের উপরের ডান দিকের অ্যাড্রেস বারের পাশে{" "}
                      <span className="font-semibold text-slate-800 dark:text-slate-100">
                        Install (⊕ / অ্যাপ আইকন)
                      </span>{" "}
                      অথবা মেনু (<span className="font-semibold">⋮</span> /{" "}
                      <span className="font-semibold">⋯</span>) খুলুন।
                    </li>
                    <li>
                      Chrome-এ{" "}
                      <span className="font-semibold text-slate-800 dark:text-slate-100">
                        Cast, save, and share → Install LipiKol
                      </span>{" "}
                      বা Edge-এ{" "}
                      <span className="font-semibold text-slate-800 dark:text-slate-100">
                        Apps → Install this site as an app
                      </span>{" "}
                      নির্বাচন করুন।
                    </li>
                    <li>
                      <span className="font-semibold text-slate-800 dark:text-slate-100">
                        Install
                      </span>{" "}
                      চাপলেই ডেস্কটপ ও স্টার্ট মেনুতে অ্যাপ শর্টকাট তৈরি হবে।
                    </li>
                  </ol>
                </div>

                {/* Mobile Android / iPhone Instructions */}
                <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-950/60">
                  <div className="flex items-center gap-2 font-semibold text-slate-900 dark:text-slate-100">
                    <Smartphone className="h-4 w-4 text-red-600 dark:text-red-400" aria-hidden="true" />
                    <span>মোবাইল (Android ও iPhone / iPad)</span>
                  </div>
                  <ul className="mt-2 space-y-1.5">
                    {!isIOS && (
                      <li>
                        <span className="font-semibold text-slate-800 dark:text-slate-100">
                          Android (Chrome):
                        </span>{" "}
                        উপরের ডান কোণের{" "}
                        <span className="font-semibold text-slate-800 dark:text-slate-100">
                          ⋮ মেনু
                        </span>{" "}
                        ট্যাপ করে{" "}
                        <span className="font-semibold text-slate-800 dark:text-slate-100">
                          Install app
                        </span>{" "}
                        অথবা{" "}
                        <span className="font-semibold text-slate-800 dark:text-slate-100">
                          Add to Home screen
                        </span>{" "}
                        বেছে নিন।
                      </li>
                    )}
                    <li>
                      <span className="font-semibold text-slate-800 dark:text-slate-100">
                        iPhone / iPad (Safari):
                      </span>{" "}
                      ব্রাউজার বারের{" "}
                      <span className="font-semibold text-slate-800 dark:text-slate-100">
                        Share (□↑)
                      </span>{" "}
                      বাটনে ট্যাপ করে নিচে স্ক্রল করুন এবং{" "}
                      <span className="font-semibold text-slate-800 dark:text-slate-100">
                        Add to Home Screen
                      </span>{" "}
                      ট্যাপ করুন।
                    </li>
                  </ul>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-end gap-2">
                {isInstallable && (
                  <button
                    type="button"
                    onClick={() => void install()}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-red-600 px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-red-700 transition-colors cursor-pointer"
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Install Now</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setShowGuideModal(false)}
                  className="rounded-xl border border-slate-200 bg-slate-100 px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-200 transition-colors cursor-pointer dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
                >
                  বন্ধ করুন · Close
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
