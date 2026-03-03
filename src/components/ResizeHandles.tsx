/**
 * Resize 手柄视觉组件（纯渲染 + hover 光标反馈，无 pointerDown 处理）。
 *
 * 手柄 mesh 通过 userData 标记类型信息，由父组件 FlowNode3D 统一处理 pointerDown。
 *
 * 选中单个节点时显示：
 * - 8 个角点方块手柄 — 拖拽可三轴同时缩放（Shift 等比）
 * - 6 个面心球手柄 — 拖拽可单轴对称缩放
 *
 * 视角感知：通过 useFrame 每帧计算手柄法线与相机方向的点积，
 * 只显示面向相机的手柄（dot > 0.1）。
 *
 * 轴颜色：X=红、Y=绿、Z=蓝（3D 编辑器标准）。
 *
 * 2D 模式：隐藏 Y 轴面心手柄 + 仅显示底部 4 个角点。
 */
import { useState, useCallback, useRef, useMemo } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import type { FlowNode } from '../types';

// ─── 视觉常量（同时供 FlowNode3D resize 逻辑使用）────────────
export const BBOX_PADDING = 0.08;
export const CORNER_HANDLE_SIZE = 0.07; // 半尺寸
export const FACE_HANDLE_RADIUS = 0.04;
export const MIN_DIM = 0.1;

const HANDLE_COLOR = '#4a90d9';
const HANDLE_HOVER_COLOR = '#6bb0f0';

// 轴颜色（3D 编辑器标准）
const AXIS_COLORS: Record<string, string> = {
  x: '#e74c3c', // 红
  y: '#2ecc71', // 绿
  z: '#3498db', // 蓝
};
const AXIS_HOVER_COLORS: Record<string, string> = {
  x: '#ff6b6b',
  y: '#55efc4',
  z: '#74b9ff',
};

// ─── userData 类型 ──────────────────────────────────────────────
export interface FaceHandleData {
  resizeHandle: true;
  type: 'face';
  axis: 'x' | 'y' | 'z';
  sign: 1 | -1;
}

export interface CornerHandleData {
  resizeHandle: true;
  type: 'corner';
  sx: 1 | -1;
  sy: 1 | -1;
  sz: 1 | -1;
}

export type HandleData = FaceHandleData | CornerHandleData;

// ─── 方向常量 ────────────────────────────────────────────────
const FACE_DIRS: { axis: 'x' | 'y' | 'z'; sign: 1 | -1 }[] = [
  { axis: 'x', sign: 1 },
  { axis: 'x', sign: -1 },
  { axis: 'y', sign: 1 },
  { axis: 'y', sign: -1 },
  { axis: 'z', sign: 1 },
  { axis: 'z', sign: -1 },
];

const CORNER_DIRS: { sx: 1 | -1; sy: 1 | -1; sz: 1 | -1 }[] = [
  { sx: 1, sy: 1, sz: 1 },
  { sx: 1, sy: 1, sz: -1 },
  { sx: 1, sy: -1, sz: 1 },
  { sx: 1, sy: -1, sz: -1 },
  { sx: -1, sy: 1, sz: 1 },
  { sx: -1, sy: 1, sz: -1 },
  { sx: -1, sy: -1, sz: 1 },
  { sx: -1, sy: -1, sz: -1 },
];

interface ResizeHandlesProps {
  node: FlowNode;
  is2D?: boolean;
}

/**
 * 纯视觉 resize 手柄。渲染 8 角点 + 6 面心手柄 mesh，
 * 通过 userData 标记 handle 类型，由父 group 的 onPointerDown 统一分发。
 */
