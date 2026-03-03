import { describe, it, expect, beforeEach } from 'vitest';
import { create } from 'zustand';
import { createHistorySlice } from '../../store/historySlice';
import { createGraphSlice } from '../../store/graphSlice';
import { createLayoutSlice } from '../../store/layoutSlice';
import type { HistorySlice } from '../../store/historySlice';
import type { GraphSlice } from '../../store/graphSlice';
import type { LayoutSlice } from '../../store/layoutSlice';
import type { Command, FlowNode, FlowEdge, Layer } from '../../types';

// Combined store for integration tests
type TestStore = GraphSlice & LayoutSlice & HistorySlice;

function createTestStore() {
  return create<TestStore>()((...a) => ({
    ...createGraphSlice(...a),
    ...createLayoutSlice(...a),
    ...createHistorySlice(...a),
  }));
}

// Simple command for unit tests
function makeSimpleCommand(
  executeFn: () => void,
  undoFn: () => void,
  opts: { type?: string; mergeFn?: (prev: Command) => Command | null } = {},
): Command {
  return {
    type: opts.type ?? 'test',
    execute: executeFn,
    undo: undoFn,
    merge: opts.mergeFn,
  };
}

// Helper factories
function makeLayer(overrides: Partial<Layer> = {}): Layer {
  return {
    id: 'layer-1',
    label: 'Layer 1',
    zIndex: 0,
    color: '#ffffff',
    opacity: 0.5,
    ...overrides,
  };
}

function makeNode(overrides: Partial<FlowNode> = {}): FlowNode {
  return {
    id: 'node-1',
    label: 'Node 1',
    layerId: 'layer-1',
    shape: 'box',
    color: '#ff0000',
    ...overrides,
  };
}

function makeEdge(overrides: Partial<FlowEdge> = {}): FlowEdge {
  return {
    id: 'edge-1',
    source: 'node-1',
    target: 'node-2',
    ...overrides,
  };
}

