import { useEffect, useRef, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { Grid, OrbitControls } from '@react-three/drei';
import { createFlowStore, FlowStoreProvider, useFlowStore, useFlowStoreApi } from '../store';
import type { FlowStore } from '../store';
import { FlowGraph3D } from '../components/FlowGraph3D';
import { getLayout } from '../layouts';
import type { FlowGraph, Vec3 } from '../types';

/** SDK 组件属性 */
export interface ZedloViewerProps {
  /** 要渲染的 FlowGraph 数据 */
  graph: FlowGraph;
  /** 容器宽度，默认 '100%' */
  width?: string | number;
  /** 容器高度，默认 '100%' */
  height?: string | number;
  /** 背景色，默认 '#0f172a' */
  backgroundColor?: string;
  /** 布局算法名称，默认 'hierarchical' */
  layout?: string;
  /** 初始相机位置 */
  cameraPosition?: Vec3;
  /** 初始相机目标 */
  cameraTarget?: Vec3;
  /** 视场角，默认 50 */
  fov?: number;
  /** 是否显示网格，默认 true */
  showGrid?: boolean;
  /** 节点点击回调 */
  onNodeClick?: (nodeId: string, label: string) => void;
  /** 组件就绪回调 */
  onReady?: () => void;
}

/**
 * ZedloViewer 的内部实现，运行在 FlowStoreProvider 之内。
 */
function ZedloViewerInner({
  graph,
  width = '100%',
  height = '100%',
  backgroundColor = '#0f172a',
  layout: layoutName = 'hierarchical',
  cameraPosition,
  cameraTarget,
  fov = 50,
  showGrid = true,
  onNodeClick,
  onReady,
}: ZedloViewerProps) {
  const loadGraph = useFlowStore((s) => s.loadGraph);
  const applyLayout = useFlowStore((s) => s.applyLayout);
  const setCameraPosition = useFlowStore((s) => s.setCameraPosition);
  const setCameraTarget = useFlowStore((s) => s.setCameraTarget);
  const setFov = useFlowStore((s) => s.setFov);
  const storeApi = useFlowStoreApi();

  // 跟踪已加载的 graph 引用和回调
  const loadedGraphRef = useRef<FlowGraph | null>(null);
  const onNodeClickRef = useRef(onNodeClick);
  const onReadyRef = useRef(onReady);

  // 在 effect 中同步 ref（避免渲染期间写入 ref）
  useEffect(() => {
    onNodeClickRef.current = onNodeClick;
  }, [onNodeClick]);

  useEffect(() => {
    onReadyRef.current = onReady;
  }, [onReady]);

  // 加载图数据 + 计算布局
  useEffect(() => {
    if (graph === loadedGraphRef.current) return;
    loadedGraphRef.current = graph;

    // 设置 appView 为 viewer（只读模式）
    storeApi.setState({ appView: 'viewer' });

    // 加载图数据到 store
    loadGraph(graph);

    // 计算布局
    const algo = getLayout(layoutName);
    if (algo) {
      const result = algo.compute(graph);
      applyLayout(result);
    }

    onReadyRef.current?.();
  }, [graph, layoutName, loadGraph, applyLayout, storeApi]);

  // 相机设置
  useEffect(() => {
    if (cameraPosition) setCameraPosition(cameraPosition);
  }, [cameraPosition, setCameraPosition]);

  useEffect(() => {
    if (cameraTarget) setCameraTarget(cameraTarget);
  }, [cameraTarget, setCameraTarget]);

  useEffect(() => {
    setFov(fov);
  }, [fov, setFov]);

  // 节点点击处理：订阅 store 选中状态变化
  const selectedNodeIds = useFlowStore((s) => s.selectedNodeIds);
  const prevSelectedRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (!onNodeClickRef.current) return;
    // 找到新增的选中节点
    for (const id of selectedNodeIds) {
      if (!prevSelectedRef.current.has(id)) {
        const node = storeApi.getState().nodes.find((n) => n.id === id);
        if (node) {
          onNodeClickRef.current(id, node.label);
        }
      }
    }
    prevSelectedRef.current = new Set(selectedNodeIds);
  }, [selectedNodeIds, storeApi]);

  // 用 store 的默认相机位置（只在初始渲染时读取一次）
  const [defaultCamPos] = useState(() => storeApi.getState().cameraPosition);
  const [defaultCamTarget] = useState(() => storeApi.getState().cameraTarget);
  const camPos = cameraPosition ?? defaultCamPos;
  const camTarget = cameraTarget ?? defaultCamTarget;

  return (
    <div
      style={{
        width,
        height,
        position: 'relative',
        overflow: 'hidden',
      }}
    >
      <Canvas
        camera={{
          position: [camPos.x, camPos.y, camPos.z],
          fov,
          near: 0.1,
          far: 1000,
        }}
        dpr={[1, 1.5]}
        performance={{ min: 0.3 }}
        gl={{ antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: true }}
        style={{ background: backgroundColor }}
      >
        <ambientLight intensity={0.6} />
        <directionalLight position={[10, 15, 10]} intensity={1} />
        <directionalLight position={[-5, 10, -5]} intensity={0.3} />
        <OrbitControls
          target={[camTarget.x, camTarget.y, camTarget.z]}
          enableDamping
          dampingFactor={0.1}
          maxPolarAngle={Math.PI * 0.85}
        />
        {showGrid && (
          <Grid
            args={[30, 30]}
            position={[0, -1, 0]}
            cellSize={1}
            cellThickness={0.5}
            cellColor="#334155"
            sectionSize={5}
            sectionThickness={1}
            sectionColor="#475569"
            fadeDistance={40}
            infiniteGrid
          />
        )}
        <FlowGraph3D />
      </Canvas>
    </div>
  );
}

/**
 * Zedlo 3D 流程图查看组件。
 *
 * 接收 FlowGraph 数据，自动计算布局并渲染 3D 场景。
 * 每个实例拥有独立的 store，可在同一页面同时渲染多个实例。
 *
 * ```tsx
 * import { ZedloViewer } from '@zedlo/sdk';
 *
 * <ZedloViewer
 *   graph={myGraph}
 *   width="800px"
 *   height="600px"
 *   onNodeClick={(id, label) => console.log(id, label)}
 * />
 * ```
 */
export function ZedloViewer(props: ZedloViewerProps) {
  const [store] = useState<FlowStore>(() => createFlowStore());

  return (
    <FlowStoreProvider store={store}>
      <ZedloViewerInner {...props} />
    </FlowStoreProvider>
  );
}
