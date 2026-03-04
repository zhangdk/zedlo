import cloudfrontSvg from '../assets/icons/cloudfront.svg?raw';
import { createAwsCardShape } from '../utils/createAwsCardShape';
import type { ShapeDefinition } from './common';

function CloudFrontIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="#8C4FFF" strokeWidth={1.5}>
      <circle cx="12" cy="12" r="8" />
      <ellipse cx="12" cy="12" rx="8" ry="4" />
      <ellipse cx="12" cy="12" rx="4" ry="8" />
    </svg>
  );
}

const { component, icon } = createAwsCardShape(cloudfrontSvg, CloudFrontIcon);

export const cloudfrontShape: ShapeDefinition = {
  name: 'aws-cloudfront',
  component,
  icon,
};