export function ResizeHandles({ node, is2D = false }: ResizeHandlesProps) {
  const [hoveredHandle, setHoveredHandle] = useState<string | null>(null);
  const { camera } = useThree();

  // Refs for all handle meshes (corners first, then faces)
  const meshRefs = useRef<(THREE.Mesh | null)[]>([]);

  // Pre-allocated vectors for useFrame (avoid GC pressure)
  const toCamVec = useMemo(() => new THREE.Vector3(), []);
  const normalVec = useMemo(() => new THREE.Vector3(), []);
  const parentPosVec = useMemo(() => new THREE.Vector3(), []);

  const w = node.width ?? 1;
  const h = node.height ?? 1;
  const d = node.depth ?? 1;
  const hw = w / 2 + BBOX_PADDING;
  const hh = h / 2 + BBOX_PADDING;
  const hd = d / 2 + BBOX_PADDING;

  const setCursor = useCallback((cursor: string) => {
    document.body.style.cursor = cursor;
  }, []);

  const resetCursor = useCallback(() => {
    document.body.style.cursor = '';
  }, []);

  // 视角感知：每帧更新手柄可见性
  useFrame(() => {
    if (is2D) {
      // 2D 模式：固定可见性
      for (let i = 0; i < CORNER_DIRS.length; i++) {
        const mesh = meshRefs.current[i];
        // 仅显示底部 4 个角点（sy=-1）
        if (mesh) mesh.visible = CORNER_DIRS[i].sy === -1;
      }
      for (let i = 0; i < FACE_DIRS.length; i++) {
        const mesh = meshRefs.current[CORNER_DIRS.length + i];
        // 隐藏 Y 轴面心手柄
        if (mesh) mesh.visible = FACE_DIRS[i].axis !== 'y';
      }
      return;
    }

    // 3D 模式：视角感知
    const firstMesh = meshRefs.current[0];
    if (!firstMesh?.parent) return;

    firstMesh.parent.getWorldPosition(parentPosVec);
    toCamVec.copy(camera.position).sub(parentPosVec).normalize();

    // 角点手柄
    for (let i = 0; i < CORNER_DIRS.length; i++) {
      const mesh = meshRefs.current[i];
      if (!mesh) continue;
      const dir = CORNER_DIRS[i];
      normalVec.set(dir.sx, dir.sy, dir.sz).normalize();
      mesh.visible = normalVec.dot(toCamVec) > 0.1;
    }

    // 面心手柄
    for (let i = 0; i < FACE_DIRS.length; i++) {
      const mesh = meshRefs.current[CORNER_DIRS.length + i];
      if (!mesh) continue;
      const dir = FACE_DIRS[i];
      normalVec.set(
        dir.axis === 'x' ? dir.sign : 0,
        dir.axis === 'y' ? dir.sign : 0,
        dir.axis === 'z' ? dir.sign : 0,
      );
      mesh.visible = normalVec.dot(toCamVec) > 0.1;
    }
  });

  return (
    <>
      {/* 8 个角点方块手柄 */}
      {CORNER_DIRS.map((dir, idx) => {
        const key = `corner-${idx}`;
        const isHov = hoveredHandle === key;
        return (
          <mesh
            key={key}
            ref={(el) => {
              meshRefs.current[idx] = el;
            }}
            position={[hw * dir.sx, hh * dir.sy, hd * dir.sz]}
            scale={isHov ? 1.4 : 1}
            userData={
              {
                resizeHandle: true,
                type: 'corner',
                sx: dir.sx,
                sy: dir.sy,
                sz: dir.sz,
              } as CornerHandleData
            }
            onPointerOver={(e) => {
              e.stopPropagation();
              setHoveredHandle(key);
              setCursor('nwse-resize');
            }}
            onPointerOut={(e) => {
              e.stopPropagation();
              setHoveredHandle(null);
              resetCursor();
            }}
          >
            <boxGeometry
              args={[CORNER_HANDLE_SIZE * 2, CORNER_HANDLE_SIZE * 2, CORNER_HANDLE_SIZE * 2]}
            />
            <meshBasicMaterial
              color={isHov ? HANDLE_HOVER_COLOR : HANDLE_COLOR}
              depthTest={false}
            />
          </mesh>
        );
      })}

      {/* 6 个面心球手柄 — 轴颜色 */}
      {FACE_DIRS.map((dir, idx) => {
        const key = `face-${idx}`;
        const isHov = hoveredHandle === key;
        const offset: [number, number, number] = [0, 0, 0];
        const axisIdx = dir.axis === 'x' ? 0 : dir.axis === 'y' ? 1 : 2;
        const halfDims = [hw, hh, hd];
        offset[axisIdx] = halfDims[axisIdx] * dir.sign;
        const cursor =
          dir.axis === 'x' ? 'ew-resize' : dir.axis === 'y' ? 'ns-resize' : 'ew-resize';
        const color = isHov ? AXIS_HOVER_COLORS[dir.axis] : AXIS_COLORS[dir.axis];

        return (
          <mesh
            key={key}
            ref={(el) => {
              meshRefs.current[CORNER_DIRS.length + idx] = el;
            }}
            position={offset}
            scale={isHov ? 1.5 : 1}
            userData={
              {
                resizeHandle: true,
                type: 'face',
                axis: dir.axis,
                sign: dir.sign,
              } as FaceHandleData
            }
            onPointerOver={(e) => {
              e.stopPropagation();
              setHoveredHandle(key);
              setCursor(cursor);
            }}
            onPointerOut={(e) => {
              e.stopPropagation();
              setHoveredHandle(null);
              resetCursor();
            }}
          >
            <sphereGeometry args={[FACE_HANDLE_RADIUS, 12, 12]} />
            <meshBasicMaterial color={color} depthTest={false} />
          </mesh>
        );
      })}
    </>
  );
}
