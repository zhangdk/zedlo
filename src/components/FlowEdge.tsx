import { useMemo, useRef, useState, useEffect, useCallback, memo } from 'react';
import { QuadraticBezierLine, CatmullRomLine, Billboard, Text, Html } from '@react-three/drei';
import { useThree } from '@react-three/fiber';
import type { FlowEdge as FlowEdgeType, Vec3 } from '../types';
import { resolveTextStyle } from '../types';
import { ptToWorld } from '../utils/unitUtils';
import { getFontUrl } from '../services/fontService';
import * as THREE from 'three';

interface FlowEdgeProps {
  edge: FlowEdgeType;
  sourcePos: Vec3;
  targetPos: Vec3;
  isCrossLayer?: boolean;
  isHovered?: boolean;
  isSelected?: boolean;
  isEditingLabel?: boolean;
  activeTool?: string;
  onPointerOver?: () => void;
  onPointerOut?: () => void;
  onClick?: () => void;
  onDoubleClick?: () => void;
  onLabelCommit?: (newText: string) => void;
  onLabelCancel?: () => void;
  onContextMenu?: (screenX: number, screenY: number) => void;
  onWaypointAdd?: (edgeId: string, index: number, position: Vec3) => void;
  onWaypointMove?: (edgeId: string, index: number, position: Vec3) => void;
  onWaypointMoveEnd?: (edgeId: string) => void;
  onWaypointRemove?: (edgeId: string, index: number) => void;
  onWaypointDragStart?: () => void;
  onWaypointDragEnd?: () => void;
}

/**
 * Find the best segment index to insert a new waypoint.
 * Given path = [start, wp1, wp2, ..., end], finds the segment closest to clickPoint.
 */
function computeInsertIndex(pathPoints: Vec3[], clickPoint: Vec3): number {
  let bestDist = Infinity;
  let bestIndex = 1; // insert after first point (start)

  for (let i = 0; i < pathPoints.length - 1; i++) {
    const a = pathPoints[i];
    const b = pathPoints[i + 1];
    // Project clickPoint onto segment a→b
    const abx = b.x - a.x,
      aby = b.y - a.y,
      abz = b.z - a.z;
    const apx = clickPoint.x - a.x,
      apy = clickPoint.y - a.y,
      apz = clickPoint.z - a.z;
    const lenSq = abx * abx + aby * aby + abz * abz;
    const t = lenSq > 0 ? Math.max(0, Math.min(1, (apx * abx + apy * aby + apz * abz) / lenSq)) : 0;
    const px = a.x + t * abx - clickPoint.x;
    const py = a.y + t * aby - clickPoint.y;
    const pz = a.z + t * abz - clickPoint.z;
    const dist = px * px + py * py + pz * pz;
    if (dist < bestDist) {
      bestDist = dist;
      bestIndex = i + 1; // insert after segment start → becomes controlPoints index
    }
  }

  // bestIndex is in terms of pathPoints (which includes source and target).
  // controlPoints index = bestIndex - 1 (since pathPoints[0] = source)
  return Math.max(0, bestIndex - 1);
}

