import vpcSvg from '../assets/icons/vpc.svg?raw';
import { createAwsCardShape } from '../utils/createAwsCardShape';
import type { ShapeDefinition } from './common';

function VPCIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="#8C4FFF" strokeWidth={1.5}>
      <rect x="3" y="3" width="18" height="18" rx="1" strokeDasharray="4 2" />
      <rect x="7" y="7" width="10" height="10" rx="1" />
    </svg>
  );
}

const { component, icon } = createAwsCardShape(vpcSvg, VPCIcon);

export const vpcShape: ShapeDefinition = {
  name: 'aws-vpc',
  component,
  icon,
};
