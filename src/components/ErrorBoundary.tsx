import React from 'react';
import { GeraldMascot } from './GeraldMascot';

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error): void {
    console.error('Flight Club application error:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[var(--fc-bg)] text-[var(--fc-text)] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-[var(--fc-surface)] border border-[var(--fc-border)] rounded-2xl p-6 sm:p-8 text-center space-y-5 shadow-lg">
            <div className="flex justify-center">
              <GeraldMascot size="md" mood="gentle" />
            </div>
            <div className="space-y-2">
              <h1 className="font-display text-2xl font-bold text-[var(--fc-text)]">
                Something did not load properly.
              </h1>
              <p className="text-base text-[var(--fc-muted)] leading-relaxed">
                Please refresh the page or go back to Home. Your saved trips stay safe.
              </p>
            </div>
            <div className="flex flex-col sm:flex-row gap-3 justify-center pt-1">
              <button
                type="button"
                onClick={() => {
                  this.setState({ hasError: false });
                  window.location.assign('/');
                }}
                className="min-h-[48px] px-5 py-2.5 bg-[var(--fc-primary)] hover:opacity-90 text-[var(--fc-primary-fg)] font-bold rounded-xl text-base"
              >
                Go back to Home
              </button>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="min-h-[48px] px-5 py-2.5 bg-[var(--fc-surface-alt)] border border-[var(--fc-border)] text-[var(--fc-text)] font-semibold rounded-xl text-base"
              >
                Refresh page
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
