import route53Svg from '../assets/icons/route53.svg?raw';
import { createAwsCardShape } from '../utils/createAwsCardShape';
import type { ShapeDefinition } from './common';

function Route53Icon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="#8C4FFF" strokeWidth={1.5}>
      <circle cx="12" cy="12" r="8" />
      <line x1="12" y1="4" x2="12" y2="20" />
      <line x1="4" y1="12" x2="20" y2="12" />
      <circle cx="12" cy="12" r="2" fill="#8C4FFF" />
    </svg>
  );
}

const { component, icon } = createAwsCardShape(route53Svg, Route53Icon);

export const route53Shape: ShapeDefinition = {
  name: 'aws-route53',
  component,
  icon,
};
