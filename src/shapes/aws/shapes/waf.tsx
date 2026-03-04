import wafSvg from '../assets/icons/waf.svg?raw';
import { createAwsCardShape } from '../utils/createAwsCardShape';
import type { ShapeDefinition } from './common';

function WAFIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="#DD344C" strokeWidth={1.5}>
      <rect x="4" y="3" width="16" height="18" rx="1" />
      <line x1="4" y1="8" x2="20" y2="8" />
      <line x1="4" y1="13" x2="20" y2="13" />
      <line x1="4" y1="18" x2="20" y2="18" />
      <line x1="9" y1="3" x2="9" y2="21" />
      <line x1="15" y1="3" x2="15" y2="21" />
    </svg>
  );
}

const { component, icon } = createAwsCardShape(wafSvg, WAFIcon);

export const wafShape: ShapeDefinition = {
  name: 'aws-waf',
  component,
  icon,
};
