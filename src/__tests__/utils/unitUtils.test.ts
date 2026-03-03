import { describe, it, expect } from 'vitest';
import { ptToWorld, worldToPt } from '../../utils/unitUtils';

describe('ptToWorld', () => {
  it('converts 12pt to ~0.35 world units', () => {
    expect(ptToWorld(12)).toBeCloseTo(0.35, 2);
  });

  it('converts 6pt to ~0.18 world units', () => {
    expect(ptToWorld(6)).toBeCloseTo(0.18, 1);
  });

  it('returns 0 for 0pt', () => {
    expect(ptToWorld(0)).toBe(0);
  });

  it('handles negative values', () => {
    expect(ptToWorld(-12)).toBeCloseTo(-0.35, 2);
  });
});

describe('worldToPt', () => {
  it('converts 0.35 world units to ~12pt', () => {
    expect(worldToPt(0.35)).toBeCloseTo(12, 0);
  });

  it('returns 0 for 0 world units', () => {
    expect(worldToPt(0)).toBe(0);
  });

  it('round-trips correctly', () => {
    const pt = 16;
    expect(worldToPt(ptToWorld(pt))).toBeCloseTo(pt, 0);
  });
});
