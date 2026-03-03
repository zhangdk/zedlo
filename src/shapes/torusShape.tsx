import type { ShapeDefinition } from '../types/shape';
import { TorusNode } from '../components/shapes/TorusNode';

function TorusIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5}>
      <ellipse cx="12" cy="12" rx="10" ry="5" />
      <ellipse cx="12" cy="12" rx="4" ry="2" />
    </svg>
  );
}

export const torusShape: ShapeDefinition = {
  name: 'torus',
  component: TorusNode,
  icon: TorusIcon,
};
