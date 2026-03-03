/**
 * 持久化服务
 *
 * 桥接 Zustand store 和 SQLite 数据库，提供高层保存/加载/导入/导出 API。
 * LayoutResult 中的 Map 序列化为 [key, value][] 数组以兼容 JSON。
 */
import type { FlowGraph, FlowNode, Vec3 } from '../types';
import type { FlowStore } from '../store';
import { CURRENT_SCHEMA_VERSION } from '../types';
import { getDatabase, saveToStorage } from '../db';
import {
  createGraph,
  getGraph,
  updateGraph,
  saveVersion,
  pruneVersions,
} from '../db/repositories/graphRepository';
import { getLayout } from '../layouts';
import { toOpen3DFlowPackage } from '../open3dflow/converters';
import type { Camera } from '../open3dflow/types';

// ─── 序列化/反序列化工具 ──────────────────────────────────────

/** Map<string, Vec3> 序列化为 JSON 字符串 */
function serializeOverrides(overrides: Map<string, Vec3>): string {
  return JSON.stringify(Object.fromEntries(overrides));
}

/** JSON 字符串反序列化为 Map<string, Vec3> */
function deserializeOverrides(json: string): Map<string, Vec3> {
  const obj = JSON.parse(json) as Record<string, Vec3>;
  return new Map(Object.entries(obj));
}

// ─── 布局数据打包 ──────────────────────────────────────────────

/** 布局数据的 JSON 序列化格式 */
interface SerializedLayoutData {
  nodePositions: [string, Vec3][];
  layerPositions: [string, Vec3][];
}

/** 从 store 读取布局数据并序列化 */
function serializeLayoutFromStore(store: FlowStore): string {
  const state = store.getState();
  const data: SerializedLayoutData = {
    nodePositions: Array.from(state.nodePositions.entries()),
    layerPositions: Array.from(state.layerPositions.entries()),
  };
  return JSON.stringify(data);
}

/** 反序列化布局数据 */
function deserializeLayoutData(json: string): {
  nodePositions: Map<string, Vec3>;
  layerPositions: Map<string, Vec3>;
} {
  const data = JSON.parse(json) as SerializedLayoutData;
  return {
    nodePositions: new Map(data.nodePositions),
    layerPositions: new Map(data.layerPositions),
  };
}

// ─── 相机状态序列化 ─────────────────────────────────────────────

/** 相机状态的 JSON 序列化格式 */
interface SerializedCameraState {
  position: Vec3;
  target: Vec3;
  fov: number;
}

/** 从 store 读取相机状态并序列化 */
function serializeCameraFromStore(store: FlowStore): string {
  const state = store.getState();
  const data: SerializedCameraState = {
    position: state.cameraPosition,
    target: state.cameraTarget,
    fov: state.fov,
  };
  return JSON.stringify(data);
}

/** 反序列化相机状态 */
function deserializeCameraState(json: string): SerializedCameraState {
  return JSON.parse(json) as SerializedCameraState;
}

// ─── 运行时迁移 ────────────────────────────────────────────────

/**
 * 将旧版 FlowGraph 数据迁移到 v2 格式。
 * 主要工作：节点顶层样式字段收入 style bag。
 */
function migrateFlowGraph(graph: FlowGraph): FlowGraph {
  const migratedNodes = graph.nodes.map((node: FlowNode) => {
    // 如果已有 style bag，无需迁移
    if (node.style) return node;

    const hasLegacyStyle =
      node.opacity !== undefined ||
      node.emissive !== undefined ||
      node.emissiveIntensity !== undefined;

    if (!hasLegacyStyle) return node;

    return {
      ...node,
      style: {
        ...(node.opacity !== undefined && { opacity: node.opacity }),
        ...(node.emissive !== undefined && { emissive: node.emissive }),
        ...(node.emissiveIntensity !== undefined && {
          emissiveIntensity: node.emissiveIntensity,
        }),
      },
    };
  });

  return {
    ...graph,
    version: graph.version ?? '1.0.0',
    nodes: migratedNodes,
  };
}

// ─── 保存选项 ──────────────────────────────────────────────────

interface SaveOptions {
  /** 是否创建版本快照，默认 false */
  createVersion?: boolean;
  /** 版本描述 */
  versionDescription?: string;
}

// ─── 公共 API ──────────────────────────────────────────────────

