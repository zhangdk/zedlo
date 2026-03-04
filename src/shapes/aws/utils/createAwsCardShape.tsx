import type { ComponentType } from 'react';
import { AwsIconCardNode } from '../components/AwsIconCardNode';
import type { ShapeNodeProps } from '../shapes/common';

export function createAwsCardShape(
  svgRaw: string,
  panelIcon: ComponentType,
): { component: ComponentType<ShapeNodeProps>; icon: ComponentType } {
  const iconUrl =
    'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svgRaw);

  function AwsCardComponent(props: ShapeNodeProps) {
    return <AwsIconCardNode {...props} iconUrl={iconUrl} />;
  }

  return { component: AwsCardComponent, icon: panelIcon };
}