function FlowEdge3DImpl({
  edge,
  sourcePos,
  targetPos,
  isCrossLayer = false,
  isHovered = false,
  isSelected = false,
  isEditingLabel = false,
  activeTool,
  onPointerOver,
  onPointerOut,
  onClick,
  onDoubleClick,
  onLabelCommit,
  onLabelCancel,
  onContextMenu,
  onWaypointAdd,
  onWaypointMove,
  onWaypointMoveEnd,
  onWaypointRemove,
  onWaypointDragStart,
  onWaypointDragEnd,
}: FlowEdgeProps) {
  const controlPoints = edge.controlPoints;
  const hasWaypoints = controlPoints && controlPoints.length > 0;
  const isWaypointTool = activeTool === 'waypoint';
  const showHandles = hasWaypoints && (isSelected || (isWaypointTool && isHovered));

  // Full path: [source, ...controlPoints, target]
  const pathPoints = useMemo((): Vec3[] => {
    if (!hasWaypoints) return [sourcePos, targetPos];
    return [sourcePos, ...controlPoints, targetPos];
  }, [sourcePos, targetPos, controlPoints, hasWaypoints]);

  // CatmullRom curve for waypoint path — used for arrow tangent and label position
  const catmullCurve = useMemo(() => {
    if (!hasWaypoints) return null;
    const points = pathPoints.map((p) => new THREE.Vector3(p.x, p.y, p.z));
    const curve = new THREE.CatmullRomCurve3(points, false, 'centripetal', 0.5);
    return curve;
  }, [pathPoints, hasWaypoints]);

  // CatmullRomLine points array (drei format)
  const catmullLinePoints = useMemo(() => {
    if (!hasWaypoints) return null;
    return pathPoints.map((p): [number, number, number] => [p.x, p.y, p.z]);
  }, [pathPoints, hasWaypoints]);

  // QuadraticBezier mid point (only used when no waypoints)
  const mid = useMemo(() => {
    if (hasWaypoints) return new THREE.Vector3();
    const mx = (sourcePos.x + targetPos.x) / 2;
    const my = (sourcePos.y + targetPos.y) / 2;
    const mz = (sourcePos.z + targetPos.z) / 2;
    const dx = targetPos.x - sourcePos.x;
    const dz = targetPos.z - sourcePos.z;
    const offset = Math.sqrt(dx * dx + dz * dz) * 0.3 + 0.5;
    return new THREE.Vector3(mx + offset * 0.5, my, mz + offset * 0.5);
  }, [sourcePos, targetPos, hasWaypoints]);

  // Arrow at target end: cone aligned to curve tangent at t=1
  const arrow = useMemo(() => {
    let tangent: THREE.Vector3;
    if (catmullCurve) {
      tangent = catmullCurve.getTangentAt(1).normalize();
    } else {
      tangent = new THREE.Vector3(
        targetPos.x - mid.x,
        targetPos.y - mid.y,
        targetPos.z - mid.z,
      ).normalize();
    }

    const quaternion = new THREE.Quaternion().setFromUnitVectors(
      new THREE.Vector3(0, 1, 0),
      tangent,
    );

    const coneHeight = 0.35;
    const position = new THREE.Vector3(
      targetPos.x - tangent.x * (coneHeight / 2),
      targetPos.y - tangent.y * (coneHeight / 2),
      targetPos.z - tangent.z * (coneHeight / 2),
    );

    return { position, quaternion, coneHeight };
  }, [targetPos, mid, catmullCurve]);

  // Label position
  const labelPos = useMemo((): [number, number, number] => {
    if (catmullCurve) {
      const pt = catmullCurve.getPointAt(0.5);
      return [pt.x, pt.y + 0.4, pt.z];
    }
    const lx = 0.25 * sourcePos.x + 0.5 * mid.x + 0.25 * targetPos.x;
    const ly = 0.25 * sourcePos.y + 0.5 * mid.y + 0.25 * targetPos.y + 0.4;
    const lz = 0.25 * sourcePos.z + 0.5 * mid.z + 0.25 * targetPos.z;
    return [lx, ly, lz];
  }, [sourcePos, targetPos, mid, catmullCurve]);

  // Cross-layer edges: always dashed to visually distinguish
  const isDashed = isCrossLayer || edge.animated;
  const baseColor = edge.color ?? '#94a3b8';
  const activeColor = isSelected ? '#60a5fa' : isHovered ? '#ffffff' : baseColor;
  const baseWidth = edge.style?.lineWidth ?? 2;
  const lineWidth = isHovered || isSelected ? baseWidth + 1.5 : baseWidth;

  // Handle click on edge line — add waypoint in waypoint tool mode
  const handleEdgeClick = useCallback(
    (e: { stopPropagation: () => void; point?: THREE.Vector3 }) => {
      e.stopPropagation();
      if (isWaypointTool && onWaypointAdd && e.point) {
        const clickPos: Vec3 = { x: e.point.x, y: e.point.y, z: e.point.z };
        const insertIndex = computeInsertIndex(pathPoints, clickPos);
        onWaypointAdd(edge.id, insertIndex, clickPos);
        return;
      }
      onClick?.();
    },
    [isWaypointTool, onWaypointAdd, onClick, pathPoints, edge.id],
  );

  return (
    <group
      onPointerOver={(e) => {
        e.stopPropagation();
        onPointerOver?.();
      }}
      onPointerOut={(e) => {
        e.stopPropagation();
        onPointerOut?.();
      }}
      onClick={(e) => handleEdgeClick(e)}
      onDoubleClick={(e) => {
        e.stopPropagation();
        onDoubleClick?.();
      }}
      onContextMenu={(e) => {
        e.stopPropagation();
        e.nativeEvent.preventDefault();
        onContextMenu?.(e.nativeEvent.clientX, e.nativeEvent.clientY);
      }}
    >
      {hasWaypoints && catmullLinePoints ? (
        <CatmullRomLine
          points={catmullLinePoints}
          curveType="centripetal"
          tension={0.5}
          segments={64}
          color={activeColor}
          lineWidth={lineWidth}
          dashed={isDashed}
          dashScale={isDashed ? 10 : undefined}
          dashSize={isDashed ? 0.4 : undefined}
          gapSize={isDashed ? 0.2 : undefined}
        />
      ) : (
        <QuadraticBezierLine
          start={[sourcePos.x, sourcePos.y, sourcePos.z]}
          end={[targetPos.x, targetPos.y, targetPos.z]}
          mid={mid}
          color={activeColor}
          lineWidth={lineWidth}
          dashed={isDashed}
          dashScale={isDashed ? 10 : undefined}
          dashSize={isDashed ? 0.4 : undefined}
          gapSize={isDashed ? 0.2 : undefined}
        />
      )}
      <mesh position={arrow.position} quaternion={arrow.quaternion}>
        <coneGeometry args={[0.1, arrow.coneHeight, 8]} />
        <meshStandardMaterial color={activeColor} />
      </mesh>

      {/* Waypoint handles */}
      {showHandles &&
        controlPoints.map((wp, i) => (
          <WaypointHandle
            key={i}
            position={wp}
            index={i}
            edgeId={edge.id}
            onMove={onWaypointMove}
            onMoveEnd={onWaypointMoveEnd}
            onRemove={onWaypointRemove}
            onDragStart={onWaypointDragStart}
            onDragEnd={onWaypointDragEnd}
          />
        ))}

      {isEditingLabel && (
        <Billboard position={labelPos} follow>
          <Html center style={{ pointerEvents: 'auto' }}>
            <EdgeLabelInput
              defaultValue={edge.label ?? ''}
              onCommit={onLabelCommit}
              onCancel={onLabelCancel}
            />
          </Html>
        </Billboard>
      )}
      {edge.label &&
        !isEditingLabel &&
        (() => {
          const ets = resolveTextStyle({ fontSize: 9.6, fontColor: '#cbd5e1', ...edge.textStyle });
          const edgeFontUrl = getFontUrl(ets.fontFamily);
          return (
            <Billboard position={labelPos} follow>
              <Text
                font={edgeFontUrl ?? undefined}
                fontSize={ptToWorld(ets.fontSize)}
                color={ets.fontColor}
                fontWeight={ets.bold ? 'bold' : 'normal'}
                fontStyle={ets.italic ? 'italic' : 'normal'}
                textAlign={ets.textAlign}
                anchorX="center"
                anchorY="middle"
                outlineWidth={0.025}
                outlineColor="#0f172a"
              >
                {edge.label}
              </Text>
            </Billboard>
          );
        })()}
    </group>
  );
}

