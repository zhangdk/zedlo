import { describe, it, expect, vi, beforeEach, afterAll } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { ErrorBoundary } from '../../components/ErrorBoundary';

// Mock i18n (ErrorBoundary imports i18n directly, not via hook)
vi.mock('../../i18n', () => ({
  default: { t: (key: string) => key },
}));

// Suppress console.error output from ErrorBoundary.componentDidCatch and React
const originalConsoleError = console.error;
beforeEach(() => {
  console.error = vi.fn();
});

// Restore after all tests in this file
afterAll(() => {
  console.error = originalConsoleError;
});

// A component that throws an error on demand
function ThrowingChild({ shouldThrow }: { shouldThrow: boolean }) {
  if (shouldThrow) {
    throw new Error('Test error message');
  }
  return <div>Child content</div>;
}

describe('ErrorBoundary', () => {
  describe('normal rendering', () => {
    it('should render children when no error occurs', () => {
      render(
        <ErrorBoundary>
          <div>Normal content</div>
        </ErrorBoundary>,
      );

      expect(screen.getByText('Normal content')).toBeInTheDocument();
    });

    it('should render complex children without error', () => {
      render(
        <ErrorBoundary>
          <div>
            <span>Nested</span>
            <p>Content</p>
          </div>
        </ErrorBoundary>,
      );

      expect(screen.getByText('Nested')).toBeInTheDocument();
      expect(screen.getByText('Content')).toBeInTheDocument();
    });
  });

  describe('app variant (default)', () => {
    it('should display fallback UI when child throws', () => {
      render(
        <ErrorBoundary>
          <ThrowingChild shouldThrow={true} />
        </ErrorBoundary>,
      );

      expect(screen.getByText('errorBoundary.appTitle')).toBeInTheDocument();
      expect(screen.getByText('errorBoundary.appMessage')).toBeInTheDocument();
    });

    it('should display the error message in detail section', () => {
      render(
        <ErrorBoundary>
          <ThrowingChild shouldThrow={true} />
        </ErrorBoundary>,
      );

      expect(screen.getByText('Test error message')).toBeInTheDocument();
    });

    it('should render retry and reload buttons', () => {
      render(
        <ErrorBoundary variant="app">
          <ThrowingChild shouldThrow={true} />
        </ErrorBoundary>,
      );

      expect(screen.getByText('errorBoundary.retry')).toBeInTheDocument();
      expect(screen.getByText('errorBoundary.reload')).toBeInTheDocument();
    });

    it('should have the correct CSS class for app variant', () => {
      const { container } = render(
        <ErrorBoundary variant="app">
          <ThrowingChild shouldThrow={true} />
        </ErrorBoundary>,
      );

      const errorDiv = container.querySelector('.error-boundary--app');
      expect(errorDiv).toBeInTheDocument();
    });
  });

  describe('canvas variant', () => {
    it('should display canvas-specific fallback UI', () => {
      render(
        <ErrorBoundary variant="canvas">
          <ThrowingChild shouldThrow={true} />
        </ErrorBoundary>,
      );

      expect(screen.getByText('errorBoundary.canvasTitle')).toBeInTheDocument();
      expect(screen.getByText('errorBoundary.canvasMessage')).toBeInTheDocument();
    });

    it('should have the correct CSS class for canvas variant', () => {
      const { container } = render(
        <ErrorBoundary variant="canvas">
          <ThrowingChild shouldThrow={true} />
        </ErrorBoundary>,
      );

      const errorDiv = container.querySelector('.error-boundary--canvas');
      expect(errorDiv).toBeInTheDocument();
    });

    it('should render retry button for canvas variant', () => {
      render(
        <ErrorBoundary variant="canvas">
          <ThrowingChild shouldThrow={true} />
        </ErrorBoundary>,
      );

      expect(screen.getByText('errorBoundary.retry')).toBeInTheDocument();
    });

    it('should not render reload button for canvas variant', () => {
      render(
        <ErrorBoundary variant="canvas">
          <ThrowingChild shouldThrow={true} />
        </ErrorBoundary>,
      );

      expect(screen.queryByText('errorBoundary.reload')).not.toBeInTheDocument();
    });
  });

  describe('retry behavior', () => {
    it('should recover and show children after retry when child no longer throws', () => {
      // First render: child throws
      let shouldThrow = true;

      function ConditionalChild() {
        if (shouldThrow) {
          throw new Error('Recoverable error');
        }
        return <div>Recovered content</div>;
      }

      const { rerender } = render(
        <ErrorBoundary>
          <ConditionalChild />
        </ErrorBoundary>,
      );

      // Should show error UI
      expect(screen.getByText('errorBoundary.appTitle')).toBeInTheDocument();

      // Fix the child so it no longer throws
      shouldThrow = false;

      // Click retry
      fireEvent.click(screen.getByText('errorBoundary.retry'));

      // Re-render triggers children to render again
      rerender(
        <ErrorBoundary>
          <ConditionalChild />
        </ErrorBoundary>,
      );

      expect(screen.getByText('Recovered content')).toBeInTheDocument();
    });

    it('should recover in canvas variant after retry', () => {
      let shouldThrow = true;

      function ConditionalChild() {
        if (shouldThrow) {
          throw new Error('Canvas error');
        }
        return <div>Canvas recovered</div>;
      }

      const { rerender } = render(
        <ErrorBoundary variant="canvas">
          <ConditionalChild />
        </ErrorBoundary>,
      );

      expect(screen.getByText('errorBoundary.canvasTitle')).toBeInTheDocument();

      shouldThrow = false;
      fireEvent.click(screen.getByText('errorBoundary.retry'));

      rerender(
        <ErrorBoundary variant="canvas">
          <ConditionalChild />
        </ErrorBoundary>,
      );

      expect(screen.getByText('Canvas recovered')).toBeInTheDocument();
    });
  });

  describe('componentDidCatch', () => {
    it('should log the error to console.error', () => {
      render(
        <ErrorBoundary>
          <ThrowingChild shouldThrow={true} />
        </ErrorBoundary>,
      );

      // console.error is mocked as vi.fn()
      expect(console.error).toHaveBeenCalled();
    });
  });
});
