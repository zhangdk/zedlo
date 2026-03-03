/**
 * 节点的 InstancedMesh 批量渲染。
 *
 * 将相同形状的节点合并为单个 InstancedMesh draw call，
 * 从 N 个 draw call 降低到 ~shape_types 个（通常 4-6 个）。
 *
 * 支持实例化的形状：box, sphere, cylinder, cone
 * 不支持的形状（diamond=双 mesh, rounded-box=自定义 geometry 等）回退到单独渲染。
 */
import { useMemo, useCallback, useRef, useState, memo } from 'react';
import { Instances, Instance } from '@react-three/drei';
import { useThree, useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { FlowNode, Vec3, LODLevel } from '../types';
import { getShape, getInstancedShapeNames } from '../shapes';
import {
  isHorizontalIntersectionValid,
  isVerticalIntersectionValid,
  clampFrameMovement,
} from '../utils/dragConstraints';

/** 返回当前支持 InstancedMesh 的形状集合（每次调用从 registry 动态获取） */
export function getInstancedShapes(): Set<string> {
  return getInstancedShapeNames();
}

interface InstancedNodesProps {
  nodes: FlowNode[];
  positions: Map<string, Vec3>;
  pendingEdgeSource: string | null;
  isDraggable: boolean;
  is2D?: boolean;
  lockedLayers: Record<string, boolean>;
  onPointerOver: (nodeId: string) => void;
  onPointerOut: () => void;
  onClick: (nodeId: string, shiftKey: boolean) => void;
  onDragStart: (nodeId: string) => void;
  onDrag: (nodeId: string, newPosition: Vec3) => void;
  onDragEnd: (nodeId: string) => void;
}

// ─── LOD 细节层次 ─────────────────────────────────────────────

/** LOD 切换阈值（相机到原点距离） */
const LOD_THRESHOLD = 30;
/** LOD 检测频率（每 N 帧检测一次） */
const LOD_CHECK_INTERVAL = 30;

/**
 * 基于相机距离自动切换 LOD 级别。
 * 每 LOD_CHECK_INTERVAL 帧检测一次，避免每帧计算。
 */
function useLODLevel(): LODLevel {
  const [level, setLevel] = useState<LODLevel>('high');
  const frameCount = useRef(0);

  useFrame(({ camera }) => {
    if (++frameCount.current % LOD_CHECK_INTERVAL !== 0) return;
    const dist = camera.position.length();
    const newLevel: LODLevel = dist > LOD_THRESHOLD ? 'low' : 'high';
    if (newLevel !== level) setLevel(newLevel);
  });

  return level;
}

// ─── 单形状实例组 ────────────────────────────────────────────

interface ShapeGroupProps {
  shape: string;
  lod: LODLevel;
  nodes: FlowNode[];
  positions: Map<string, Vec3>;
  pendingEdgeSource: string | null;
  isDraggable: boolean;
  is2D: boolean;
  lockedLayers: Record<string, boolean>;
  onPointerOver: (nodeId: string) => void;
  onPointerOut: () => void;
  onClick: (nodeId: string, shiftKey: boolean) => void;
  onPointerDown: (nodeId: string, pos: Vec3) => void;
}

function ShapeGroup({
  shape,
  lod,
  nodes,
  positions,
  pendingEdgeSource,
  isDraggable,
  is2D,
  lockedLayers,
  onPointerOver,
  onPointerOut,
  onClick,
  onPointerDown,
}: ShapeGroupProps) {
  const def = getShape(shape);
  const instanced = def?.instanced;
  const mat = instanced?.material ?? { roughness: 0.4, metalness: 0.3 };
  const Geometry = instanced?.geometry;

  return (
    <Instances key={`${shape}-${lod}`} limit={Math.max(nodes.length, 10)}>
      {Geometry ? <Geometry lod={lod} /> : <boxGeometry args={[1, 1, 1]} />}
      <meshStandardMaterial
        roughness={mat.roughness}
        metalness={mat.metalness}
        emissive="#000000"
        emissiveIntensity={0.1}
      />
      {nodes.map((node) => {
        const pos = positions.get(node.id);
        if (!pos) return null;

        const isPending = pendingEdgeSource === node.id;
        const w = node.width ?? 1;
        const h = node.height ?? 1;
        const d = node.depth ?? 1;
        const [sx, rawSy, sz] = instanced?.computeScale(w, h, d, 1) ?? [w, h, d];
        const sy = is2D ? 0.01 : rawSy;
        const draggable = isDraggable && !lockedLayers[node.layerId];

        return (
          <Instance
            key={node.id}
            position={[pos.x, pos.y, pos.z]}
            scale={[sx, sy, sz]}
            color={isPending ? '#60a5fa' : node.color}
            onPointerOver={(e: { stopPropagation: () => void }) => {
              e.stopPropagation();
              onPointerOver(node.id);
            }}
            onPointerOut={(e: { stopPropagation: () => void }) => {
              e.stopPropagation();
              onPointerOut();
            }}
            onClick={(e: { stopPropagation: () => void; nativeEvent: MouseEvent }) => {
              e.stopPropagation();
              onClick(node.id, e.nativeEvent.shiftKey);
            }}
            onPointerDown={(e: { stopPropagation: () => void }) => {
              if (draggable) {
                e.stopPropagation();
                onPointerDown(node.id, pos);
              }
            }}
          />
        );
      })}
    </Instances>
  );
}

// ─── 主组件 ──────────────────────────────────────────────────

function InstancedNodesImpl({
  nodes,
  positions,
  pendingEdgeSource,
  isDraggable,
  is2D = false,
  lockedLayers,
  onPointerOver,
  onPointerOut,
  onClick,
  onDragStart,
  onDrag,
  onDragEnd,
}: InstancedNodesProps) {
  const { camera, gl } = useThree();
  const isDraggingRef = useRef(false);

  // 按 shape 分组
  const groups = useMemo(() => {
    const instancedShapes = getInstancedShapes();
    const map = new Map<string, FlowNode[]>();
    for (const node of nodes) {
      const shape = node.shape || 'box';
      if (!instancedShapes.has(shape)) continue;
      let list = map.get(shape);
      if (!list) {
        list = [];
        map.set(shape, list);
      }
      list.push(node);
    }
    return map;
  }, [nodes]);

  // 拖拽处理：onPointerDown → DOM pointermove/pointerup
  // 支持 Shift+拖拽垂直移动（跨层）
  const handlePointerDown = useCallback(
    (nodeId: string, pos: Vec3) => {
      isDraggingRef.current = true;
      onDragStart(nodeId);

      // 水平拖拽平面
      const horizontalPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -pos.y);

      // 垂直拖拽平面（面向相机）
      const nodeWorldPos = new THREE.Vector3(pos.x, pos.y, pos.z);
      const camDir = new THREE.Vector3();
      camera.getWorldDirection(camDir);
      camDir.y = 0;
      if (camDir.lengthSq() < 0.001) camDir.set(1, 0, 0);
      camDir.normalize();
      const verticalPlane = new THREE.Plane().setFromNormalAndCoplanarPoint(camDir, nodeWorldPos);

      let curX = pos.x;
      let curY = pos.y;
      let curZ = pos.z;

      const raycaster = new THREE.Raycaster();
      const mouse = new THREE.Vector2();
      const intersection = new THREE.Vector3();
      const domElement = gl.domElement;

      const onMove = (moveEvent: PointerEvent) => {
        if (!isDraggingRef.current) return;
        const rect = domElement.getBoundingClientRect();
        mouse.set(
          ((moveEvent.clientX - rect.left) / rect.width) * 2 - 1,
          -((moveEvent.clientY - rect.top) / rect.height) * 2 + 1,
        );
        raycaster.setFromCamera(mouse, camera);

        if (moveEvent.shiftKey && !is2D) {
          // Shift+拖拽：垂直移动（跨层），保持 XZ 不变（2D 模式下禁用）
          if (raycaster.ray.intersectPlane(verticalPlane, intersection)) {
            if (!isVerticalIntersectionValid(intersection.y, curY)) return;
            curY = intersection.y;
            onDrag(nodeId, { x: curX, y: curY, z: curZ });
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
            onDrag(nodeId, { x: curX, y: curY, z: curZ });
          }
        }
      };

      const onUp = () => {
        isDraggingRef.current = false;
        domElement.removeEventListener('pointermove', onMove);
        domElement.removeEventListener('pointerup', onUp);
        onDragEnd(nodeId);
      };

      domElement.addEventListener('pointermove', onMove);
      domElement.addEventListener('pointerup', onUp);
    },
    [camera, gl.domElement, is2D, onDragStart, onDrag, onDragEnd],
  );

  // LOD：根据相机距离自动切换几何体精度
  const lod = useLODLevel();

  return (
    <>
      {Array.from(groups.entries()).map(([shape, shapeNodes]) => (
        <ShapeGroup
          key={`${shape}-${lod}`}
          shape={shape}
          lod={lod}
          nodes={shapeNodes}
          positions={positions}
          pendingEdgeSource={pendingEdgeSource}
          isDraggable={isDraggable}
          is2D={is2D}
          lockedLayers={lockedLayers}
          onPointerOver={onPointerOver}
          onPointerOut={onPointerOut}
          onClick={onClick}
          onPointerDown={handlePointerDown}
        />
      ))}
    </>
  );
}

/**
 * React.memo: 仅在节点列表、位置或交互状态变化时重渲染。
 * 跳过回调函数比较——回调每次渲染都是新引用，但不影响视觉输出。
 * 配合 FlowGraph3D 的 useStableArray，textStyle 等变化不会触发重渲染。
 */
export const InstancedNodes = memo(
  InstancedNodesImpl,
  (prev, next) =>
    prev.nodes === next.nodes &&
    prev.positions === next.positions &&
    prev.pendingEdgeSource === next.pendingEdgeSource &&
    prev.isDraggable === next.isDraggable &&
    prev.is2D === next.is2D &&
    prev.lockedLayers === next.lockedLayers,
);
