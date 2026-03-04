import s3Svg from '../assets/icons/s3.svg?raw';
import { createAwsCardShape } from '../utils/createAwsCardShape';
import type { ShapeDefinition } from './common';

function S3Icon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="#3F8624" strokeWidth={1.5}>
      <ellipse cx="12" cy="7" rx="7" ry="3" />
      <path d="M5 7V17C5 18.66 8.13 20 12 20C15.87 20 19 18.66 19 17V7" />
      <ellipse cx="12" cy="12" rx="7" ry="3" />
    </svg>
  );
}

const { component, icon } = createAwsCardShape(s3Svg, S3Icon);

export const s3Shape: ShapeDefinition = {
  name: 'aws-s3',
  component,
  icon,
};
