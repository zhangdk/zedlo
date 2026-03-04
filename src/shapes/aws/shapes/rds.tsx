import rdsSvg from '../assets/icons/rds.svg?raw';
import { createAwsCardShape } from '../utils/createAwsCardShape';
import type { ShapeDefinition } from './common';

function RDSIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="#3B48CC" strokeWidth={1.5}>
      <ellipse cx="12" cy="6" rx="7" ry="3" />
      <path d="M5 6V18C5 19.66 8.13 21 12 21C15.87 21 19 19.66 19 18V6" />
      <path d="M5 12C5 13.66 8.13 15 12 15C15.87 15 19 13.66 19 12" />
    </svg>
  );
}

const { component, icon } = createAwsCardShape(rdsSvg, RDSIcon);

export const rdsShape: ShapeDefinition = {
  name: 'aws-rds',
  component,
  icon,
};
