import { Component } from 'react';
import type { ErrorInfo, ReactNode } from 'react';
import i18n from '../i18n';

interface ErrorBoundaryProps {
  children: ReactNode;
  /** 为 WebGL 崩溃等场景提供特定的降级 UI */
  variant?: 'app' | 'canvas';
}

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}

/**
 * 错误边界：捕获子组件树中的 React 渲染错误。
 *
 * - variant="app"    — 应用级，全屏降级 UI
 * - variant="canvas" — 3D 视口级，只替换 Canvas 区域
 */
export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('[ErrorBoundary]', error, info.componentStack);
  }

  private handleRetry = () => {
    this.setState({ hasError: false, error: null });
  };

  private t(key: string): string {
    return i18n.t(key) as string;
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const variant = this.props.variant ?? 'app';

    if (variant === 'canvas') {
      return (
        <div className="error-boundary error-boundary--canvas">
          <div className="error-boundary__icon">&#9888;</div>
          <h2 className="error-boundary__title">{this.t('errorBoundary.canvasTitle')}</h2>
          <p className="error-boundary__message">{this.t('errorBoundary.canvasMessage')}</p>
          <button className="btn btn--primary" onClick={this.handleRetry}>
            {this.t('errorBoundary.retry')}
          </button>
        </div>
      );
    }

    return (
      <div className="error-boundary error-boundary--app">
        <div className="error-boundary__icon">&#9888;</div>
        <h2 className="error-boundary__title">{this.t('errorBoundary.appTitle')}</h2>
        <p className="error-boundary__message">{this.t('errorBoundary.appMessage')}</p>
        {this.state.error && (
          <pre className="error-boundary__detail">{this.state.error.message}</pre>
        )}
        <div className="error-boundary__actions">
          <button className="btn btn--primary" onClick={this.handleRetry}>
            {this.t('errorBoundary.retry')}
          </button>
          <button className="btn btn--ghost" onClick={() => window.location.reload()}>
            {this.t('errorBoundary.reload')}
          </button>
        </div>
      </div>
    );
  }
}
