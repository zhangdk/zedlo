import { describe, it, expect, vi, beforeEach } from 'vitest';
import { handleKeyDown } from '../../hooks/useKeyboardShortcuts';
import type { ShortcutContext } from '../../hooks/useKeyboardShortcuts';

/**
 * Helper to create a minimal KeyboardEvent-like object.
 * jsdom's KeyboardEvent constructor works, but this is more explicit.
 */
function makeKeyEvent(
  key: string,
  opts: {
    metaKey?: boolean;
    ctrlKey?: boolean;
    altKey?: boolean;
    shiftKey?: boolean;
    target?: Partial<Element>;
  } = {},
): KeyboardEvent {
  const event = new KeyboardEvent('keydown', {
    key,
    metaKey: opts.metaKey ?? false,
    ctrlKey: opts.ctrlKey ?? false,
    altKey: opts.altKey ?? false,
    shiftKey: opts.shiftKey ?? false,
    bubbles: true,
    cancelable: true,
  });
  // Override target since KeyboardEvent constructor doesn't accept it
  if (opts.target) {
    Object.defineProperty(event, 'target', { value: opts.target });
  }
  return event;
}

/** Minimal mock store API for Command construction in tests */
const mockStoreApi = {
  getState: () => ({}),
  setState: vi.fn(),
  subscribe: vi.fn(),
  destroy: vi.fn(),
} as unknown as ShortcutContext['storeApi'];

function makeContext(overrides: Partial<ShortcutContext> = {}): ShortcutContext {
  return {
    selectedNodeIds: new Set(),
    selectedEdgeId: null,
    selectedLayerId: null,
    activeTool: 'select',
    nodes: [],
    edges: [],
    selectNode: vi.fn(),
    clearSelection: vi.fn(),
    setActiveTool: vi.fn(),
    resetCamera: vi.fn(),
    save: vi.fn(),
    execute: vi.fn(),
    undo: vi.fn(),
    redo: vi.fn(),
    canUndo: false,
    canRedo: false,
    storeApi: mockStoreApi,
    ...overrides,
  };
}

