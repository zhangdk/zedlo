import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import { create } from 'zustand';
import { createToastSlice } from '../../store/toastSlice';
import type { ToastSlice } from '../../store/toastSlice';

function createTestStore() {
  return create<ToastSlice>()((...a) => createToastSlice(...a));
}

describe('toastSlice', () => {
  let store: ReturnType<typeof createTestStore>;

  beforeEach(() => {
    vi.useFakeTimers();
    store = createTestStore();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe('addToast', () => {
    it('should add a toast to the list', () => {
      store.getState().addToast('info', 'Hello');

      const toasts = store.getState().toasts;
      expect(toasts).toHaveLength(1);
      expect(toasts[0].type).toBe('info');
      expect(toasts[0].message).toBe('Hello');
    });

    it('should generate unique ids for each toast', () => {
      store.getState().addToast('info', 'First');
      store.getState().addToast('info', 'Second');

      const toasts = store.getState().toasts;
      expect(toasts).toHaveLength(2);
      expect(toasts[0].id).not.toBe(toasts[1].id);
    });

    it('should use default duration for success type (3000ms)', () => {
      store.getState().addToast('success', 'OK');

      expect(store.getState().toasts[0].duration).toBe(3000);
    });

    it('should use default duration for info type (4000ms)', () => {
      store.getState().addToast('info', 'Info');

      expect(store.getState().toasts[0].duration).toBe(4000);
    });

    it('should use default duration for warning type (5000ms)', () => {
      store.getState().addToast('warning', 'Warning');

      expect(store.getState().toasts[0].duration).toBe(5000);
    });

    it('should use default duration for error type (6000ms)', () => {
      store.getState().addToast('error', 'Error');

      expect(store.getState().toasts[0].duration).toBe(6000);
    });

    it('should use custom duration when provided', () => {
      store.getState().addToast('info', 'Custom', 1500);

      expect(store.getState().toasts[0].duration).toBe(1500);
    });

    it('should auto-remove toast after its duration expires', () => {
      store.getState().addToast('success', 'Vanish');

      expect(store.getState().toasts).toHaveLength(1);

      vi.advanceTimersByTime(3000);

      expect(store.getState().toasts).toHaveLength(0);
    });

    it('should not auto-remove toast when duration is 0', () => {
      store.getState().addToast('info', 'Persist', 0);

      expect(store.getState().toasts).toHaveLength(1);

      // Advance a very long time
      vi.advanceTimersByTime(60000);

      expect(store.getState().toasts).toHaveLength(1);
      expect(store.getState().toasts[0].message).toBe('Persist');
    });

    it('should auto-remove toast with custom duration', () => {
      store.getState().addToast('info', 'Custom timer', 2000);

      vi.advanceTimersByTime(1999);
      expect(store.getState().toasts).toHaveLength(1);

      vi.advanceTimersByTime(1);
      expect(store.getState().toasts).toHaveLength(0);
    });
  });

  describe('removeToast', () => {
    it('should remove the specified toast by id', () => {
      store.getState().addToast('info', 'A');
      store.getState().addToast('warning', 'B');

      const toasts = store.getState().toasts;
      expect(toasts).toHaveLength(2);

      store.getState().removeToast(toasts[0].id);

      const remaining = store.getState().toasts;
      expect(remaining).toHaveLength(1);
      expect(remaining[0].message).toBe('B');
    });

    it('should do nothing when removing a non-existent id', () => {
      store.getState().addToast('info', 'Keep');

      store.getState().removeToast('non-existent-id');

      expect(store.getState().toasts).toHaveLength(1);
    });
  });

  describe('multiple toasts', () => {
    it('should manage multiple toasts concurrently', () => {
      store.getState().addToast('success', 'First');   // 3000ms
      store.getState().addToast('error', 'Second');     // 6000ms
      store.getState().addToast('info', 'Third', 0);   // never

      expect(store.getState().toasts).toHaveLength(3);

      // After 3000ms, success toast should be removed
      vi.advanceTimersByTime(3000);
      expect(store.getState().toasts).toHaveLength(2);
      expect(store.getState().toasts.map((t) => t.message)).toEqual(['Second', 'Third']);

      // After another 3000ms (total 6000ms), error toast should be removed
      vi.advanceTimersByTime(3000);
      expect(store.getState().toasts).toHaveLength(1);
      expect(store.getState().toasts[0].message).toBe('Third');
    });

    it('should allow manual removal before auto-expiry', () => {
      store.getState().addToast('error', 'Manual remove');

      const id = store.getState().toasts[0].id;
      store.getState().removeToast(id);

      expect(store.getState().toasts).toHaveLength(0);

      // Auto-remove timer fires but toast is already gone — no error
      vi.advanceTimersByTime(6000);
      expect(store.getState().toasts).toHaveLength(0);
    });
  });
});
