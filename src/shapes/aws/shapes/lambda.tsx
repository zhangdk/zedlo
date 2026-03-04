import lambdaSvg from '../assets/icons/lambda.svg?raw';
import { createAwsCardShape } from '../utils/createAwsCardShape';
import type { ShapeDefinition } from './common';

function LambdaIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="#FF9900" strokeWidth={1.5}>
      <path d="M12 3L20 7.5V16.5L12 21L4 16.5V7.5L12 3Z" />
      <path d="M9 10L12 16L15 10" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

const { component, icon } = createAwsCardShape(lambdaSvg, LambdaIcon);

export const lambdaShape: ShapeDefinition = {
  name: 'aws-lambda',
  component,
  icon,
};
