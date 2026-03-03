import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useFrame, useThree } from '@react-three/fiber';
import { Billboard, Line, Text } from '@react-three/drei';
import * as THREE from 'three';
import { useFlowStore, useFlowStoreApi } from '../store';
import { FlowNode3D } from './FlowNode';
import { FlowEdge3D } from './FlowEdge';
import { LayerPlane } from './LayerPlane';
import { AlignmentGuides3D } from './AlignmentGuides';
import { InstancedNodes, getInstancedShapes } from './InstancedNodes';
import { NodeLabel } from './NodeLabel';
import { computeEdgeEndpoints } from '../utils/portUtils';
import { snapVec3ToGridXZ } from '../utils/snapUtils';
import { computeAlignment } from '../utils/alignmentUtils';
import { isWithinWorldBounds } from '../utils/dragConstraints';
import type { AlignmentGuide } from '../utils/alignmentUtils';
import {
  AddNodeCommand,
  AddEdgeCommand,
  MoveNodeCommand,
  MoveLayerCommand,
  UpdateNodeCommand,
  UpdateEdgeCommand,
  MoveWaypointCommand,
  CompoundCommand,
  ResizeNodeCommand,
} from '../commands';
import type { NodeDims } from '../commands';
import { notifyNodeClick } from '../hooks/usePostMessage';
import type { FlowNode, Layer, Vec3 } from '../types';

/** 层吸附阈值：节点 Y 距离层 Y 在此范围内时自动吸附 */
const LAYER_SNAP_THRESHOLD = 1.5;

/**
 * 保持数组引用稳定：如果元素（按 === 比较）未变化，返回旧引用。
 * 避免 useMemo 重计算后生成内容相同但引用不同的数组，
 * 从而防止下游 InstancedNodes / ShapeGroup / Instance 不必要重渲染。
 */
function useStableArray<T>(arr: T[]): T[] {
  const ref = useRef(arr);
  if (arr.length !== ref.current.length || arr.some((item, i) => item !== ref.current[i])) {
    ref.current = arr;
  }
  return ref.current;
}

/**
 * 层平面渲染偏移量。LayerPlane 将 mesh 渲染在逻辑 Y 下方此值处，
 * 使默认高度 (1) 的节点底部刚好与层面对齐。
 */
const LAYER_SURFACE_OFFSET = 0.5;

function getLayersBetween(sourceLayerId: string, targetLayerId: string, layers: Layer[]): string[] {
  const sourceLayer = layers.find((l) => l.id === sourceLayerId);
  const targetLayer = layers.find((l) => l.id === targetLayerId);
  if (!sourceLayer || !targetLayer) return [];
  const minZ = Math.min(sourceLayer.zIndex, targetLayer.zIndex);
  const maxZ = Math.max(sourceLayer.zIndex, targetLayer.zIndex);
  return layers.filter((l) => l.zIndex >= minZ && l.zIndex <= maxZ).map((l) => l.id);
}

/** 添加边模式下从 source 节点到鼠标位置的预览连线 */
function EdgePreview({ sourcePos }: { sourcePos: Vec3 }) {
  const [cursorPos, setCursorPos] = useState<THREE.Vector3>(
    () => new THREE.Vector3(sourcePos.x, sourcePos.y, sourcePos.z),
  );
  const camera = useThree((s) => s.camera);
  const pointer = useThree((s) => s.pointer);
  const plane = useMemo(
    () => new THREE.Plane(new THREE.Vector3(0, 1, 0), -sourcePos.y),
    [sourcePos.y],
  );
  const raycaster = useMemo(() => new THREE.Raycaster(), []);
  const target = useMemo(() => new THREE.Vector3(), []);

  useFrame(() => {
    raycaster.setFromCamera(pointer, camera);
    if (raycaster.ray.intersectPlane(plane, target)) {
      setCursorPos(target.clone());
    }
  });

  const start = useMemo(
    (): [number, number, number] => [sourcePos.x, sourcePos.y, sourcePos.z],
    [sourcePos],
  );
  const end = useMemo(
    (): [number, number, number] => [cursorPos.x, cursorPos.y, cursorPos.z],
    [cursorPos],
  );

  return (
    <Line
      points={[start, end]}
      color="#60a5fa"
      lineWidth={2}
      dashed
      dashScale={10}
      dashSize={0.4}
      gapSize={0.2}
    />
  );
}

/** Port 拖拽预览线 — 从源端口到鼠标位置 */
function PortDragPreview({
  sourcePos,
  portDir,
  node,
}: {
  sourcePos: Vec3;
  portDir: Vec3;
  node: FlowNode;
}) {
  const w = (node.width ?? 1) / 2;
  const h = (node.height ?? 1) / 2;
  const d = (node.depth ?? 1) / 2;

  const halfDim = portDir.x !== 0 ? w : portDir.y !== 0 ? h : d;
  const startPoint = useMemo(
    (): [number, number, number] => [
      sourcePos.x + portDir.x * halfDim,
      sourcePos.y + portDir.y * halfDim,
      sourcePos.z + portDir.z * halfDim,
    ],
    [sourcePos, portDir, halfDim],
  );

  const [cursorPos, setCursorPos] = useState<THREE.Vector3>(
    () => new THREE.Vector3(startPoint[0], startPoint[1], startPoint[2]),
  );
  const camera = useThree((s) => s.camera);
  const pointer = useThree((s) => s.pointer);
  const plane = useMemo(
    () => new THREE.Plane(new THREE.Vector3(0, 1, 0), -sourcePos.y),
    [sourcePos.y],
  );
  const raycaster = useMemo(() => new THREE.Raycaster(), []);
  const target = useMemo(() => new THREE.Vector3(), []);

  useFrame(() => {
    raycaster.setFromCamera(pointer, camera);
    if (raycaster.ray.intersectPlane(plane, target)) {
      setCursorPos(target.clone());
    }
  });

  const end = useMemo(
    (): [number, number, number] => [cursorPos.x, cursorPos.y, cursorPos.z],
    [cursorPos],
  );

  return (
    <Line
      points={[startPoint, end]}
      color="#60a5fa"
      lineWidth={2}
      dashed
      dashScale={10}
      dashSize={0.4}
      gapSize={0.2}
    />
  );
}

