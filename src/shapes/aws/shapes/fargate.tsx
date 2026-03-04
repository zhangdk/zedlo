import fargateSvg from '../assets/icons/fargate.svg?raw';
import { createAwsCardShape } from '../utils/createAwsCardShape';
import type { ShapeDefinition } from './common';

function FargateIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="#FF9900" strokeWidth={1.5}>
      <rect x="4" y="5" width="16" height="14" rx="3" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

const { component, icon } = createAwsCardShape(fargateSvg, FargateIcon);

export const fargateShape: ShapeDefinition = {
  name: 'aws-fargate',
  component,
  icon,
};