/** Draggable waypoint handle sphere */
function WaypointHandle({
  position,
  index,
  edgeId,
  onMove,
  onMoveEnd,
  onRemove,
  onDragStart,
  onDragEnd,
}: {
  position: Vec3;
  index: number;
  edgeId: string;
  onMove?: (edgeId: string, index: number, position: Vec3) => void;
  onMoveEnd?: (edgeId: string) => void;
  onRemove?: (edgeId: string, index: number) => void;
  onDragStart?: () => void;
  onDragEnd?: () => void;
}) {
  const meshRef = useRef<THREE.Mesh>(null);
  const [hovered, setHovered] = useState(false);
  const isDraggingRef = useRef(false);
  const camera = useThree((s) => s.camera);
  const domElement = useThree((s) => s.gl.domElement);

  const handlePointerDown = useCallback(
    (e: { stopPropagation: () => void; nativeEvent: PointerEvent }) => {
      e.stopPropagation();
      isDraggingRef.current = true;
      onDragStart?.();

      // Create a drag plane facing the camera through the waypoint position
      const camDir = new THREE.Vector3();
      camera.getWorldDirection(camDir);
      const planeNormal = camDir.clone().negate();
      const planePoint = new THREE.Vector3(position.x, position.y, position.z);
      const dragPlane = new THREE.Plane().setFromNormalAndCoplanarPoint(planeNormal, planePoint);

      const raycaster = new THREE.Raycaster();
      const target = new THREE.Vector3();

      const onPointerMove = (ev: PointerEvent) => {
        if (!isDraggingRef.current) return;
        // Convert pointer to NDC
        const rect = domElement.getBoundingClientRect();
        const ndcX = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
        const ndcY = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
        raycaster.setFromCamera(new THREE.Vector2(ndcX, ndcY), camera);
        if (raycaster.ray.intersectPlane(dragPlane, target)) {
          onMove?.(edgeId, index, { x: target.x, y: target.y, z: target.z });
        }
      };

      const onPointerUp = () => {
        isDraggingRef.current = false;
        onMoveEnd?.(edgeId);
        onDragEnd?.();
        window.removeEventListener('pointermove', onPointerMove);
        window.removeEventListener('pointerup', onPointerUp);
      };

      window.addEventListener('pointermove', onPointerMove);
      window.addEventListener('pointerup', onPointerUp);
    },
    [camera, domElement, position, edgeId, index, onMove, onMoveEnd, onDragStart, onDragEnd],
  );

  const handleContextMenu = useCallback(
    (e: { stopPropagation: () => void; nativeEvent: MouseEvent }) => {
      e.stopPropagation();
      e.nativeEvent.preventDefault();
      onRemove?.(edgeId, index);
    },
    [edgeId, index, onRemove],
  );

  return (
    <mesh
      ref={meshRef}
      position={[position.x, position.y, position.z]}
      onPointerOver={(e) => {
        e.stopPropagation();
        setHovered(true);
      }}
      onPointerOut={(e) => {
        e.stopPropagation();
        setHovered(false);
      }}
      onPointerDown={handlePointerDown}
      onContextMenu={handleContextMenu}
    >
      <sphereGeometry args={[hovered ? 0.15 : 0.12, 16, 16]} />
      <meshStandardMaterial
        color={hovered ? '#fbbf24' : '#f59e0b'}
        emissive={hovered ? '#f59e0b' : '#000000'}
        emissiveIntensity={hovered ? 0.3 : 0}
      />
    </mesh>
  );
}

