import type { FlowNode as FlowNodeType, Vec3 } from '../types';

/** 6 方向 port 定义（±X, ±Y, ±Z） */
const PORT_DIRECTIONS: { dir: [number, number, number]; axis: 'x' | 'y' | 'z'; sign: 1 | -1 }[] = [
  { dir: [1, 0, 0], axis: 'x', sign: 1 },
  { dir: [-1, 0, 0], axis: 'x', sign: -1 },
  { dir: [0, 1, 0], axis: 'y', sign: 1 },
  { dir: [0, -1, 0], axis: 'y', sign: -1 },
  { dir: [0, 0, 1], axis: 'z', sign: 1 },
  { dir: [0, 0, -1], axis: 'z', sign: -1 },
];

const PORT_RADIUS = 0.12;
const PORT_COLOR = '#60a5fa';
const PORT_HOVER_COLOR = '#93c5fd';

/** Port handle userData 结构，用于 FlowNode handlePointerDown 识别 */
export interface PortHandleData {
  isPort: true;
  portDir: Vec3;
}

interface PortHandlesProps {
  node: FlowNodeType;
  is2D?: boolean;
  onPortDragStart?: (portDir: Vec3) => void;
}

export function PortHandles({ node, is2D, onPortDragStart }: PortHandlesProps) {
  const w = (node.width ?? 1) / 2;
  const h = (node.height ?? 1) / 2;
  const d = (node.depth ?? 1) / 2;

  // 2D 模式：仅显示 ±X, ±Z 端口（隐藏 ±Y）
  const directions = is2D ? PORT_DIRECTIONS.filter(({ axis }) => axis !== 'y') : PORT_DIRECTIONS;

  return (
    <group>
      {directions.map(({ dir, axis }, i) => {
        const halfDim = axis === 'x' ? w : axis === 'y' ? h : d;
        const px = dir[0] * halfDim;
        const py = dir[1] * halfDim;
        const pz = dir[2] * halfDim;

        return (
          <mesh
            key={i}
            position={[px, py, pz]}
            renderOrder={100}
            userData={{ isPort: true, portDir: { x: dir[0], y: dir[1], z: dir[2] } }}
            onPointerDown={(e) => {
              e.stopPropagation();
              onPortDragStart?.({ x: dir[0], y: dir[1], z: dir[2] });
            }}
            onPointerOver={(e) => {
              e.stopPropagation();
              document.body.style.cursor = 'crosshair';
              const mesh = e.object as THREE.Mesh;
              (mesh.material as THREE.MeshBasicMaterial).color.set(PORT_HOVER_COLOR);
            }}
            onPointerOut={(e) => {
              e.stopPropagation();
              document.body.style.cursor = '';
              const mesh = e.object as THREE.Mesh;
              (mesh.material as THREE.MeshBasicMaterial).color.set(PORT_COLOR);
            }}
          >
            <sphereGeometry args={[PORT_RADIUS, 12, 12]} />
            <meshBasicMaterial color={PORT_COLOR} depthTest={false} transparent opacity={0.9} />
          </mesh>
        );
      })}
    </group>
  );
}

// Ensure THREE is available for type assertions
import * as THREE from 'three';
void THREE;
