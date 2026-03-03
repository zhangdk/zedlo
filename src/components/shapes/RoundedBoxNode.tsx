import { useRef, useMemo } from 'react';
import { RoundedBox } from '@react-three/drei';
import type { Mesh } from 'three';

interface RoundedBoxNodeProps {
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

export function RoundedBoxNode({
  color,
  emissive,
  emissiveIntensity,
  width,
  height,
  depth,
  isHovered,
  isSelected,
  is2D,
}: RoundedBoxNodeProps) {
  const meshRef = useRef<Mesh>(null);
  const h = is2D ? 0.01 : height;
  const args = useMemo((): [number, number, number] => [width, h, depth], [width, h, depth]);

  return (
    <RoundedBox ref={meshRef} args={args} radius={0.15} smoothness={4}>
      <meshStandardMaterial
        color={color}
        emissive={emissive ?? color}
        emissiveIntensity={emissiveIntensity ?? (isSelected ? 0.4 : isHovered ? 0.3 : 0.1)}
        roughness={0.4}
        metalness={0.3}
      />
    </RoundedBox>
  );
}
