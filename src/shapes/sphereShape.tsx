import type { ShapeDefinition, LODLevel } from '../types/shape';
import { SphereNode } from '../components/shapes/SphereNode';

function SphereIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5}>
      <circle cx="12" cy="12" r="9" />
    </svg>
  );
}

function SphereGeometry({ lod }: { lod: LODLevel }) {
  const segments = lod === 'high' ? 32 : 8;
  return <sphereGeometry args={[0.5, segments, segments]} />;
}

export const sphereShape: ShapeDefinition = {
  name: 'sphere',
  component: SphereNode,
  icon: SphereIcon,
  instanced: {
    geometry: SphereGeometry,
    material: { roughness: 0.3, metalness: 0.4 },
    computeScale: (w, h, d, s) => {
      const max = Math.max(w, h, d);
      return [max * s, max * s, max * s];
    },
  },
};
