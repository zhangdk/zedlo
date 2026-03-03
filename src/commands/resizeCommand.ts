import type { Command } from '../types';
import type { FlowStore } from '../store';

export interface NodeDims {
  width: number;
  height: number;
  depth: number;
}

export class ResizeNodeCommand implements Command {
  readonly type = 'resize-node';
  private readonly store: FlowStore;
  readonly nodeId: string;
  private readonly fromDims: NodeDims;
  private readonly toDims: NodeDims;

  constructor(store: FlowStore, nodeId: string, fromDims: NodeDims, toDims: NodeDims) {
    this.store = store;
    this.nodeId = nodeId;
    this.fromDims = fromDims;
    this.toDims = toDims;
  }

  execute(): void {
    this.store.getState().updateNode(this.nodeId, this.toDims);
  }

  undo(): void {
    this.store.getState().updateNode(this.nodeId, this.fromDims);
  }

  merge(prev: Command): Command | null {
    if (prev instanceof ResizeNodeCommand && prev.nodeId === this.nodeId) {
      return new ResizeNodeCommand(this.store, this.nodeId, prev.fromDims, this.toDims);
    }
    return null;
  }
}
