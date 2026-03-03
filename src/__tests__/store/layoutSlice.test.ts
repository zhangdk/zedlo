import { describe, it, expect, beforeEach } from 'vitest';
import { create } from 'zustand';
import { createLayoutSlice } from '../../store/layoutSlice';
import type { LayoutSlice } from '../../store/layoutSlice';
import type { Vec3, LayoutResult } from '../../types';

function createTestStore() {
  return create<LayoutSlice>()((...a) => createLayoutSlice(...a));
}

describe('layoutSlice', () => {
  let store: ReturnType<typeof createTestStore>;

  beforeEach(() => {
    store = createTestStore();
  });

  describe('initial state', () => {
    it('should have empty nodePositions and layerPositions', () => {
      expect(store.getState().nodePositions.size).toBe(0);
      expect(store.getState().layerPositions.size).toBe(0);
    });

    it('should have empty manualOverrides', () => {
      expect(store.getState().manualOverrides).toEqual(new Map());
    });
  });

  describe('applyLayout', () => {
    it('should set nodePositions and layerPositions from LayoutResult', () => {
      const result: LayoutResult = {
        nodePositions: new Map<string, Vec3>([
          ['n1', { x: 0, y: 0, z: 0 }],
          ['n2', { x: 4, y: 0, z: 0 }],
        ]),
        layerPositions: new Map<string, Vec3>([['l1', { x: 0, y: 0, z: 0 }]]),
      };

      store.getState().applyLayout(result);

      expect(store.getState().nodePositions.size).toBe(2);
      expect(store.getState().nodePositions.get('n1')).toEqual({ x: 0, y: 0, z: 0 });
      expect(store.getState().nodePositions.get('n2')).toEqual({ x: 4, y: 0, z: 0 });
      expect(store.getState().layerPositions.size).toBe(1);
      expect(store.getState().layerPositions.get('l1')).toEqual({ x: 0, y: 0, z: 0 });
    });

    it('should replace previous layout data', () => {
      const first: LayoutResult = {
        nodePositions: new Map([['n1', { x: 0, y: 0, z: 0 }]]),
        layerPositions: new Map(),
      };
      const second: LayoutResult = {
        nodePositions: new Map([['n2', { x: 1, y: 1, z: 1 }]]),
        layerPositions: new Map([['l1', { x: 0, y: 5, z: 0 }]]),
      };

      store.getState().applyLayout(first);
      store.getState().applyLayout(second);

      expect(store.getState().nodePositions.has('n1')).toBe(false);
      expect(store.getState().nodePositions.get('n2')).toEqual({ x: 1, y: 1, z: 1 });
    });
  });

  describe('setNodePosition', () => {
    it('should add a manual override for a node', () => {
      const pos: Vec3 = { x: 10, y: 20, z: 30 };

      store.getState().setNodePosition('n1', pos);

      expect(store.getState().manualOverrides.get('n1')).toEqual(pos);
    });

    it('should overwrite an existing manual override', () => {
      store.getState().setNodePosition('n1', { x: 1, y: 2, z: 3 });
      store.getState().setNodePosition('n1', { x: 10, y: 20, z: 30 });

      expect(store.getState().manualOverrides.get('n1')).toEqual({ x: 10, y: 20, z: 30 });
    });

    it('should not affect layout-computed positions', () => {
      const result: LayoutResult = {
        nodePositions: new Map([['n1', { x: 0, y: 0, z: 0 }]]),
        layerPositions: new Map(),
      };
      store.getState().applyLayout(result);
      store.getState().setNodePosition('n1', { x: 99, y: 99, z: 99 });

      // The base layout position should be unchanged
      expect(store.getState().nodePositions.get('n1')).toEqual({ x: 0, y: 0, z: 0 });
    });
  });

  describe('removeNodePosition', () => {
    it('should remove a single manual override', () => {
      store.getState().setNodePosition('n1', { x: 1, y: 2, z: 3 });
      store.getState().setNodePosition('n2', { x: 4, y: 5, z: 6 });

      store.getState().removeNodePosition('n1');

      expect(store.getState().manualOverrides.has('n1')).toBe(false);
      expect(store.getState().manualOverrides.get('n2')).toEqual({ x: 4, y: 5, z: 6 });
    });

    it('should be a no-op for non-existent node', () => {
      store.getState().setNodePosition('n1', { x: 1, y: 2, z: 3 });
      store.getState().removeNodePosition('non-existent');

      expect(store.getState().manualOverrides.size).toBe(1);
    });
  });

  describe('getEffectiveNodePositions', () => {
    it('should return layout positions when there are no overrides', () => {
      const result: LayoutResult = {
        nodePositions: new Map([
          ['n1', { x: 0, y: 0, z: 0 }],
          ['n2', { x: 4, y: 0, z: 0 }],
        ]),
        layerPositions: new Map(),
      };
      store.getState().applyLayout(result);

      const effective = store.getState().getEffectiveNodePositions();

      expect(effective.get('n1')).toEqual({ x: 0, y: 0, z: 0 });
      expect(effective.get('n2')).toEqual({ x: 4, y: 0, z: 0 });
    });

    it('should merge manual overrides over layout positions', () => {
      const result: LayoutResult = {
        nodePositions: new Map([
          ['n1', { x: 0, y: 0, z: 0 }],
          ['n2', { x: 4, y: 0, z: 0 }],
        ]),
        layerPositions: new Map(),
      };
      store.getState().applyLayout(result);
      store.getState().setNodePosition('n1', { x: 99, y: 99, z: 99 });

      const effective = store.getState().getEffectiveNodePositions();

      // n1 should be overridden
      expect(effective.get('n1')).toEqual({ x: 99, y: 99, z: 99 });
      // n2 should use layout position
      expect(effective.get('n2')).toEqual({ x: 4, y: 0, z: 0 });
    });

    it('should include overrides for nodes not in layout', () => {
      store.getState().setNodePosition('orphan', { x: 1, y: 2, z: 3 });

      const effective = store.getState().getEffectiveNodePositions();

      expect(effective.get('orphan')).toEqual({ x: 1, y: 2, z: 3 });
    });
  });

  describe('clearManualOverrides', () => {
    it('should remove all manual overrides', () => {
      store.getState().setNodePosition('n1', { x: 1, y: 2, z: 3 });
      store.getState().setNodePosition('n2', { x: 4, y: 5, z: 6 });

      store.getState().clearManualOverrides();

      expect(store.getState().manualOverrides).toEqual(new Map());
    });

    it('should not affect layout-computed positions', () => {
      const result: LayoutResult = {
        nodePositions: new Map([['n1', { x: 0, y: 0, z: 0 }]]),
        layerPositions: new Map(),
      };
      store.getState().applyLayout(result);
      store.getState().setNodePosition('n1', { x: 99, y: 99, z: 99 });

      store.getState().clearManualOverrides();

      expect(store.getState().nodePositions.get('n1')).toEqual({ x: 0, y: 0, z: 0 });
    });
  });

  describe('positionVersion', () => {
    it('should start at 0', () => {
      expect(store.getState().positionVersion).toBe(0);
    });

    it('should increment on applyLayout', () => {
      const result: LayoutResult = {
        nodePositions: new Map([['n1', { x: 0, y: 0, z: 0 }]]),
        layerPositions: new Map(),
      };
      store.getState().applyLayout(result);
      expect(store.getState().positionVersion).toBe(1);
    });

    it('should increment on setNodePosition', () => {
      store.getState().setNodePosition('n1', { x: 1, y: 2, z: 3 });
      expect(store.getState().positionVersion).toBe(1);
      store.getState().setNodePosition('n2', { x: 4, y: 5, z: 6 });
      expect(store.getState().positionVersion).toBe(2);
    });

    it('should increment on removeNodePosition', () => {
      store.getState().setNodePosition('n1', { x: 1, y: 2, z: 3 });
      store.getState().removeNodePosition('n1');
      expect(store.getState().positionVersion).toBe(2);
    });

    it('should increment on clearManualOverrides', () => {
      store.getState().clearManualOverrides();
      expect(store.getState().positionVersion).toBe(1);
    });

    it('should increment on setLayerPosition', () => {
      store.getState().setLayerPosition('l1', { x: 0, y: 5, z: 0 });
      expect(store.getState().positionVersion).toBe(1);
    });

    it('should increment on clearLayerManualOverrides', () => {
      store.getState().clearLayerManualOverrides();
      expect(store.getState().positionVersion).toBe(1);
    });

    it('should increment on addBaseLayerPosition', () => {
      store.getState().addBaseLayerPosition('l1', { x: 0, y: 0, z: 0 });
      expect(store.getState().positionVersion).toBe(1);
    });

    it('should increment on removeBaseLayerPosition', () => {
      store.getState().addBaseLayerPosition('l1', { x: 0, y: 0, z: 0 });
      store.getState().removeBaseLayerPosition('l1');
      expect(store.getState().positionVersion).toBe(2);
    });

    it('should increment on batchUpdatePositions', () => {
      store.getState().batchUpdatePositions({
        nodePositions: new Map([['n1', { x: 1, y: 2, z: 3 }]]),
      });
      expect(store.getState().positionVersion).toBe(1);
    });
  });

  describe('batchUpdatePositions', () => {
    it('should update all 4 Maps in one call', () => {
      const nodePos = new Map<string, Vec3>([['n1', { x: 1, y: 2, z: 3 }]]);
      const layerPos = new Map<string, Vec3>([['l1', { x: 0, y: 5, z: 0 }]]);
      const overrides = new Map<string, Vec3>([['n1', { x: 10, y: 20, z: 30 }]]);
      const layerOverrides = new Map<string, Vec3>([['l1', { x: 0, y: 7, z: 0 }]]);

      store.getState().batchUpdatePositions({
        nodePositions: nodePos,
        layerPositions: layerPos,
        manualOverrides: overrides,
        layerManualOverrides: layerOverrides,
      });

      expect(store.getState().nodePositions).toEqual(nodePos);
      expect(store.getState().layerPositions).toEqual(layerPos);
      expect(store.getState().manualOverrides).toEqual(overrides);
      expect(store.getState().layerManualOverrides).toEqual(layerOverrides);
    });

    it('should only update specified Maps', () => {
      // Set initial values
      store.getState().applyLayout({
        nodePositions: new Map([['n1', { x: 0, y: 0, z: 0 }]]),
        layerPositions: new Map([['l1', { x: 0, y: 0, z: 0 }]]),
      });

      // Only update nodePositions
      const newNodePos = new Map<string, Vec3>([['n1', { x: 99, y: 99, z: 99 }]]);
      store.getState().batchUpdatePositions({ nodePositions: newNodePos });

      expect(store.getState().nodePositions).toEqual(newNodePos);
      // layerPositions should remain unchanged
      expect(store.getState().layerPositions.get('l1')).toEqual({ x: 0, y: 0, z: 0 });
    });

    it('should increment positionVersion exactly once', () => {
      const v0 = store.getState().positionVersion;
      store.getState().batchUpdatePositions({
        nodePositions: new Map([['n1', { x: 1, y: 2, z: 3 }]]),
        layerPositions: new Map([['l1', { x: 0, y: 5, z: 0 }]]),
        manualOverrides: new Map(),
        layerManualOverrides: new Map(),
      });
      expect(store.getState().positionVersion).toBe(v0 + 1);
    });
  });
});
