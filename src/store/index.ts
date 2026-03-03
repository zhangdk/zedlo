// Re-export slice types
export type { GraphSlice } from './graphSlice';
export type { LayoutSlice } from './layoutSlice';
export type { SelectionSlice } from './selectionSlice';
export type { CameraSlice } from './cameraSlice';
export type { UISlice } from './uiSlice';
export type { AppSlice } from './appSlice';
export type { ToastSlice } from './toastSlice';
export type { HistorySlice } from './historySlice';

// Core store API
export {
  createFlowStore,
  FlowStoreProvider,
  useFlowStore,
  useFlowStoreApi,
} from './StoreContext';
export type { StoreState, FlowStore } from './StoreContext';

// 主应用单例 store — 供 main.tsx 的 Provider 使用
import { createFlowStore } from './StoreContext';
export const appStore = createFlowStore();
