import type { StateCreator } from 'zustand';
import type { Vec3 } from '../types';

export interface CameraSlice {
  cameraPosition: Vec3;
  cameraTarget: Vec3;
  fov: number;
  /** 递增计数器，每次编程式改变相机时 +1，驱动 CameraSync 应用到 Three.js 相机 */
  cameraVersion: number;
  setCameraPosition: (position: Vec3) => void;
  setCameraTarget: (target: Vec3) => void;
  setFov: (fov: number) => void;
  restoreCamera: (state: { position: Vec3; target: Vec3; fov: number }) => void;
  resetCamera: () => void;
  /** 递增 cameraVersion，触发 Three.js 相机同步 */
  bumpCameraVersion: () => void;
}

const DEFAULT_POSITION: Vec3 = { x: 12, y: 8, z: 12 };
const DEFAULT_TARGET: Vec3 = { x: 0, y: 5, z: 0 };
const DEFAULT_FOV = 50;

export const createCameraSlice: StateCreator<CameraSlice, [], [], CameraSlice> = (set) => ({
  cameraPosition: DEFAULT_POSITION,
  cameraTarget: DEFAULT_TARGET,
  fov: DEFAULT_FOV,
  cameraVersion: 0,
  setCameraPosition: (position) => set({ cameraPosition: position }),
  setCameraTarget: (target) => set({ cameraTarget: target }),
  setFov: (fov) => set({ fov }),
  restoreCamera: (state) =>
    set({
      cameraPosition: state.position,
      cameraTarget: state.target,
      fov: state.fov,
      cameraVersion: 0,
    }),
  resetCamera: () =>
    set((s) => ({
      cameraPosition: DEFAULT_POSITION,
      cameraTarget: DEFAULT_TARGET,
      fov: DEFAULT_FOV,
      cameraVersion: s.cameraVersion + 1,
    })),
  bumpCameraVersion: () => set((s) => ({ cameraVersion: s.cameraVersion + 1 })),
});
