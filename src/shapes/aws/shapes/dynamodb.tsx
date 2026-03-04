import dynamodbSvg from '../assets/icons/dynamodb.svg?raw';
import { createAwsCardShape } from '../utils/createAwsCardShape';
import type { ShapeDefinition } from './common';

function DynamoDBIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="#3B48CC" strokeWidth={1.5}>
      <polygon points="12,4 20,18 4,18" />
      <line x1="8" y1="13" x2="16" y2="13" />
    </svg>
  );
}

const { component, icon } = createAwsCardShape(dynamodbSvg, DynamoDBIcon);

export const dynamodbShape: ShapeDefinition = {
  name: 'aws-dynamodb',
  component,
  icon,
};
