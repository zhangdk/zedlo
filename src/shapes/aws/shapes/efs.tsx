import efsSvg from '../assets/icons/efs.svg?raw';
import { createAwsCardShape } from '../utils/createAwsCardShape';
import type { ShapeDefinition } from './common';

function EFSIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="#3F8624" strokeWidth={1.5}>
      <rect x="6" y="3" width="12" height="18" rx="1" />
      <line x1="8" y1="7" x2="16" y2="7" />
      <line x1="8" y1="11" x2="16" y2="11" />
      <line x1="8" y1="15" x2="16" y2="15" />
    </svg>
  );
}

const { component, icon } = createAwsCardShape(efsSvg, EFSIcon);

export const efsShape: ShapeDefinition = {
  name: 'aws-efs',
  component,
  icon,
};
