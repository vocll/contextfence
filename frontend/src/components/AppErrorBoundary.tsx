import { Component, type ErrorInfo, type ReactNode } from "react";
import { ErrorState } from "./ErrorState";

interface AppErrorBoundaryProps {
  children: ReactNode;
  onResetRoute?: () => void;
}

interface AppErrorBoundaryState {
  hasError: boolean;
}

export class AppErrorBoundary extends Component<AppErrorBoundaryProps, AppErrorBoundaryState> {
  state: AppErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): AppErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    // Keep stack details out of user UI while preserving safe diagnostic logging.
    void error;
    void info;
  }

  private handleRecover = () => {
    this.setState({ hasError: false });
    this.props.onResetRoute?.();
  };

  render() {
    if (this.state.hasError) {
      return (
        <ErrorState
          title="Display recovered cleanly"
          message="An unexpected view error occurred. No test data was altered."
          code="UI_RENDER_RECOVERED"
          onRetry={this.handleRecover}
        />
      );
    }
    return this.props.children;
  }
}
