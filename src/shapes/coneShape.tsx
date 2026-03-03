import type { ShapeDefinition, LODLevel } from '../types/shape';
import { ConeNode } from '../components/shapes/ConeNode';

function ConeIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5}>
      <path d="M12 3 L4 20 L20 20 Z" />
    </svg>
  );
}

function ConeGeometry({ lod }: { lod: LODLevel }) {
  const segments = lod === 'high' ? 32 : 8;
  return <coneGeometry args={[0.5, 1, segments]} />;
}

export const coneShape: ShapeDefinition = {
  name: 'cone',
  component: ConeNode,
  icon: ConeIcon,
  instanced: {
    geometry: ConeGeometry,
    material: { roughness: 0.35, metalness: 0.35 },
    computeScale: (w, h, d, s) => {
      const r = Math.max(w, d);
      return [r * s, h * s, r * s];
    },
  },
};
