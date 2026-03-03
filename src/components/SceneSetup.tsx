import { useEffect, useRef } from 'react';
import { Grid, OrbitControls } from '@react-three/drei';
import { useThree } from '@react-three/fiber';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { useFlowStore, useFlowStoreApi } from '../store';

function CameraRefSync() {
  const camera = useThree((s) => s.camera);
  const setCameraRef = useFlowStore((s) => s.setCameraRef);

  useEffect(() => {
    setCameraRef(camera);
    return () => setCameraRef(null);
  }, [camera, setCameraRef]);

  return null;
}

export function SceneSetup() {
  const cameraTarget = useFlowStore((s) => s.cameraTarget);
  const cameraPosition = useFlowStore((s) => s.cameraPosition);
  const cameraVersion = useFlowStore((s) => s.cameraVersion);
  const setOrbitControlsRef = useFlowStore((s) => s.setOrbitControlsRef);
  const viewMode = useFlowStore((s) => s.viewMode);
  const storeApi = useFlowStoreApi();
  const is2D = viewMode === '2d';

  const controlsRef = useRef<OrbitControlsImpl>(null!);
  const lastVersion = useRef(0);

  // 同步订阅 isDragging → 直接设置 OrbitControls 实例属性
  // 不经过 React 渲染周期，确保在同一事件循环内生效，
  // 避免 OrbitControls 的 pointerdown 先于 React 更新拿到旧值启动旋转。
  useEffect(() => {
    let prev = storeApi.getState().isDragging;
    return storeApi.subscribe((state) => {
      if (state.isDragging !== prev) {
        prev = state.isDragging;
        if (controlsRef.current) {
          controlsRef.current.enableRotate = !state.isDragging;
          controlsRef.current.enablePan = !state.isDragging;
        }
      }
    });
  }, [storeApi]);

  // 注册 OrbitControls 引用到 store（供键盘快捷键读取实际视角）
  useEffect(() => {
    if (controlsRef.current) {
      setOrbitControlsRef(controlsRef.current);
    }
    return () => setOrbitControlsRef(null);
  }, [setOrbitControlsRef]);

  // 编程式相机控制：当 cameraVersion 递增时，同步 store → Three.js 相机
  useEffect(() => {
    if (cameraVersion > lastVersion.current && controlsRef.current) {
      lastVersion.current = cameraVersion;
      controlsRef.current.object.position.set(cameraPosition.x, cameraPosition.y, cameraPosition.z);
      controlsRef.current.target.set(cameraTarget.x, cameraTarget.y, cameraTarget.z);
      controlsRef.current.update();
    }
  }, [cameraVersion, cameraPosition, cameraTarget]);

  return (
    <>
      <CameraRefSync />
      <ambientLight intensity={is2D ? 1.0 : 0.6} />
      {!is2D && <directionalLight position={[10, 15, 10]} intensity={1} />}
      {!is2D && <directionalLight position={[-5, 10, -5]} intensity={0.3} />}
      <OrbitControls
        ref={controlsRef}
        target={is2D ? [0, 0, 0] : [cameraTarget.x, cameraTarget.y, cameraTarget.z]}
        enableDamping
        dampingFactor={0.1}
        enableRotate={!is2D}
        maxPolarAngle={is2D ? 0 : Math.PI * 0.85}
      />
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
    </>
  );
}
