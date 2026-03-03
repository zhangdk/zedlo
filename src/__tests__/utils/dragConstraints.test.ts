import { describe, it, expect } from 'vitest';
import {
  isHorizontalIntersectionValid,
  isVerticalIntersectionValid,
  clampFrameMovement,
  isWithinWorldBounds,
  MAX_DRAG_RADIUS,
  MAX_Y_RANGE,
  MAX_MOVE_PER_FRAME,
  HARD_LIMIT_XZ,
  HARD_LIMIT_Y,
} from '../../utils/dragConstraints';

describe('dragConstraints', () => {
  describe('isHorizontalIntersectionValid', () => {
    it('returns true for nearby intersections', () => {
      expect(isHorizontalIntersectionValid(1, 1, 0, 0)).toBe(true);
      expect(isHorizontalIntersectionValid(5, 3, 4, 2)).toBe(true);
    });

    it('returns false for far intersections beyond MAX_DRAG_RADIUS', () => {
      expect(
        isHorizontalIntersectionValid(MAX_DRAG_RADIUS + 1, 0, 0, 0),
      ).toBe(false);
      expect(
        isHorizontalIntersectionValid(0, MAX_DRAG_RADIUS + 1, 0, 0),
      ).toBe(false);
    });

    it('returns true at exactly MAX_DRAG_RADIUS boundary', () => {
      expect(isHorizontalIntersectionValid(MAX_DRAG_RADIUS, 0, 0, 0)).toBe(true);
    });
  });

  describe('isVerticalIntersectionValid', () => {
    it('returns true for small Y offsets', () => {
      expect(isVerticalIntersectionValid(5, 3)).toBe(true);
      expect(isVerticalIntersectionValid(-2, 0)).toBe(true);
    });

    it('returns false for Y offsets beyond MAX_Y_RANGE', () => {
      expect(isVerticalIntersectionValid(MAX_Y_RANGE + 1, 0)).toBe(false);
      expect(isVerticalIntersectionValid(0, MAX_Y_RANGE + 1)).toBe(false);
    });

    it('returns true at exactly MAX_Y_RANGE boundary', () => {
      expect(isVerticalIntersectionValid(MAX_Y_RANGE, 0)).toBe(true);
    });
  });

  describe('clampFrameMovement', () => {
    it('returns proposed if within MAX_MOVE_PER_FRAME', () => {
      const current = { x: 0, y: 0, z: 0 };
      const proposed = { x: 0.5, y: 0, z: 0.5 };
      expect(clampFrameMovement(current, proposed)).toEqual(proposed);
    });

    it('clamps when distance exceeds MAX_MOVE_PER_FRAME', () => {
      const current = { x: 0, y: 0, z: 0 };
      const proposed = { x: 100, y: 0, z: 0 };
      const result = clampFrameMovement(current, proposed);
      expect(result.x).toBeCloseTo(MAX_MOVE_PER_FRAME);
      expect(result.y).toBeCloseTo(0);
      expect(result.z).toBeCloseTo(0);
    });

    it('preserves direction when clamping', () => {
      const current = { x: 5, y: 3, z: 2 };
      const proposed = { x: 105, y: 3, z: 2 };
      const result = clampFrameMovement(current, proposed);
      expect(result.x).toBeGreaterThan(current.x);
      expect(result.y).toBeCloseTo(current.y);
      expect(result.z).toBeCloseTo(current.z);
      const dist = Math.sqrt(
        (result.x - current.x) ** 2 +
        (result.y - current.y) ** 2 +
        (result.z - current.z) ** 2,
      );
      expect(dist).toBeCloseTo(MAX_MOVE_PER_FRAME);
    });

    it('returns proposed when exactly at MAX_MOVE_PER_FRAME', () => {
      const current = { x: 0, y: 0, z: 0 };
      const proposed = { x: MAX_MOVE_PER_FRAME, y: 0, z: 0 };
      expect(clampFrameMovement(current, proposed)).toEqual(proposed);
    });
  });

  describe('isWithinWorldBounds', () => {
    it('returns true for origin', () => {
      expect(isWithinWorldBounds({ x: 0, y: 0, z: 0 })).toBe(true);
    });

    it('returns true within bounds', () => {
      expect(isWithinWorldBounds({ x: 50, y: 30, z: -50 })).toBe(true);
    });

    it('returns false when X exceeds HARD_LIMIT_XZ', () => {
      expect(isWithinWorldBounds({ x: HARD_LIMIT_XZ + 1, y: 0, z: 0 })).toBe(false);
      expect(isWithinWorldBounds({ x: -(HARD_LIMIT_XZ + 1), y: 0, z: 0 })).toBe(false);
    });

    it('returns false when Y exceeds HARD_LIMIT_Y', () => {
      expect(isWithinWorldBounds({ x: 0, y: HARD_LIMIT_Y + 1, z: 0 })).toBe(false);
    });

    it('returns false when Z exceeds HARD_LIMIT_XZ', () => {
      expect(isWithinWorldBounds({ x: 0, y: 0, z: HARD_LIMIT_XZ + 1 })).toBe(false);
    });

    it('returns true at boundary', () => {
      expect(isWithinWorldBounds({ x: HARD_LIMIT_XZ, y: HARD_LIMIT_Y, z: HARD_LIMIT_XZ })).toBe(true);
    });
  });
});
