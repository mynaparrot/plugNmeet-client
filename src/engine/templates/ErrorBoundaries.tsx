import React from 'react';
import type { ErrorInfo, ReactNode } from 'react';

const FatalErrorScreen = () => (
  <div
    id="errorPage"
    data-pnm-screen="error"
    className="h-full min-h-dvh flex flex-col items-center justify-center gap-4 p-6 text-center bg-Gray-50 dark:bg-dark-secondary"
  >
    <h2 className="text-xl font-semibold text-Gray-950 dark:text-white">Something went wrong</h2>
    <p className="text-sm text-Gray-950/90 dark:text-dark-text">
      The room interface could not be displayed.
    </p>
    <div className="flex gap-2">
      <button
        type="button"
        onClick={() => window.location.reload()}
        className="h-10 px-6 cursor-pointer text-sm font-semibold bg-Blue hover:bg-white border border-Blue2-600 rounded-[15px] text-white hover:text-Gray-950 transition-all duration-300 shadow-button-shadow"
      >
        Reload
      </button>
      <button
        type="button"
        onClick={() => window.location.replace('/')}
        className="h-10 px-6 cursor-pointer text-sm font-semibold bg-Gray-50 hover:bg-Gray-100 dark:bg-dark-secondary border border-Gray-300 dark:border-Gray-800 rounded-[15px] text-Gray-800 dark:text-white transition-all duration-300"
      >
        Leave
      </button>
    </div>
  </div>
);

export class FatalErrorBoundary extends React.Component<
  { children: ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('[fatal-error-boundary]', error, info.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return <FatalErrorScreen />;
    }
    return this.props.children;
  }
}

export class TemplateErrorBoundary extends React.Component<
  { children: ReactNode; onError: () => void },
  { hasError: boolean }
> {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('[template-error-boundary]', error, info.componentStack);
    this.props.onError();
  }

  render() {
    return this.state.hasError ? null : this.props.children;
  }
}
