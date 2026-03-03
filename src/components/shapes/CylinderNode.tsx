import { useRef, useMemo } from 'react';
import type { Mesh } from 'three';

interface CylinderNodeProps {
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

export function CylinderNode({
  color,
  emissive,
  emissiveIntensity,
  width,
  height,
  depth,
  isHovered,
  isSelected,
  is2D,
}: CylinderNodeProps) {
  const meshRef = useRef<Mesh>(null);
  const h = is2D ? 0.01 : height;
  const args = useMemo((): [number, number, number, number] => {
    const radius = Math.max(width, depth) / 2;
    return [radius, radius, h, 32];
  }, [width, h, depth]);

  return (
    <mesh ref={meshRef}>
      <cylinderGeometry args={args} />
      <meshStandardMaterial
        color={color}
        emissive={emissive ?? color}
        emissiveIntensity={emissiveIntensity ?? (isSelected ? 0.4 : isHovered ? 0.3 : 0.1)}
        roughness={0.35}
        metalness={0.35}
      />
    </mesh>
  );
}
