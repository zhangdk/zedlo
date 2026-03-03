import type { Command, FlowNode, FlowEdge, Layer, Vec3 } from '../types';
import type { GraphVersion } from '../db/repositories/graphRepository';
import type { FlowStore } from '../store';

interface SavedState {
  layers: Layer[];
  nodes: FlowNode[];
  edges: FlowEdge[];
  nodePositions: Map<string, Vec3>;
  layerPositions: Map<string, Vec3>;
  manualOverrides: Map<string, Vec3>;
  layerManualOverrides: Map<string, Vec3>;
  cameraPosition: Vec3;
  cameraTarget: Vec3;
  fov: number;
}

/**
 * 恢复到指定版本的命令，支持 undo。
 */
export class RestoreVersionCommand implements Command {
  readonly type = 'restore-version';
  private readonly store: FlowStore;
  private readonly versionData: GraphVersion;
  private savedState: SavedState | undefined;

  constructor(store: FlowStore, versionData: GraphVersion) {
    this.store = store;
    this.versionData = versionData;
  }

  execute(): void {
    const s = this.store.getState();

    // 保存当前状态用于 undo
    this.savedState = {
      layers: s.layers,
      nodes: s.nodes,
      edges: s.edges,
      nodePositions: new Map(s.nodePositions),
      layerPositions: new Map(s.layerPositions),
      manualOverrides: new Map(s.manualOverrides),
      layerManualOverrides: new Map(s.layerManualOverrides),
      cameraPosition: s.cameraPosition,
      cameraTarget: s.cameraTarget,
      fov: s.fov,
    };

    // 从版本数据恢复图
    const graph = JSON.parse(this.versionData.graphData) as {
      layers: Layer[];
      nodes: FlowNode[];
      edges: FlowEdge[];
    };
    s.loadGraph({ version: '2.0.0', ...graph });

    // 恢复布局
    if (this.versionData.layoutData) {
      const layout = JSON.parse(this.versionData.layoutData) as {
        nodePositions: [string, Vec3][];
        layerPositions: [string, Vec3][];
      };
      s.applyLayout({
        nodePositions: new Map(layout.nodePositions),
        layerPositions: new Map(layout.layerPositions),
      });
    }

    // 恢复手动覆盖
    s.clearManualOverrides();
    if (this.versionData.manualOverrides) {
      const overrides = JSON.parse(this.versionData.manualOverrides) as Record<string, Vec3>;
      for (const [nodeId, pos] of Object.entries(overrides)) {
        s.setNodePosition(nodeId, pos);
      }
    }
    if (this.versionData.layerManualOverrides) {
      const layerOverrides = JSON.parse(this.versionData.layerManualOverrides) as Record<
        string,
        Vec3
      >;
      for (const [layerId, pos] of Object.entries(layerOverrides)) {
        s.setLayerPosition(layerId, pos);
      }
    }

    // 恢复相机
    if (this.versionData.cameraState) {
      const camera = JSON.parse(this.versionData.cameraState) as {
        position: Vec3;
        target: Vec3;
        fov: number;
      };
      s.restoreCamera(camera);
    }
  }

  undo(): void {
    if (!this.savedState) return;
    const s = this.store.getState();

    s.loadGraph({
      version: '2.0.0',
      layers: this.savedState.layers,
      nodes: this.savedState.nodes,
      edges: this.savedState.edges,
    });

    s.applyLayout({
      nodePositions: this.savedState.nodePositions,
      layerPositions: this.savedState.layerPositions,
    });

    s.clearManualOverrides();
    for (const [nodeId, pos] of this.savedState.manualOverrides) {
      s.setNodePosition(nodeId, pos);
    }
    for (const [layerId, pos] of this.savedState.layerManualOverrides) {
      s.setLayerPosition(layerId, pos);
    }

    s.restoreCamera({
      position: this.savedState.cameraPosition,
      target: this.savedState.cameraTarget,
      fov: this.savedState.fov,
    });
  }
}
