import { useRef, useMemo } from 'react';
import type { Mesh } from 'three';

interface BoxNodeProps {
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

export function BoxNode({
  color,
  emissive,
  emissiveIntensity,
  width,
  height,
  depth,
  isHovered,
  isSelected,
  is2D,
}: BoxNodeProps) {
  const meshRef = useRef<Mesh>(null);
  const h = is2D ? 0.01 : height;
  const args = useMemo((): [number, number, number] => [width, h, depth], [width, h, depth]);

  return (
    <mesh ref={meshRef}>
      <boxGeometry args={args} />
      <meshStandardMaterial
        color={color}
        emissive={emissive ?? color}
        emissiveIntensity={emissiveIntensity ?? (isSelected ? 0.4 : isHovered ? 0.3 : 0.1)}
        roughness={0.4}
        metalness={0.3}
      />
    </mesh>
  );
}
