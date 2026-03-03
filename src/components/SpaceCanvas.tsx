import { Canvas } from '@react-three/fiber';
import type { ReactNode } from 'react';
import { useFlowStore } from '../store';

interface SpaceCanvasProps {
  children: ReactNode;
  /** 嵌入模式下进一步降低渲染质量以提升性能 */
  embedded?: boolean;
  /** 容器尺寸 ≤600px 时启用，进一步降低 dpr 和禁用抗锯齿 */
  compact?: boolean;
}

export function SpaceCanvas({ children, embedded, compact }: SpaceCanvasProps) {
  const cameraPosition = useFlowStore((s) => s.cameraPosition);
  const fov = useFlowStore((s) => s.fov);
  const viewMode = useFlowStore((s) => s.viewMode);

  const is2D = viewMode === '2d';

  return (
    <Canvas
      key={viewMode}
      orthographic={is2D}
      camera={
        is2D
          ? {
              position: [0, 50, 0],
              zoom: 40,
              near: 0.1,
              far: 1000,
            }
          : {
              position: [cameraPosition.x, cameraPosition.y, cameraPosition.z],
              fov,
              near: 0.1,
              far: 1000,
            }
      }
      dpr={compact ? 1 : embedded ? [1, 1.5] : [1, 2]}
      performance={{ min: compact ? 0.2 : embedded ? 0.3 : 0.5 }}
      gl={{
        antialias: !embedded && !compact,
        powerPreference: 'high-performance',
        preserveDrawingBuffer: true,
      }}
      style={{ background: '#0f172a' }}
    >
      {children}
    </Canvas>
  );
}
