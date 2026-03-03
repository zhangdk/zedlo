import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { SpaceCanvas } from './SpaceCanvas';
import { SceneSetup } from './SceneSetup';
import { FlowGraph3D } from './FlowGraph3D';
import { ErrorBoundary } from './ErrorBoundary';
import { LazyViewer3D } from './LazyViewer3D';
import { useFlowStore, useFlowStoreApi } from '../store';
import { loadGraph } from '../services/persistenceService';
import { usePostMessage } from '../hooks/usePostMessage';
import './viewer.css';

/** 检测是否为触屏设备（移动端/平板） */
function isTouchDevice(): boolean {
  return navigator.maxTouchPoints > 0;
}

/**
 * 移动端降级占位：静态提示 + "在新标签中查看" 链接 + 手动开启 3D 按钮
 */
function MobileFallback({ onForce3D }: { onForce3D: () => void }) {
  const { t } = useTranslation();
  const viewUrl = window.location.href;

  return (
    <div className="viewer-placeholder">
      <div className="viewer-placeholder__icon">&#127912;</div>
      <span className="viewer-placeholder__text">{t('embed.mobileHint')}</span>
      <a
        className="viewer-placeholder__btn"
        href={viewUrl}
        target="_blank"
        rel="noopener noreferrer"
      >
        {t('embed.openInNewTab')}
      </a>
      <button
        className="viewer-placeholder__btn viewer-placeholder__btn--ghost"
        onClick={onForce3D}
      >
        {t('embed.force3D')}
      </button>
    </div>
  );
}

/**
 * 只读查看模式页面。
 * 仅展示 3D 视口 + 相机控制 + 悬停高亮，无编辑 UI。
 * 通过 URL 参数 ?mode=view&graph=<id> 进入。
 *
 * 渲染策略：
 * - 移动端嵌入 → 降级为静态占位 + 新标签链接
 * - 桌面端嵌入 → 两阶段渲染（点击后加载 Three.js）
 * - 直接访问   → 立即渲染 3D
 */
type SizeClass = 'normal' | 'compact' | 'tiny';

export function ViewerPage() {
  const { t } = useTranslation();
  const currentGraphId = useFlowStore((s) => s.currentGraphId);
  const addToast = useFlowStore((s) => s.addToast);
  const storeApi = useFlowStoreApi();
  const loaded = useRef(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const isEmbedded = useMemo(() => window.parent !== window, []);
  const isMobile = useMemo(() => isTouchDevice(), []);
  const [force3D, setForce3D] = useState(false);
  const [sizeClass, setSizeClass] = useState<SizeClass>('normal');

  // ResizeObserver 感知容器实际尺寸
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      const { width } = entries[0].contentRect;
      if (width <= 480) setSizeClass('tiny');
      else if (width <= 768) setSizeClass('compact');
      else setSizeClass('normal');
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // 启用 postMessage 通信（iframe 嵌入场景）
  usePostMessage();

  useEffect(() => {
    if (currentGraphId && !loaded.current) {
      loaded.current = true;
      loadGraph(storeApi, currentGraphId).catch((err: unknown) => {
        console.error('加载图数据失败:', err);
        addToast('error', t('toast.loadGraphFailed'));
      });
    }
  }, [currentGraphId, addToast, t, storeApi]);

  const sizeClassName =
    sizeClass === 'tiny'
      ? 'viewer-page viewer-page--tiny'
      : sizeClass === 'compact'
        ? 'viewer-page viewer-page--compact'
        : 'viewer-page';

  const isCompact = sizeClass !== 'normal';

  // 移动端嵌入 → 降级（除非用户手动强制 3D）
  if (isEmbedded && isMobile && !force3D) {
    return (
      <div className={sizeClassName} ref={containerRef}>
        <MobileFallback onForce3D={() => setForce3D(true)} />
      </div>
    );
  }

  return (
    <div className={sizeClassName} ref={containerRef}>
      {isEmbedded && !force3D ? (
        <ErrorBoundary variant="canvas">
          <LazyViewer3D />
        </ErrorBoundary>
      ) : (
        <>
          <ErrorBoundary variant="canvas">
            <SpaceCanvas embedded={isEmbedded} compact={isCompact}>
              <SceneSetup />
              <FlowGraph3D />
            </SpaceCanvas>
          </ErrorBoundary>
          {isCompact && (
            <div className="viewer-fab-group">
              <button
                className="viewer-fab"
                title={t('embed.zoomIn')}
                onClick={() => {
                  const canvas = document.querySelector('canvas');
                  if (canvas) canvas.dispatchEvent(new WheelEvent('wheel', { deltaY: -100 }));
                }}
              >
                +
              </button>
              <button
                className="viewer-fab"
                title={t('embed.zoomOut')}
                onClick={() => {
                  const canvas = document.querySelector('canvas');
                  if (canvas) canvas.dispatchEvent(new WheelEvent('wheel', { deltaY: 100 }));
                }}
              >
                −
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
