import { useEffect } from 'react';
import { useFlowStore, useFlowStoreApi } from '../store';
import type { FlowStore } from '../store';
import {
  RemoveNodeCommand,
  RemoveEdgeCommand,
  RemoveLayerCommand,
  MoveNodeCommand,
  UpdateEdgeCommand,
  CompoundCommand,
} from '../commands';
import type { ActiveTool } from '../store/uiSlice';
import type { Command, Vec3 } from '../types';
import { computeFitToView, computeZoom, computePan, computePresetView } from '../utils/cameraUtils';

/** Tags whose focus should suppress keyboard shortcuts */
const INPUT_TAGS = new Set(['INPUT', 'TEXTAREA', 'SELECT']);

/** Zoom step per keypress (15% closer/further) */
const ZOOM_STEP = 0.15;
/** Pan step per keypress (world units) */
const PAN_STEP = 1;

/**
 * Context snapshot passed to handleKeyDown so it can be tested as a pure function.
 */
export interface ShortcutContext {
  selectedNodeIds: Set<string>;
  selectedEdgeId: string | null;
  selectedLayerId: string | null;
  activeTool: ActiveTool;
  nodes: { id: string }[];
  edges: { id: string; source: string; target: string; controlPoints?: Vec3[] }[];
  selectNode: (id: string, multi?: boolean) => void;
  clearSelection: () => void;
  setActiveTool: (tool: ActiveTool) => void;
  resetCamera: () => void;
  save: () => void;
  execute: (cmd: Command) => void;
  undo: () => void;
  redo: () => void;
  canUndo: boolean;
  canRedo: boolean;
  /** 获取节点有效位置，用于箭头键微调 */
  getEffectiveNodePositions?: () => Map<string, Vec3>;
  /** Store API for command construction and camera access */
  storeApi?: FlowStore;
  /** 当前视图模式 */
  viewMode?: '2d' | '3d';
}

/** Apply camera position/target to store and trigger Three.js sync */
function applyCamera(storeApi: FlowStore, view: { position: Vec3; target: Vec3 }): void {
  const s = storeApi.getState();
  s.setCameraPosition(view.position);
  s.setCameraTarget(view.target);
  s.bumpCameraVersion();
}

/**
 * Pure handler extracted from the hook for testability.
 * Returns true if the event was handled (for testing convenience).
 */
