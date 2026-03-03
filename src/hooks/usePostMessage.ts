import { useEffect, useCallback } from 'react';
import { useFlowStoreApi } from '../store';
import { getLayout } from '../layouts';
import type { FlowGraph, Vec3 } from '../types';

// ─── 消息类型定义 ────────────────────────────────────────────

/** 父页面 → Viewer 的消息 */
interface IncomingMessage {
  type: string;
  /** 可选 requestId，用于匹配响应 */
  requestId?: string;
}

interface LoadGraphDataMessage extends IncomingMessage {
  type: 'zedlo:loadGraphData';
  graph: FlowGraph;
}

interface SetCameraMessage extends IncomingMessage {
  type: 'zedlo:setCamera';
  position?: Vec3;
  target?: Vec3;
  fov?: number;
}

interface HighlightNodesMessage extends IncomingMessage {
  type: 'zedlo:highlightNodes';
  nodeIds: string[];
}

interface FitViewMessage extends IncomingMessage {
  type: 'zedlo:fitView';
}

interface GetStateMessage extends IncomingMessage {
  type: 'zedlo:getState';
}

type ZedloMessage =
  | LoadGraphDataMessage
  | SetCameraMessage
  | HighlightNodesMessage
  | FitViewMessage
  | GetStateMessage;

// ─── 类型守卫 ────────────────────────────────────────────────

function isZedloMessage(data: unknown): data is ZedloMessage {
  return (
    typeof data === 'object' &&
    data !== null &&
    'type' in data &&
    typeof (data as ZedloMessage).type === 'string' &&
    (data as ZedloMessage).type.startsWith('zedlo:')
  );
}

// ─── 发送消息工具 ─────────────────────────────────────────────

/** 允许的父窗口 origin 列表（'*' 表示允许所有） */
let allowedOrigins: string[] = ['*'];

/**
 * 配置 postMessage 允许的 origin。
 * 在嵌入场景下应调用此函数限制通信对象。
 */
export function setAllowedOrigins(origins: string[]): void {
  allowedOrigins = origins;
}

/** 验证消息来源是否可信 */
function isOriginAllowed(origin: string): boolean {
  if (allowedOrigins.includes('*')) return true;
  return allowedOrigins.includes(origin);
}

function postToParent(type: string, payload: Record<string, unknown> = {}): void {
  if (window.parent === window) return; // 不在 iframe 中
  window.parent.postMessage({ type, ...payload }, '*');
}

// ─── Hook ────────────────────────────────────────────────────

/**
 * Viewer 端 postMessage 通信 hook。
 *
 * 监听来自父页面的消息，执行相应操作，并向父页面发送事件。
 *
 * 支持的消息协议：
 *
 * 父 → Viewer：
 * - zedlo:loadGraphData — 直接加载 FlowGraph JSON 数据
 * - zedlo:setCamera — 设置相机位置/目标/FOV
 * - zedlo:highlightNodes — 高亮指定节点
 * - zedlo:fitView — 适应视图
 * - zedlo:getState — 请求当前状态
 *
 * Viewer → 父：
 * - zedlo:ready — Viewer 已就绪
 * - zedlo:nodeClick — 用户点击了节点
 * - zedlo:stateResponse — getState 的响应
 */
export function usePostMessage() {
  const storeApi = useFlowStoreApi();

  const handleMessage = useCallback(
    (event: MessageEvent) => {
      if (!isOriginAllowed(event.origin)) return;
      if (!isZedloMessage(event.data)) return;

      const msg = event.data;
      const store = storeApi.getState();

      switch (msg.type) {
        case 'zedlo:loadGraphData': {
          const { graph } = msg as LoadGraphDataMessage;
          if (graph && graph.nodes && graph.edges && graph.layers) {
            store.loadGraph(graph);
            // 自动计算布局
            const algo = getLayout('hierarchical');
            if (algo) {
              const result = algo.compute(graph);
              store.applyLayout(result);
            }
            postToParent('zedlo:graphLoaded', {
              requestId: msg.requestId,
              nodeCount: graph.nodes.length,
              edgeCount: graph.edges.length,
            });
          }
          break;
        }

        case 'zedlo:setCamera': {
          const { position, target, fov } = msg as SetCameraMessage;
          if (position) store.setCameraPosition(position);
          if (target) store.setCameraTarget(target);
          if (fov !== undefined) store.setFov(fov);
          store.bumpCameraVersion();
          break;
        }

        case 'zedlo:highlightNodes': {
          const { nodeIds } = msg as HighlightNodesMessage;
          // 清除当前选择，选择指定节点
          store.clearSelection();
          for (const id of nodeIds) {
            store.selectNode(id, true); // shift=true 以追加选择
          }
          break;
        }

        case 'zedlo:fitView': {
          store.resetCamera();
          break;
        }

        case 'zedlo:getState': {
          const state = storeApi.getState();
          postToParent('zedlo:stateResponse', {
            requestId: msg.requestId,
            nodeCount: state.nodes.length,
            edgeCount: state.edges.length,
            layerCount: state.layers.length,
            camera: {
              position: state.cameraPosition,
              target: state.cameraTarget,
              fov: state.fov,
            },
          });
          break;
        }
      }
    },
    [storeApi],
  );

  useEffect(() => {
    window.addEventListener('message', handleMessage);

    // 通知父页面 viewer 已就绪
    postToParent('zedlo:ready');

    return () => {
      window.removeEventListener('message', handleMessage);
    };
  }, [handleMessage]);
}

/**
 * 向父页面发送节点点击事件（供 FlowGraph3D 调用）。
 */
export function notifyNodeClick(nodeId: string, label: string): void {
  postToParent('zedlo:nodeClick', { nodeId, label });
}
