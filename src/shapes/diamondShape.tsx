import type { ShapeDefinition } from '../types/shape';
import { DiamondNode } from '../components/shapes/DiamondNode';

function DiamondIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5}>
      <path d="M12 2 L22 12 L12 22 L2 12 Z" />
    </svg>
  );
}

export const diamondShape: ShapeDefinition = {
  name: 'diamond',
  component: DiamondNode,
  icon: DiamondIcon,
};
