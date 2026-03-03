import { useRef, useCallback, useMemo, memo } from 'react';
import { useThree } from '@react-three/fiber';
import * as THREE from 'three';
import type { FlowNode as FlowNodeType, Vec3, ShapeNodeProps } from '../types';
import { resolveNodeStyle } from '../types';
import { resolveShapeComponent } from '../shapes';
import { NodeLabel } from './NodeLabel';
import {
  isHorizontalIntersectionValid,
  isVerticalIntersectionValid,
  clampFrameMovement,
} from '../utils/dragConstraints';
import { PortHandles } from './PortHandles';
import type { PortHandleData } from './PortHandles';
import { ResizeHandles, BBOX_PADDING, MIN_DIM } from './ResizeHandles';
import type { HandleData, FaceHandleData, CornerHandleData } from './ResizeHandles';

// ─── 选择线框包围盒 ──────────────────────────────────────────
const SEL_BOX_PADDING = 0.08;
const SEL_BOX_COLOR = '#4a90d9';
const SEL_BOX_OPACITY = 0.5;

function SelectionWireframe({ w, h, d }: { w: number; h: number; d: number }) {
  const hw = w / 2 + SEL_BOX_PADDING;
  const hh = h / 2 + SEL_BOX_PADDING;
  const hd = d / 2 + SEL_BOX_PADDING;

  const positions = useMemo(() => {
    const c = [
      [-hw, -hh, -hd],
      [hw, -hh, -hd],
      [hw, hh, -hd],
      [-hw, hh, -hd],
      [-hw, -hh, hd],
      [hw, -hh, hd],
      [hw, hh, hd],
      [-hw, hh, hd],
    ];
    const edges = [
      [0, 1],
      [1, 2],
      [2, 3],
      [3, 0],
      [4, 5],
      [5, 6],
      [6, 7],
      [7, 4],
      [0, 4],
      [1, 5],
      [2, 6],
      [3, 7],
    ];
    const arr = new Float32Array(edges.length * 6);
    let off = 0;
    for (const [a, b] of edges) {
      arr[off++] = c[a][0];
      arr[off++] = c[a][1];
      arr[off++] = c[a][2];
      arr[off++] = c[b][0];
      arr[off++] = c[b][1];
      arr[off++] = c[b][2];
    }
    return arr;
  }, [hw, hh, hd]);

  return (
    <lineSegments>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <lineBasicMaterial
        color={SEL_BOX_COLOR}
        transparent
        opacity={SEL_BOX_OPACITY}
        depthTest={false}
      />
    </lineSegments>
  );
}

interface FlowNodeProps {
  node: FlowNodeType;
  position: Vec3;
  isHovered: boolean;
  isSelected: boolean;
  isResizable?: boolean;
  isPendingEdgeSource?: boolean;
  isDraggable?: boolean;
  is2D?: boolean;
  isEditingLabel?: boolean;
  onPointerOver: () => void;
  onPointerOut: () => void;
  onClick: (shiftKey: boolean) => void;
  onDoubleClick?: () => void;
  onLabelCommit?: (newText: string) => void;
  onLabelCancel?: () => void;
  onContextMenu?: (screenX: number, screenY: number) => void;
  showPorts?: boolean;
  onPortDragStart?: (portDir: Vec3) => void;
  onDragStart?: () => void;
  onDrag?: (newPosition: Vec3) => void;
  onDragEnd?: () => void;
  onResizeStart?: () => void;
  onResizeDims?: (dims: { width?: number; height?: number; depth?: number }) => void;
  onResizeEnd?: () => void;
}

/* eslint-disable react-hooks/static-components -- Registry 返回稳定引用，非渲染时创建 */
function ShapeDelegate({ shape, ...rest }: { shape: string } & ShapeNodeProps) {
  const C = resolveShapeComponent(shape);
  return <C {...rest} />;
}
/* eslint-enable react-hooks/static-components */

// ─── Resize 辅助 ─────────────────────────────────────────────

function axisVec(axis: 'x' | 'y' | 'z'): THREE.Vector3 {
  switch (axis) {
    case 'x':
      return new THREE.Vector3(1, 0, 0);
    case 'y':
      return new THREE.Vector3(0, 1, 0);
    case 'z':
      return new THREE.Vector3(0, 0, 1);
  }
}

