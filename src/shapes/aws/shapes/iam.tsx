import iamSvg from '../assets/icons/iam.svg?raw';
import { createAwsCardShape } from '../utils/createAwsCardShape';
import type { ShapeDefinition } from './common';

function IAMIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="#DD344C" strokeWidth={1.5}>
      <path d="M12 2L4 6V11C4 16.5 7.3 21.7 12 23C16.7 21.7 20 16.5 20 11V6L12 2Z" />
      <path d="M9 12L11 14L15 10" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

const { component, icon } = createAwsCardShape(iamSvg, IAMIcon);

export const iamShape: ShapeDefinition = {
  name: 'aws-iam',
  component,
  icon,
};
