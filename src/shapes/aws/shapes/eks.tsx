import eksSvg from '../assets/icons/eks.svg?raw';
import { createAwsCardShape } from '../utils/createAwsCardShape';
import type { ShapeDefinition } from './common';

function EKSIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="#FF9900" strokeWidth={1.5}>
      <circle cx="12" cy="12" r="7" />
      <circle cx="12" cy="12" r="3" />
      <line x1="12" y1="5" x2="12" y2="9" />
      <line x1="12" y1="15" x2="12" y2="19" />
      <line x1="5" y1="12" x2="9" y2="12" />
      <line x1="15" y1="12" x2="19" y2="12" />
    </svg>
  );
}

const { component, icon } = createAwsCardShape(eksSvg, EKSIcon);

export const eksShape: ShapeDefinition = {
  name: 'aws-eks',
  component,
  icon,
};
