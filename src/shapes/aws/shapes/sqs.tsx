import sqsSvg from '../assets/icons/sqs.svg?raw';
import { createAwsCardShape } from '../utils/createAwsCardShape';
import type { ShapeDefinition } from './common';

function SQSIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="#FF4F8B" strokeWidth={1.5}>
      <rect x="4" y="4" width="16" height="5" rx="1" />
      <rect x="4" y="10" width="16" height="5" rx="1" />
      <rect x="4" y="16" width="12" height="5" rx="1" opacity="0.5" />
    </svg>
  );
}

const { component, icon } = createAwsCardShape(sqsSvg, SQSIcon);

export const sqsShape: ShapeDefinition = {
  name: 'aws-sqs',
  component,
  icon,
};
