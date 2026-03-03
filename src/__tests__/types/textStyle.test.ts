import { describe, it, expect } from 'vitest';
import { resolveTextStyle } from '../../types/graph';

describe('resolveTextStyle', () => {
  it('returns all defaults when called with undefined', () => {
    const ts = resolveTextStyle(undefined);
    expect(ts).toEqual({
      fontFamily: '',
      fontSize: 12,
      bold: false,
      italic: false,
      fontColor: '#e2e8f0',
      textAlign: 'center',
    });
  });

  it('merges partial overrides with defaults', () => {
    const ts = resolveTextStyle({ bold: true });
    expect(ts.bold).toBe(true);
    expect(ts.fontFamily).toBe('');
    expect(ts.fontSize).toBe(12);
    expect(ts.italic).toBe(false);
    expect(ts.fontColor).toBe('#e2e8f0');
    expect(ts.textAlign).toBe('center');
  });

  it('returns exact values when fully specified', () => {
    const input = {
      fontFamily: 'inter',
      fontSize: 16,
      bold: true,
      italic: true,
      fontColor: '#ff0000',
      textAlign: 'left' as const,
    };
    const ts = resolveTextStyle(input);
    expect(ts).toEqual(input);
  });

  it('merges empty object to all defaults', () => {
    const ts = resolveTextStyle({});
    expect(ts.fontFamily).toBe('');
    expect(ts.fontSize).toBe(12);
  });
});
