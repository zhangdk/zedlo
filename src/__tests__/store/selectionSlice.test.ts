import { describe, it, expect, beforeEach } from 'vitest';
import { create } from 'zustand';
import { createSelectionSlice } from '../../store/selectionSlice';
import type { SelectionSlice } from '../../store/selectionSlice';

function createTestStore() {
  return create<SelectionSlice>()((...a) => createSelectionSlice(...a));
}

describe('selectionSlice', () => {
  let store: ReturnType<typeof createTestStore>;

  beforeEach(() => {
    store = createTestStore();
  });

  describe('initial state', () => {
    it('should have empty selectedNodeIds', () => {
      expect(store.getState().selectedNodeIds.size).toBe(0);
    });

    it('should have null hoveredNodeId and hoveredEdgeId', () => {
      expect(store.getState().hoveredNodeId).toBeNull();
      expect(store.getState().hoveredEdgeId).toBeNull();
    });

    it('should have empty highlightedLayerIds', () => {
      expect(store.getState().highlightedLayerIds.size).toBe(0);
    });
  });

  describe('selectNode', () => {
    it('should select a single node (non-multi mode)', () => {
      store.getState().selectNode('n1');

      expect(store.getState().selectedNodeIds.has('n1')).toBe(true);
      expect(store.getState().selectedNodeIds.size).toBe(1);
    });

    it('should replace previous selection in non-multi mode', () => {
      store.getState().selectNode('n1');
      store.getState().selectNode('n2');

      expect(store.getState().selectedNodeIds.has('n1')).toBe(false);
      expect(store.getState().selectedNodeIds.has('n2')).toBe(true);
      expect(store.getState().selectedNodeIds.size).toBe(1);
    });

    it('should re-select the same node in non-multi mode (no toggle off)', () => {
      // In non-multi mode, selecting the same node again starts fresh (empty set)
      // then adds it back — so the node remains selected
      store.getState().selectNode('n1');
      store.getState().selectNode('n1');

      expect(store.getState().selectedNodeIds.has('n1')).toBe(true);
      expect(store.getState().selectedNodeIds.size).toBe(1);
    });

    it('should add to selection in multi mode', () => {
      store.getState().selectNode('n1');
      store.getState().selectNode('n2', true);

      expect(store.getState().selectedNodeIds.has('n1')).toBe(true);
      expect(store.getState().selectedNodeIds.has('n2')).toBe(true);
      expect(store.getState().selectedNodeIds.size).toBe(2);
    });

    it('should toggle off a node in multi mode', () => {
      store.getState().selectNode('n1');
      store.getState().selectNode('n2', true);
      store.getState().selectNode('n1', true);

      expect(store.getState().selectedNodeIds.has('n1')).toBe(false);
      expect(store.getState().selectedNodeIds.has('n2')).toBe(true);
      expect(store.getState().selectedNodeIds.size).toBe(1);
    });
  });

  describe('clearSelection', () => {
    it('should clear all selected nodes', () => {
      store.getState().selectNode('n1');
      store.getState().selectNode('n2', true);

      store.getState().clearSelection();

      expect(store.getState().selectedNodeIds.size).toBe(0);
    });
  });

  describe('setHoveredNode', () => {
    it('should set the hovered node id', () => {
      store.getState().setHoveredNode('n1');

      expect(store.getState().hoveredNodeId).toBe('n1');
    });

    it('should clear the hovered node when set to null', () => {
      store.getState().setHoveredNode('n1');
      store.getState().setHoveredNode(null);

      expect(store.getState().hoveredNodeId).toBeNull();
    });
  });

  describe('setHoveredEdge', () => {
    it('should set the hovered edge id', () => {
      store.getState().setHoveredEdge('e1');

      expect(store.getState().hoveredEdgeId).toBe('e1');
    });

    it('should clear the hovered edge when set to null', () => {
      store.getState().setHoveredEdge('e1');
      store.getState().setHoveredEdge(null);

      expect(store.getState().hoveredEdgeId).toBeNull();
    });

    it('should set highlightedLayerIds from provided layerIds', () => {
      store.getState().setHoveredEdge('e1', ['l1', 'l2']);

      expect(store.getState().highlightedLayerIds.has('l1')).toBe(true);
      expect(store.getState().highlightedLayerIds.has('l2')).toBe(true);
      expect(store.getState().highlightedLayerIds.size).toBe(2);
    });

    it('should clear highlightedLayerIds when no layerIds provided', () => {
      store.getState().setHoveredEdge('e1', ['l1', 'l2']);
      store.getState().setHoveredEdge(null);

      expect(store.getState().highlightedLayerIds.size).toBe(0);
    });

    it('should clear highlightedLayerIds when layerIds is empty', () => {
      store.getState().setHoveredEdge('e1', ['l1']);
      store.getState().setHoveredEdge('e2', []);

      expect(store.getState().highlightedLayerIds.size).toBe(0);
    });
  });

  describe('highlightedLayerIds', () => {
    it('should reflect the layer ids set via setHoveredEdge', () => {
      store.getState().setHoveredEdge('e1', ['layer-a', 'layer-b']);

      const highlighted = store.getState().highlightedLayerIds;
      expect(highlighted).toEqual(new Set(['layer-a', 'layer-b']));
    });
  });
});
