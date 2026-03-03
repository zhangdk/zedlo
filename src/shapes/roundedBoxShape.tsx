import type { ShapeDefinition } from '../types/shape';
import { RoundedBoxNode } from '../components/shapes/RoundedBoxNode';

function RoundedBoxIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5}>
      <rect x="4" y="4" width="16" height="16" rx="5" />
    </svg>
  );
}

export const roundedBoxShape: ShapeDefinition = {
  name: 'rounded-box',
  component: RoundedBoxNode,
  icon: RoundedBoxIcon,
};
