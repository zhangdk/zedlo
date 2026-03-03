import type { Vec3 } from '../types';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';

export type CameraPreset = 'front' | 'right' | 'top';

interface CameraView {
  position: Vec3;
  target: Vec3;
}

/** Read actual camera position and orbit target from OrbitControls instance */
export function readCameraFromControls(controls: OrbitControlsImpl): CameraView {
  const cam = controls.object;
  return {
    position: { x: cam.position.x, y: cam.position.y, z: cam.position.z },
    target: { x: controls.target.x, y: controls.target.y, z: controls.target.z },
  };
}

/**
 * Compute fit-to-view camera position for a set of node positions.
 * Returns null if no positions.
 */
export function computeFitToView(
  positions: Map<string, Vec3>,
  fov: number,
): CameraView | null {
  if (positions.size === 0) return null;

  let minX = Infinity,
    maxX = -Infinity;
  let minY = Infinity,
    maxY = -Infinity;
  let minZ = Infinity,
    maxZ = -Infinity;

  for (const pos of positions.values()) {
    minX = Math.min(minX, pos.x);
    maxX = Math.max(maxX, pos.x);
    minY = Math.min(minY, pos.y);
    maxY = Math.max(maxY, pos.y);
    minZ = Math.min(minZ, pos.z);
    maxZ = Math.max(maxZ, pos.z);
  }

  const centerX = (minX + maxX) / 2;
  const centerY = (minY + maxY) / 2;
  const centerZ = (minZ + maxZ) / 2;

  const sizeX = maxX - minX + 6;
  const sizeY = maxY - minY + 6;
  const sizeZ = maxZ - minZ + 6;
  const radius = Math.sqrt(sizeX * sizeX + sizeY * sizeY + sizeZ * sizeZ) / 2;

  const fovRad = (fov * Math.PI) / 180;
  const distance = (radius / Math.tan(fovRad / 2)) * 1.2;

  const offset = distance / Math.sqrt(3);

  return {
    position: { x: centerX + offset, y: centerY + offset, z: centerZ + offset },
    target: { x: centerX, y: centerY, z: centerZ },
  };
}

/** Zoom camera by factor (positive = zoom in, negative = zoom out) */
export function computeZoom(controls: OrbitControlsImpl, factor: number): CameraView {
  const { position, target } = readCameraFromControls(controls);
  const dx = position.x - target.x;
  const dy = position.y - target.y;
  const dz = position.z - target.z;
  const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
  const newDist = Math.max(1, dist * (1 - factor));
  const scale = newDist / dist;
  return {
    position: {
      x: target.x + dx * scale,
      y: target.y + dy * scale,
      z: target.z + dz * scale,
    },
    target,
  };
}

/**
 * Pan camera in screen-relative directions on the XZ ground plane.
 * rightAmount moves along the camera's right vector, forwardAmount moves
 * along the camera's forward vector (both projected onto XZ).
 */
export function computePan(
  controls: OrbitControlsImpl,
  rightAmount: number,
  forwardAmount: number,
): CameraView {
  const { position, target } = readCameraFromControls(controls);

  // Forward direction (from camera toward target), projected on XZ
  const fx = target.x - position.x;
  const fz = target.z - position.z;
  const fLen = Math.sqrt(fx * fx + fz * fz) || 1;
  const fwdX = fx / fLen;
  const fwdZ = fz / fLen;

  // Right vector = rotate forward 90 degrees clockwise on XZ
  const rightX = fwdZ;
  const rightZ = -fwdX;

  const offsetX = rightX * rightAmount + fwdX * forwardAmount;
  const offsetZ = rightZ * rightAmount + fwdZ * forwardAmount;

  return {
    position: { x: position.x + offsetX, y: position.y, z: position.z + offsetZ },
    target: { x: target.x + offsetX, y: target.y, z: target.z + offsetZ },
  };
}

/** Compute preset camera view (front, right, top) at the current distance */
export function computePresetView(controls: OrbitControlsImpl, preset: CameraPreset): CameraView {
  const { position, target } = readCameraFromControls(controls);
  const dx = position.x - target.x;
  const dy = position.y - target.y;
  const dz = position.z - target.z;
  const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);

  switch (preset) {
    case 'front':
      return { position: { x: target.x, y: target.y, z: target.z + dist }, target };
    case 'right':
      return { position: { x: target.x + dist, y: target.y, z: target.z }, target };
    case 'top':
      // Tiny Z offset avoids gimbal lock when looking straight down
      return { position: { x: target.x, y: target.y + dist, z: target.z + 0.001 }, target };
  }
}
