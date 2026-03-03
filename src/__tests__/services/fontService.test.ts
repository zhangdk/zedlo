import { describe, it, expect } from 'vitest';
import {
  getAvailableFonts,
  getWebFonts,
  getFontUrl,
  isFontLoaded,
  isSystemFontsSupported,
  getDefaultFamily,
  getSystemFonts,
} from '../../services/fontService';

describe('fontService', () => {
  it('getWebFonts returns 13 web fonts', () => {
    expect(getWebFonts().length).toBe(13);
  });

  it('getAvailableFonts includes web fonts', () => {
    const all = getAvailableFonts();
    expect(all.length).toBeGreaterThanOrEqual(13);
    expect(all.some((f) => f.family === 'Inter')).toBe(true);
  });

  it('getFontUrl returns a URL for Inter', () => {
    const url = getFontUrl('Inter');
    expect(url).toBeDefined();
    expect(url).toContain('http');
  });

  it('getFontUrl returns a URL for Noto Sans SC', () => {
    const url = getFontUrl('Noto Sans SC');
    expect(url).toBeDefined();
  });

  it('getFontUrl returns a URL for empty string (platform default)', () => {
    const url = getFontUrl('');
    expect(url).toBeDefined();
    expect(url).toContain('http');
  });

  it('getFontUrl returns undefined for unknown family', () => {
    expect(getFontUrl('totally-unknown-font')).toBeUndefined();
  });

  it('isFontLoaded returns true for empty string (platform default)', () => {
    expect(isFontLoaded('')).toBe(true);
  });

  it('isFontLoaded returns true for web fonts', () => {
    expect(isFontLoaded('Inter')).toBe(true);
    expect(isFontLoaded('Roboto Mono')).toBe(true);
  });

  it('isFontLoaded returns false for unknown system font', () => {
    expect(isFontLoaded('SomeRandomSystemFont')).toBe(false);
  });

  it('isSystemFontsSupported returns false in test env', () => {
    // jsdom doesn't have queryLocalFonts
    expect(isSystemFontsSupported()).toBe(false);
  });

  it('getSystemFonts returns empty before loading', () => {
    expect(getSystemFonts()).toEqual([]);
  });

  it('getDefaultFamily returns a known web font family', () => {
    const family = getDefaultFamily();
    const webFonts = getWebFonts();
    expect(webFonts.some((f) => f.family === family)).toBe(true);
  });

  it('all web fonts have URLs', () => {
    for (const font of getWebFonts()) {
      expect(font.url).toBeDefined();
      expect(font.url).toContain('http');
    }
  });

  it('web fonts cover sans-serif, serif, and monospace', () => {
    const cats = new Set(getWebFonts().map((f) => f.category));
    expect(cats.has('sans-serif')).toBe(true);
    expect(cats.has('serif')).toBe(true);
    expect(cats.has('monospace')).toBe(true);
  });
});
