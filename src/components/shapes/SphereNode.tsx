import { useRef, useMemo } from 'react';
import type { Mesh } from 'three';

interface SphereNodeProps {
  color: string;
  emissive?: string;
  emissiveIntensity?: number;
  width: number;
  height: number;
  depth: number;
  isHovered: boolean;
  isSelected: boolean;
  is2D?: boolean;
}

export function SphereNode({
  color,
  emissive,
  emissiveIntensity,
  width,
  height,
  depth,
  isHovered,
  isSelected,
  is2D,
}: SphereNodeProps) {
  const meshRef = useRef<Mesh>(null);
  const radius = is2D ? Math.max(width, depth) / 2 : Math.max(width, height, depth) / 2;
  const args = useMemo((): [number, number, number] => [radius, 32, 32], [radius]);
  const scale = is2D ? ([1, 0.01, 1] as const) : undefined;

  return (
    <mesh ref={meshRef} scale={scale}>
      <sphereGeometry args={args} />
      <meshStandardMaterial
        color={color}
        emissive={emissive ?? color}
        emissiveIntensity={emissiveIntensity ?? (isSelected ? 0.4 : isHovered ? 0.3 : 0.1)}
        roughness={0.3}
        metalness={0.4}
      />
    </mesh>
  );
}
