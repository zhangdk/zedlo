import { useRef, useMemo } from 'react';
import { Shape } from 'three';
import type { Mesh } from 'three';

interface ConeNodeProps {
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

export function ConeNode({
  color,
  emissive,
  emissiveIntensity,
  width,
  height,
  depth,
  isHovered,
  isSelected,
  is2D,
}: ConeNodeProps) {
  const meshRef = useRef<Mesh>(null);

  // 2D: flat triangle on XZ plane via ShapeGeometry
  const triangleShape = useMemo(() => {
    if (!is2D) return null;
    const hw = width / 2;
    const hd = depth / 2;
    const s = new Shape();
    s.moveTo(0, hd);
    s.lineTo(hw, -hd);
    s.lineTo(-hw, -hd);
    s.closePath();
    return s;
  }, [is2D, width, depth]);

  // 3D: cone dimensions
  const args = useMemo(
    (): [number, number, number] | null => (is2D ? null : [Math.max(width, depth) / 2, height, 32]),
    [is2D, width, height, depth],
  );

  const mat = (
    <meshStandardMaterial
      color={color}
      emissive={emissive ?? color}
      emissiveIntensity={emissiveIntensity ?? (isSelected ? 0.4 : isHovered ? 0.3 : 0.1)}
      roughness={0.35}
      metalness={0.35}
    />
  );

  if (is2D && triangleShape) {
    return (
      <mesh ref={meshRef} rotation={[-Math.PI / 2, 0, 0]}>
        <shapeGeometry args={[triangleShape]} />
        {mat}
      </mesh>
    );
  }

  return (
    <mesh ref={meshRef}>
      <coneGeometry args={args!} />
      {mat}
    </mesh>
  );
}
