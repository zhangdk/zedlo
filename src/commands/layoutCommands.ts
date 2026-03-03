import type { Command, Vec3, LayoutResult } from '../types';
import type { FlowStore } from '../store';

// ---------------------------------------------------------------------------
// MoveNodeCommand
// ---------------------------------------------------------------------------

export class MoveNodeCommand implements Command {
  readonly type = 'move-node';
  private readonly store: FlowStore;
  readonly nodeId: string;
  private readonly fromPosition: Vec3;
  private readonly toPosition: Vec3;

  constructor(store: FlowStore, nodeId: string, fromPosition: Vec3, toPosition: Vec3) {
    this.store = store;
    this.nodeId = nodeId;
    this.fromPosition = fromPosition;
    this.toPosition = toPosition;
  }

  execute(): void {
    this.store.getState().setNodePosition(this.nodeId, this.toPosition);
  }

  undo(): void {
    this.store.getState().setNodePosition(this.nodeId, this.fromPosition);
  }

  merge(prev: Command): Command | null {
    if (prev instanceof MoveNodeCommand && prev.nodeId === this.nodeId) {
      // Keep the original start position, use the latest end position
      return new MoveNodeCommand(this.store, this.nodeId, prev.fromPosition, this.toPosition);
    }
    return null;
  }
}

// ---------------------------------------------------------------------------
// MoveLayerCommand
// ---------------------------------------------------------------------------

export class MoveLayerCommand implements Command {
  readonly type = 'move-layer';
  private readonly store: FlowStore;
  readonly layerId: string;
  private readonly fromPosition: Vec3;
  private readonly toPosition: Vec3;

  constructor(store: FlowStore, layerId: string, fromPosition: Vec3, toPosition: Vec3) {
    this.store = store;
    this.layerId = layerId;
    this.fromPosition = fromPosition;
    this.toPosition = toPosition;
  }

  execute(): void {
    this.store.getState().setLayerPosition(this.layerId, this.toPosition);
  }

  undo(): void {
    this.store.getState().setLayerPosition(this.layerId, this.fromPosition);
  }

  merge(prev: Command): Command | null {
    if (prev instanceof MoveLayerCommand && prev.layerId === this.layerId) {
      return new MoveLayerCommand(this.store, this.layerId, prev.fromPosition, this.toPosition);
    }
    return null;
  }
}

// ---------------------------------------------------------------------------
// RelayoutCommand
// ---------------------------------------------------------------------------

export class RelayoutCommand implements Command {
  readonly type = 'relayout';
  private readonly store: FlowStore;
  private readonly newResult: LayoutResult;
  private savedNodePositions: Map<string, Vec3> = new Map();
  private savedLayerPositions: Map<string, Vec3> = new Map();
  private savedManualOverrides: Map<string, Vec3> = new Map();
  private savedLayerManualOverrides: Map<string, Vec3> = new Map();

  constructor(store: FlowStore, result: LayoutResult) {
    this.store = store;
    this.newResult = result;
  }

  execute(): void {
    const s = this.store.getState();
    // Save current state
    this.savedNodePositions = new Map(s.nodePositions);
    this.savedLayerPositions = new Map(s.layerPositions);
    this.savedManualOverrides = new Map(s.manualOverrides);
    this.savedLayerManualOverrides = new Map(s.layerManualOverrides);
    // Apply new layout (clearManualOverrides also clears layerManualOverrides)
    s.applyLayout(this.newResult);
    s.clearManualOverrides();
  }

  undo(): void {
    const s = this.store.getState();
    s.applyLayout({
      nodePositions: this.savedNodePositions,
      layerPositions: this.savedLayerPositions,
    });
    // Restore manual overrides
    for (const [nodeId, pos] of this.savedManualOverrides) {
      s.setNodePosition(nodeId, pos);
    }
    for (const [layerId, pos] of this.savedLayerManualOverrides) {
      s.setLayerPosition(layerId, pos);
    }
  }
}