/**
 * 保存当前 store 中的图数据到数据库
 *
 * 如果 graphId 对应的记录已存在则更新，否则新建。
 * 默认不创建版本快照（自动保存场景），显式传 createVersion: true 时创建。
 */
export async function saveCurrentGraph(
  store: FlowStore,
  projectId: string,
  graphId: string | null,
  name: string,
  options?: SaveOptions,
): Promise<string> {
  const db = getDatabase();
  const state = store.getState();

  // 构造 FlowGraph JSON
  const flowGraph: FlowGraph = {
    version: CURRENT_SCHEMA_VERSION,
    layers: state.layers,
    nodes: state.nodes,
    edges: state.edges,
  };
  const graphDataJson = JSON.stringify(flowGraph);

  // 序列化布局、手动覆盖和相机
  const layoutDataJson = serializeLayoutFromStore(store);
  const overridesJson = serializeOverrides(state.manualOverrides);
  const layerOverridesJson = serializeOverrides(state.layerManualOverrides);
  const cameraStateJson = serializeCameraFromStore(store);

  let resultId: string;

  if (graphId !== null) {
    // 尝试更新已有记录
    const existing = getGraph(db, graphId);
    if (existing !== null) {
      updateGraph(db, graphId, {
        name,
        graphData: graphDataJson,
        layoutData: layoutDataJson,
        manualOverrides: overridesJson,
        layerManualOverrides: layerOverridesJson,
        cameraState: cameraStateJson,
      });
      resultId = graphId;
    } else {
      // graphId 指定但记录不存在，使用新 ID 创建
      const record = createGraph(db, {
        projectId,
        name,
        graphData: graphDataJson,
        layoutData: layoutDataJson,
        manualOverrides: overridesJson,
        layerManualOverrides: layerOverridesJson,
        cameraState: cameraStateJson,
      });
      resultId = record.id;
    }
  } else {
    // 新建
    const record = createGraph(db, {
      projectId,
      name,
      graphData: graphDataJson,
      layoutData: layoutDataJson,
      manualOverrides: overridesJson,
      layerManualOverrides: layerOverridesJson,
      cameraState: cameraStateJson,
    });
    resultId = record.id;
  }

  // 按需创建版本快照
  if (options?.createVersion) {
    saveVersion(db, {
      graphId: resultId,
      graphData: graphDataJson,
      layoutData: layoutDataJson,
      manualOverrides: overridesJson,
      layerManualOverrides: layerOverridesJson,
      cameraState: cameraStateJson,
      description: options.versionDescription ?? '',
    });
    pruneVersions(db, resultId);
  }

  // 持久化到 IndexedDB
  await saveToStorage();

  return resultId;
}

/**
 * 手动保存版本快照的便捷方法
 */
export async function saveManualVersion(
  store: FlowStore,
  projectId: string,
  graphId: string | null,
  name: string,
  description?: string,
): Promise<string> {
  return saveCurrentGraph(store, projectId, graphId, name, {
    createVersion: true,
    versionDescription: description ?? '手动保存',
  });
}

/**
 * 从数据库加载图数据到 store
 *
 * 恢复 FlowGraph、布局位置、手动覆盖和相机状态。
 */
export async function loadGraph(store: FlowStore, graphId: string): Promise<void> {
  const db = getDatabase();
  const record = getGraph(db, graphId);

  if (record === null) {
    throw new Error(`图数据不存在: ${graphId}`);
  }

  // 解析 FlowGraph 并运行时迁移
  const rawGraph = JSON.parse(record.graphData) as FlowGraph;
  const flowGraph = migrateFlowGraph(rawGraph);

  // 加载到 store
  const state = store.getState();
  state.loadGraph(flowGraph);

  // 恢复布局（有保存的布局数据则使用，否则自动计算）
  if (record.layoutData !== null) {
    const layout = deserializeLayoutData(record.layoutData);
    state.applyLayout({
      nodePositions: layout.nodePositions,
      layerPositions: layout.layerPositions,
    });
  } else {
    // 无保存布局数据（如新导入的图），自动计算层次布局
    const algo = getLayout('hierarchical');
    if (algo) {
      const result = algo.compute(flowGraph);
      state.applyLayout(result);
    }
  }

  // 恢复手动覆盖
  if (record.manualOverrides !== null || record.layerManualOverrides !== null) {
    state.clearManualOverrides();
    if (record.manualOverrides !== null) {
      const overrides = deserializeOverrides(record.manualOverrides);
      for (const [nodeId, pos] of overrides) {
        state.setNodePosition(nodeId, pos);
      }
    }
    if (record.layerManualOverrides !== null) {
      const layerOverrides = deserializeOverrides(record.layerManualOverrides);
      for (const [layerId, pos] of layerOverrides) {
        state.setLayerPosition(layerId, pos);
      }
    }
  }

  // 恢复相机状态
  if (record.cameraState !== null) {
    const camera = deserializeCameraState(record.cameraState);
    state.restoreCamera(camera);
  }
}

