import { useRef, useMemo } from 'react';
import type { Mesh } from 'three';

interface CapsuleNodeProps {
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

export function CapsuleNode({
  color,
  emissive,
  emissiveIntensity,
  width,
  height,
  depth,
  isHovered,
  isSelected,
  is2D,
}: CapsuleNodeProps) {
  const meshRef = useRef<Mesh>(null);
  const h = is2D ? 0.01 : height;
  const args = useMemo((): [number, number, number, number] => {
    const radius = Math.max(width, depth) / 2;
    const length = Math.max(0, h - radius * 2);
    return [radius, length, 8, 16];
  }, [width, h, depth]);

  return (
    <mesh ref={meshRef}>
      <capsuleGeometry args={args} />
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
