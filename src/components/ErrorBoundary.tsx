import React from 'react';
import { RefreshCw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'Something went wrong.',
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('App ErrorBoundary caught:', error, info);
  }

  private handleReload = () => {
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-dvh w-screen items-center justify-center bg-[#f2f3f5] p-6 text-neutral-900 dark:bg-[#141414] dark:text-[#f5f5f5]">
          <div className="w-full max-w-sm rounded-2xl border border-black/10 bg-white p-6 text-center shadow-xl dark:border-white/15 dark:bg-[#1e1e1e]">
            <h1 className="font-display text-lg font-extrabold tracking-tight">
              BHARTEA
            </h1>
            <p className="mt-2 text-xs text-neutral-600 dark:text-neutral-400">
              An unexpected error occurred. Reload to continue.
            </p>
            <button
              type="button"
              onClick={this.handleReload}
              className="mt-4 inline-flex min-h-[40px] items-center justify-center gap-2 rounded-xl bg-red-600 px-4 text-xs font-extrabold text-white transition-colors hover:bg-red-700 cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Reload App</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