export function handleKeyDown(e: KeyboardEvent, ctx: ShortcutContext): boolean {
  // Skip when focus is on an interactive form element
  const target = e.target as Element | null;
  if (target && INPUT_TAGS.has(target.tagName)) {
    return false;
  }

  const key = e.key.toLowerCase();

  // Ctrl/Cmd + Z — undo
  if ((e.metaKey || e.ctrlKey) && !e.shiftKey && key === 'z') {
    e.preventDefault();
    if (ctx.canUndo) ctx.undo();
    return true;
  }

  // Ctrl/Cmd + Shift + Z — redo
  if ((e.metaKey || e.ctrlKey) && e.shiftKey && key === 'z') {
    e.preventDefault();
    if (ctx.canRedo) ctx.redo();
    return true;
  }

  // Ctrl/Cmd + A — select all nodes
  if ((e.metaKey || e.ctrlKey) && key === 'a') {
    e.preventDefault();
    for (const node of ctx.nodes) {
      ctx.selectNode(node.id, true);
    }
    return true;
  }

  // Ctrl/Cmd + S — save
  if ((e.metaKey || e.ctrlKey) && key === 's') {
    e.preventDefault();
    ctx.save();
    return true;
  }

  // Tab / Shift+Tab — cycle through nodes
  if (key === 'tab' && ctx.nodes.length > 0) {
    e.preventDefault();
    const ids = ctx.nodes.map((n) => n.id);
    const currentId = ctx.selectedNodeIds.size === 1 ? [...ctx.selectedNodeIds][0] : null;
    const currentIdx = currentId ? ids.indexOf(currentId) : -1;
    let nextIdx: number;
    if (e.shiftKey) {
      nextIdx = currentIdx <= 0 ? ids.length - 1 : currentIdx - 1;
    } else {
      nextIdx = currentIdx >= ids.length - 1 ? 0 : currentIdx + 1;
    }
    ctx.selectNode(ids[nextIdx], false);
    return true;
  }

  // Arrow keys — nudge selected nodes by 0.5 units
  if (
    ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key) &&
    ctx.selectedNodeIds.size > 0 &&
    ctx.getEffectiveNodePositions
  ) {
    e.preventDefault();
    const step = 0.5;
    const positions = ctx.getEffectiveNodePositions();
    const cmds: Command[] = [];
    for (const nodeId of ctx.selectedNodeIds) {
      const pos = positions.get(nodeId);
      if (!pos) continue;
      let newPos: Vec3;
      switch (e.key) {
        case 'ArrowUp':
          newPos = { x: pos.x, y: pos.y, z: pos.z - step };
          break;
        case 'ArrowDown':
          newPos = { x: pos.x, y: pos.y, z: pos.z + step };
          break;
        case 'ArrowLeft':
          newPos = { x: pos.x - step, y: pos.y, z: pos.z };
          break;
        case 'ArrowRight':
          newPos = { x: pos.x + step, y: pos.y, z: pos.z };
          break;
        default:
          newPos = pos;
      }
      if (ctx.storeApi) {
        cmds.push(new MoveNodeCommand(ctx.storeApi, nodeId, pos, newPos));
      }
    }
    if (cmds.length > 0) {
      ctx.execute(cmds.length === 1 ? cmds[0] : new CompoundCommand(cmds));
    }
    return true;
  }

  // Arrow keys — pan camera when nothing is selected
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key) && ctx.storeApi) {
    const controls = ctx.storeApi.getState().orbitControlsRef;
    if (controls) {
      e.preventDefault();
      let right = 0,
        forward = 0;
      switch (e.key) {
        case 'ArrowUp':
          forward = PAN_STEP;
          break;
        case 'ArrowDown':
          forward = -PAN_STEP;
          break;
        case 'ArrowLeft':
          right = -PAN_STEP;
          break;
        case 'ArrowRight':
          right = PAN_STEP;
          break;
      }
      applyCamera(ctx.storeApi, computePan(controls, right, forward));
      return true;
    }
  }

  // Modifier keys held — don't process single-key shortcuts
  if (e.metaKey || e.ctrlKey || e.altKey) {
    return false;
  }

  switch (e.key) {
    case 'Delete':
    case 'Backspace': {
      // Waypoint tool + selected edge with waypoints → clear waypoints instead of deleting
      if (ctx.activeTool === 'waypoint' && ctx.selectedEdgeId && ctx.storeApi) {
        const edge = ctx.edges.find((e) => e.id === ctx.selectedEdgeId);
        if (edge?.controlPoints && edge.controlPoints.length > 0) {
          ctx.execute(
            new UpdateEdgeCommand(ctx.storeApi, ctx.selectedEdgeId, {
              controlPoints: undefined,
            }),
          );
          return true;
        }
      }
      const cmds: Command[] = [];
      // Delete selected nodes (RemoveNodeCommand handles cascade of connected edges)
      if (ctx.selectedNodeIds.size > 0 && ctx.storeApi) {
        for (const id of ctx.selectedNodeIds) {
          cmds.push(new RemoveNodeCommand(ctx.storeApi, id));
        }
      }
      // Delete selected edge
      if (ctx.selectedEdgeId && ctx.storeApi) {
        cmds.push(new RemoveEdgeCommand(ctx.storeApi, ctx.selectedEdgeId));
      }
      // Delete selected layer
      if (ctx.selectedLayerId && ctx.storeApi) {
        cmds.push(new RemoveLayerCommand(ctx.storeApi, ctx.selectedLayerId));
      }
      if (cmds.length > 0) {
        ctx.execute(cmds.length === 1 ? cmds[0] : new CompoundCommand(cmds));
      }
      ctx.clearSelection();
      return true;
    }
    case 'Escape': {
      ctx.clearSelection();
      ctx.setActiveTool('select');
      return true;
    }
    default:
      break;
  }

  // +/= — zoom in
  if (key === '+' || key === '=' || key === 'numpadadd') {
    if (ctx.storeApi) {
      const controls = ctx.storeApi.getState().orbitControlsRef;
      if (controls) {
        e.preventDefault();
        applyCamera(ctx.storeApi, computeZoom(controls, ZOOM_STEP));
        return true;
      }
    }
  }

  // - — zoom out
  if (key === '-' || key === 'numpadsubtract') {
    if (ctx.storeApi) {
      const controls = ctx.storeApi.getState().orbitControlsRef;
      if (controls) {
        e.preventDefault();
        applyCamera(ctx.storeApi, computeZoom(controls, -ZOOM_STEP));
        return true;
      }
    }
  }

  // Single letter / number shortcuts (use lowercased key)
  switch (key) {
    case 'v':
      ctx.setActiveTool('select');
      return true;
    case 'n':
      ctx.setActiveTool('add-node');
      return true;
    case 'e':
      ctx.setActiveTool('add-edge');
      return true;
    case 'h':
      ctx.setActiveTool('pan');
      return true;
    case 'w':
      ctx.setActiveTool('waypoint');
      return true;
    case 'r':
      ctx.resetCamera();
      return true;

    // F — fit to view (selection or all)
    case 'f': {
      if (!ctx.storeApi || !ctx.getEffectiveNodePositions) return false;
      const allPositions = ctx.getEffectiveNodePositions();
      let targetPositions: Map<string, Vec3>;
      if (ctx.selectedNodeIds.size > 0) {
        // Fit to selected nodes only
        targetPositions = new Map<string, Vec3>();
        for (const nodeId of ctx.selectedNodeIds) {
          const pos = allPositions.get(nodeId);
          if (pos) targetPositions.set(nodeId, pos);
        }
      } else {
        targetPositions = allPositions;
      }
      const fov = ctx.storeApi.getState().fov;
      const result = computeFitToView(targetPositions, fov);
      if (result) {
        applyCamera(ctx.storeApi, result);
      } else {
        ctx.resetCamera();
      }
      return true;
    }

    // 1 — front view (3D only)
    case '1': {
      if (ctx.viewMode === '2d') return false;
      if (!ctx.storeApi) return false;
      const controls = ctx.storeApi.getState().orbitControlsRef;
      if (controls) {
        applyCamera(ctx.storeApi, computePresetView(controls, 'front'));
        return true;
      }
      return false;
    }

    // 3 — right side view (3D only)
    case '3': {
      if (ctx.viewMode === '2d') return false;
      if (!ctx.storeApi) return false;
      const controls = ctx.storeApi.getState().orbitControlsRef;
      if (controls) {
        applyCamera(ctx.storeApi, computePresetView(controls, 'right'));
        return true;
      }
      return false;
    }

    // 7 — top view (3D only)
    case '7': {
      if (ctx.viewMode === '2d') return false;
      if (!ctx.storeApi) return false;
      const controls = ctx.storeApi.getState().orbitControlsRef;
      if (controls) {
        applyCamera(ctx.storeApi, computePresetView(controls, 'top'));
        return true;
      }
      return false;
    }

    default:
      return false;
  }
}