describe('handleKeyDown', () => {
  let ctx: ShortcutContext;

  beforeEach(() => {
    ctx = makeContext();
  });

  // --- Tool switching ---

  it('v key should call setActiveTool("select")', () => {
    handleKeyDown(makeKeyEvent('v'), ctx);
    expect(ctx.setActiveTool).toHaveBeenCalledWith('select');
  });

  it('V key (uppercase) should call setActiveTool("select")', () => {
    handleKeyDown(makeKeyEvent('V'), ctx);
    expect(ctx.setActiveTool).toHaveBeenCalledWith('select');
  });

  it('n key should call setActiveTool("add-node")', () => {
    handleKeyDown(makeKeyEvent('n'), ctx);
    expect(ctx.setActiveTool).toHaveBeenCalledWith('add-node');
  });

  it('e key should call setActiveTool("add-edge")', () => {
    handleKeyDown(makeKeyEvent('e'), ctx);
    expect(ctx.setActiveTool).toHaveBeenCalledWith('add-edge');
  });

  it('h key should call setActiveTool("pan")', () => {
    handleKeyDown(makeKeyEvent('h'), ctx);
    expect(ctx.setActiveTool).toHaveBeenCalledWith('pan');
  });

  // --- Camera ---

  it('r key should call resetCamera', () => {
    handleKeyDown(makeKeyEvent('r'), ctx);
    expect(ctx.resetCamera).toHaveBeenCalled();
  });

  // --- Escape ---

  it('Escape should call clearSelection and setActiveTool("select")', () => {
    handleKeyDown(makeKeyEvent('Escape'), ctx);
    expect(ctx.clearSelection).toHaveBeenCalled();
    expect(ctx.setActiveTool).toHaveBeenCalledWith('select');
  });

  // --- Delete ---

  it('Delete key with selected nodes should call execute with a command', () => {
    ctx = makeContext({
      selectedNodeIds: new Set(['n1', 'n2']),
      nodes: [{ id: 'n1' }, { id: 'n2' }, { id: 'n3' }],
      edges: [
        { id: 'e1', source: 'n1', target: 'n3' },
        { id: 'e2', source: 'n3', target: 'n2' },
        { id: 'e3', source: 'n3', target: 'n3' },
      ],
    });

    handleKeyDown(makeKeyEvent('Delete'), ctx);

    expect(ctx.execute).toHaveBeenCalledTimes(1);
    expect(ctx.clearSelection).toHaveBeenCalled();
  });

  it('Backspace key should work the same as Delete', () => {
    ctx = makeContext({
      selectedNodeIds: new Set(['n1']),
      nodes: [{ id: 'n1' }],
      edges: [],
    });

    handleKeyDown(makeKeyEvent('Backspace'), ctx);

    expect(ctx.execute).toHaveBeenCalledTimes(1);
    expect(ctx.clearSelection).toHaveBeenCalled();
  });

  it('Delete key with selected edge should call execute', () => {
    ctx = makeContext({
      selectedEdgeId: 'e1',
      edges: [{ id: 'e1', source: 'n1', target: 'n2' }],
    });

    handleKeyDown(makeKeyEvent('Delete'), ctx);

    expect(ctx.execute).toHaveBeenCalledTimes(1);
    expect(ctx.clearSelection).toHaveBeenCalled();
  });

  it('Delete key with selected layer should call execute', () => {
    ctx = makeContext({
      selectedLayerId: 'layer-1',
    });

    handleKeyDown(makeKeyEvent('Delete'), ctx);

    expect(ctx.execute).toHaveBeenCalledTimes(1);
    expect(ctx.clearSelection).toHaveBeenCalled();
  });

  it('Delete key with no selection should not call execute', () => {
    handleKeyDown(makeKeyEvent('Delete'), ctx);

    expect(ctx.execute).not.toHaveBeenCalled();
  });

  it('Delete key with no selection should only call clearSelection', () => {
    handleKeyDown(makeKeyEvent('Delete'), ctx);

    expect(ctx.execute).not.toHaveBeenCalled();
    expect(ctx.clearSelection).toHaveBeenCalled();
  });

  // --- Ctrl/Cmd + Z (undo) ---

  it('Ctrl+Z should call undo when canUndo is true', () => {
    ctx = makeContext({ canUndo: true });
    const event = makeKeyEvent('z', { ctrlKey: true });
    handleKeyDown(event, ctx);

    expect(ctx.undo).toHaveBeenCalled();
  });

  it('Ctrl+Z should not call undo when canUndo is false', () => {
    ctx = makeContext({ canUndo: false });
    const event = makeKeyEvent('z', { ctrlKey: true });
    handleKeyDown(event, ctx);

    expect(ctx.undo).not.toHaveBeenCalled();
  });

  it('Cmd+Z should call undo when canUndo is true', () => {
    ctx = makeContext({ canUndo: true });
    const event = makeKeyEvent('z', { metaKey: true });
    handleKeyDown(event, ctx);

    expect(ctx.undo).toHaveBeenCalled();
  });

  // --- Ctrl/Cmd + Shift + Z (redo) ---

  it('Ctrl+Shift+Z should call redo when canRedo is true', () => {
    ctx = makeContext({ canRedo: true });
    const event = makeKeyEvent('z', { ctrlKey: true, shiftKey: true });
    handleKeyDown(event, ctx);

    expect(ctx.redo).toHaveBeenCalled();
  });

  it('Ctrl+Shift+Z should not call redo when canRedo is false', () => {
    ctx = makeContext({ canRedo: false });
    const event = makeKeyEvent('z', { ctrlKey: true, shiftKey: true });
    handleKeyDown(event, ctx);

    expect(ctx.redo).not.toHaveBeenCalled();
  });

  // --- Ctrl/Cmd + A ---

  it('Ctrl+A should select all nodes', () => {
    ctx = makeContext({
      nodes: [{ id: 'n1' }, { id: 'n2' }, { id: 'n3' }],
    });

    const event = makeKeyEvent('a', { ctrlKey: true });
    handleKeyDown(event, ctx);

    expect(ctx.selectNode).toHaveBeenCalledTimes(3);
    expect(ctx.selectNode).toHaveBeenCalledWith('n1', true);
    expect(ctx.selectNode).toHaveBeenCalledWith('n2', true);
    expect(ctx.selectNode).toHaveBeenCalledWith('n3', true);
  });

  it('Cmd+A (metaKey) should select all nodes', () => {
    ctx = makeContext({
      nodes: [{ id: 'n1' }, { id: 'n2' }],
    });

    const event = makeKeyEvent('a', { metaKey: true });
    handleKeyDown(event, ctx);

    expect(ctx.selectNode).toHaveBeenCalledTimes(2);
    expect(ctx.selectNode).toHaveBeenCalledWith('n1', true);
    expect(ctx.selectNode).toHaveBeenCalledWith('n2', true);
  });

  it('Ctrl+A should call preventDefault', () => {
    ctx = makeContext({
      nodes: [{ id: 'n1' }],
    });

    const event = makeKeyEvent('a', { ctrlKey: true });
    const spy = vi.spyOn(event, 'preventDefault');
    handleKeyDown(event, ctx);

    expect(spy).toHaveBeenCalled();
  });

  // --- Ctrl/Cmd + S ---

  it('Ctrl+S should call save', () => {
    const event = makeKeyEvent('s', { ctrlKey: true });
    handleKeyDown(event, ctx);

    expect(ctx.save).toHaveBeenCalled();
  });

  it('Cmd+S should call save', () => {
    const event = makeKeyEvent('s', { metaKey: true });
    handleKeyDown(event, ctx);

    expect(ctx.save).toHaveBeenCalled();
  });

  it('Ctrl+S should call preventDefault', () => {
    const event = makeKeyEvent('s', { ctrlKey: true });
    const spy = vi.spyOn(event, 'preventDefault');
    handleKeyDown(event, ctx);

    expect(spy).toHaveBeenCalled();
  });

  // --- Input suppression ---

  it('should not trigger shortcuts when target is an input element', () => {
    const inputTarget = { tagName: 'INPUT' };
    handleKeyDown(makeKeyEvent('v', { target: inputTarget }), ctx);
    expect(ctx.setActiveTool).not.toHaveBeenCalled();
  });

  it('should not trigger shortcuts when target is a textarea', () => {
    const textareaTarget = { tagName: 'TEXTAREA' };
    handleKeyDown(makeKeyEvent('n', { target: textareaTarget }), ctx);
    expect(ctx.setActiveTool).not.toHaveBeenCalled();
  });

  it('should not trigger shortcuts when target is a select element', () => {
    const selectTarget = { tagName: 'SELECT' };
    handleKeyDown(makeKeyEvent('e', { target: selectTarget }), ctx);
    expect(ctx.setActiveTool).not.toHaveBeenCalled();
  });

  // --- Unrecognized keys ---

  it('should return false for unrecognized keys', () => {
    const result = handleKeyDown(makeKeyEvent('q'), ctx);
    expect(result).toBe(false);
    expect(ctx.setActiveTool).not.toHaveBeenCalled();
    expect(ctx.clearSelection).not.toHaveBeenCalled();
  });

  // --- Modifier keys should not trigger single-key shortcuts ---

  it('should not trigger single-key shortcuts when Alt is held', () => {
    handleKeyDown(makeKeyEvent('v', { altKey: true }), ctx);
    expect(ctx.setActiveTool).not.toHaveBeenCalled();
  });

  it('should not trigger single-key shortcuts when Ctrl is held (except Ctrl+A)', () => {
    handleKeyDown(makeKeyEvent('v', { ctrlKey: true }), ctx);
    expect(ctx.setActiveTool).not.toHaveBeenCalled();
  });

  // --- Tab: node cycling ---

  it('Tab key should cycle to next node', () => {
    ctx = makeContext({
      nodes: [{ id: 'n1' }, { id: 'n2' }, { id: 'n3' }],
      selectedNodeIds: new Set(['n1']),
    });

    const event = makeKeyEvent('Tab');
    const spy = vi.spyOn(event, 'preventDefault');
    handleKeyDown(event, ctx);

    expect(spy).toHaveBeenCalled();
    expect(ctx.selectNode).toHaveBeenCalledWith('n2', false);
  });

  it('Shift+Tab should cycle to previous node', () => {
    ctx = makeContext({
      nodes: [{ id: 'n1' }, { id: 'n2' }, { id: 'n3' }],
      selectedNodeIds: new Set(['n2']),
    });

    handleKeyDown(makeKeyEvent('Tab', { shiftKey: true }), ctx);

    expect(ctx.selectNode).toHaveBeenCalledWith('n1', false);
  });

  it('Tab on last node should wrap to first', () => {
    ctx = makeContext({
      nodes: [{ id: 'n1' }, { id: 'n2' }],
      selectedNodeIds: new Set(['n2']),
    });

    handleKeyDown(makeKeyEvent('Tab'), ctx);

    expect(ctx.selectNode).toHaveBeenCalledWith('n1', false);
  });

  // --- Waypoint tool (w key) ---

  it('w key should set waypoint tool', () => {
    handleKeyDown(makeKeyEvent('w'), ctx);
    expect(ctx.setActiveTool).toHaveBeenCalledWith('waypoint');
  });

  // --- 2D mode: preset views disabled ---

  it('1 key in 2D mode should return false (preset view disabled)', () => {
    ctx = makeContext({ viewMode: '2d' });
    const result = handleKeyDown(makeKeyEvent('1'), ctx);
    expect(result).toBe(false);
  });

  it('3 key in 2D mode should return false (preset view disabled)', () => {
    ctx = makeContext({ viewMode: '2d' });
    const result = handleKeyDown(makeKeyEvent('3'), ctx);
    expect(result).toBe(false);
  });

  it('7 key in 2D mode should return false (preset view disabled)', () => {
    ctx = makeContext({ viewMode: '2d' });
    const result = handleKeyDown(makeKeyEvent('7'), ctx);
    expect(result).toBe(false);
  });

  it('1 key in 3D mode without orbitControls should return false', () => {
    ctx = makeContext({
      viewMode: '3d',
      storeApi: {
        getState: () => ({ orbitControlsRef: null }),
        setState: vi.fn(),
        subscribe: vi.fn(),
        destroy: vi.fn(),
      } as unknown as ShortcutContext['storeApi'],
    });
    const result = handleKeyDown(makeKeyEvent('1'), ctx);
    expect(result).toBe(false);
  });

  // --- 2D mode: tool switching still works ---

  it('tool shortcuts still work in 2D mode', () => {
    ctx = makeContext({ viewMode: '2d' });

    handleKeyDown(makeKeyEvent('v'), ctx);
    expect(ctx.setActiveTool).toHaveBeenCalledWith('select');

    handleKeyDown(makeKeyEvent('e'), ctx);
    expect(ctx.setActiveTool).toHaveBeenCalledWith('add-edge');

    handleKeyDown(makeKeyEvent('h'), ctx);
    expect(ctx.setActiveTool).toHaveBeenCalledWith('pan');

    handleKeyDown(makeKeyEvent('w'), ctx);
    expect(ctx.setActiveTool).toHaveBeenCalledWith('waypoint');
  });

  // --- 2D mode: undo/redo still works ---

  it('Ctrl+Z should undo in 2D mode', () => {
    ctx = makeContext({ viewMode: '2d', canUndo: true });
    handleKeyDown(makeKeyEvent('z', { ctrlKey: true }), ctx);
    expect(ctx.undo).toHaveBeenCalled();
  });

  it('Ctrl+Shift+Z should redo in 2D mode', () => {
    ctx = makeContext({ viewMode: '2d', canRedo: true });
    handleKeyDown(makeKeyEvent('z', { ctrlKey: true, shiftKey: true }), ctx);
    expect(ctx.redo).toHaveBeenCalled();
  });

  // --- 2D mode: Escape still works ---

  it('Escape in 2D mode should clear selection and reset tool', () => {
    ctx = makeContext({ viewMode: '2d' });
    handleKeyDown(makeKeyEvent('Escape'), ctx);
    expect(ctx.clearSelection).toHaveBeenCalled();
    expect(ctx.setActiveTool).toHaveBeenCalledWith('select');
  });

  // --- 2D mode: arrow key nudge ---

  it('Arrow keys should nudge nodes in 2D mode (Z axis for Up/Down)', () => {
    const positions = new Map([['n1', { x: 5, y: 0.5, z: 3 }]]);
    ctx = makeContext({
      viewMode: '2d',
      selectedNodeIds: new Set(['n1']),
      getEffectiveNodePositions: () => positions,
    });

    handleKeyDown(makeKeyEvent('ArrowUp'), ctx);

    expect(ctx.execute).toHaveBeenCalledTimes(1);
  });
});
