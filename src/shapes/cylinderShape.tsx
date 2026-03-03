import type { ShapeDefinition, LODLevel } from '../types/shape';
import { CylinderNode } from '../components/shapes/CylinderNode';

function CylinderIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5}>
      <ellipse cx="12" cy="6" rx="8" ry="3" />
      <path d="M4 6v12c0 1.66 3.58 3 8 3s8-1.34 8-3V6" />
    </svg>
  );
}

function CylinderGeometry({ lod }: { lod: LODLevel }) {
  const segments = lod === 'high' ? 32 : 8;
  return <cylinderGeometry args={[0.5, 0.5, 1, segments]} />;
}

export const cylinderShape: ShapeDefinition = {
  name: 'cylinder',
  component: CylinderNode,
  icon: CylinderIcon,
  instanced: {
    geometry: CylinderGeometry,
    material: { roughness: 0.35, metalness: 0.35 },
    computeScale: (w, h, d, s) => {
      const r = Math.max(w, d);
      return [r * s, h * s, r * s];
    },
  },
};
