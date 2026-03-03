import { useTranslation } from 'react-i18next';
import { useFlowStore, useFlowStoreApi } from '../../store';
import type { ActiveTool } from '../../store/uiSlice';
import { getLayout } from '../../layouts';
import { AddLayerCommand, RelayoutCommand } from '../../commands';
import { computeFitToView } from '../../utils/cameraUtils';

interface ToolButton {
  tool: ActiveTool;
  icon: string;
  label: string;
  shortcut: string;
}

interface InstantAction {
  key: string;
  icon: string;
  label: string;
  shortcut?: string;
  action: () => void;
}

export function Toolbar() {
  const { t } = useTranslation();
  const storeApi = useFlowStoreApi();
  const activeTool = useFlowStore((s) => s.activeTool);
  const setActiveTool = useFlowStore((s) => s.setActiveTool);
  const layers = useFlowStore((s) => s.layers);
  const nodes = useFlowStore((s) => s.nodes);
  const edges = useFlowStore((s) => s.edges);
  const resetCamera = useFlowStore((s) => s.resetCamera);
  const execute = useFlowStore((s) => s.execute);
  const canUndo = useFlowStore((s) => s.canUndo);
  const canRedo = useFlowStore((s) => s.canRedo);
  const undo = useFlowStore((s) => s.undo);
  const redo = useFlowStore((s) => s.redo);
  const getEffectiveNodePositions = useFlowStore((s) => s.getEffectiveNodePositions);
  const fov = useFlowStore((s) => s.fov);
  const setCameraPosition = useFlowStore((s) => s.setCameraPosition);
  const setCameraTarget = useFlowStore((s) => s.setCameraTarget);
  const bumpCameraVersion = useFlowStore((s) => s.bumpCameraVersion);
  const activeLayout = useFlowStore((s) => s.activeLayout);
  const viewMode = useFlowStore((s) => s.viewMode);
  const setViewMode = useFlowStore((s) => s.setViewMode);

  // 模式工具按钮列表（在组件内构造以使用 t()）
  // add-node 已移至 ShapePanel（拖拽创建），此处只保留模式切换工具
  const modeTools: ToolButton[] = [
    { tool: 'select', icon: '↖', label: t('toolbar.select'), shortcut: 'V' },
    { tool: 'add-edge', icon: '╱', label: t('toolbar.addEdge'), shortcut: 'E' },
    { tool: 'pan', icon: '✋', label: t('toolbar.pan'), shortcut: 'H' },
    { tool: 'waypoint', icon: '◆', label: t('toolbar.waypoint'), shortcut: 'W' },
  ];

  // 即时操作按钮列表
  const instantActions: InstantAction[] = [
    {
      key: 'add-layer',
      icon: '⊞',
      label: t('toolbar.addLayer'),
      action: () => {
        const maxZIndex = layers.reduce((max, l) => Math.max(max, l.zIndex), -1);
        execute(
          new AddLayerCommand(storeApi, {
            id: `layer-${Date.now()}`,
            label: t('toolbar.newLayerLabel'),
            zIndex: maxZIndex + 1,
            color: '#6366f1',
            opacity: 0.15,
          }),
        );
      },
    },
    {
      key: 're-layout',
      icon: '⟳',
      label: t('toolbar.reLayout'),
      action: () => {
        const algo = getLayout(activeLayout);
        if (algo) {
          const confirmed = window.confirm(t('toolbar.relayoutConfirm'));
          if (confirmed) {
            const graph = { version: '2.0.0', layers, nodes, edges };
            const result = algo.compute(graph);
            execute(new RelayoutCommand(storeApi, result));
          }
        }
      },
    },
    {
      key: 'fit-view',
      icon: '◎',
      label: t('toolbar.fitView'),
      shortcut: 'F',
      action: () => {
        const positions = getEffectiveNodePositions();
        const result = computeFitToView(positions, fov);
        if (result) {
          setCameraPosition(result.position);
          setCameraTarget(result.target);
          bumpCameraVersion();
        } else {
          resetCamera();
        }
      },
    },
    {
      key: 'reset-camera',
      icon: 'R',
      label: t('toolbar.resetCamera'),
      shortcut: 'R',
      action: () => {
        resetCamera();
      },
    },
  ];

  return (
    <>
      {modeTools.map((tool) => (
        <button
          key={tool.tool}
          className={`toolbar__button${activeTool === tool.tool ? ' toolbar__button--active' : ''}`}
          onClick={() => setActiveTool(tool.tool)}
          aria-label={`${tool.label} (${tool.shortcut})`}
          aria-pressed={activeTool === tool.tool}
        >
          {tool.icon}
          <span className="toolbar__tooltip">
            {tool.label} ({tool.shortcut})
          </span>
        </button>
      ))}
      <div className="toolbar__separator" role="separator" />
      <button
        className="toolbar__button"
        disabled={!canUndo}
        onClick={undo}
        aria-label={`${t('toolbar.undo')} (Ctrl+Z)`}
      >
        ↩<span className="toolbar__tooltip">{t('toolbar.undo')} (Ctrl+Z)</span>
      </button>
      <button
        className="toolbar__button"
        disabled={!canRedo}
        onClick={redo}
        aria-label={`${t('toolbar.redo')} (Ctrl+Shift+Z)`}
      >
        ↪<span className="toolbar__tooltip">{t('toolbar.redo')} (Ctrl+Shift+Z)</span>
      </button>
      <div className="toolbar__separator" role="separator" />
      <button
        className={`toolbar__button${viewMode === '2d' ? ' toolbar__button--active' : ''}`}
        onClick={() => setViewMode(viewMode === '3d' ? '2d' : '3d')}
        aria-label={t('toolbar.viewMode')}
        aria-pressed={viewMode === '2d'}
      >
        {viewMode === '3d' ? '2D' : '3D'}
        <span className="toolbar__tooltip">{t('toolbar.viewMode')}</span>
      </button>
      <div className="toolbar__separator" role="separator" />
      {instantActions.map((a) => (
        <button
          key={a.key}
          className="toolbar__button"
          onClick={a.action}
          aria-label={a.shortcut ? `${a.label} (${a.shortcut})` : a.label}
        >
          {a.icon}
          <span className="toolbar__tooltip">
            {a.label}
            {a.shortcut ? ` (${a.shortcut})` : ''}
          </span>
        </button>
      ))}
    </>
  );
}