export function FlowGraph3D() {
  const { t } = useTranslation();
  const storeApi = useFlowStoreApi();
  const layers = useFlowStore((s) => s.layers);
  const nodes = useFlowStore((s) => s.nodes);
  const edges = useFlowStore((s) => s.edges);
  const hoveredNodeId = useFlowStore((s) => s.hoveredNodeId);
  const selectedNodeIds = useFlowStore((s) => s.selectedNodeIds);
  const hoveredEdgeId = useFlowStore((s) => s.hoveredEdgeId);
  const selectedEdgeId = useFlowStore((s) => s.selectedEdgeId);
  const selectedLayerId = useFlowStore((s) => s.selectedLayerId);
  const highlightedLayerIds = useFlowStore((s) => s.highlightedLayerIds);
  const selectNode = useFlowStore((s) => s.selectNode);
  const selectEdge = useFlowStore((s) => s.selectEdge);
  const selectLayer = useFlowStore((s) => s.selectLayer);
  const setHoveredNode = useFlowStore((s) => s.setHoveredNode);
  const setHoveredEdge = useFlowStore((s) => s.setHoveredEdge);
  // 订阅 positionVersion 确保坐标变化时触发重渲染（函数引用订阅永远不变，无法触发）
  const positionVersion = useFlowStore((s) => s.positionVersion);

  // Read-only mode (viewer)
  const appView = useFlowStore((s) => s.appView);
  const readOnly = appView === 'viewer';

  // Editing state
  const activeTool = useFlowStore((s) => s.activeTool);
  const pendingEdgeSource = useFlowStore((s) => s.pendingEdgeSource);
  const pendingPlaceShape = useFlowStore((s) => s.pendingPlaceShape);
  const setPendingEdgeSource = useFlowStore((s) => s.setPendingEdgeSource);
  const setPendingPlaceShape = useFlowStore((s) => s.setPendingPlaceShape);
  const setActiveTool = useFlowStore((s) => s.setActiveTool);
  const setNodePosition = useFlowStore((s) => s.setNodePosition);
  const setLayerPosition = useFlowStore((s) => s.setLayerPosition);
  const setDragging = useFlowStore((s) => s.setDragging);
  const isDraggingState = useFlowStore((s) => s.isDragging);
  const setHighlightedLayers = useFlowStore((s) => s.setHighlightedLayers);
  const execute = useFlowStore((s) => s.execute);
  const openContextMenu = useFlowStore((s) => s.openContextMenu);

  const viewMode = useFlowStore((s) => s.viewMode);
  const is2D = viewMode === '2d';

  // Label editing state
  const editingLabelId = useFlowStore((s) => s.editingLabelId);
  const setEditingLabel = useFlowStore((s) => s.setEditingLabel);

  // Snap & alignment state
  const snapEnabled = useFlowStore((s) => s.snapToGrid);
  const gridStep = useFlowStore((s) => s.gridStep);

  // isDragging 查询回调：传给 LayerPlane 做互斥守卫
  const getIsDragging = useCallback(() => storeApi.getState().isDragging, [storeApi]);

  // Alignment guides (visible only during drag)
  const [alignmentGuides, setAlignmentGuides] = useState<AlignmentGuide[]>([]);

  // 跨层拖拽吸附指示
  const [dragSnapTarget, setDragSnapTarget] = useState<{
    layerName: string;
    position: Vec3;
  } | null>(null);

  // Port drag state for drag-to-connect edge creation
  const [portDragSource, setPortDragSource] = useState<{
    nodeId: string;
    portDir: Vec3;
  } | null>(null);

  // 从 storeApi 取最新值，positionVersion 用于 useMemo 依赖确保坐标变化时重计算
  const effectivePositions = useMemo(() => {
    const positions = storeApi.getState().getEffectiveNodePositions();
    if (!is2D) return positions;
    // 2D 模式：所有节点 Y 归零（+ 0.5 防 z-fighting with ground plane）
    const flat = new Map<string, Vec3>();
    for (const [id, pos] of positions) {
      flat.set(id, { x: pos.x, y: 0.5, z: pos.z });
    }
    return flat;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [storeApi, positionVersion, is2D]);
  const effectiveLayerPositions = useMemo(() => {
    const positions = storeApi.getState().getEffectiveLayerPositions();
    if (!is2D) return positions;
    // 2D 模式：所有层 Y=0
    const flat = new Map<string, Vec3>();
    for (const [id, pos] of positions) {
      flat.set(id, { x: pos.x, y: 0, z: pos.z });
    }
    return flat;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [storeApi, positionVersion, is2D]);

  // Track drag start positions for undo
  const dragStartPositions = useRef<Map<string, Vec3>>(new Map());
  const layerDragStartY = useRef<Vec3 | null>(null);

  // 计算每层节点的 XZ 边界框，使层平面自动扩展以包含所有子节点
  const layerBounds = useMemo(() => {
    const bounds = new Map<string, { size: [number, number]; center: [number, number] }>();
    const MIN_SIZE: [number, number] = [14, 6];
    const PADDING = 2;

    for (const layer of layers) {
      const layerPos = effectiveLayerPositions.get(layer.id);
      if (!layerPos) continue;

      const xzPositions: { x: number; z: number }[] = [];
      for (const node of nodes) {
        if (node.layerId !== layer.id) continue;
        const pos = effectivePositions.get(node.id);
        if (pos) xzPositions.push({ x: pos.x, z: pos.z });
      }

      if (xzPositions.length === 0) {
        bounds.set(layer.id, { size: MIN_SIZE, center: [0, 0] });
        continue;
      }

      const minX = Math.min(...xzPositions.map((p) => p.x));
      const maxX = Math.max(...xzPositions.map((p) => p.x));
      const minZ = Math.min(...xzPositions.map((p) => p.z));
      const maxZ = Math.max(...xzPositions.map((p) => p.z));

      const width = Math.max(maxX - minX + PADDING * 2, MIN_SIZE[0]);
      const depth = Math.max(maxZ - minZ + PADDING * 2, MIN_SIZE[1]);
      const centerX = (minX + maxX) / 2 - layerPos.x;
      const centerZ = (minZ + maxZ) / 2 - layerPos.z;

      bounds.set(layer.id, { size: [width, depth], center: [centerX, centerZ] });
    }
    return bounds;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [layers, nodes, positionVersion]);

  // Build lookup maps — 层相关 map 只依赖 layers，避免 nodes 变化时重建
  const { layerVisibleMap, layerLockedMap } = useMemo(() => {
    const lvm: Record<string, boolean> = {};
    const llm: Record<string, boolean> = {};
    for (const layer of layers) {
      lvm[layer.id] = layer.visible !== false;
      llm[layer.id] = layer.locked === true;
    }
    return { layerVisibleMap: lvm, layerLockedMap: llm };
  }, [layers]);

  const { nodeLayerMap, nodeMap } = useMemo(() => {
    const nlm: Record<string, string> = {};
    const nm: Record<string, FlowNode> = {};
    for (const node of nodes) {
      nlm[node.id] = node.layerId;
      nm[node.id] = node;
    }
    return { nodeLayerMap: nlm, nodeMap: nm };
  }, [nodes]);

  // Node click — tool-dependent (no-op in readOnly)
  const handleNodeClick = useCallback(
    (nodeId: string, shiftKey: boolean) => {
      if (readOnly) {
        // Viewer 模式：选中节点 + 通知父页面
        selectNode(nodeId, shiftKey);
        const node = nodes.find((n) => n.id === nodeId);
        if (node) notifyNodeClick(nodeId, node.label);
        return;
      }
      switch (activeTool) {
        case 'select':
          selectNode(nodeId, shiftKey);
          break;
        case 'add-edge': {
          if (!pendingEdgeSource) {
            // First click — set source
            setPendingEdgeSource(nodeId);
          } else {
            // Second click — create edge
            if (pendingEdgeSource !== nodeId) {
              const exists = edges.some(
                (e) =>
                  (e.source === pendingEdgeSource && e.target === nodeId) ||
                  (e.source === nodeId && e.target === pendingEdgeSource),
              );
              if (!exists) {
                const newEdge = {
                  id: `edge-${Date.now()}`,
                  source: pendingEdgeSource,
                  target: nodeId,
                };
                execute(new AddEdgeCommand(storeApi, newEdge));
                selectEdge(newEdge.id);
              }
            }
            setPendingEdgeSource(null);
          }
          break;
        }
        default:
          break;
      }
    },
    [
      readOnly,
      activeTool,
      pendingEdgeSource,
      edges,
      nodes,
      selectNode,
      setPendingEdgeSource,
      execute,
      selectEdge,
      storeApi,
    ],
  );

  // Layer click — tool-dependent: add-node places node, select selects layer
  const handleLayerClick = useCallback(
    (layerId: string, worldPoint: Vec3) => {
      if (readOnly) return;
      if (activeTool === 'add-node') {
        const layerPos = effectiveLayerPositions.get(layerId);
        if (!layerPos) return;
        // 使用 pendingPlaceShape（来自 ShapePanel 点击），否则默认 box
        const shape = pendingPlaceShape ?? 'box';
        const nodeHeight = 1; // 新建节点默认高度
        const newNode: FlowNode = {
          id: `node-${Date.now()}`,
          label: t('editor.newNode'),
          layerId,
          shape,
          color: '#4a90d9',
        };
        // 底部对齐：节点底面坐在层面上
        // 2D 模式：所有节点 Y=0.5（与 effectivePositions 扁平化一致）
        // 3D 模式：层面渲染在 layerPos.y - LAYER_SURFACE_OFFSET，节点中心需上移 height/2
        const bottomAlignedY = is2D ? 0.5 : layerPos.y - LAYER_SURFACE_OFFSET + nodeHeight / 2;
        // XZ 吸附到网格（放置时始终吸附，使位置整齐）
        const step = snapEnabled ? gridStep : 1;
        const snappedX = Math.round(worldPoint.x / step) * step;
        const snappedZ = Math.round(worldPoint.z / step) * step;
        const pos = { x: snappedX, y: bottomAlignedY, z: snappedZ };
        execute(new AddNodeCommand(storeApi, newNode, pos));
        selectNode(newNode.id);
        // 放置后清除待放置形状，回到选择模式
        setPendingPlaceShape(null);
        setActiveTool('select');
      } else if (activeTool === 'select') {
        selectLayer(layerId);
      }
    },
    [
      readOnly,
      activeTool,
      pendingPlaceShape,
      effectiveLayerPositions,
      execute,
      selectNode,
      selectLayer,
      setPendingPlaceShape,
      setActiveTool,
      snapEnabled,
      gridStep,
      t,
      storeApi,
    ],
  );

  // Layer drag handlers
  const handleLayerDragStart = useCallback(
    (layerId: string) => {
      setDragging(true);
      const pos = storeApi.getState().getEffectiveLayerPositions().get(layerId);
      if (pos) {
        layerDragStartY.current = { ...pos };
      }
    },
    [setDragging, storeApi],
  );

  const handleLayerDrag = useCallback(
    (layerId: string, newY: number) => {
      const pos = storeApi.getState().getEffectiveLayerPositions().get(layerId);
      if (pos) {
        setLayerPosition(layerId, { x: pos.x, y: newY, z: pos.z });
      }
    },
    [setLayerPosition, storeApi],
  );

  const handleLayerDragEnd = useCallback(
    (layerId: string) => {
      setDragging(false);
      const from = layerDragStartY.current;
      const to = storeApi.getState().getEffectiveLayerPositions().get(layerId);
      if (from && to && from.y !== to.y) {
        storeApi.getState().record(new MoveLayerCommand(storeApi, layerId, from, to));
      }
      layerDragStartY.current = null;
    },
    [setDragging, storeApi],
  );

  // Node double-click — enter label editing mode
  const handleNodeDoubleClick = useCallback(
    (nodeId: string) => {
      if (readOnly) return;
      setEditingLabel(`node-${nodeId}`);
    },
    [readOnly, setEditingLabel],
  );

  // Node label commit
  const handleNodeLabelCommit = useCallback(
    (nodeId: string, newText: string) => {
      const node = storeApi.getState().nodes.find((n) => n.id === nodeId);
      if (node && newText !== node.label) {
        execute(new UpdateNodeCommand(storeApi, nodeId, { label: newText }));
      }
      setEditingLabel(null);
    },
    [storeApi, execute, setEditingLabel],
  );

  // Edge double-click — enter edge label editing mode
  const handleEdgeDoubleClick = useCallback(
    (edgeId: string) => {
      if (readOnly) return;
      setEditingLabel(`edge-${edgeId}`);
    },
    [readOnly, setEditingLabel],
  );

  // Edge label commit
  const handleEdgeLabelCommit = useCallback(
    (edgeId: string, newText: string) => {
      const edge = storeApi.getState().edges.find((e) => e.id === edgeId);
      if (edge && newText !== (edge.label ?? '')) {
        execute(new UpdateEdgeCommand(storeApi, edgeId, { label: newText || undefined }));
      }
      setEditingLabel(null);
    },
    [storeApi, execute, setEditingLabel],
  );

  // Label cancel — just clear editing state
  const handleLabelCancel = useCallback(() => {
    setEditingLabel(null);
  }, [setEditingLabel]);

  // Port drag — drag from port to create edge
  const handlePortDragStart = useCallback(
    (nodeId: string, portDir: Vec3) => {
      setDragging(true);
      setPortDragSource({ nodeId, portDir });
    },
    [setDragging],
  );

  // Port drag end — create edge on drop to another node, cancel on empty space
  useEffect(() => {
    if (!portDragSource) return;
    document.body.style.cursor = 'crosshair';

    const handlePointerUp = () => {
      const state = storeApi.getState();
      const hoveredId = state.hoveredNodeId;
      if (hoveredId && hoveredId !== portDragSource.nodeId) {
        const currentEdges = state.edges;
        const exists = currentEdges.some(
          (e) =>
            (e.source === portDragSource.nodeId && e.target === hoveredId) ||
            (e.source === hoveredId && e.target === portDragSource.nodeId),
        );
        if (!exists) {
          const newEdge = {
            id: `edge-${Date.now()}`,
            source: portDragSource.nodeId,
            target: hoveredId,
          };
          execute(new AddEdgeCommand(storeApi, newEdge));
          selectEdge(newEdge.id);
        }
      }
      setPortDragSource(null);
      setDragging(false);
      document.body.style.cursor = '';
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPortDragSource(null);
        setDragging(false);
        document.body.style.cursor = '';
      }
    };

    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.cursor = '';
    };
  }, [portDragSource, storeApi, execute, selectEdge, setDragging]);

  // Edge click — select in select mode
  const handleEdgeClick = useCallback(
    (edgeId: string) => {
      if (activeTool === 'select' || activeTool === 'waypoint') {
        selectEdge(edgeId);
      }
    },
    [activeTool, selectEdge],
  );

  // ── Waypoint callbacks ──────────────────────────────────────
  const waypointDragFromRef = useRef<Vec3[] | undefined>(undefined);

  const handleWaypointAdd = useCallback(
    (edgeId: string, index: number, position: Vec3) => {
      const edge = storeApi.getState().edges.find((e) => e.id === edgeId);
      if (!edge) return;
      const pts = edge.controlPoints ? [...edge.controlPoints] : [];
      pts.splice(index, 0, position);
      execute(new UpdateEdgeCommand(storeApi, edgeId, { controlPoints: pts }));
      selectEdge(edgeId);
    },
    [storeApi, execute, selectEdge],
  );

  const handleWaypointMove = useCallback(
    (edgeId: string, index: number, position: Vec3) => {
      const edge = storeApi.getState().edges.find((e) => e.id === edgeId);
      if (!edge || !edge.controlPoints) return;
      const pts = [...edge.controlPoints];
      pts[index] = position;
      storeApi.getState().updateEdge(edgeId, { controlPoints: pts });
    },
    [storeApi],
  );

  const handleWaypointMoveEnd = useCallback(
    (edgeId: string) => {
      const from = waypointDragFromRef.current;
      const edge = storeApi.getState().edges.find((e) => e.id === edgeId);
      const to = edge?.controlPoints;
      if (from !== undefined || to !== undefined) {
        storeApi.getState().record(new MoveWaypointCommand(storeApi, edgeId, from, to));
      }
      waypointDragFromRef.current = undefined;
    },
    [storeApi],
  );

  const handleWaypointRemove = useCallback(
    (edgeId: string, index: number) => {
      const edge = storeApi.getState().edges.find((e) => e.id === edgeId);
      if (!edge || !edge.controlPoints) return;
      const pts = [...edge.controlPoints];
      pts.splice(index, 1);
      execute(
        new UpdateEdgeCommand(storeApi, edgeId, {
          controlPoints: pts.length > 0 ? pts : undefined,
        }),
      );
    },
    [storeApi, execute],
  );

  const handleWaypointDragStart = useCallback(() => {
    // Save original controlPoints for undo
    const edgeId = storeApi.getState().selectedEdgeId;
    if (edgeId) {
      const edge = storeApi.getState().edges.find((e) => e.id === edgeId);
      waypointDragFromRef.current = edge?.controlPoints
        ? edge.controlPoints.map((p) => ({ ...p }))
        : undefined;
    }
    setDragging(true);
  }, [storeApi, setDragging]);

  const handleWaypointDragEnd = useCallback(() => {
    setDragging(false);
  }, [setDragging]);

  // Node drag handlers
  const handleDragStart = useCallback(
    (nodeId: string) => {
      setDragging(true);
      const pos = storeApi.getState().getEffectiveNodePositions().get(nodeId);
      if (pos) {
        dragStartPositions.current.set(nodeId, { ...pos });
      }
    },
    [setDragging, storeApi],
  );

  const handleDrag = useCallback(
    (nodeId: string, newPosition: Vec3) => {
      if (!isWithinWorldBounds(newPosition)) return;
      const startPos = dragStartPositions.current.get(nodeId);
      // 2D 模式：保持原始 Y 坐标，禁止跨层移动
      const dragPos =
        is2D && startPos ? { x: newPosition.x, y: startPos.y, z: newPosition.z } : newPosition;
      const isVerticalMove = startPos && Math.abs(dragPos.y - startPos.y) > 0.01;

      if (isVerticalMove) {
        // 跨层拖拽（Shift+拖拽）：吸附到最近的层 Y
        const layerPositions = storeApi.getState().getEffectiveLayerPositions();
        let nearestLayerY = dragPos.y;
        let nearestDist = Infinity;
        let targetLayerId: string | null = null;
        for (const [layerId, pos] of layerPositions) {
          const dist = Math.abs(dragPos.y - pos.y);
          if (dist < nearestDist) {
            nearestDist = dist;
            nearestLayerY = pos.y;
            targetLayerId = layerId;
          }
        }
        const snappedY = nearestDist < LAYER_SNAP_THRESHOLD ? nearestLayerY : dragPos.y;
        setNodePosition(nodeId, { x: dragPos.x, y: snappedY, z: dragPos.z });

        // 高亮目标层 + 显示目标层名称
        if (nearestDist < LAYER_SNAP_THRESHOLD && targetLayerId) {
          setHighlightedLayers([targetLayerId]);
          const targetLayer = storeApi.getState().layers.find((l) => l.id === targetLayerId);
          setDragSnapTarget({
            layerName: targetLayer?.label ?? '',
            position: { x: dragPos.x, y: snappedY + 1.2, z: dragPos.z },
          });
        } else {
          setHighlightedLayers([]);
          setDragSnapTarget(null);
        }
        setAlignmentGuides([]);
      } else {
        // 水平拖拽：对齐吸附 + 网格吸附
        const allPositions = storeApi.getState().getEffectiveNodePositions();
        const { snappedPosition, guides } = computeAlignment(nodeId, dragPos, allPositions, 0.3);
        setAlignmentGuides(guides);

        let finalPos = snappedPosition;
        if (snapEnabled) {
          const alignedX = guides.some((g) => g.axis === 'x');
          const alignedZ = guides.some((g) => g.axis === 'z');
          const snapped = snapVec3ToGridXZ(snappedPosition, gridStep);
          finalPos = {
            x: alignedX ? snappedPosition.x : snapped.x,
            y: snappedPosition.y,
            z: alignedZ ? snappedPosition.z : snapped.z,
          };
        }

        setNodePosition(nodeId, finalPos);
        setHighlightedLayers([]);
        setDragSnapTarget(null);
      }
    },
    [setNodePosition, setHighlightedLayers, snapEnabled, gridStep, storeApi, is2D],
  );

  const handleDragEnd = useCallback(
    (nodeId: string) => {
      setDragging(false);
      setAlignmentGuides([]);
      setHighlightedLayers([]);
      setDragSnapTarget(null);
      const from = dragStartPositions.current.get(nodeId);
      const to = storeApi.getState().getEffectiveNodePositions().get(nodeId);

      if (from && to) {
        const s = storeApi.getState();
        const node = s.nodes.find((n) => n.id === nodeId);
        const isVerticalMove = !is2D && Math.abs(from.y - to.y) > 0.01;

        if (isVerticalMove && node) {
          // 跨层转移：找到最近的目标层
          const layerPositions = s.getEffectiveLayerPositions();
          let targetLayerId: string | null = null;
          let nearestDist = Infinity;
          for (const [layerId, pos] of layerPositions) {
            const dist = Math.abs(to.y - pos.y);
            if (dist < nearestDist) {
              nearestDist = dist;
              targetLayerId = layerId;
            }
          }

          if (
            targetLayerId &&
            nearestDist < LAYER_SNAP_THRESHOLD &&
            targetLayerId !== node.layerId
          ) {
            // 节点转移到新层：用目标层的 effective Y（绝对坐标）
            const targetEffY = layerPositions.get(targetLayerId)?.y ?? to.y;
            const adjustedTo = { x: to.x, y: targetEffY, z: to.z };
            const moveCmd = new MoveNodeCommand(storeApi, nodeId, from, adjustedTo);
            const changeLayerCmd = new UpdateNodeCommand(storeApi, nodeId, {
              layerId: targetLayerId,
            });
            // 必须用 execute 而非 record — record 不会执行命令，layerId 变更不会生效
            execute(new CompoundCommand([moveCmd, changeLayerCmd]));
          } else {
            // 垂直移动但没有吸附到其他层 → 回退到原层 Y
            const originalLayerY = s.getEffectiveLayerPositions().get(node.layerId)?.y ?? from.y;
            s.setNodePosition(nodeId, { x: to.x, y: originalLayerY, z: to.z });
            const snapTo = { x: to.x, y: originalLayerY, z: to.z };
            if (snapTo.x !== from.x || snapTo.z !== from.z) {
              s.record(new MoveNodeCommand(storeApi, nodeId, from, snapTo));
            }
          }
        } else {
          s.record(new MoveNodeCommand(storeApi, nodeId, from, to));
        }
      }

      dragStartPositions.current.delete(nodeId);
    },
    [setDragging, setHighlightedLayers, storeApi, is2D],
  );

  // 分离可见节点为实例化和非实例化两组
  // 选中/悬停的实例化节点移到 individual 以支持选择线框和 emissive 反馈
  const { instancedNodes: rawInstanced, individualNodes: rawIndividual } = useMemo(() => {
    const instanced: FlowNode[] = [];
    const individual: FlowNode[] = [];
    const instancedShapes = getInstancedShapes();
    for (const node of nodes) {
      // 区分"层存在但被隐藏"与"layerId 无效的孤儿节点"
      const layerExists = layerVisibleMap[node.layerId] !== undefined;
      if (layerExists && !layerVisibleMap[node.layerId]) continue; // 层存在但被用户隐藏
      if (!effectivePositions.has(node.id)) continue;
      const shape = node.shape || 'box';
      if (
        instancedShapes.has(shape) &&
        !selectedNodeIds.has(node.id) &&
        hoveredNodeId !== node.id
      ) {
        instanced.push(node);
      } else {
        individual.push(node);
      }
    }
    return { instancedNodes: instanced, individualNodes: individual };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nodes, layerVisibleMap, positionVersion, selectedNodeIds, hoveredNodeId]);

  // 引用稳定化：textStyle 等变化不影响 instanced/individual 分组结果时，
  // 保持旧引用，避免 InstancedNodes / ShapeGroup 不必要重渲染和 GPU 缓冲区刷新
  const instancedNodes = useStableArray(rawInstanced);
  const individualNodes = useStableArray(rawIndividual);

  // Resize：仅在非只读、select 工具、单选时可 resize
  const resizableNodeId = useMemo(() => {
    if (readOnly || activeTool !== 'select' || selectedNodeIds.size !== 1) return null;
    return selectedNodeIds.values().next().value as string;
  }, [readOnly, activeTool, selectedNodeIds]);

  // Resize 回调
  const resizeStartDimsRef = useRef<NodeDims | null>(null);

  const handleResizeStart = useCallback(
    (nodeId: string) => {
      setDragging(true);
      const n = storeApi.getState().nodes.find((nd) => nd.id === nodeId);
      if (n) {
        resizeStartDimsRef.current = {
          width: n.width ?? 1,
          height: n.height ?? 1,
          depth: n.depth ?? 1,
        };
      }
    },
    [setDragging, storeApi],
  );

  const handleResizeDims = useCallback(
    (nodeId: string, dims: { width?: number; height?: number; depth?: number }) => {
      storeApi.getState().updateNode(nodeId, dims);
    },
    [storeApi],
  );

  const handleResizeEnd = useCallback(
    (nodeId: string) => {
      setDragging(false);
      const startDims = resizeStartDimsRef.current;
      const n = storeApi.getState().nodes.find((nd) => nd.id === nodeId);
      if (startDims && n) {
        const endDims: NodeDims = {
          width: n.width ?? 1,
          height: n.height ?? 1,
          depth: n.depth ?? 1,
        };
        if (
          endDims.width !== startDims.width ||
          endDims.height !== startDims.height ||
          endDims.depth !== startDims.depth
        ) {
          storeApi.getState().record(new ResizeNodeCommand(storeApi, nodeId, startDims, endDims));
        }
      }
      resizeStartDimsRef.current = null;
    },
    [setDragging, storeApi],
  );

  return (
    <group>
      {/* Layers — renderOrder 0, depthWrite false */}
      {layers.map((layer) => {
        if (layer.visible === false) return null;
        const pos = effectiveLayerPositions.get(layer.id);
        if (!pos) return null;
        const isLayerDraggable = !readOnly && activeTool === 'select' && !layer.locked && !is2D;
        const lb = layerBounds.get(layer.id);
        return (
          <LayerPlane
            key={layer.id}
            layer={layer}
            position={pos}
            size={lb?.size}
            center={lb?.center}
            isHighlighted={highlightedLayerIds.has(layer.id)}
            isSelected={selectedLayerId === layer.id}
            isDraggable={isLayerDraggable}
            is2D={is2D}
            getIsDragging={getIsDragging}
            onClick={(worldPoint) => handleLayerClick(layer.id, worldPoint)}
            onContextMenu={(sx, sy) =>
              !readOnly && openContextMenu({ type: 'layer', targetId: layer.id, x: sx, y: sy })
            }
            onDragStart={() => handleLayerDragStart(layer.id)}
            onDrag={(newY) => handleLayerDrag(layer.id, newY)}
            onDragEnd={() => handleLayerDragEnd(layer.id)}
          />
        );
      })}

      {/* 实例化节点（box, sphere, cylinder, cone）— 批量渲染 */}
      <InstancedNodes
        nodes={instancedNodes}
        positions={effectivePositions}
        pendingEdgeSource={pendingEdgeSource}
        isDraggable={!readOnly && activeTool === 'select'}
        is2D={is2D}
        lockedLayers={layerLockedMap}
        onPointerOver={(id) => setHoveredNode(id)}
        onPointerOut={() => setHoveredNode(null)}
        onClick={(id, shiftKey) => handleNodeClick(id, shiftKey)}
        onDragStart={handleDragStart}
        onDrag={handleDrag}
        onDragEnd={handleDragEnd}
      />

      {/* 实例化节点的标签（独立渲染） */}
      {instancedNodes.map((node) => {
        const pos = effectivePositions.get(node.id)!;
        const isEditingThisLabel = editingLabelId === `node-${node.id}`;
        return (
          <group
            key={`label-${node.id}`}
            position={[pos.x, pos.y, pos.z]}
            onDoubleClick={(e) => {
              e.stopPropagation();
              handleNodeDoubleClick(node.id);
            }}
          >
            <NodeLabel
              text={node.label}
              textStyle={node.textStyle}
              isEditing={isEditingThisLabel}
              onCommit={(text) => handleNodeLabelCommit(node.id, text)}
              onCancel={handleLabelCancel}
            />
          </group>
        );
      })}

      {/* 非实例化节点（diamond, rounded-box 等）— 单独渲染 */}
      {individualNodes.map((node) => {
        const pos = effectivePositions.get(node.id)!;
        const isLocked = layerLockedMap[node.layerId];
        const canResize = resizableNodeId === node.id;
        return (
          <FlowNode3D
            key={node.id}
            node={node}
            position={pos}
            isHovered={hoveredNodeId === node.id}
            isSelected={selectedNodeIds.has(node.id)}
            isResizable={canResize}
            isPendingEdgeSource={pendingEdgeSource === node.id}
            isDraggable={!readOnly && activeTool === 'select' && !isLocked}
            is2D={is2D}
            isEditingLabel={editingLabelId === `node-${node.id}`}
            onPointerOver={() => setHoveredNode(node.id)}
            onPointerOut={() => setHoveredNode(null)}
            onClick={(shiftKey: boolean) => handleNodeClick(node.id, shiftKey)}
            onDoubleClick={() => handleNodeDoubleClick(node.id)}
            onLabelCommit={(text) => handleNodeLabelCommit(node.id, text)}
            onLabelCancel={handleLabelCancel}
            onContextMenu={(sx, sy) =>
              !readOnly && openContextMenu({ type: 'node', targetId: node.id, x: sx, y: sy })
            }
            showPorts={
              !readOnly &&
              hoveredNodeId === node.id &&
              (!isDraggingState || (portDragSource !== null && portDragSource.nodeId !== node.id))
            }
            onPortDragStart={(portDir) => handlePortDragStart(node.id, portDir)}
            onDragStart={() => handleDragStart(node.id)}
            onDrag={(newPos) => handleDrag(node.id, newPos)}
            onDragEnd={() => handleDragEnd(node.id)}
            onResizeStart={() => handleResizeStart(node.id)}
            onResizeDims={(dims) => handleResizeDims(node.id, dims)}
            onResizeEnd={() => handleResizeEnd(node.id)}
          />
        );
      })}

      {/* Edges — rendered after layers, visible through transparent layer planes */}
      {edges.map((edge) => {
        const sourcePos = effectivePositions.get(edge.source);
        const targetPos = effectivePositions.get(edge.target);
        if (!sourcePos || !targetPos) return null;

        const sourceNode = nodeMap[edge.source];
        const targetNode = nodeMap[edge.target];
        if (!sourceNode || !targetNode) return null;

        const sourceLayerId = nodeLayerMap[edge.source];
        const targetLayerId = nodeLayerMap[edge.target];

        // 如果 source 或 target 所属 layer 不可见，则隐藏边
        if (!layerVisibleMap[sourceLayerId] || !layerVisibleMap[targetLayerId]) return null;

        const isCrossLayer = sourceLayerId !== targetLayerId;
        const passedLayers = isCrossLayer
          ? getLayersBetween(sourceLayerId, targetLayerId, layers)
          : [];

        // 计算边的实际起止点（节点表面坐标），基于端口方向
        const { start, end } = computeEdgeEndpoints(
          sourcePos,
          targetPos,
          sourceNode,
          targetNode,
          edge.sourcePort,
          edge.targetPort,
        );

        return (
          <FlowEdge3D
            key={edge.id}
            edge={edge}
            sourcePos={start}
            targetPos={end}
            isCrossLayer={isCrossLayer}
            isHovered={hoveredEdgeId === edge.id}
            isSelected={selectedEdgeId === edge.id}
            isEditingLabel={editingLabelId === `edge-${edge.id}`}
            activeTool={readOnly ? undefined : activeTool}
            onPointerOver={() => setHoveredEdge(edge.id, passedLayers)}
            onPointerOut={() => setHoveredEdge(null)}
            onClick={() => handleEdgeClick(edge.id)}
            onDoubleClick={() => handleEdgeDoubleClick(edge.id)}
            onLabelCommit={(text) => handleEdgeLabelCommit(edge.id, text)}
            onLabelCancel={handleLabelCancel}
            onContextMenu={(sx, sy) =>
              !readOnly && openContextMenu({ type: 'edge', targetId: edge.id, x: sx, y: sy })
            }
            onWaypointAdd={readOnly ? undefined : handleWaypointAdd}
            onWaypointMove={readOnly ? undefined : handleWaypointMove}
            onWaypointMoveEnd={readOnly ? undefined : handleWaypointMoveEnd}
            onWaypointRemove={readOnly ? undefined : handleWaypointRemove}
            onWaypointDragStart={readOnly ? undefined : handleWaypointDragStart}
            onWaypointDragEnd={readOnly ? undefined : handleWaypointDragEnd}
          />
        );
      })}

      {/* Edge preview — shown in add-edge mode when source is selected */}
      {pendingEdgeSource && effectivePositions.get(pendingEdgeSource) && (
        <EdgePreview sourcePos={effectivePositions.get(pendingEdgeSource)!} />
      )}

      {/* Port drag preview — shown during port drag-to-connect */}
      {portDragSource &&
        nodeMap[portDragSource.nodeId] &&
        effectivePositions.get(portDragSource.nodeId) && (
          <PortDragPreview
            sourcePos={effectivePositions.get(portDragSource.nodeId)!}
            portDir={portDragSource.portDir}
            node={nodeMap[portDragSource.nodeId]}
          />
        )}

      {/* Drop target overlays — invisible meshes for reliable hover during port drag */}
      {portDragSource &&
        nodes.map((node) => {
          if (node.id === portDragSource.nodeId) return null;
          if (layerVisibleMap[node.layerId] === false) return null;
          const pos = effectivePositions.get(node.id);
          if (!pos) return null;
          return (
            <mesh
              key={`drop-${node.id}`}
              position={[pos.x, pos.y, pos.z]}
              onPointerOver={(e) => {
                e.stopPropagation();
                setHoveredNode(node.id);
              }}
              onPointerOut={(e) => {
                e.stopPropagation();
                setHoveredNode(null);
              }}
            >
              <boxGeometry
                args={[
                  (node.width ?? 1) + 0.4,
                  is2D ? 0.5 : (node.height ?? 1) + 0.4,
                  (node.depth ?? 1) + 0.4,
                ]}
              />
              <meshBasicMaterial transparent opacity={0} depthWrite={false} />
            </mesh>
          );
        })}

      {/* 跨层拖拽吸附目标层名称指示 */}
      {dragSnapTarget && (
        <Billboard
          position={[
            dragSnapTarget.position.x,
            dragSnapTarget.position.y,
            dragSnapTarget.position.z,
          ]}
        >
          <Text
            fontSize={0.35}
            color="#ffffff"
            outlineWidth={0.03}
            outlineColor="#0f172a"
            anchorY="bottom"
          >
            {`→ ${dragSnapTarget.layerName}`}
          </Text>
        </Billboard>
      )}

      {/* Alignment guides — shown during drag */}
      <AlignmentGuides3D guides={alignmentGuides} />
    </group>
  );
}
