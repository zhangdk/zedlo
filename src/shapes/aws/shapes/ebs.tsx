import ebsSvg from '../assets/icons/ebs.svg?raw';
import { createAwsCardShape } from '../utils/createAwsCardShape';
import type { ShapeDefinition } from './common';

function EBSIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="#3F8624" strokeWidth={1.5}>
      <ellipse cx="12" cy="6" rx="6" ry="2" />
      <rect x="6" y="6" width="12" height="3" />
      <ellipse cx="12" cy="9" rx="6" ry="2" />
      <rect x="6" y="9" width="12" height="3" />
      <ellipse cx="12" cy="12" rx="6" ry="2" />
      <rect x="6" y="12" width="12" height="3" />
      <ellipse cx="12" cy="15" rx="6" ry="2" />
    </svg>
  );
}

const { component, icon } = createAwsCardShape(ebsSvg, EBSIcon);

export const ebsShape: ShapeDefinition = {
  name: 'aws-ebs',
  component,
  icon,
};