// ─── 自动保存 ──────────────────────────────────────────────────

/** 自动保存的防抖间隔（毫秒） */
const AUTO_SAVE_DEBOUNCE_MS = 2000;

/** 每个 store 实例独立的自动保存配置 */
interface AutoSaveConfig {
  timer: ReturnType<typeof setTimeout> | null;
  projectId: string;
  graphId: string;
  name: string;
}

const autoSaveConfigs = new WeakMap<FlowStore, AutoSaveConfig>();

/**
 * 配置自动保存的目标
 * 在使用 autoSave() 前需要调用此函数设置保存目标
 */
export function configureAutoSave(
  store: FlowStore,
  projectId: string,
  graphId: string,
  name: string,
): void {
  // 清除旧的定时器
  const existing = autoSaveConfigs.get(store);
  if (existing?.timer !== null && existing?.timer !== undefined) {
    clearTimeout(existing.timer);
  }
  autoSaveConfigs.set(store, { timer: null, projectId, graphId, name });
}

/**
 * 触发自动保存（debounce 2 秒）
 *
 * 每次调用会重置计时器，2 秒内没有新调用才真正执行保存。
 * 需要先通过 configureAutoSave() 设置保存目标。
 * 自动保存不创建版本快照。
 */
export function autoSave(store: FlowStore): void {
  const config = autoSaveConfigs.get(store);
  if (!config) {
    console.warn('autoSave: 未配置保存目标，请先调用 configureAutoSave()');
    return;
  }

  // 清除之前的定时器（防抖）
  if (config.timer !== null) {
    clearTimeout(config.timer);
  }

  const { projectId, graphId, name } = config;

  config.timer = setTimeout(() => {
    config.timer = null;
    saveCurrentGraph(store, projectId, graphId, name)
      .then(() => {
        store.getState().setLastSavedAt(Date.now());
      })
      .catch((err: unknown) => {
        console.error('自动保存失败:', err);
      });
  }, AUTO_SAVE_DEBOUNCE_MS);
}

// ─── 导入/导出 ─────────────────────────────────────────────────

/** 导出 JSON 的完整格式 */
/**
 * 将指定图导出为 Open3DFlow Package JSON 字符串
 */
export function exportGraphJSON(graphId: string): string {
  const db = getDatabase();
  const record = getGraph(db, graphId);

  if (record === null) {
    throw new Error(`图数据不存在: ${graphId}`);
  }

  const graph = JSON.parse(record.graphData) as FlowGraph;

  // Parse layout data
  let nodePositions: Record<string, Vec3> | undefined;
  let layerPositions: Record<string, Vec3> | undefined;
  if (record.layoutData !== null) {
    const layoutData = JSON.parse(record.layoutData) as SerializedLayoutData;
    nodePositions = Object.fromEntries(layoutData.nodePositions);
    layerPositions = Object.fromEntries(layoutData.layerPositions);
  }

  // Merge manual overrides
  if (record.manualOverrides !== null) {
    const overrides = JSON.parse(record.manualOverrides) as Record<string, Vec3>;
    nodePositions = { ...nodePositions, ...overrides };
  }
  if (record.layerManualOverrides !== null) {
    const overrides = JSON.parse(record.layerManualOverrides) as Record<string, Vec3>;
    layerPositions = { ...layerPositions, ...overrides };
  }

  // Parse camera state
  let camera: Camera | undefined;
  if (record.cameraState !== null) {
    const cameraState = JSON.parse(record.cameraState) as SerializedCameraState;
    camera = {
      projection: 'perspective',
      position: cameraState.position,
      target: cameraState.target,
      fov: cameraState.fov,
    };
  }

  // Convert to Open3DFlow Package format
  const pkg = toOpen3DFlowPackage(graph, {
    nodePositions,
    layerPositions,
    camera,
  });

  return JSON.stringify(pkg, null, 2);
}
