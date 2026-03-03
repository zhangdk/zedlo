/* eslint-disable react-refresh/only-export-components */
import { createContext, useContext, useState, type ReactNode } from 'react';
import { useStore as useZustandStore, type StoreApi } from 'zustand';
import { createStore } from 'zustand/vanilla';
import { createGraphSlice, type GraphSlice } from './graphSlice';
import { createLayoutSlice, type LayoutSlice } from './layoutSlice';
import { createSelectionSlice, type SelectionSlice } from './selectionSlice';
import { createCameraSlice, type CameraSlice } from './cameraSlice';
import { createUISlice, type UISlice } from './uiSlice';
import { createAppSlice, type AppSlice } from './appSlice';
import { createToastSlice, type ToastSlice } from './toastSlice';
import { createHistorySlice, type HistorySlice } from './historySlice';

export type StoreState = GraphSlice &
  LayoutSlice &
  SelectionSlice &
  CameraSlice &
  UISlice &
  AppSlice &
  ToastSlice &
  HistorySlice;

export type FlowStore = StoreApi<StoreState>;

export function createFlowStore(): FlowStore {
  return createStore<StoreState>((...a) => ({
    ...createGraphSlice(...a),
    ...createLayoutSlice(...a),
    ...createSelectionSlice(...a),
    ...createCameraSlice(...a),
    ...createUISlice(...a),
    ...createAppSlice(...a),
    ...createToastSlice(...a),
    ...createHistorySlice(...a),
  }));
}

const FlowStoreContext = createContext<FlowStore | null>(null);

export function FlowStoreProvider({
  store: externalStore,
  children,
}: {
  store?: FlowStore;
  children: ReactNode;
}) {
  const [store] = useState(() => externalStore ?? createFlowStore());
  return <FlowStoreContext.Provider value={store}>{children}</FlowStoreContext.Provider>;
}

/** 替代 useStore(selector) — React 组件中使用 */
export function useFlowStore<T>(selector: (state: StoreState) => T): T {
  const store = useContext(FlowStoreContext);
  if (!store) throw new Error('useFlowStore must be used within <FlowStoreProvider>');
  return useZustandStore(store, selector);
}

/** 获取 store API — 用于回调中的 getState/setState/subscribe */
export function useFlowStoreApi(): FlowStore {
  const store = useContext(FlowStoreContext);
  if (!store) throw new Error('useFlowStoreApi must be used within <FlowStoreProvider>');
  return store;
}
