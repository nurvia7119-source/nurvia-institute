import React from 'react';
import { NURVIA_LOGO_SRC } from '../data/catalogDefaults';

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
    let readable = 'An unexpected error occurred while loading Nurvia Institute.';
    try {
      const parsed = JSON.parse(error.message) as { error?: string; path?: string };
      if (parsed?.error) {
        readable = `Access issue (${parsed.path || 'database'}): ${parsed.error}`;
      }
    } catch {
      if (error.message) readable = error.message;
    }
    return { hasError: true, message: readable };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#FAF8F5] flex items-center justify-center px-6 py-16">
          <div className="max-w-lg w-full bg-white border border-[#E6DFD5] p-10 text-center">
            <img
              src={NURVIA_LOGO_SRC}
              alt="Nurvia Professional & Research Institute"
              className="h-14 w-auto mx-auto mb-6 object-contain"
              referrerPolicy="no-referrer"
            />
            <h1 className="font-serif text-3xl font-semibold text-[#1F1629] mb-3">
              Something went wrong
            </h1>
            <p className="text-sm text-[#5F556B] leading-relaxed mb-8">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-6 py-2.5 bg-[#3B0A59] text-white text-sm font-medium hover:bg-[#28063D] transition-colors cursor-pointer"
            >
              Reload Page
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
