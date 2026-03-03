import { useEffect, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { useFlowStore, useFlowStoreApi } from '../store';
import { configureAutoSave, autoSave, saveManualVersion } from '../services/persistenceService';

/**
 * 持久化 hook：手动保存、自动保存监听、关闭前提醒。
 *
 * 在 EditorPage 中调用一次即可。
 * 返回 save 回调供快捷键等场景使用。
 */
export function usePersistence(): { save: () => void } {
  const { t } = useTranslation();
  const currentProjectId = useFlowStore((s) => s.currentProjectId);
  const currentGraphId = useFlowStore((s) => s.currentGraphId);
  const currentProjectName = useFlowStore((s) => s.currentProjectName);
  const setDirty = useFlowStore((s) => s.setDirty);
  const setSaving = useFlowStore((s) => s.setSaving);
  const setLastSavedAt = useFlowStore((s) => s.setLastSavedAt);
  const isDirty = useFlowStore((s) => s.isDirty);
  const addToast = useFlowStore((s) => s.addToast);
  const storeApi = useFlowStoreApi();

  // ── 1. 配置自动保存目标 ──────────────────────────────────────
  useEffect(() => {
    if (currentProjectId && currentGraphId && currentProjectName) {
      configureAutoSave(storeApi, currentProjectId, currentGraphId, currentProjectName);
    }
  }, [currentProjectId, currentGraphId, currentProjectName, storeApi]);

  // ── 2. 监听 store 变化，标记 dirty + 触发 autoSave ──────────
  useEffect(() => {
    if (!currentProjectId || !currentGraphId) return;

    let prevNodes = storeApi.getState().nodes;
    let prevEdges = storeApi.getState().edges;
    let prevLayers = storeApi.getState().layers;
    let prevOverrides = storeApi.getState().manualOverrides;
    let prevLayerOverrides = storeApi.getState().layerManualOverrides;

    const unsub = storeApi.subscribe((state) => {
      const changed =
        state.nodes !== prevNodes ||
        state.edges !== prevEdges ||
        state.layers !== prevLayers ||
        state.manualOverrides !== prevOverrides ||
        state.layerManualOverrides !== prevLayerOverrides;

      if (changed) {
        prevNodes = state.nodes;
        prevEdges = state.edges;
        prevLayers = state.layers;
        prevOverrides = state.manualOverrides;
        prevLayerOverrides = state.layerManualOverrides;
        setDirty(true);
        autoSave(storeApi);
      }
    });

    return unsub;
  }, [currentProjectId, currentGraphId, setDirty, storeApi]);

  // ── 3. beforeunload 关闭前提醒 ──────────────────────────────
  useEffect(() => {
    if (!isDirty) return;

    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
    };
    window.addEventListener('beforeunload', handler);
    return () => {
      window.removeEventListener('beforeunload', handler);
    };
  }, [isDirty]);

  // ── 4. 手动保存 ─────────────────────────────────────────────
  const save = useCallback(() => {
    if (!currentProjectId || !currentGraphId || !currentProjectName) return;
    setSaving(true);
    saveManualVersion(storeApi, currentProjectId, currentGraphId, currentProjectName)
      .then(() => {
        setLastSavedAt(Date.now());
        addToast('success', t('toast.saveSuccess'));
      })
      .catch((err: unknown) => {
        console.error('保存失败:', err);
        addToast('error', t('toast.saveFailed'));
      })
      .finally(() => {
        setSaving(false);
      });
  }, [
    currentProjectId,
    currentGraphId,
    currentProjectName,
    setSaving,
    setLastSavedAt,
    addToast,
    t,
    storeApi,
  ]);

  return { save };
}