export interface KeyboardShortcutsOptions {
  save?: () => void;
}

/**
 * Register global keyboard shortcuts for the editor.
 * Must be called from a React component (typically App).
 */
export function useKeyboardShortcuts(options?: KeyboardShortcutsOptions): void {
  const selectedNodeIds = useFlowStore((s) => s.selectedNodeIds);
  const selectedEdgeId = useFlowStore((s) => s.selectedEdgeId);
  const selectedLayerId = useFlowStore((s) => s.selectedLayerId);
  const activeTool = useFlowStore((s) => s.activeTool);
  const nodes = useFlowStore((s) => s.nodes);
  const edges = useFlowStore((s) => s.edges);
  const selectNode = useFlowStore((s) => s.selectNode);
  const clearSelection = useFlowStore((s) => s.clearSelection);
  const setActiveTool = useFlowStore((s) => s.setActiveTool);
  const resetCamera = useFlowStore((s) => s.resetCamera);
  const execute = useFlowStore((s) => s.execute);
  const undo = useFlowStore((s) => s.undo);
  const redo = useFlowStore((s) => s.redo);
  const canUndo = useFlowStore((s) => s.canUndo);
  const canRedo = useFlowStore((s) => s.canRedo);
  const getEffectiveNodePositions = useFlowStore((s) => s.getEffectiveNodePositions);
  const viewMode = useFlowStore((s) => s.viewMode);
  const storeApi = useFlowStoreApi();

  const saveFn = options?.save;

  useEffect(() => {
    const noop = () => {};

    const listener = (e: KeyboardEvent) => {
      handleKeyDown(e, {
        selectedNodeIds,
        selectedEdgeId,
        selectedLayerId,
        activeTool,
        nodes,
        edges,
        selectNode,
        clearSelection,
        setActiveTool,
        resetCamera,
        save: saveFn ?? noop,
        execute,
        undo,
        redo,
        canUndo,
        canRedo,
        getEffectiveNodePositions,
        storeApi,
        viewMode,
      });
    };

    window.addEventListener('keydown', listener);
    return () => {
      window.removeEventListener('keydown', listener);
    };
  }, [
    selectedNodeIds,
    selectedEdgeId,
    selectedLayerId,
    activeTool,
    nodes,
    edges,
    selectNode,
    clearSelection,
    setActiveTool,
    resetCamera,
    saveFn,
    execute,
    undo,
    redo,
    canUndo,
    canRedo,
    getEffectiveNodePositions,
    viewMode,
    storeApi,
  ]);
}
