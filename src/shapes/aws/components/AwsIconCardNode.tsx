import { Outlines, RoundedBox, useTexture } from '@react-three/drei';
import * as THREE from 'three';
import type { ShapeNodeProps } from '../shapes/common';

export interface AwsIconCardProps extends ShapeNodeProps {
  iconUrl: string;
}

export function AwsIconCardNode({
  color,
  emissive,
  emissiveIntensity,
  width,
  height,
  depth,
  isHovered,
  isSelected,
  iconUrl,
}: AwsIconCardProps) {
  const texture = useTexture(iconUrl);
  texture.colorSpace = THREE.SRGBColorSpace;

  const scale = isHovered ? 1.15 : 1;
  const ei = emissiveIntensity ?? (isSelected ? 0.4 : isHovered ? 0.25 : 0.1);
  const cardDepth = depth * 0.3;
  const iconSize = Math.min(width, height) * 0.7;

  return (
    <group scale={scale}>
      <RoundedBox args={[width, height, cardDepth]} radius={0.08} smoothness={4}>
        <meshStandardMaterial
          color={color}
          emissive={emissive ?? color}
          emissiveIntensity={ei}
          roughness={0.4}
          metalness={0.3}
        />
        {isSelected && <Outlines thickness={2} screenspace color="#4a90d9" />}
      </RoundedBox>
      {/* 正面图标 */}
      <mesh position={[0, 0, cardDepth / 2 + 0.01]}>
        <planeGeometry args={[iconSize, iconSize]} />
        <meshBasicMaterial map={texture} transparent depthWrite={false} />
      </mesh>
      {/* 背面图标 */}
      <mesh position={[0, 0, -cardDepth / 2 - 0.01]} rotation={[0, Math.PI, 0]}>
        <planeGeometry args={[iconSize, iconSize]} />
        <meshBasicMaterial map={texture} transparent depthWrite={false} />
      </mesh>
    </group>
  );
}
