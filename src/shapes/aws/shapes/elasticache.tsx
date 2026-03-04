import elasticacheSvg from '../assets/icons/elasticache.svg?raw';
import { createAwsCardShape } from '../utils/createAwsCardShape';
import type { ShapeDefinition } from './common';

function ElastiCacheIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="#3B48CC" strokeWidth={1.5}>
      <circle cx="12" cy="12" r="7" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

const { component, icon } = createAwsCardShape(elasticacheSvg, ElastiCacheIcon);

export const elasticacheShape: ShapeDefinition = {
  name: 'aws-elasticache',
  component,
  icon,
};
