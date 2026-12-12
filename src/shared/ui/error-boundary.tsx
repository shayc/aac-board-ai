import { Component, type ErrorInfo, type ReactNode } from "react";

interface ErrorBoundaryProps {
  name?: string;
  fallback: ReactNode;
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  override state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  override componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
    if (errorInfo.componentStack) {
      const label = this.props.name
        ? `UI boundary "${this.props.name}"`
        : "UI boundary";
      console.warn(`${label} caught a render error`, errorInfo.componentStack);
    }

    reportError(error);
  }

  override render() {
    if (this.state.hasError) {
      return this.props.fallback;
    }

    return this.props.children;
  }
}
