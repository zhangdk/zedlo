import { useRef, useMemo } from 'react';
import { Shape } from 'three';
import type { Mesh } from 'three';

interface DiamondNodeProps {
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

export function DiamondNode({
  color,
  emissive,
  emissiveIntensity,
  width,
  height,
  depth,
  isHovered,
  isSelected,
  is2D,
}: DiamondNodeProps) {
  const meshRef = useRef<Mesh>(null);

  // 2D: flat rhombus on XZ plane via ShapeGeometry
  const rhombusShape = useMemo(() => {
    if (!is2D) return null;
    const hw = width / 2;
    const hd = depth / 2;
    const s = new Shape();
    s.moveTo(0, hd);
    s.lineTo(hw, 0);
    s.lineTo(0, -hd);
    s.lineTo(-hw, 0);
    s.closePath();
    return s;
  }, [is2D, width, depth]);

  // 3D: bicone dimensions
  const dims = useMemo(() => {
    if (is2D) return null;
    const radius = Math.max(width, depth) / 2;
    const halfHeight = height / 2;
    return {
      args: [radius, halfHeight, 4] as [number, number, number],
      upperY: halfHeight / 2,
      lowerY: -halfHeight / 2,
    };
  }, [is2D, width, height, depth]);

  const mat = (
    <meshStandardMaterial
      color={color}
      emissive={emissive ?? color}
      emissiveIntensity={emissiveIntensity ?? (isSelected ? 0.4 : isHovered ? 0.3 : 0.1)}
      roughness={0.35}
      metalness={0.35}
    />
  );

  if (is2D && rhombusShape) {
    return (
      <mesh ref={meshRef} rotation={[-Math.PI / 2, 0, 0]}>
        <shapeGeometry args={[rhombusShape]} />
        {mat}
      </mesh>
    );
  }

  return (
    <group>
      <mesh ref={meshRef} position={[0, dims!.upperY, 0]}>
        <coneGeometry args={dims!.args} />
        {mat}
      </mesh>
      <mesh position={[0, dims!.lowerY, 0]} rotation={[Math.PI, 0, 0]}>
        <coneGeometry args={dims!.args} />
        {mat}
      </mesh>
    </group>
  );
}
