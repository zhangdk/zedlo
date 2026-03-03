import { describe, it, expect } from 'vitest';
import {
  registerShape,
  getShape,
  getDefaultShape,
  listShapes,
  listShapeDefinitions,
  getInstancedShapeNames,
  resolveShapeComponent,
  registerShapePack,
  listShapePacks,
  getShapePack,
  registerShapePackLoader,
  listShapePackLoaders,
  loadShapePack,
} from '../../shapes';

describe('Shape Registry', () => {
  it('listShapes() 返回 8 个内置形状，按注册顺序', () => {
    const shapes = listShapes();
    expect(shapes).toEqual([
      'box',
      'sphere',
      'cylinder',
      'diamond',
      'cone',
      'torus',
      'rounded-box',
      'capsule',
    ]);
  });

  it('getShape("box") 返回正确定义', () => {
    const box = getShape('box');
    expect(box).toBeDefined();
    expect(box!.name).toBe('box');
    expect(box!.component).toBeDefined();
    expect(box!.icon).toBeDefined();
    expect(box!.instanced).toBeDefined();
    expect(box!.instanced!.material).toEqual({ roughness: 0.4, metalness: 0.3 });
  });

  it('getShape("nonexistent") 返回 undefined', () => {
    expect(getShape('nonexistent')).toBeUndefined();
  });

  it('getDefaultShape() 返回 box', () => {
    const def = getDefaultShape();
    expect(def.name).toBe('box');
  });

  it('resolveShapeComponent("nonexistent") 回退到 BoxNode', () => {
    const defaultComponent = getDefaultShape().component;
    const resolved = resolveShapeComponent('nonexistent');
    expect(resolved).toBe(defaultComponent);
  });

  it('getInstancedShapeNames() 返回 4 个支持实例化的形状', () => {
    const names = getInstancedShapeNames();
    expect(names).toEqual(new Set(['box', 'sphere', 'cylinder', 'cone']));
  });

  it('registerShape() 自定义形状后 listShapes() 包含新形状', () => {
    const before = listShapes().length;
    registerShape({
      name: 'hexagon',
      component: () => null,
      icon: () => null,
    });
    const after = listShapes();
    expect(after.length).toBe(before + 1);
    expect(after).toContain('hexagon');
    expect(getShape('hexagon')).toBeDefined();
  });

  it('重复注册同名形状覆盖但保持原顺序', () => {
    const indexBefore = listShapes().indexOf('hexagon');
    const newComponent = () => null;
    registerShape({
      name: 'hexagon',
      component: newComponent,
      icon: () => null,
    });
    const indexAfter = listShapes().indexOf('hexagon');
    expect(indexAfter).toBe(indexBefore);
    expect(getShape('hexagon')!.component).toBe(newComponent);
    expect(listShapeDefinitions().length).toBe(listShapes().length);
  });
});

describe('Shape Pack Registry', () => {
  it('listShapePacks() 包含内置 builtin 包', () => {
    const packs = listShapePacks();
    expect(packs.length).toBeGreaterThanOrEqual(1);
    expect(packs[0].id).toBe('builtin');
  });

  it('getShapePack("builtin") 返回正确的包定义', () => {
    const pack = getShapePack('builtin');
    expect(pack).toBeDefined();
    expect(pack!.id).toBe('builtin');
    expect(pack!.categories).toHaveLength(2);
    expect(pack!.categories[0].id).toBe('basic');
    expect(pack!.categories[0].shapes).toEqual(['box', 'sphere', 'diamond', 'cylinder']);
    expect(pack!.categories[1].id).toBe('extended');
    expect(pack!.categories[1].shapes).toEqual(['cone', 'torus', 'rounded-box', 'capsule']);
  });

  it('getShapePack("nonexistent") 返回 undefined', () => {
    expect(getShapePack('nonexistent')).toBeUndefined();
  });

  it('registerShapePack() 注册新包后可查询', () => {
    const testPack = {
      id: 'test-pack',
      nameKey: 'test.pack',
      version: '1.0.0',
      categories: [{ id: 'cat1', nameKey: 'test.cat1', shapes: ['test-shape1'] }],
      shapes: [{ name: 'test-shape1', component: () => null, icon: () => null }],
    };
    registerShapePack(testPack);

    expect(getShapePack('test-pack')).toBeDefined();
    expect(getShape('test-shape1')).toBeDefined();
    expect(listShapePacks().some((p) => p.id === 'test-pack')).toBe(true);
  });

  it('registerShapePackLoader() 和 listShapePackLoaders()', () => {
    registerShapePackLoader({
      id: 'lazy-test',
      nameKey: 'test.lazy',
      load: async () => ({
        id: 'lazy-test',
        nameKey: 'test.lazy',
        version: '1.0.0',
        categories: [],
        shapes: [],
      }),
    });

    const loaders = listShapePackLoaders();
    expect(loaders.some((l) => l.id === 'lazy-test')).toBe(true);
  });

  it('loadShapePack() 加载懒包后变成已注册', async () => {
    const manifest = await loadShapePack('lazy-test');
    expect(manifest).toBeDefined();
    expect(manifest!.id).toBe('lazy-test');
    expect(getShapePack('lazy-test')).toBeDefined();
    // 加载后 loader 不再出现在未加载列表中
    expect(listShapePackLoaders().some((l) => l.id === 'lazy-test')).toBe(false);
  });

  it('loadShapePack() 对不存在的包返回 undefined', async () => {
    expect(await loadShapePack('no-such-pack')).toBeUndefined();
  });
});
