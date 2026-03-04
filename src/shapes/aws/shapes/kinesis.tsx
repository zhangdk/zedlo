import kinesisSvg from '../assets/icons/kinesis.svg?raw';
import { createAwsCardShape } from '../utils/createAwsCardShape';
import type { ShapeDefinition } from './common';

function KinesisIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="#8C4FFF" strokeWidth={1.5}>
      <path d="M8 4L16 8L8 12" />
      <path d="M8 8L16 12L8 16" />
      <path d="M8 12L16 16L8 20" />
    </svg>
  );
}

const { component, icon } = createAwsCardShape(kinesisSvg, KinesisIcon);

export const kinesisShape: ShapeDefinition = {
  name: 'aws-kinesis',
  component,
  icon,
};
