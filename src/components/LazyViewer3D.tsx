/**
 * 3D 场景的懒加载封装，用于两阶段渲染。
 *
 * 通过 React.lazy + dynamic import 延迟加载 Three.js 相关模块，
 * 避免嵌入模式下一次性加载 ~200KB 的 3D 引擎代码。
 */
import { lazy, Suspense, useState, useCallback } from 'react';
import { useTranslation } from 'react-i18next';

const SpaceCanvas = lazy(() =>
  import('./SpaceCanvas').then((m) => ({ default: m.SpaceCanvas })),
);
const SceneSetup = lazy(() =>
  import('./SceneSetup').then((m) => ({ default: m.SceneSetup })),
);
const FlowGraph3D = lazy(() =>
  import('./FlowGraph3D').then((m) => ({ default: m.FlowGraph3D })),
);

/** 加载中过渡画面 */
function LoadingOverlay() {
  const { t } = useTranslation();
  return (
    <div className="viewer-placeholder">
      <div className="viewer-placeholder__spinner" />
      <span className="viewer-placeholder__text">{t('app.loading')}</span>
    </div>
  );
}

/** 加载失败回退画面 */
function ErrorFallback({ onRetry }: { onRetry: () => void }) {
  const { t } = useTranslation();
  return (
    <div className="viewer-placeholder">
      <p className="viewer-placeholder__text">{t('errorBoundary.canvasMessage')}</p>
      <button className="viewer-placeholder__btn" onClick={onRetry}>
        {t('errorBoundary.retry')}
      </button>
    </div>
  );
}

/**
 * 两阶段渲染组件：
 *
 * 阶段 1（预览态）：静态占位 + "点击查看 3D" 按钮
 * 阶段 2（交互态）：dynamic import 后渲染完整 3D 场景
 */
export function LazyViewer3D() {
  const { t } = useTranslation();
  const [activated, setActivated] = useState(false);
  const [hasError, setHasError] = useState(false);

  const handleActivate = useCallback(() => {
    setActivated(true);
    setHasError(false);
  }, []);

  // 阶段 1：预览态占位符
  if (!activated) {
    return (
      <div className="viewer-placeholder" onClick={handleActivate}>
        <div className="viewer-placeholder__icon">&#9655;</div>
        <span className="viewer-placeholder__text">{t('embed.clickToView')}</span>
      </div>
    );
  }

  // 加载失败回退
  if (hasError) {
    return <ErrorFallback onRetry={handleActivate} />;
  }

  // 阶段 2：动态加载 3D 场景
  return (
    <Suspense fallback={<LoadingOverlay />}>
      <SpaceCanvas embedded>
        <SceneSetup />
        <FlowGraph3D />
      </SpaceCanvas>
    </Suspense>
  );
}
