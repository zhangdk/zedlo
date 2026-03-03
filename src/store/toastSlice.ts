import type { StateCreator } from 'zustand';

export type ToastType = 'success' | 'error' | 'info' | 'warning';

export interface Toast {
  id: string;
  type: ToastType;
  message: string;
  /** 自动关闭延迟（ms），0 表示不自动关闭 */
  duration: number;
}

export interface ToastSlice {
  toasts: Toast[];
  addToast: (type: ToastType, message: string, duration?: number) => void;
  removeToast: (id: string) => void;
}

const DEFAULT_DURATION: Record<ToastType, number> = {
  success: 3000,
  info: 4000,
  warning: 5000,
  error: 6000,
};

let toastCounter = 0;

export const createToastSlice: StateCreator<ToastSlice, [], [], ToastSlice> = (set) => ({
  toasts: [],

  addToast: (type, message, duration?) => {
    const id = `toast-${++toastCounter}`;
    const finalDuration = duration ?? DEFAULT_DURATION[type];

    set((state) => ({
      toasts: [...state.toasts, { id, type, message, duration: finalDuration }],
    }));

    if (finalDuration > 0) {
      setTimeout(() => {
        set((state) => ({
          toasts: state.toasts.filter((t) => t.id !== id),
        }));
      }, finalDuration);
    }
  },

  removeToast: (id) => {
    set((state) => ({
      toasts: state.toasts.filter((t) => t.id !== id),
    }));
  },
});
