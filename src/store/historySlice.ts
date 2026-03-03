import type { StateCreator } from 'zustand';
import type { Command } from '../types';

const MAX_UNDO_STACK = 100;

export interface HistorySlice {
  undoStack: Command[];
  redoStack: Command[];
  canUndo: boolean;
  canRedo: boolean;
  /** Execute a command and push it onto the undo stack, clearing the redo stack. */
  execute: (cmd: Command) => void;
  /** Push a command onto the undo stack without executing it (for already-applied actions like drag). */
  record: (cmd: Command) => void;
  undo: () => void;
  redo: () => void;
  clearHistory: () => void;
}

export const createHistorySlice: StateCreator<HistorySlice, [], [], HistorySlice> = (set, get) => ({
  undoStack: [],
  redoStack: [],
  canUndo: false,
  canRedo: false,

  execute: (cmd) => {
    cmd.execute();
    const { undoStack } = get();

    // Try to merge with the top of the undo stack
    if (undoStack.length > 0 && cmd.merge) {
      const top = undoStack[undoStack.length - 1];
      const merged = cmd.merge(top);
      if (merged) {
        const newStack = [...undoStack.slice(0, -1), merged];
        set({ undoStack: newStack, redoStack: [], canUndo: true, canRedo: false });
        return;
      }
    }

    // Truncate if exceeding max size
    const newStack =
      undoStack.length >= MAX_UNDO_STACK
        ? [...undoStack.slice(undoStack.length - MAX_UNDO_STACK + 1), cmd]
        : [...undoStack, cmd];

    set({ undoStack: newStack, redoStack: [], canUndo: true, canRedo: false });
  },

  record: (cmd) => {
    const { undoStack } = get();

    // Try to merge with the top of the undo stack
    if (undoStack.length > 0 && cmd.merge) {
      const top = undoStack[undoStack.length - 1];
      const merged = cmd.merge(top);
      if (merged) {
        const newStack = [...undoStack.slice(0, -1), merged];
        set({ undoStack: newStack, redoStack: [], canUndo: true, canRedo: false });
        return;
      }
    }

    const newStack =
      undoStack.length >= MAX_UNDO_STACK
        ? [...undoStack.slice(undoStack.length - MAX_UNDO_STACK + 1), cmd]
        : [...undoStack, cmd];

    set({ undoStack: newStack, redoStack: [], canUndo: true, canRedo: false });
  },

  undo: () => {
    const { undoStack, redoStack } = get();
    if (undoStack.length === 0) return;
    const cmd = undoStack[undoStack.length - 1];
    cmd.undo();
    const newUndo = undoStack.slice(0, -1);
    const newRedo = [...redoStack, cmd];
    set({
      undoStack: newUndo,
      redoStack: newRedo,
      canUndo: newUndo.length > 0,
      canRedo: true,
    });
  },

  redo: () => {
    const { undoStack, redoStack } = get();
    if (redoStack.length === 0) return;
    const cmd = redoStack[redoStack.length - 1];
    cmd.execute();
    const newRedo = redoStack.slice(0, -1);
    const newUndo = [...undoStack, cmd];
    set({
      undoStack: newUndo,
      redoStack: newRedo,
      canUndo: true,
      canRedo: newRedo.length > 0,
    });
  },

  clearHistory: () => {
    set({ undoStack: [], redoStack: [], canUndo: false, canRedo: false });
  },
});
