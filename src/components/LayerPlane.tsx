import { useRef, useCallback, memo } from 'react';
import { Text } from '@react-three/drei';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import type { Group } from 'three';
import type { Layer, Vec3 } from '../types';
import { resolveTextStyle } from '../types';
import { ptToWorld } from '../utils/unitUtils';
import { getFontUrl } from '../services/fontService';

interface LayerPlaneProps {
  layer: Layer;
  position: Vec3;
  size?: [number, number];
  center?: [number, number];
  isHighlighted?: boolean;
  isSelected?: boolean;
  isDraggable?: boolean;
  is2D?: boolean;
  /** 查询全局 isDragging 状态，防止节点拖拽时层也随动 */
  getIsDragging?: () => boolean;
  onClick?: (worldPoint: Vec3) => void;
  onContextMenu?: (screenX: number, screenY: number) => void;
  onDragStart?: () => void;
  onDrag?: (newY: number) => void;
  onDragEnd?: () => void;
}

function LayerPlaneImpl({
  layer,
  position,
  size = [14, 6],
  center,
  isHighlighted = false,
  isSelected = false,
  isDraggable = false,
  is2D = false,
  getIsDragging,
  onClick,
  onContextMenu,
  onDragStart,
  onDrag,
  onDragEnd,
}: LayerPlaneProps) {
  const labelRef = useRef<Group>(null);
  const { camera, gl } = useThree();
  const isDragging = useRef(false);

  // Semi-billboard: rotate label around Y axis to face camera
  useFrame(({ camera: cam }) => {
    if (!labelRef.current) return;
    const dx = cam.position.x - labelRef.current.position.x;
    const dz = cam.position.z - labelRef.current.position.z;
    labelRef.current.rotation.y = Math.atan2(dx, dz);
  });

  const handlePointerDown = useCallback(
    (e: THREE.Event & { stopPropagation: () => void; nativeEvent: PointerEvent }) => {
      if (!isDraggable || is2D) return;
      // 安全网：如果其他交互已占有 isDragging，不触发层拖拽
      if (getIsDragging?.()) return;
      e.stopPropagation();
      isDragging.current = true;
      onDragStart?.();

      // 拖拽平面：垂直于相机方向，过当前层位置
      const layerWorldPos = new THREE.Vector3(position.x, position.y, position.z);
      const cameraDir = new THREE.Vector3();
      camera.getWorldDirection(cameraDir);
      const dragPlane = new THREE.Plane().setFromNormalAndCoplanarPoint(cameraDir, layerWorldPos);

      const raycaster = new THREE.Raycaster();
      const mouse = new THREE.Vector2();
      const intersection = new THREE.Vector3();
      const startIntersection = layerWorldPos.clone();
      const startY = position.y;
      const domElement = gl.domElement;

      // 用鼠标实际按下位置初始化起始交点（而非屏幕中心）
      const rect = domElement.getBoundingClientRect();
      const initMouse = new THREE.Vector2(
        ((e.nativeEvent.clientX - rect.left) / rect.width) * 2 - 1,
        -((e.nativeEvent.clientY - rect.top) / rect.height) * 2 + 1,
      );
      raycaster.setFromCamera(initMouse, camera);
      raycaster.ray.intersectPlane(dragPlane, startIntersection);

      const onMove = (moveEvent: PointerEvent) => {
        if (!isDragging.current) return;
        const moveRect = domElement.getBoundingClientRect();
        mouse.set(
          ((moveEvent.clientX - moveRect.left) / moveRect.width) * 2 - 1,
          -((moveEvent.clientY - moveRect.top) / moveRect.height) * 2 + 1,
        );
        raycaster.setFromCamera(mouse, camera);
        if (raycaster.ray.intersectPlane(dragPlane, intersection)) {
          // 仅提取 Y 分量的变化
          const deltaY = intersection.y - startIntersection.y;
          onDrag?.(startY + deltaY);
        }
      };

      const onUp = () => {
        isDragging.current = false;
        domElement.removeEventListener('pointermove', onMove);
        domElement.removeEventListener('pointerup', onUp);
        onDragEnd?.();
      };

      domElement.addEventListener('pointermove', onMove);
      domElement.addEventListener('pointerup', onUp);
    },
    [
      isDraggable,
      is2D,
      getIsDragging,
      position,
      camera,
      gl.domElement,
      onDragStart,
      onDrag,
      onDragEnd,
    ],
  );

  const baseOpacity = layer.opacity ?? 0.15;
  const selectedOpacity = Math.min(baseOpacity * 2, 0.4);
  const opacity = isSelected
    ? selectedOpacity
    : isHighlighted
      ? Math.min(baseOpacity * 2.5, 0.5)
      : baseOpacity;

  // 选中边框颜色
  const borderColor = isSelected ? '#4a90d9' : layer.color;

  return (
    <group
      position={[
        position.x + (center?.[0] ?? 0),
        position.y - 0.5,
        position.z + (center?.[1] ?? 0),
      ]}
    >
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        renderOrder={0}
        onClick={(e) => {
          if (isDragging.current) return;
          e.stopPropagation();
          onClick?.({ x: e.point.x, y: position.y, z: e.point.z });
        }}
        onContextMenu={(e) => {
          e.stopPropagation();
          e.nativeEvent.preventDefault();
          onContextMenu?.(e.nativeEvent.clientX, e.nativeEvent.clientY);
        }}
        onPointerDown={handlePointerDown as never}
      >
        <planeGeometry args={size} />
        <meshStandardMaterial
          color={isSelected ? borderColor : layer.color}
          transparent
          opacity={opacity}
          side={2}
          depthWrite={false}
        />
      </mesh>
      {/* 选中或高亮时显示边框线 */}
      {(isSelected || isHighlighted) && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} renderOrder={1}>
          <planeGeometry args={size} />
          <meshBasicMaterial
            color={isSelected ? '#4a90d9' : '#ffffff'}
            wireframe
            transparent
            opacity={isSelected ? 0.6 : 0.4}
          />
        </mesh>
      )}
      {/* Semi-billboard label: stands upright at layer edge, rotates Y to face camera */}
      {(() => {
        const lts = resolveTextStyle({ fontSize: 13.7, ...layer.textStyle });
        const layerFontUrl = getFontUrl(lts.fontFamily);
        return (
          <group ref={labelRef} position={[-size[0] / 2 + 0.5, 0.4, size[1] / 2 - 0.3]}>
            <Text
              font={layerFontUrl ?? undefined}
              fontSize={ptToWorld(lts.fontSize)}
              color={
                isSelected ? '#4a90d9' : lts.fontColor !== '#e2e8f0' ? lts.fontColor : layer.color
              }
              fontWeight={lts.bold ? 'bold' : 'normal'}
              fontStyle={lts.italic ? 'italic' : 'normal'}
              anchorX="left"
              anchorY="bottom"
              outlineWidth={0.02}
              outlineColor="#0f172a"
            >
              {layer.label}
            </Text>
          </group>
        );
      })()}
    </group>
  );
}

/** React.memo: 仅在层数据、位置或交互状态变化时重渲染 */
export const LayerPlane = memo(
  LayerPlaneImpl,
  (prev, next) =>
    prev.layer === next.layer &&
    prev.position === next.position &&
    prev.isHighlighted === next.isHighlighted &&
    prev.isSelected === next.isSelected &&
    prev.isDraggable === next.isDraggable &&
    prev.is2D === next.is2D &&
    prev.size?.[0] === next.size?.[0] &&
    prev.size?.[1] === next.size?.[1] &&
    prev.center?.[0] === next.center?.[0] &&
    prev.center?.[1] === next.center?.[1],
);
