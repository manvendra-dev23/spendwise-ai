import React from 'react';
import { reportError } from '../../services/crashReporting';

interface ErrorBoundaryProps {
  /** What to show instead of the children; `retry` clears the error and renders them again. */
  fallback: (retry: () => void) => React.ReactNode;
  /** Runs before a retry (e.g. reset failed queries so they fetch again). */
  onReset?: () => void;
  children: React.ReactNode;
}

interface ErrorBoundaryState {
  error: Error | null;
}

/**
 * Catches render errors below it. React still has no hook for this, so it's
 * the one class component in the app.
 */
export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  override state: ErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error };
  }

  override componentDidCatch(error: Error, info: React.ErrorInfo) {
    // A caught error never reaches the global handler, so report it here.
    // Only the error and component stack: never user data such as transcripts.
    reportError(error, info.componentStack);
    if (__DEV__) {
      console.error('[ErrorBoundary]', error.message, info.componentStack);
    }
  }

  retry = () => {
    this.props.onReset?.();
    this.setState({ error: null });
  };

  override render() {
    return this.state.error ? this.props.fallback(this.retry) : this.props.children;
  }
}
