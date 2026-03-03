import type { ComponentType } from 'react';
import type {
  ShapeDefinition,
  ShapeNodeProps,
  ShapePackManifest,
  ShapePackLoader,
} from '../types/shape';
import i18n from '../i18n';

// ─── 双存储：Map (O(1) 查找) + Array (有序列表) ─────────────

const shapeMap = new Map<string, ShapeDefinition>();
const shapeList: ShapeDefinition[] = [];

// ─── Pack 存储 ──────────────────────────────────────────────

const packMap = new Map<string, ShapePackManifest>();
const packList: ShapePackManifest[] = [];
const loaderMap = new Map<string, ShapePackLoader>();

// ─── Shape Registry API ─────────────────────────────────────

/** 注册形状。顺序决定 ShapePanel 显示顺序。重复注册同名形状会覆盖但保持原顺序。 */
export function registerShape(shape: ShapeDefinition): void {
  const existing = shapeMap.get(shape.name);
  shapeMap.set(shape.name, shape);
  if (existing) {
    const idx = shapeList.indexOf(existing);
    if (idx !== -1) shapeList[idx] = shape;
  } else {
    shapeList.push(shape);
  }
}

/** 按名称获取形状定义 */
export function getShape(name: string): ShapeDefinition | undefined {
  return shapeMap.get(name);
}

/** 获取默认形状（第一个注册的，即 box） */
export function getDefaultShape(): ShapeDefinition {
  return shapeList[0];
}

/** 返回所有已注册形状名称（按注册顺序） */
export function listShapes(): string[] {
  return shapeList.map((s) => s.name);
}

/** 返回所有已注册形状定义（按注册顺序） */
export function listShapeDefinitions(): readonly ShapeDefinition[] {
  return shapeList;
}

/** 返回支持 InstancedMesh 的形状名称集合 */
export function getInstancedShapeNames(): Set<string> {
  const result = new Set<string>();
  for (const shape of shapeList) {
    if (shape.instanced) result.add(shape.name);
  }
  return result;
}

/** 解析形状组件，未找到则回退到默认形状 */
export function resolveShapeComponent(name: string): ComponentType<ShapeNodeProps> {
  return shapeMap.get(name)?.component ?? shapeList[0].component;
}

// ─── Shape Pack Registry API ────────────────────────────────

/** 注册形状包：批量注册形状 + 包元数据 + 注入 i18n */
export function registerShapePack(manifest: ShapePackManifest): void {
  // 注册所有形状
  for (const shape of manifest.shapes) {
    registerShape(shape);
  }

  // 注入 i18n 资源
  if (manifest.i18n) {
    for (const [lng, translations] of Object.entries(manifest.i18n)) {
      i18n.addResourceBundle(lng, 'translation', translations, true, true);
    }
  }

  // 存储包元数据
  const existing = packMap.get(manifest.id);
  packMap.set(manifest.id, manifest);
  if (existing) {
    const idx = packList.indexOf(existing);
    if (idx !== -1) packList[idx] = manifest;
  } else {
    packList.push(manifest);
  }
}

/** 返回所有已注册包（按注册顺序） */
export function listShapePacks(): readonly ShapePackManifest[] {
  return packList;
}

/** 按 ID 查询包 */
export function getShapePack(id: string): ShapePackManifest | undefined {
  return packMap.get(id);
}

// ─── Shape Pack Loader API（懒加载） ────────────────────────

/** 注册包的懒加载器（包未加载时 ShapePanel 显示占位行） */
export function registerShapePackLoader(loader: ShapePackLoader): void {
  loaderMap.set(loader.id, loader);
}

/** 返回所有未加载的包 loader */
export function listShapePackLoaders(): readonly ShapePackLoader[] {
  return Array.from(loaderMap.values()).filter((l) => !packMap.has(l.id));
}

/** 加载指定包（调用 loader，注册包，移除 loader） */
export async function loadShapePack(id: string): Promise<ShapePackManifest | undefined> {
  // 已加载
  const existing = packMap.get(id);
  if (existing) return existing;

  const loader = loaderMap.get(id);
  if (!loader) return undefined;

  const manifest = await loader.load();
  registerShapePack(manifest);
  return manifest;
}

// ─── 注册内置形状 ────────────────────────────────────────────

import { boxShape } from './boxShape';
import { sphereShape } from './sphereShape';
import { cylinderShape } from './cylinderShape';
import { diamondShape } from './diamondShape';
import { coneShape } from './coneShape';
import { torusShape } from './torusShape';
import { roundedBoxShape } from './roundedBoxShape';
import { capsuleShape } from './capsuleShape';

// 将内置形状声明为 builtin pack
const builtinPack: ShapePackManifest = {
  id: 'builtin',
  nameKey: 'shapePack.builtin.name',
  version: '1.0.0',
  categories: [
    {
      id: 'basic',
      nameKey: 'shapePack.builtin.basic',
      shapes: ['box', 'sphere', 'diamond', 'cylinder'],
    },
    {
      id: 'extended',
      nameKey: 'shapePack.builtin.extended',
      shapes: ['cone', 'torus', 'rounded-box', 'capsule'],
    },
  ],
  shapes: [
    boxShape,
    sphereShape,
    cylinderShape,
    diamondShape,
    coneShape,
    torusShape,
    roundedBoxShape,
    capsuleShape,
  ],
};

registerShapePack(builtinPack);

// ─── 注册外部包的懒加载器 ────────────────────────────────────

registerShapePackLoader({
  id: 'aws',
  nameKey: 'shapePack.aws.name',
  load: () =>
    import('@zedlo/shape-pack-aws').then((m) => m.awsShapePack as unknown as ShapePackManifest),
});
