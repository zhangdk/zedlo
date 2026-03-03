import { useEffect, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { useFlowStore, useFlowStoreApi } from '../../store';
import type { ContextMenuState } from '../../store/uiSlice';
import {
  RemoveNodeCommand,
  RemoveEdgeCommand,
  RemoveLayerCommand,
  UpdateEdgeCommand,
  AddNodeCommand,
  CompoundCommand,
} from '../../commands';
import type { Command, FlowNode } from '../../types';
import './context-menu.css';

interface MenuItem {
  label: string;
  action: () => void;
  disabled?: boolean;
}

interface MenuSeparator {
  type: 'separator';
}

type MenuEntry = MenuItem | MenuSeparator;

function isSeparator(entry: MenuEntry): entry is MenuSeparator {
  return 'type' in entry && entry.type === 'separator';
}

export function ContextMenu() {
  const { t } = useTranslation();
  const contextMenu = useFlowStore((s) => s.contextMenu);
  const closeContextMenu = useFlowStore((s) => s.closeContextMenu);
  const storeApi = useFlowStoreApi();
  const menuRef = useRef<HTMLDivElement>(null);

  // Close on click outside or Escape
  useEffect(() => {
    if (!contextMenu) return;

    const handleMouseDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        closeContextMenu();
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeContextMenu();
    };

    // Use setTimeout to avoid closing immediately from the same click
    const timer = setTimeout(() => {
      window.addEventListener('mousedown', handleMouseDown);
      window.addEventListener('keydown', handleKeyDown);
    }, 0);

    return () => {
      clearTimeout(timer);
      window.removeEventListener('mousedown', handleMouseDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [contextMenu, closeContextMenu]);

  const runAndClose = useCallback(
    (fn: () => void) => {
      closeContextMenu();
      fn();
    },
    [closeContextMenu],
  );

  if (!contextMenu) return null;

  const items = buildMenuItems(contextMenu, storeApi, t, runAndClose);

  // Clamp position to viewport
  const x = Math.min(contextMenu.x, window.innerWidth - 200);
  const y = Math.min(contextMenu.y, window.innerHeight - items.length * 32);

  return createPortal(
    <div ref={menuRef} className="context-menu" style={{ left: x, top: y }} role="menu">
      {items.map((item, i) =>
        isSeparator(item) ? (
          <div key={i} className="context-menu__separator" role="separator" />
        ) : (
          <button
            key={i}
            className="context-menu__item"
            role="menuitem"
            disabled={item.disabled}
            onClick={() => item.action()}
          >
            {item.label}
          </button>
        ),
      )}
    </div>,
    document.body,
  );
}

function buildMenuItems(
  menu: ContextMenuState,
  storeApi: ReturnType<typeof useFlowStoreApi>,
  t: (key: string) => string,
  runAndClose: (fn: () => void) => void,
): MenuEntry[] {
  const s = storeApi.getState();

  switch (menu.type) {
    case 'node': {
      const nodeId = menu.targetId!;
      return [
        {
          label: t('contextMenu.editLabel'),
          action: () => runAndClose(() => s.setEditingLabel(`node-${nodeId}`)),
        },
        { type: 'separator' },
        {
          label: t('contextMenu.delete'),
          action: () =>
            runAndClose(() => {
              s.execute(new RemoveNodeCommand(storeApi, nodeId));
              s.clearSelection();
            }),
        },
      ];
    }
    case 'edge': {
      const edgeId = menu.targetId!;
      const edge = s.edges.find((e) => e.id === edgeId);
      const hasWaypoints = edge?.controlPoints && edge.controlPoints.length > 0;
      const items: MenuEntry[] = [
        {
          label: t('contextMenu.editLabel'),
          action: () => runAndClose(() => s.setEditingLabel(`edge-${edgeId}`)),
        },
        {
          label: t('contextMenu.reverseEdge'),
          action: () =>
            runAndClose(() => {
              if (edge) {
                s.execute(
                  new UpdateEdgeCommand(storeApi, edgeId, {
                    source: edge.target,
                    target: edge.source,
                  }),
                );
              }
            }),
          disabled: !edge,
        },
      ];
      if (hasWaypoints) {
        items.push({
          label: t('contextMenu.clearWaypoints'),
          action: () =>
            runAndClose(() => {
              s.execute(new UpdateEdgeCommand(storeApi, edgeId, { controlPoints: undefined }));
            }),
        });
      }
      items.push({ type: 'separator' });
      items.push({
        label: t('contextMenu.delete'),
        action: () =>
          runAndClose(() => {
            s.execute(new RemoveEdgeCommand(storeApi, edgeId));
            s.clearSelection();
          }),
      });
      return items;
    }
    case 'layer': {
      const layerId = menu.targetId!;
      return [
        {
          label: t('contextMenu.editLabel'),
          action: () => runAndClose(() => s.setEditingLabel(`layer-${layerId}`)),
        },
        { type: 'separator' },
        {
          label: t('contextMenu.deleteLayer'),
          action: () =>
            runAndClose(() => {
              s.execute(new RemoveLayerCommand(storeApi, layerId));
              s.clearSelection();
            }),
          disabled: s.layers.length <= 1,
        },
      ];
    }
    case 'canvas': {
      return [
        {
          label: t('contextMenu.addNode'),
          action: () =>
            runAndClose(() => {
              const defaultLayerId = s.layers[0]?.id;
              if (!defaultLayerId) return;
              const newNode: FlowNode = {
                id: `node-${Date.now()}`,
                label: t('editor.newNode'),
                layerId: defaultLayerId,
                shape: 'box',
                color: '#4a90d9',
              };
              const layerPos = s.getEffectiveLayerPositions().get(defaultLayerId);
              const pos = { x: 0, y: layerPos?.y ?? 0, z: 0 };
              s.execute(new AddNodeCommand(storeApi, newNode, pos));
              s.selectNode(newNode.id);
            }),
        },
        { type: 'separator' },
        {
          label: t('contextMenu.selectAll'),
          action: () =>
            runAndClose(() => {
              for (const node of s.nodes) {
                s.selectNode(node.id, true);
              }
            }),
          disabled: s.nodes.length === 0,
        },
        {
          label: t('contextMenu.deleteSelected'),
          action: () =>
            runAndClose(() => {
              const cmds: Command[] = [];
              for (const id of s.selectedNodeIds) {
                cmds.push(new RemoveNodeCommand(storeApi, id));
              }
              if (s.selectedEdgeId) {
                cmds.push(new RemoveEdgeCommand(storeApi, s.selectedEdgeId));
              }
              if (cmds.length > 0) {
                s.execute(cmds.length === 1 ? cmds[0] : new CompoundCommand(cmds));
              }
              s.clearSelection();
            }),
          disabled: s.selectedNodeIds.size === 0 && !s.selectedEdgeId,
        },
      ];
    }
    default:
      return [];
  }
}
