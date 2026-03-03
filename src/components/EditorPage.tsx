import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { SpaceCanvas } from './SpaceCanvas';
import { SceneSetup } from './SceneSetup';
import { FlowGraph3D } from './FlowGraph3D';
import { BoxSelection } from './BoxSelection';
import { ErrorBoundary } from './ErrorBoundary';
import { EditorLayout } from './editor/EditorLayout';
import { Toolbar } from './editor/Toolbar';
import { PropertiesPanel } from './editor/PropertiesPanel';
import { useFlowStore, useFlowStoreApi } from '../store';
import { useKeyboardShortcuts } from '../hooks/useKeyboardShortcuts';
import { usePersistence } from '../hooks/usePersistence';
import { loadGraph } from '../services/persistenceService';

export function EditorPage() {
  const { t } = useTranslation();
  const currentGraphId = useFlowStore((s) => s.currentGraphId);
  const addToast = useFlowStore((s) => s.addToast);
  const storeApi = useFlowStoreApi();
  const loadedGraphId = useRef<string | null>(null);

  useEffect(() => {
    if (currentGraphId && loadedGraphId.current !== currentGraphId) {
      loadedGraphId.current = currentGraphId;
      loadGraph(storeApi, currentGraphId).catch((err: unknown) => {
        console.error('加载图数据失败:', err);
        addToast('error', t('toast.loadGraphFailed'));
        // 重置以允许重试
        loadedGraphId.current = null;
      });
    }
  }, [currentGraphId, addToast, t, storeApi]);

  const { save } = usePersistence();

  useKeyboardShortcuts({ save });

  return (
    <EditorLayout toolbar={<Toolbar />} panel={<PropertiesPanel />} onSave={save}>
      <ErrorBoundary variant="canvas">
        <SpaceCanvas>
          <SceneSetup />
          <FlowGraph3D />
        </SpaceCanvas>
        <BoxSelection />
      </ErrorBoundary>
    </EditorLayout>
  );
}
