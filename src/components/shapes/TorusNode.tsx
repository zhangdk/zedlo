import { useRef, useMemo } from 'react';
import type { Mesh } from 'three';

interface TorusNodeProps {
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

export function TorusNode({
  color,
  emissive,
  emissiveIntensity,
  width,
  height,
  depth,
  isHovered,
  isSelected,
  is2D,
}: TorusNodeProps) {
  const meshRef = useRef<Mesh>(null);

  // 2D: flat ring on XZ plane via RingGeometry
  const ringArgs = useMemo((): [number, number, number] | null => {
    if (!is2D) return null;
    const tubeRadius = Math.min(width, depth) * 0.18;
    const outerRadius = Math.max(width, depth) / 2;
    const innerRadius = outerRadius - tubeRadius * 2;
    return [innerRadius, outerRadius, 32];
  }, [is2D, width, depth]);

  // 3D: torus dimensions
  const torusArgs = useMemo((): [number, number, number, number] | null => {
    if (is2D) return null;
    const tubeRadius = Math.min(width, depth, height) * 0.18;
    const outerRadius = Math.max(width, depth) / 2 - tubeRadius;
    return [outerRadius, tubeRadius, 16, 32];
  }, [is2D, width, height, depth]);

  const mat = (
    <meshStandardMaterial
      color={color}
      emissive={emissive ?? color}
      emissiveIntensity={emissiveIntensity ?? (isSelected ? 0.4 : isHovered ? 0.3 : 0.1)}
      roughness={0.3}
      metalness={0.4}
    />
  );

  if (is2D && ringArgs) {
    return (
      <mesh ref={meshRef} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={ringArgs} />
        {mat}
      </mesh>
    );
  }

  return (
    <mesh ref={meshRef}>
      <torusGeometry args={torusArgs!} />
      {mat}
    </mesh>
  );
}
