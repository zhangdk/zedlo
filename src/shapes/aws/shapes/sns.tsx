import snsSvg from '../assets/icons/sns.svg?raw';
import { createAwsCardShape } from '../utils/createAwsCardShape';
import type { ShapeDefinition } from './common';

function SNSIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="#FF4F8B" strokeWidth={1.5}>
      <path d="M12 3L18 15H6L12 3Z" />
      <circle cx="12" cy="18" r="2" />
      <line x1="12" y1="15" x2="12" y2="16" />
    </svg>
  );
}

const { component, icon } = createAwsCardShape(snsSvg, SNSIcon);

export const snsShape: ShapeDefinition = {
  name: 'aws-sns',
  component,
  icon,
};
