import { useState, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { useFlowStore, useFlowStoreApi } from '../../store';
import type { FlowStore } from '../../store';
import { exportGraphJSON } from '../../services/persistenceService';
import { ExportDialog } from './ExportDialog';
import { getLayout } from '../../layouts';
import {
  AddLayerCommand,
  RelayoutCommand,
  RemoveNodeCommand,
  RemoveEdgeCommand,
  RemoveLayerCommand,
  CompoundCommand,
} from '../../commands';
import { ImportDialog } from '../import/ImportDialog';
import { VersionHistoryPanel } from './VersionHistoryPanel';
import { EmbedDialog } from './EmbedDialog';
import type { Command, Vec3 } from '../../types';

interface MenuBarProps {
  onSave?: () => void;
}

function computeFitToView(
  positions: Map<string, Vec3>,
  fov: number,
): { position: Vec3; target: Vec3 } | null {
  if (positions.size === 0) return null;

  let minX = Infinity,
    maxX = -Infinity;
  let minY = Infinity,
    maxY = -Infinity;
  let minZ = Infinity,
    maxZ = -Infinity;

  for (const pos of positions.values()) {
    minX = Math.min(minX, pos.x);
    maxX = Math.max(maxX, pos.x);
    minY = Math.min(minY, pos.y);
    maxY = Math.max(maxY, pos.y);
    minZ = Math.min(minZ, pos.z);
    maxZ = Math.max(maxZ, pos.z);
  }

  const centerX = (minX + maxX) / 2;
  const centerY = (minY + maxY) / 2;
  const centerZ = (minZ + maxZ) / 2;

  const sizeX = maxX - minX + 6;
  const sizeY = maxY - minY + 6;
  const sizeZ = maxZ - minZ + 6;
  const radius = Math.sqrt(sizeX * sizeX + sizeY * sizeY + sizeZ * sizeZ) / 2;

  const fovRad = (fov * Math.PI) / 180;
  const distance = (radius / Math.tan(fovRad / 2)) * 1.2;

  const offset = distance / Math.sqrt(3);

  return {
    position: { x: centerX + offset, y: centerY + offset, z: centerZ + offset },
    target: { x: centerX, y: centerY, z: centerZ },
  };
}

function deleteSelected(storeApi: FlowStore): void {
  const s = storeApi.getState();
  const cmds: Command[] = [];
  if (s.selectedNodeIds.size > 0) {
    for (const id of s.selectedNodeIds) {
      cmds.push(new RemoveNodeCommand(storeApi, id));
    }
  }
  if (s.selectedEdgeId) {
    cmds.push(new RemoveEdgeCommand(storeApi, s.selectedEdgeId));
  }
  if (s.selectedLayerId) {
    cmds.push(new RemoveLayerCommand(storeApi, s.selectedLayerId));
  }
  if (cmds.length > 0) {
    s.execute(cmds.length === 1 ? cmds[0] : new CompoundCommand(cmds));
  }
  s.clearSelection();
}

function selectAll(storeApi: FlowStore): void {
  const s = storeApi.getState();
  for (const node of s.nodes) {
    s.selectNode(node.id, true);
  }
}

export function MenuBar({ onSave }: MenuBarProps) {
  const { t } = useTranslation();
  const storeApi = useFlowStoreApi();
  const currentProjectName = useFlowStore((s) => s.currentProjectName);
  const currentProjectId = useFlowStore((s) => s.currentProjectId);
  const currentGraphId = useFlowStore((s) => s.currentGraphId);
  const isDirty = useFlowStore((s) => s.isDirty);
  const isSaving = useFlowStore((s) => s.isSaving);
  const navigateToProjectList = useFlowStore((s) => s.navigateToProjectList);
  const addToast = useFlowStore((s) => s.addToast);
  const isPanelOpen = useFlowStore((s) => s.isPanelOpen);
  const togglePanel = useFlowStore((s) => s.togglePanel);
  const canUndo = useFlowStore((s) => s.canUndo);
  const canRedo = useFlowStore((s) => s.canRedo);
  const undo = useFlowStore((s) => s.undo);
  const redo = useFlowStore((s) => s.redo);
  const snapToGrid = useFlowStore((s) => s.snapToGrid);
  const setSnapToGrid = useFlowStore((s) => s.setSnapToGrid);
  const activeLayout = useFlowStore((s) => s.activeLayout);
  const setActiveLayout = useFlowStore((s) => s.setActiveLayout);
  const layers = useFlowStore((s) => s.layers);
  const nodes = useFlowStore((s) => s.nodes);
  const edges = useFlowStore((s) => s.edges);
  const execute = useFlowStore((s) => s.execute);
  const resetCamera = useFlowStore((s) => s.resetCamera);
  const getEffectiveNodePositions = useFlowStore((s) => s.getEffectiveNodePositions);
  const fov = useFlowStore((s) => s.fov);
  const setCameraPosition = useFlowStore((s) => s.setCameraPosition);
  const setCameraTarget = useFlowStore((s) => s.setCameraTarget);
  const bumpCameraVersion = useFlowStore((s) => s.bumpCameraVersion);
  const selectedNodeIds = useFlowStore((s) => s.selectedNodeIds);
  const selectedEdgeId = useFlowStore((s) => s.selectedEdgeId);
  const selectedLayerId = useFlowStore((s) => s.selectedLayerId);
  const setOnboardingCompleted = useFlowStore((s) => s.setOnboardingCompleted);

  const [openMenu, setOpenMenu] = useState<string | null>(null);
  const [showImport, setShowImport] = useState(false);
  const [showVersionHistory, setShowVersionHistory] = useState(false);
  const [showEmbed, setShowEmbed] = useState(false);
  const [showExport, setShowExport] = useState(false);
  const menubarRef = useRef<HTMLDivElement>(null);

  // Close menu on Escape or click outside
  useEffect(() => {
    if (!openMenu) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenMenu(null);
    };

    const handleMouseDown = (e: MouseEvent) => {
      if (menubarRef.current && !menubarRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('mousedown', handleMouseDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('mousedown', handleMouseDown);
    };
  }, [openMenu]);

  const handleMenuClick = (menu: string) => {
    setOpenMenu((prev) => (prev === menu ? null : menu));
  };

  const closeAndRun = (fn: () => void) => {
    setOpenMenu(null);
    fn();
  };

  const handleBack = () => {
    if (isDirty) {
      const confirmed = window.confirm(t('topbar.unsavedConfirm'));
      if (!confirmed) return;
    }
    navigateToProjectList();
  };

  const handleExportJSON = () => {
    if (!currentGraphId) return;
    try {
      const json = exportGraphJSON(currentGraphId);
      const projectName = currentProjectName ?? 'graph';
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${projectName}.o3df.json`;
      a.click();
      URL.revokeObjectURL(url);
      addToast('success', t('toast.exportSuccess'));
    } catch (err: unknown) {
      console.error('导出失败:', err);
      addToast('error', t('toast.exportFailed'));
    }
  };

  const handleFitView = () => {
    const positions = getEffectiveNodePositions();
    const result = computeFitToView(positions, fov);
    if (result) {
      setCameraPosition(result.position);
      setCameraTarget(result.target);
      bumpCameraVersion();
    } else {
      resetCamera();
    }
  };

  const handleReLayout = () => {
    const algo = getLayout(activeLayout);
    if (algo) {
      const confirmed = window.confirm(t('toolbar.relayoutConfirm'));
      if (confirmed) {
        const graph = { version: '2.0.0', layers, nodes, edges };
        const result = algo.compute(graph);
        execute(new RelayoutCommand(storeApi, result));
      }
    }
  };

  const handleAddLayer = () => {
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
  };

  const hasSelection =
    selectedNodeIds.size > 0 || selectedEdgeId !== null || selectedLayerId !== null;

  const title = currentProjectName ?? t('topbar.untitled');

  const menus: { key: string; label: string; items: MenuItemDef[] }[] = [
    {
      key: 'file',
      label: t('menubar.file'),
      items: [
        { label: t('menubar.backToProjects'), action: handleBack },
        { type: 'separator' },
        {
          label: t('menubar.save'),
          shortcut: 'Ctrl+S',
          action: () => onSave?.(),
          disabled: isSaving,
        },
        { type: 'separator' },
        { label: t('menubar.import'), action: () => setShowImport(true) },
        { label: t('menubar.exportJSON'), action: handleExportJSON },
        { label: t('menubar.exportPNG'), action: () => setShowExport(true) },
        { type: 'separator' },
        { label: t('menubar.embed'), action: () => setShowEmbed(true) },
      ],
    },
    {
      key: 'edit',
      label: t('menubar.edit'),
      items: [
        { label: t('menubar.undo'), shortcut: 'Ctrl+Z', action: undo, disabled: !canUndo },
        { label: t('menubar.redo'), shortcut: 'Ctrl+Shift+Z', action: redo, disabled: !canRedo },
        { type: 'separator' },
        { label: t('menubar.selectAll'), shortcut: 'Ctrl+A', action: () => selectAll(storeApi) },
        {
          label: t('menubar.deleteSelected'),
          shortcut: 'Del',
          action: () => deleteSelected(storeApi),
          disabled: !hasSelection,
        },
      ],
    },
    {
      key: 'view',
      label: t('menubar.view'),
      items: [
        { label: t('menubar.fitView'), shortcut: 'F', action: handleFitView },
        { label: t('menubar.resetCamera'), shortcut: 'R', action: resetCamera },
        { type: 'separator' },
        {
          label: t('menubar.snapToGrid'),
          checked: snapToGrid,
          action: () => setSnapToGrid(!snapToGrid),
        },
        { label: t('menubar.propertiesPanel'), checked: isPanelOpen, action: togglePanel },
        { type: 'separator' },
        {
          label: t('menubar.versionHistory'),
          action: () => setShowVersionHistory(!showVersionHistory),
        },
        { type: 'separator' },
        {
          label: t('menubar.showOnboarding'),
          action: () => setOnboardingCompleted(false),
        },
      ],
    },
    {
      key: 'format',
      label: t('menubar.format'),
      items: [
        {
          label: t('menubar.hierarchicalLayout'),
          checked: activeLayout === 'hierarchical',
          action: () => setActiveLayout('hierarchical'),
        },
        {
          label: t('menubar.forceDirectedLayout'),
          checked: activeLayout === 'force-directed',
          action: () => setActiveLayout('force-directed'),
        },
        { type: 'separator' },
        { label: t('menubar.addLayer'), action: handleAddLayer },
        { label: t('menubar.reLayout'), action: handleReLayout },
      ],
    },
  ];

  return (
    <div className="menubar" ref={menubarRef}>
      <div className="menubar__logo" role="banner">
        <span>Zedlo</span>
        <span className="menubar__title" aria-live="polite">
          {title}
          {isDirty ? ' *' : ''}
        </span>
      </div>
      <div className="menubar__divider" />

      {menus.map((menu) => (
        <div className="menubar__menu" key={menu.key}>
          <button
            className={`menubar__trigger${openMenu === menu.key ? ' menubar__trigger--open' : ''}`}
            onClick={() => handleMenuClick(menu.key)}
            onMouseEnter={() => {
              if (openMenu && openMenu !== menu.key) setOpenMenu(menu.key);
            }}
          >
            {menu.label}
          </button>
          {openMenu === menu.key && (
            <div className="menubar__dropdown" role="menu">
              {menu.items.map((item, i) =>
                item.type === 'separator' ? (
                  <div key={i} className="menubar__separator" role="separator" />
                ) : (
                  <button
                    key={i}
                    className={`menubar__item${item.checked === true ? ' menubar__item--check' : ''}${item.checked === false ? ' menubar__item--unchecked' : ''}${item.checked === undefined ? '' : ''}`}
                    role="menuitem"
                    disabled={item.disabled}
                    onClick={() => closeAndRun(item.action!)}
                  >
                    <span>{item.label}</span>
                    {item.shortcut && (
                      <span className="menubar__item-shortcut">{item.shortcut}</span>
                    )}
                  </button>
                ),
              )}
            </div>
          )}
        </div>
      ))}

      <div className="menubar__spacer" />

      <ImportDialog
        open={showImport}
        onClose={() => setShowImport(false)}
        projectId={currentProjectId ?? undefined}
        storeApi={storeApi}
      />

      {showVersionHistory && <VersionHistoryPanel onClose={() => setShowVersionHistory(false)} />}

      <EmbedDialog
        open={showEmbed}
        onClose={() => setShowEmbed(false)}
        graphId={currentGraphId ?? ''}
      />

      <ExportDialog
        open={showExport}
        onClose={() => setShowExport(false)}
        projectName={currentProjectName ?? 'zedlo'}
      />
    </div>
  );
}

type MenuItemDef =
  | {
      type: 'separator';
      label?: never;
      action?: never;
      shortcut?: never;
      disabled?: never;
      checked?: never;
    }
  | {
      type?: never;
      label: string;
      action: () => void;
      shortcut?: string;
      disabled?: boolean;
      checked?: boolean;
    };
