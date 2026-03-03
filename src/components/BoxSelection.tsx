import { useEffect, useRef, useState } from 'react';
import { useFlowStoreApi } from '../store';
import { worldToScreen, normalizeRect, isPointInRect } from '../utils/projectionUtils';

interface SelectionRect {
  startX: number;
  startY: number;
  currentX: number;
  currentY: number;
}

/**
 * 框选组件。
 *
 * 与节点拖拽/层拖拽/Resize 通过 isDragging 互斥：
 * - pointerdown：只记录起点，不设置 isDragging（因为此时不知道用户意图）
 * - pointermove：每帧检查 isDragging。如果其他交互（节点/层/Resize 拖拽）已经
 *   占有了 isDragging，立即放弃框选。只有在无冲突且移动超过阈值后才"提交"框选
 *   并设置 isDragging。
 * - pointerup：根据是否已提交决定行为。
 *
 * 这种"延迟提交"设计避免了与 R3F 事件系统的时序竞争——无论 R3F 的 onPointerDown
 * 在 BoxSelection 之前还是之后触发，pointermove 时刻的 isDragging 状态总是可靠的。
 */
export function BoxSelection() {
  const [rect, setRect] = useState<SelectionRect | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  /** 是否正在跟踪（pointerdown 后、pointerup 前）*/
  const isTrackingRef = useRef(false);
  /** 是否已提交为框选（超过阈值、拥有 isDragging）*/
  const isCommittedRef = useRef(false);
  const startPointRef = useRef({ x: 0, y: 0 });
  const storeApi = useFlowStoreApi();

  useEffect(() => {
    const overlay = containerRef.current;
    if (!overlay) return;

    // Find the R3F canvas element (sibling in viewport)
    const canvas = overlay.parentElement?.querySelector('canvas');
    if (!canvas) return;

    const handlePointerDown = (e: PointerEvent) => {
      const state = storeApi.getState();

      // Only handle in select mode, left button
      if (state.activeTool !== 'select') return;
      if (e.button !== 0) return;

      // If something is already dragging, skip entirely
      if (state.isDragging) return;

      // Record start position — do NOT set isDragging yet.
      // We don't know if this click is on empty space (→ box select)
      // or on a node (→ node drag). The intent will be resolved in pointermove.
      const bounds = overlay.getBoundingClientRect();
      const x = e.clientX - bounds.left;
      const y = e.clientY - bounds.top;

      startPointRef.current = { x, y };
      isTrackingRef.current = true;
      isCommittedRef.current = false;
    };

    const handlePointerMove = (e: PointerEvent) => {
      if (!isTrackingRef.current) return;

      // ── Intent check: if another interaction claimed isDragging, yield ──
      // By pointermove, R3F has had at least one frame to process the original
      // pointerdown and set isDragging via node/layer/resize drag handlers.
      // If isDragging is true and we haven't committed, another interaction owns it.
      if (!isCommittedRef.current && storeApi.getState().isDragging) {
        isTrackingRef.current = false;
        setRect(null);
        return;
      }

      const bounds = overlay.getBoundingClientRect();
      const x = e.clientX - bounds.left;
      const y = e.clientY - bounds.top;

      // Only activate after minimum drag threshold (5px)
      const dx = x - startPointRef.current.x;
      const dy = y - startPointRef.current.y;
      if (Math.abs(dx) < 5 && Math.abs(dy) < 5) return;

      // ── Commit: we own this interaction now ──
      if (!isCommittedRef.current) {
        // Final check before committing
        if (storeApi.getState().isDragging) {
          isTrackingRef.current = false;
          setRect(null);
          return;
        }
        isCommittedRef.current = true;
        storeApi.getState().setDragging(true);
      }

      setRect({
        startX: startPointRef.current.x,
        startY: startPointRef.current.y,
        currentX: x,
        currentY: y,
      });
    };

    const handlePointerUp = (e: PointerEvent) => {
      if (!isTrackingRef.current) return;
      isTrackingRef.current = false;

      const state = storeApi.getState();

      if (isCommittedRef.current) {
        // ── Committed box select: perform selection ──
        isCommittedRef.current = false;
        state.setDragging(false);

        const bounds = overlay.getBoundingClientRect();
        const endX = e.clientX - bounds.left;
        const endY = e.clientY - bounds.top;

        const selectionRect = normalizeRect(startPointRef.current, { x: endX, y: endY });

        // If rect is too small after commit (edge case), just clear
        if (selectionRect.width < 5 && selectionRect.height < 5) {
          state.clearSelection();
          setRect(null);
          return;
        }

        const { cameraRef, nodes, getEffectiveNodePositions, clearSelection, selectNode } = state;
        if (!cameraRef) {
          setRect(null);
          return;
        }

        const positions = getEffectiveNodePositions();
        const canvasWidth = bounds.width;
        const canvasHeight = bounds.height;

        clearSelection();

        let foundFirst = false;
        for (const node of nodes) {
          const pos = positions.get(node.id);
          if (!pos) continue;

          const screenPos = worldToScreen(pos, cameraRef, canvasWidth, canvasHeight);
          if (isPointInRect(screenPos, selectionRect)) {
            selectNode(node.id, foundFirst);
            foundFirst = true;
          }
        }

        setRect(null);
      } else {
        // ── Not committed: this was a click (< 5px movement) ──
        // Only clear selection if no other interaction is active.
        // If a node drag took over, isDragging is still true → don't interfere.
        if (!state.isDragging) {
          state.clearSelection();
        }
        setRect(null);
      }
    };

    canvas.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);

    return () => {
      canvas.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
    };
    // All state is read via storeApi.getState() inside handlers — no reactive deps needed.
  }, [storeApi]);

  // 计算选框样式
  const boxStyle = rect
    ? {
        left: Math.min(rect.startX, rect.currentX),
        top: Math.min(rect.startY, rect.currentY),
        width: Math.abs(rect.currentX - rect.startX),
        height: Math.abs(rect.currentY - rect.startY),
      }
    : null;

  return (
    <div ref={containerRef} className="box-selection-overlay">
      {boxStyle && boxStyle.width > 2 && boxStyle.height > 2 && (
        <div className="box-selection" style={boxStyle} />
      )}
    </div>
  );
}