function FlowNode3DImpl({
  node,
  position,
  isHovered,
  isSelected,
  isResizable = false,
  isPendingEdgeSource = false,
  isDraggable = false,
  is2D = false,
  isEditingLabel = false,
  onPointerOver,
  onPointerOut,
  onClick,
  onDoubleClick,
  onLabelCommit,
  onLabelCancel,
  onContextMenu,
  showPorts = false,
  onPortDragStart,
  onDragStart,
  onDrag,
  onDragEnd,
  onResizeStart,
  onResizeDims,
  onResizeEnd,
}: FlowNodeProps) {
  const style = resolveNodeStyle(node);
  const { camera, gl } = useThree();
  const isDragging = useRef(false);

  // ─── Face resize 启动 ──────────────────────────────────────
  const startFaceResize = useCallback(
    (nativeEvent: PointerEvent, data: FaceHandleData) => {
      isDragging.current = true;
      onResizeStart?.();

      const { axis, sign } = data;
      const startDim =
        axis === 'x' ? (node.width ?? 1) : axis === 'y' ? (node.height ?? 1) : (node.depth ?? 1);
      const axisDir = axisVec(axis);
      const handleWorldPos = new THREE.Vector3(position.x, position.y, position.z);
      handleWorldPos.addScaledVector(axisDir, (startDim / 2 + BBOX_PADDING) * sign);

      const cameraDir = new THREE.Vector3();
      camera.getWorldDirection(cameraDir);
      const dragPlane = new THREE.Plane().setFromNormalAndCoplanarPoint(cameraDir, handleWorldPos);

      const raycaster = new THREE.Raycaster();
      const mouse = new THREE.Vector2();
      const intersection = new THREE.Vector3();
      const domElement = gl.domElement;
      const dimKey = axis === 'x' ? 'width' : axis === 'y' ? 'height' : 'depth';

      // 用实际鼠标位置初始化起始交点
      const rect = domElement.getBoundingClientRect();
      const startIntersection = new THREE.Vector3();
      const initMouse = new THREE.Vector2(
        ((nativeEvent.clientX - rect.left) / rect.width) * 2 - 1,
        -((nativeEvent.clientY - rect.top) / rect.height) * 2 + 1,
      );
      raycaster.setFromCamera(initMouse, camera);
      raycaster.ray.intersectPlane(dragPlane, startIntersection);

      const onMove = (moveEvent: PointerEvent) => {
        if (!isDragging.current) return;
        const moveRect = domElement.getBoundingClientRect();
        mouse.set(
          ((moveEvent.clientX - moveRect.left) / moveRect.width) * 2 - 1,
          -((moveEvent.clientY - moveRect.top) / moveRect.height) * 2 + 1,
        );
        raycaster.setFromCamera(mouse, camera);
        if (raycaster.ray.intersectPlane(dragPlane, intersection)) {
          const delta = intersection.clone().sub(startIntersection);
          const axisDelta = delta.dot(axisDir) * sign;
          const newDim = Math.max(MIN_DIM, startDim + axisDelta * 2);
          onResizeDims?.({ [dimKey]: newDim });
        }
      };

      const onUp = () => {
        isDragging.current = false;
        document.body.style.cursor = '';
        domElement.removeEventListener('pointermove', onMove);
        domElement.removeEventListener('pointerup', onUp);
        onResizeEnd?.();
      };

      domElement.addEventListener('pointermove', onMove);
      domElement.addEventListener('pointerup', onUp);
    },
    [node, position, camera, gl.domElement, onResizeStart, onResizeDims, onResizeEnd],
  );

  // ─── Corner resize 启动 ────────────────────────────────────
  const startCornerResize = useCallback(
    (nativeEvent: PointerEvent, data: CornerHandleData) => {
      isDragging.current = true;
      onResizeStart?.();

      const { sx, sy, sz } = data;
      const startW = node.width ?? 1;
      const startH = node.height ?? 1;
      const startD = node.depth ?? 1;

      const cornerWorldPos = new THREE.Vector3(
        position.x + (startW / 2 + BBOX_PADDING) * sx,
        position.y + (startH / 2 + BBOX_PADDING) * sy,
        position.z + (startD / 2 + BBOX_PADDING) * sz,
      );

      const cameraDir = new THREE.Vector3();
      camera.getWorldDirection(cameraDir);
      const dragPlane = new THREE.Plane().setFromNormalAndCoplanarPoint(cameraDir, cornerWorldPos);

      const raycaster = new THREE.Raycaster();
      const mouse = new THREE.Vector2();
      const intersection = new THREE.Vector3();
      const domElement = gl.domElement;

      // 用实际鼠标位置初始化起始交点
      const rect = domElement.getBoundingClientRect();
      const startIntersection = new THREE.Vector3();
      const initMouse = new THREE.Vector2(
        ((nativeEvent.clientX - rect.left) / rect.width) * 2 - 1,
        -((nativeEvent.clientY - rect.top) / rect.height) * 2 + 1,
      );
      raycaster.setFromCamera(initMouse, camera);
      raycaster.ray.intersectPlane(dragPlane, startIntersection);

      // 对角方向（从中心到角点），用于等比缩放投影
      const diagDir = new THREE.Vector3(sx, sy, sz).normalize();

      const onMove = (moveEvent: PointerEvent) => {
        if (!isDragging.current) return;
        const moveRect = domElement.getBoundingClientRect();
        mouse.set(
          ((moveEvent.clientX - moveRect.left) / moveRect.width) * 2 - 1,
          -((moveEvent.clientY - moveRect.top) / moveRect.height) * 2 + 1,
        );
        raycaster.setFromCamera(mouse, camera);
        if (raycaster.ray.intersectPlane(dragPlane, intersection)) {
          const delta = intersection.clone().sub(startIntersection);

          if (moveEvent.shiftKey) {
            // Shift: 等比缩放 — 投影到对角线方向
            const diagDelta = delta.dot(diagDir);
            const newW = Math.max(MIN_DIM, startW + diagDelta * 2);
            const ratio = newW / startW;
            onResizeDims?.({
              width: newW,
              height: Math.max(MIN_DIM, startH * ratio),
              depth: Math.max(MIN_DIM, startD * ratio),
            });
          } else {
            // 独立三轴缩放
            const dx = delta.x * sx;
            const dy = delta.y * sy;
            const dz = delta.z * sz;
            onResizeDims?.({
              width: Math.max(MIN_DIM, startW + dx * 2),
              height: Math.max(MIN_DIM, startH + dy * 2),
              depth: Math.max(MIN_DIM, startD + dz * 2),
            });
          }
        }
      };

      const onUp = () => {
        isDragging.current = false;
        document.body.style.cursor = '';
        domElement.removeEventListener('pointermove', onMove);
        domElement.removeEventListener('pointerup', onUp);
        onResizeEnd?.();
      };

      domElement.addEventListener('pointermove', onMove);
      domElement.addEventListener('pointerup', onUp);
    },
    [node, position, camera, gl.domElement, onResizeStart, onResizeDims, onResizeEnd],
  );

  // ─── 统一 onPointerDown：根据 userData 区分 port / resize / drag ──
  const handlePointerDown = useCallback(
    (
      e: THREE.Event & {
        stopPropagation: () => void;
        nativeEvent: PointerEvent;
        object: THREE.Object3D;
      },
    ) => {
      e.stopPropagation();

      // 检查是否点击了 port 手柄 — 优先级最高，不依赖 isDraggable
      const pud = e.object.userData as PortHandleData | Record<string, unknown>;
      if (pud && 'isPort' in pud && pud.isPort) {
        const portData = pud as PortHandleData;
        onPortDragStart?.(portData.portDir);
        return;
      }

      if (!isDraggable) return;

      // 检查是否点击了 resize 手柄
      const ud = e.object.userData as HandleData | Record<string, unknown>;
      if (isResizable && ud && 'resizeHandle' in ud && ud.resizeHandle) {
        const handleData = ud as HandleData;
        if (handleData.type === 'face') {
          startFaceResize(e.nativeEvent, handleData as FaceHandleData);
        } else {
          startCornerResize(e.nativeEvent, handleData as CornerHandleData);
        }
        return;
      }

      // ─── 普通 drag 模式 ──────────────────────────────────
      isDragging.current = true;
      onDragStart?.();

      // 水平拖拽平面（普通 XZ 拖拽）
      const horizontalPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -position.y);

      // 垂直拖拽平面（Shift+拖拽跨层）：面向相机的垂直平面
      const nodeWorldPos = new THREE.Vector3(position.x, position.y, position.z);
      const camDir = new THREE.Vector3();
      camera.getWorldDirection(camDir);
      camDir.y = 0;
      if (camDir.lengthSq() < 0.001) camDir.set(1, 0, 0);
      camDir.normalize();
      const verticalPlane = new THREE.Plane().setFromNormalAndCoplanarPoint(camDir, nodeWorldPos);

      // 跟踪当前位置，Shift/非 Shift 切换时保持连续性
      let curX = position.x;
      let curY = position.y;
      let curZ = position.z;

      const raycaster = new THREE.Raycaster();
      const mouse = new THREE.Vector2();
      const intersection = new THREE.Vector3();
      const domElement = gl.domElement;

      const onMove = (moveEvent: PointerEvent) => {
        if (!isDragging.current) return;
        const rect = domElement.getBoundingClientRect();
        mouse.set(
          ((moveEvent.clientX - rect.left) / rect.width) * 2 - 1,
          -((moveEvent.clientY - rect.top) / rect.height) * 2 + 1,
        );
        raycaster.setFromCamera(mouse, camera);

        if (moveEvent.shiftKey && !is2D) {
          // Shift+拖拽：垂直移动（跨层），保持 XZ 不变（仅 3D 模式）
          if (raycaster.ray.intersectPlane(verticalPlane, intersection)) {
            if (!isVerticalIntersectionValid(intersection.y, curY)) return;
            curY = intersection.y;
            onDrag?.({ x: curX, y: curY, z: curZ });
          }
        } else {
          // 普通拖拽：水平移动，保持 Y 不变
          horizontalPlane.set(new THREE.Vector3(0, 1, 0), -curY);
          if (raycaster.ray.intersectPlane(horizontalPlane, intersection)) {
            if (!isHorizontalIntersectionValid(intersection.x, intersection.z, curX, curZ)) return;
            const clamped = clampFrameMovement(
              { x: curX, y: curY, z: curZ },
              { x: intersection.x, y: curY, z: intersection.z },
            );
            curX = clamped.x;
            curZ = clamped.z;
            onDrag?.({ x: curX, y: curY, z: curZ });
          }
        }
      };

      const onUp = () => {
        isDragging.current = false;
        domElement.removeEventListener('pointermove', onMove);
        domElement.removeEventListener('pointerup', onUp);
        onDragEnd?.();
      };

      domElement.addEventListener('pointermove', onMove);
      domElement.addEventListener('pointerup', onUp);
    },
    [
      isDraggable,
      isResizable,
      is2D,
      position,
      camera,
      gl.domElement,
      onPortDragStart,
      onDragStart,
      onDrag,
      onDragEnd,
      startFaceResize,
      startCornerResize,
    ],
  );

  // Emissive override for pending edge source indicator
  const effectiveEmissive = isPendingEdgeSource ? '#60a5fa' : style.emissive;
  const effectiveEmissiveIntensity = isPendingEdgeSource ? 0.6 : style.emissiveIntensity;

  return (
    <group
      position={[position.x, position.y, position.z]}
      onPointerOver={(e) => {
        e.stopPropagation();
        onPointerOver();
      }}
      onPointerOut={(e) => {
        e.stopPropagation();
        onPointerOut();
      }}
      onClick={(e) => {
        e.stopPropagation();
        // Don't fire click if we just finished dragging
        if (!isDragging.current) {
          onClick(e.nativeEvent.shiftKey);
        }
      }}
      onDoubleClick={(e) => {
        e.stopPropagation();
        if (!isDragging.current) onDoubleClick?.();
      }}
      onContextMenu={(e) => {
        e.stopPropagation();
        e.nativeEvent.preventDefault();
        onContextMenu?.(e.nativeEvent.clientX, e.nativeEvent.clientY);
      }}
      onPointerDown={handlePointerDown}
    >
      <ShapeDelegate
        shape={node.shape}
        color={node.color}
        emissive={effectiveEmissive}
        emissiveIntensity={effectiveEmissiveIntensity}
        width={node.width ?? 1}
        height={node.height ?? 1}
        depth={node.depth ?? 1}
        isHovered={isHovered}
        isSelected={isSelected}
        is2D={is2D}
      />
      <NodeLabel
        text={node.label}
        textStyle={node.textStyle}
        isEditing={isEditingLabel}
        onCommit={onLabelCommit}
        onCancel={onLabelCancel}
      />
      {isSelected && (
        <SelectionWireframe
          w={node.width ?? 1}
          h={is2D ? 0.01 : (node.height ?? 1)}
          d={node.depth ?? 1}
        />
      )}
      {/* Resize 手柄作为子节点渲染 — 统一 onPointerDown 通过 userData 区分 */}
      {isResizable && isSelected && <ResizeHandles node={node} is2D={is2D} />}
      {/* Port 手柄 — hover 时显示，拖拽创建边 */}
      {showPorts && <PortHandles node={node} is2D={is2D} onPortDragStart={onPortDragStart} />}
    </group>
  );
}

/** React.memo: 仅在节点数据或交互状态变化时重渲染 */
export const FlowNode3D = memo(
  FlowNode3DImpl,
  (prev, next) =>
    prev.node === next.node &&
    prev.position === next.position &&
    prev.isHovered === next.isHovered &&
    prev.isSelected === next.isSelected &&
    prev.isResizable === next.isResizable &&
    prev.isPendingEdgeSource === next.isPendingEdgeSource &&
    prev.isDraggable === next.isDraggable &&
    prev.is2D === next.is2D &&
    prev.isEditingLabel === next.isEditingLabel &&
    prev.showPorts === next.showPorts,
);
