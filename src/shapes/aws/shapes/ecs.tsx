import ecsSvg from '../assets/icons/ecs.svg?raw';
import { createAwsCardShape } from '../utils/createAwsCardShape';
import type { ShapeDefinition } from './common';

function ECSIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="#FF9900" strokeWidth={1.5}>
      <rect x="4" y="5" width="16" height="14" rx="1" />
      <line x1="4" y1="8" x2="20" y2="8" />
      <rect x="7" y="11" width="4" height="5" rx="0.5" />
      <rect x="13" y="11" width="4" height="5" rx="0.5" />
    </svg>
  );
}

const { component, icon } = createAwsCardShape(ecsSvg, ECSIcon);

export const ecsShape: ShapeDefinition = {
  name: 'aws-ecs',
  component,
  icon,
};
