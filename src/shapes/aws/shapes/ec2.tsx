import ec2Svg from '../assets/icons/ec2.svg?raw';
import { createAwsCardShape } from '../utils/createAwsCardShape';
import type { ShapeDefinition } from './common';

function EC2Icon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="#FF9900" strokeWidth={1.5}>
      <rect x="3" y="6" width="18" height="12" rx="1" />
      <line x1="7" y1="15" x2="17" y2="15" />
      <circle cx="6" cy="12" r="1" fill="#FF9900" />
    </svg>
  );
}

const { component, icon } = createAwsCardShape(ec2Svg, EC2Icon);

export const ec2Shape: ShapeDefinition = {
  name: 'aws-ec2',
  component,
  icon,
};
