import { useEffect, useMemo, useRef } from 'react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import * as THREE from 'three';
import { useFlowStore, useFlowStoreApi } from '../../store';
import { AddNodeCommand } from '../../commands';
import { MenuBar } from './MenuBar';
import { ShapePanel } from './ShapePanel';
import { StatusBar } from './StatusBar';
import { OnboardingOverlay } from './OnboardingOverlay';
import { ContextMenu } from './ContextMenu';
import type { FlowNode } from '../../types';
import './editor.css';

interface EditorLayoutProps {
  toolbar: ReactNode;
  panel: ReactNode;
  children: ReactNode; // 3D viewport
  onSave?: () => void;
}

export function EditorLayout({ toolbar, panel, children, onSave }: EditorLayoutProps) {
  const { t } = useTranslation();
  const isShapePanelOpen = useFlowStore((s) => s.isShapePanelOpen);
  const isPanelOpen = useFlowStore((s) => s.isPanelOpen);
  const toggleShapePanel = useFlowStore((s) => s.toggleShapePanel);
  const togglePanel = useFlowStore((s) => s.togglePanel);
  const nodes = useFlowStore((s) => s.nodes);
  const edges = useFlowStore((s) => s.edges);
  const layers = useFlowStore((s) => s.layers);
  const pendingPlaceShape = useFlowStore((s) => s.pendingPlaceShape);
  const hasCompletedOnboarding = useFlowStore((s) => s.hasCompletedOnboarding);
  const storeApi = useFlowStoreApi();
  const viewportRef = useRef<HTMLElement>(null);
  // 保存 t 的最新引用，供原生事件回调使用
  const tRef = useRef(t);
  tRef.current = t;

  const className = [
    'editor-layout',
    !isShapePanelOpen && 'editor-layout--shapes-collapsed',
    !isPanelOpen && 'editor-layout--panel-collapsed',
  ]
    .filter(Boolean)
    .join(' ');

  const viewportLabel = useMemo(
    () =>
      `3D ${t('statusbar.layers')}: ${layers.length}, ${t('statusbar.nodes')}: ${nodes.length}, ${t('statusbar.edges')}: ${edges.length}`,
    [t, layers.length, nodes.length, edges.length],
  );

  // 使用原生 DOM 事件监听器处理拖放，绕过 React 事件委托。
  // R3F Canvas 创建的 <canvas> 元素可能导致 React 合成 dragover/drop 事件无法
  // 正确冒泡到父 <main> 元素。原生监听器直接附加到 <main>，更可靠。
  // 通过 storeApi.getState() 读取最新状态，避免闭包过期。
  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport) return;

    const handleDragEnter = (e: DragEvent) => {
      e.preventDefault();
      viewport.classList.add('viewport--drag-over');
    };

    const handleDragOver = (e: DragEvent) => {
      e.preventDefault();
      if (e.dataTransfer) {
        e.dataTransfer.dropEffect = 'copy';
      }
    };

    const handleDragLeave = (e: DragEvent) => {
      // 只在真正离开 viewport 时移除高亮（忽略子元素之间的进出）
      if (e.relatedTarget && viewport.contains(e.relatedTarget as Node)) return;
      viewport.classList.remove('viewport--drag-over');
    };

    const handleDrop = (e: DragEvent) => {
      e.preventDefault();
      viewport.classList.remove('viewport--drag-over');

      const shapeType = e.dataTransfer?.getData('text/plain');
      if (!shapeType) return;

      const state = storeApi.getState();
      const {
        cameraRef,
        layers: currentLayers,
        getEffectiveLayerPositions,
        execute,
        selectNode,
        clearSelection,
        addToast,
      } = state;

      // Need a camera to raycast
      if (!cameraRef) return;

      // Calculate normalized device coordinates from the drop event
      const rect = viewport.getBoundingClientRect();
      const ndcX = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      const ndcY = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      const raycaster = new THREE.Raycaster();
      raycaster.setFromCamera(new THREE.Vector2(ndcX, ndcY), cameraRef as THREE.Camera);

      // Raycast against each layer's Y-plane, pick the closest intersection
      const layerPositions = getEffectiveLayerPositions();
      let bestLayerId = currentLayers.length > 0 ? currentLayers[0].id : '';
      let bestDist = Infinity;
      const bestIntersection = new THREE.Vector3();

      for (const layer of currentLayers) {
        const pos = layerPositions.get(layer.id);
        if (!pos) continue;
        const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -pos.y);
        const pt = new THREE.Vector3();
        if (raycaster.ray.intersectPlane(plane, pt)) {
          const dist = pt.distanceTo(raycaster.ray.origin);
          if (dist < bestDist) {
            bestDist = dist;
            bestLayerId = layer.id;
            bestIntersection.copy(pt);
          }
        }
      }

      // Fallback: if no layers or no intersection, raycast onto Y=0
      if (bestDist === Infinity) {
        const fallbackPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
        if (!raycaster.ray.intersectPlane(fallbackPlane, bestIntersection)) return;
      }

      const targetLayerY = layerPositions.get(bestLayerId)?.y ?? 0;
      // 底部对齐：节点底面坐在层面上（层面在 layerY - 0.5）
      const nodeHeight = 1;
      const bottomAlignedY = targetLayerY - 0.5 + nodeHeight / 2;
      // XZ 吸附到网格
      const snap = state.snapToGrid ? state.gridStep : 1;
      const snappedX = Math.round(bestIntersection.x / snap) * snap;
      const snappedZ = Math.round(bestIntersection.z / snap) * snap;

      const nodeId = `node-${Date.now()}`;
      const newNode: FlowNode = {
        id: nodeId,
        label: tRef.current('editor.newNode'),
        layerId: bestLayerId,
        shape: shapeType,
        color: '#4a90d9',
      };

      const position = { x: snappedX, y: bottomAlignedY, z: snappedZ };

      execute(new AddNodeCommand(storeApi, newNode, position));

      // 放置后自动选中新节点（高亮 + 右侧面板显示属性）
      clearSelection();
      selectNode(nodeId, false);

      // Toast 提示放置成功
      addToast('success', tRef.current('editor.nodeDropped'));
    };

    viewport.addEventListener('dragenter', handleDragEnter);
    viewport.addEventListener('dragover', handleDragOver);
    viewport.addEventListener('dragleave', handleDragLeave);
    viewport.addEventListener('drop', handleDrop);

    return () => {
      viewport.removeEventListener('dragenter', handleDragEnter);
      viewport.removeEventListener('dragover', handleDragOver);
      viewport.removeEventListener('dragleave', handleDragLeave);
      viewport.removeEventListener('drop', handleDrop);
    };
  }, [storeApi]);

  return (
    <div className={className}>
      <MenuBar onSave={onSave} />
      <nav className="toolbar" role="toolbar" aria-label="Tools">
        {toolbar}
        <div className="toolbar__spacer" />
        <button
          className={`toolbar__button${isShapePanelOpen ? ' toolbar__button--active' : ''}`}
          onClick={toggleShapePanel}
          aria-label={t('toolbar.toggleShapes')}
          aria-pressed={isShapePanelOpen}
        >
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
            <rect
              x="1.5"
              y="2.5"
              width="13"
              height="11"
              rx="1"
              stroke="currentColor"
              strokeWidth="1.2"
            />
            <rect x="1.5" y="2.5" width="4" height="11" rx="1" fill="currentColor" opacity="0.4" />
          </svg>
          <span className="toolbar__tooltip">{t('toolbar.toggleShapes')}</span>
        </button>
        <button
          className={`toolbar__button${isPanelOpen ? ' toolbar__button--active' : ''}`}
          onClick={togglePanel}
          aria-label={t('toolbar.togglePanel')}
          aria-pressed={isPanelOpen}
        >
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
            <rect
              x="1.5"
              y="2.5"
              width="13"
              height="11"
              rx="1"
              stroke="currentColor"
              strokeWidth="1.2"
            />
            <rect x="9.5" y="2.5" width="5" height="11" rx="1" fill="currentColor" opacity="0.4" />
          </svg>
          <span className="toolbar__tooltip">{t('toolbar.togglePanel')}</span>
        </button>
      </nav>
      {isShapePanelOpen && <ShapePanel />}
      <main
        className={`viewport${pendingPlaceShape ? ' viewport--placing' : ''}`}
        ref={viewportRef}
        aria-label={viewportLabel}
      >
        {children}
      </main>
      {isPanelOpen && (
        <aside className="panel" role="region" aria-label="Properties">
          {panel}
        </aside>
      )}
      <StatusBar />
      {!hasCompletedOnboarding && <OnboardingOverlay />}
      <ContextMenu />
    </div>
  );
}
