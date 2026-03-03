import type { ShapeDefinition, LODLevel } from '../types/shape';
import { BoxNode } from '../components/shapes/BoxNode';

function BoxIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5}>
      <rect x="4" y="4" width="16" height="16" rx="1" />
    </svg>
  );
}

function BoxGeometry({ lod }: { lod: LODLevel }) {
  void lod;
  return <boxGeometry args={[1, 1, 1]} />;
}

export const boxShape: ShapeDefinition = {
  name: 'box',
  component: BoxNode,
  icon: BoxIcon,
  instanced: {
    geometry: BoxGeometry,
    material: { roughness: 0.4, metalness: 0.3 },
    computeScale: (w, h, d, s) => [w * s, h * s, d * s],
  },
};
