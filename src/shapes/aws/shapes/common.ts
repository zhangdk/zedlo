import type { ComponentType } from 'react';

export interface ShapeNodeProps {
  color: string;
  emissive?: string;
  emissiveIntensity?: number;
  width: number;
  height: number;
  depth: number;
  isHovered: boolean;
  isSelected: boolean;
}

export interface ShapeDefinition {
  name: string;
  component: ComponentType<ShapeNodeProps>;
  icon: ComponentType;
}