/** Inline input for edge label editing */
function EdgeLabelInput({
  defaultValue,
  onCommit,
  onCancel,
}: {
  defaultValue: string;
  onCommit?: (newText: string) => void;
  onCancel?: () => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const isCancelling = useRef(false);
  const [value, setValue] = useState(defaultValue);

  useEffect(() => {
    const input = inputRef.current;
    if (input) {
      input.focus();
      input.select();
    }
  }, []);

  const commit = useCallback(() => {
    if (isCancelling.current) return;
    onCommit?.(value.trim());
  }, [value, onCommit]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLInputElement>) => {
      e.stopPropagation();
      if (e.key === 'Enter') {
        commit();
      } else if (e.key === 'Escape') {
        isCancelling.current = true;
        onCancel?.();
      }
    },
    [commit, onCancel],
  );

  return (
    <input
      ref={inputRef}
      type="text"
      value={value}
      onChange={(e) => setValue(e.target.value)}
      onKeyDown={handleKeyDown}
      onBlur={commit}
      style={{
        width: '120px',
        padding: '2px 6px',
        fontSize: '12px',
        fontFamily: 'inherit',
        color: '#cbd5e1',
        backgroundColor: '#1e293b',
        border: '1px solid #60a5fa',
        borderRadius: '3px',
        outline: 'none',
        textAlign: 'center',
      }}
    />
  );
}

/** React.memo: 仅在边数据或交互状态变化时重渲染 */
export const FlowEdge3D = memo(
  FlowEdge3DImpl,
  (prev, next) =>
    prev.edge === next.edge &&
    prev.sourcePos === next.sourcePos &&
    prev.targetPos === next.targetPos &&
    prev.isCrossLayer === next.isCrossLayer &&
    prev.isHovered === next.isHovered &&
    prev.isSelected === next.isSelected &&
    prev.isEditingLabel === next.isEditingLabel &&
    prev.activeTool === next.activeTool,
);
