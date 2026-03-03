import { describe, it, expect } from 'vitest';
import { normalizeRect, isPointInRect } from '../../utils/projectionUtils';

describe('normalizeRect', () => {
  it('左上→右下拖拽：直接返回', () => {
    const rect = normalizeRect({ x: 10, y: 20 }, { x: 50, y: 60 });
    expect(rect).toEqual({ left: 10, top: 20, width: 40, height: 40 });
  });

  it('右下→左上拖拽：归一化', () => {
    const rect = normalizeRect({ x: 50, y: 60 }, { x: 10, y: 20 });
    expect(rect).toEqual({ left: 10, top: 20, width: 40, height: 40 });
  });

  it('左下→右上拖拽', () => {
    const rect = normalizeRect({ x: 10, y: 60 }, { x: 50, y: 20 });
    expect(rect).toEqual({ left: 10, top: 20, width: 40, height: 40 });
  });

  it('零尺寸矩形', () => {
    const rect = normalizeRect({ x: 10, y: 10 }, { x: 10, y: 10 });
    expect(rect).toEqual({ left: 10, top: 10, width: 0, height: 0 });
  });
});

describe('isPointInRect', () => {
  const rect = { left: 10, top: 20, width: 40, height: 30 };

  it('点在矩形内', () => {
    expect(isPointInRect({ x: 30, y: 35 }, rect)).toBe(true);
  });

  it('点在矩形边界上', () => {
    expect(isPointInRect({ x: 10, y: 20 }, rect)).toBe(true);
    expect(isPointInRect({ x: 50, y: 50 }, rect)).toBe(true);
  });

  it('点在矩形外', () => {
    expect(isPointInRect({ x: 5, y: 35 }, rect)).toBe(false);
    expect(isPointInRect({ x: 55, y: 35 }, rect)).toBe(false);
    expect(isPointInRect({ x: 30, y: 15 }, rect)).toBe(false);
    expect(isPointInRect({ x: 30, y: 55 }, rect)).toBe(false);
  });
});
