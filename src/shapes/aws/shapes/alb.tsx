import albSvg from '../assets/icons/alb.svg?raw';
import { createAwsCardShape } from '../utils/createAwsCardShape';
import type { ShapeDefinition } from './common';

function ALBIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="#8C4FFF" strokeWidth={1.5}>
      <circle cx="12" cy="12" r="5" />
      <line x1="12" y1="7" x2="12" y2="3" />
      <line x1="7.5" y1="14.5" x2="4" y2="17" />
      <line x1="16.5" y1="14.5" x2="20" y2="17" />
    </svg>
  );
}

const { component, icon } = createAwsCardShape(albSvg, ALBIcon);

export const albShape: ShapeDefinition = {
  name: 'aws-alb',
  component,
  icon,
};
