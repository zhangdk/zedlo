import type { ShapeDefinition } from '../types/shape';
import { CapsuleNode } from '../components/shapes/CapsuleNode';

function CapsuleIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5}>
      <rect x="6" y="3" width="12" height="18" rx="6" />
    </svg>
  );
}

export const capsuleShape: ShapeDefinition = {
  name: 'capsule',
  component: CapsuleNode,
  icon: CapsuleIcon,
};
