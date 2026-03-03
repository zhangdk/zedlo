import type { LayoutAlgorithm } from '../types';
import { PrecomputedLayout } from './precomputedLayout';
import { HierarchicalLayout } from './hierarchicalLayout';
import { ForceDirectedLayout } from './forceDirectedLayout';

const registry = new Map<string, LayoutAlgorithm>();

export function registerLayout(algo: LayoutAlgorithm) {
  registry.set(algo.name, algo);
}

export function getLayout(name: string): LayoutAlgorithm | undefined {
  return registry.get(name);
}

export function listLayouts(): string[] {
  return [...registry.keys()];
}

// Register built-in layouts
registerLayout(new PrecomputedLayout());
registerLayout(new HierarchicalLayout());
registerLayout(new ForceDirectedLayout());