describe('historySlice', () => {
  describe('basic undo/redo stack', () => {
    it('should start with empty stacks', () => {
      const store = createTestStore();
      const s = store.getState();
      expect(s.undoStack).toHaveLength(0);
      expect(s.redoStack).toHaveLength(0);
      expect(s.canUndo).toBe(false);
      expect(s.canRedo).toBe(false);
    });

    it('execute should push command onto undo stack and call execute()', () => {
      const store = createTestStore();
      let executed = false;
      const cmd = makeSimpleCommand(
        () => {
          executed = true;
        },
        () => {},
      );
      store.getState().execute(cmd);
      expect(executed).toBe(true);
      expect(store.getState().undoStack).toHaveLength(1);
      expect(store.getState().canUndo).toBe(true);
      expect(store.getState().canRedo).toBe(false);
    });

    it('undo should pop from undo stack and push to redo stack', () => {
      const store = createTestStore();
      let value = 0;
      const cmd = makeSimpleCommand(
        () => {
          value = 1;
        },
        () => {
          value = 0;
        },
      );
      store.getState().execute(cmd);
      expect(value).toBe(1);

      store.getState().undo();
      expect(value).toBe(0);
      expect(store.getState().undoStack).toHaveLength(0);
      expect(store.getState().redoStack).toHaveLength(1);
      expect(store.getState().canUndo).toBe(false);
      expect(store.getState().canRedo).toBe(true);
    });

    it('redo should pop from redo stack and push to undo stack', () => {
      const store = createTestStore();
      let value = 0;
      const cmd = makeSimpleCommand(
        () => {
          value = 1;
        },
        () => {
          value = 0;
        },
      );
      store.getState().execute(cmd);
      store.getState().undo();
      expect(value).toBe(0);

      store.getState().redo();
      expect(value).toBe(1);
      expect(store.getState().undoStack).toHaveLength(1);
      expect(store.getState().redoStack).toHaveLength(0);
      expect(store.getState().canUndo).toBe(true);
      expect(store.getState().canRedo).toBe(false);
    });

    it('execute after undo should clear redo stack', () => {
      const store = createTestStore();
      const cmd1 = makeSimpleCommand(
        () => {},
        () => {},
      );
      const cmd2 = makeSimpleCommand(
        () => {},
        () => {},
      );

      store.getState().execute(cmd1);
      store.getState().undo();
      expect(store.getState().canRedo).toBe(true);

      store.getState().execute(cmd2);
      expect(store.getState().canRedo).toBe(false);
      expect(store.getState().redoStack).toHaveLength(0);
    });

    it('undo on empty stack should be a no-op', () => {
      const store = createTestStore();
      store.getState().undo();
      expect(store.getState().undoStack).toHaveLength(0);
      expect(store.getState().redoStack).toHaveLength(0);
    });

    it('redo on empty stack should be a no-op', () => {
      const store = createTestStore();
      store.getState().redo();
      expect(store.getState().undoStack).toHaveLength(0);
      expect(store.getState().redoStack).toHaveLength(0);
    });

    it('clearHistory should empty both stacks', () => {
      const store = createTestStore();
      store.getState().execute(
        makeSimpleCommand(
          () => {},
          () => {},
        ),
      );
      store.getState().execute(
        makeSimpleCommand(
          () => {},
          () => {},
        ),
      );
      store.getState().undo();

      store.getState().clearHistory();
      expect(store.getState().undoStack).toHaveLength(0);
      expect(store.getState().redoStack).toHaveLength(0);
      expect(store.getState().canUndo).toBe(false);
      expect(store.getState().canRedo).toBe(false);
    });
  });

  describe('stack overflow truncation', () => {
    it('should truncate undo stack at 100', () => {
      const store = createTestStore();
      for (let i = 0; i < 110; i++) {
        store.getState().execute(
          makeSimpleCommand(
            () => {},
            () => {},
          ),
        );
      }
      expect(store.getState().undoStack).toHaveLength(100);
    });
  });

  describe('command merge', () => {
    it('should merge when top command is mergeable', () => {
      const store = createTestStore();

      const cmd1 = makeSimpleCommand(
        () => {},
        () => {},
        {
          type: 'inc',
          mergeFn: () => null, // cmd1 doesn't know how to merge
        },
      );

      store.getState().execute(cmd1);
      expect(store.getState().undoStack).toHaveLength(1);

      // cmd2 can merge with cmd1
      const cmd2 = makeSimpleCommand(
        () => {},
        () => {},
        {
          type: 'inc',
          mergeFn: (prev) => {
            if (prev.type === 'inc') {
              return makeSimpleCommand(
                () => {},
                () => {},
                { type: 'inc' },
              );
            }
            return null;
          },
        },
      );

      store.getState().execute(cmd2);
      // Should have merged — still 1 item
      expect(store.getState().undoStack).toHaveLength(1);
    });

    it('should not merge when merge returns null', () => {
      const store = createTestStore();
      const cmd1 = makeSimpleCommand(
        () => {},
        () => {},
        { type: 'a' },
      );
      const cmd2 = makeSimpleCommand(
        () => {},
        () => {},
        {
          type: 'b',
          mergeFn: () => null,
        },
      );

      store.getState().execute(cmd1);
      store.getState().execute(cmd2);
      expect(store.getState().undoStack).toHaveLength(2);
    });
  });

  describe('record (push without execute)', () => {
    it('should push command onto undo stack without calling execute()', () => {
      const store = createTestStore();
      let executed = false;
      const cmd = makeSimpleCommand(
        () => {
          executed = true;
        },
        () => {},
      );
      store.getState().record(cmd);
      expect(executed).toBe(false);
      expect(store.getState().undoStack).toHaveLength(1);
      expect(store.getState().canUndo).toBe(true);
    });

    it('record should support merge', () => {
      const store = createTestStore();
      const cmd1 = makeSimpleCommand(
        () => {},
        () => {},
        { type: 'move' },
      );
      const cmd2 = makeSimpleCommand(
        () => {},
        () => {},
        {
          type: 'move',
          mergeFn: (prev) =>
            prev.type === 'move'
              ? makeSimpleCommand(
                  () => {},
                  () => {},
                  { type: 'move' },
                )
              : null,
        },
      );

      store.getState().record(cmd1);
      store.getState().record(cmd2);
      expect(store.getState().undoStack).toHaveLength(1);
    });
  });

  describe('multiple undo/redo', () => {
    it('should support multiple undo/redo in sequence', () => {
      const store = createTestStore();
      let value = 0;
      const cmd1 = makeSimpleCommand(
        () => {
          value = 1;
        },
        () => {
          value = 0;
        },
      );
      const cmd2 = makeSimpleCommand(
        () => {
          value = 2;
        },
        () => {
          value = 1;
        },
      );
      const cmd3 = makeSimpleCommand(
        () => {
          value = 3;
        },
        () => {
          value = 2;
        },
      );

      store.getState().execute(cmd1);
      store.getState().execute(cmd2);
      store.getState().execute(cmd3);
      expect(value).toBe(3);

      store.getState().undo(); // value=2
      expect(value).toBe(2);
      store.getState().undo(); // value=1
      expect(value).toBe(1);
      store.getState().redo(); // value=2
      expect(value).toBe(2);
      store.getState().undo(); // value=1
      expect(value).toBe(1);
      store.getState().undo(); // value=0
      expect(value).toBe(0);
      store.getState().redo(); // value=1
      expect(value).toBe(1);
    });
  });
});

describe('Command classes integration', () => {
  // We can't easily test Command classes that use store.getState() in a unit test
  // without the full store. These tests use the combined store to validate command behavior.

  let store: ReturnType<typeof createTestStore>;

  beforeEach(() => {
    store = createTestStore();
    // Set up initial data
    const s = store.getState();
    s.addLayer(makeLayer());
    s.addNode(makeNode());
    s.addNode(makeNode({ id: 'node-2', label: 'Node 2' }));
    s.addEdge(makeEdge());
    s.setNodePosition('node-1', { x: 0, y: 0, z: 0 });
    s.setNodePosition('node-2', { x: 5, y: 0, z: 0 });
  });

  it('graph state should be set up correctly', () => {
    const s = store.getState();
    expect(s.nodes).toHaveLength(2);
    expect(s.edges).toHaveLength(1);
    expect(s.layers).toHaveLength(1);
  });
});
