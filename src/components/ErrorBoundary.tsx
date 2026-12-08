import { Component, type ErrorInfo, type ReactNode } from "react";

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, errorMessage: "" };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || "Unexpected rendering error.",
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("LipiKol render error:", error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-slate-50 p-6 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
          <div className="max-w-lg w-full rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <h1 className="font-display text-lg font-bold text-slate-900 dark:text-slate-50">
              LipiKol — লিপিকল
            </h1>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
              পেজটি লোড করার সময় একটি সমস্যা হয়েছে। অনুগ্রহ করে পেজটি রিলোড করুন। (A display error occurred while loading the application.)
            </p>
            {this.state.errorMessage && (
              <p className="mt-3 rounded-lg bg-slate-100 p-3 font-mono text-xs text-red-700 break-words dark:bg-slate-950 dark:text-red-400">
                {this.state.errorMessage}
              </p>
            )}
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-5 inline-flex items-center rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800 cursor-pointer"
            >
              Reload Page · রিলোড করুন
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
