import eventbridgeSvg from '../assets/icons/eventbridge.svg?raw';
import { createAwsCardShape } from '../utils/createAwsCardShape';
import type { ShapeDefinition } from './common';

function EventBridgeIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="#FF4F8B" strokeWidth={1.5}>
      <rect x="2" y="9" width="20" height="6" rx="1" />
      <circle cx="7" cy="8" r="1.5" />
      <circle cx="12" cy="8" r="1.5" />
      <circle cx="17" cy="8" r="1.5" />
    </svg>
  );
}

const { component, icon } = createAwsCardShape(eventbridgeSvg, EventBridgeIcon);

export const eventbridgeShape: ShapeDefinition = {
  name: 'aws-eventbridge',
  component,
  icon,
};
