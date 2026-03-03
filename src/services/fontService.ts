export type FontSource = 'system' | 'web';
export type FontCategory = 'sans-serif' | 'serif' | 'monospace';

export interface FontEntry {
  label: string;
  family: string;
  source: FontSource;
  category: FontCategory;
  url?: string;
}

// ── 平台 & 语言检测 ──────────────────────────────────────────

function detectLanguage(): string {
  if (typeof navigator === 'undefined') return 'en';
  return navigator.language?.split('-')[0] ?? 'en';
}

let _defaultFamily: string | null = null;

/**
 * 根据 OS + 语言返回最合适的默认字体 family。
 * 返回的 family 始终来自 WEB_FONTS，保证无需异步加载。
 */
export function getDefaultFamily(): string {
  if (_defaultFamily) return _defaultFamily;
  const lang = detectLanguage();
  if (lang === 'zh') _defaultFamily = 'Noto Sans SC';
  else if (lang === 'ja') _defaultFamily = 'Noto Sans JP';
  else if (lang === 'ko') _defaultFamily = 'Noto Sans KR';
  else _defaultFamily = 'Inter';
  return _defaultFamily;
}

/** 测试用：重置缓存的默认字体 */
export function _resetDefaultFamily(): void {
  _defaultFamily = null;
}

// ── Web 字体（始终可用，troika 按需下载） ──────────────────────

// troika-three-text 仅支持 ttf/otf/woff，不支持 woff2，故全部使用 ttf
const WEB_FONTS: FontEntry[] = [
  // Sans-serif — Latin
  {
    label: 'Inter',
    family: 'Inter',
    source: 'web',
    category: 'sans-serif',
    url: 'https://fonts.gstatic.com/s/inter/v20/UcCO3FwrK3iLTeHuS_nVMrMxCp50SjIw2boKoduKmMEVuLyfMZg.ttf',
  },
  {
    label: 'Roboto',
    family: 'Roboto',
    source: 'web',
    category: 'sans-serif',
    url: 'https://fonts.gstatic.com/s/roboto/v51/KFOMCnqEu92Fr1ME7kSn66aGLdTylUAMQXC89YmC2DPNWubEbWmT.ttf',
  },
  {
    label: 'Open Sans',
    family: 'Open Sans',
    source: 'web',
    category: 'sans-serif',
    url: 'https://fonts.gstatic.com/s/opensans/v44/memSYaGs126MiZpBA-UvWbX2vVnXBbObj2OVZyOOSr4dVJWUgsjZ0C4n.ttf',
  },
  {
    label: 'Lato',
    family: 'Lato',
    source: 'web',
    category: 'sans-serif',
    url: 'https://fonts.gstatic.com/s/lato/v25/S6uyw4BMUTPHvxk.ttf',
  },
  {
    label: 'Nunito',
    family: 'Nunito',
    source: 'web',
    category: 'sans-serif',
    url: 'https://fonts.gstatic.com/s/nunito/v32/XRXI3I6Li01BKofiOc5wtlZ2di8HDLshRTM.ttf',
  },
  // Sans-serif — CJK
  {
    label: 'Noto Sans SC',
    family: 'Noto Sans SC',
    source: 'web',
    category: 'sans-serif',
    url: 'https://fonts.gstatic.com/s/notosanssc/v40/k3kCo84MPvpLmixcA63oeAL7Iqp5IZJF9bmaG9_FnYw.ttf',
  },
  {
    label: 'Noto Sans JP',
    family: 'Noto Sans JP',
    source: 'web',
    category: 'sans-serif',
    url: 'https://fonts.gstatic.com/s/notosansjp/v56/-F6jfjtqLzI2JPCgQBnw7HFyzSD-AsregP8VFBEj75s.ttf',
  },
  {
    label: 'Noto Sans KR',
    family: 'Noto Sans KR',
    source: 'web',
    category: 'sans-serif',
    url: 'https://fonts.gstatic.com/s/notosanskr/v39/PbyxFmXiEBPT4ITbgNA5Cgms3VYcOA-vvnIzzuoyeLQ.ttf',
  },
  // Serif
  {
    label: 'Noto Serif',
    family: 'Noto Serif',
    source: 'web',
    category: 'serif',
    url: 'https://fonts.gstatic.com/s/notoserif/v33/ga6iaw1J5X9T9RW6j9bNVls-hfgvz8JcMofYTa32J4wsL2JAlAhZqFCjwA.ttf',
  },
  {
    label: 'Playfair Display',
    family: 'Playfair Display',
    source: 'web',
    category: 'serif',
    url: 'https://fonts.gstatic.com/s/playfairdisplay/v40/nuFvD-vYSZviVYUb_rj3ij__anPXJzDwcbmjWBN2PKdFvUDQ.ttf',
  },
  // Monospace
  {
    label: 'Roboto Mono',
    family: 'Roboto Mono',
    source: 'web',
    category: 'monospace',
    url: 'https://fonts.gstatic.com/s/robotomono/v31/L0xuDF4xlVMF-BfR8bXMIhJHg45mwgGEFl0_3vqPQw.ttf',
  },
  {
    label: 'JetBrains Mono',
    family: 'JetBrains Mono',
    source: 'web',
    category: 'monospace',
    url: 'https://fonts.gstatic.com/s/jetbrainsmono/v24/tDbY2o-flEEny0FZhsfKu5WU4zr3E_BX0PnT8RD8yKxjPQ.ttf',
  },
  {
    label: 'Fira Code',
    family: 'Fira Code',
    source: 'web',
    category: 'monospace',
    url: 'https://fonts.gstatic.com/s/firacode/v27/uU9eCBsR6Z2vfE9aq3bL0fxyUs4tcw4W_D1sFVc.ttf',
  },
];

// ── 系统字体 (queryLocalFonts API) ────────────────────────────

let systemFontsCache: FontEntry[] | null = null;
let fontDataCache: FontData[] | null = null;
const blobUrlCache = new Map<string, string>();

export function isSystemFontsSupported(): boolean {
  return typeof window !== 'undefined' && 'queryLocalFonts' in window;
}

async function getFontDataList(): Promise<FontData[]> {
  if (fontDataCache) return fontDataCache;
  if (!isSystemFontsSupported()) return [];
  try {
    const result = await window.queryLocalFonts!();
    fontDataCache = result;
    return result;
  } catch {
    return [];
  }
}

/**
 * 请求系统字体权限并枚举，结果缓存。
 * 必须在用户交互（click）回调中调用，否则浏览器会拒绝。
 */
export async function loadSystemFonts(): Promise<FontEntry[]> {
  if (systemFontsCache !== null) return systemFontsCache;

  const allFonts = await getFontDataList();
  if (allFonts.length === 0) {
    systemFontsCache = [];
    return [];
  }

  // 按 family 去重（仅取一个样式代表）
  const seen = new Set<string>();
  // 排除与 WEB_FONTS 同名的字体，避免混淆
  const webFamilies = new Set(WEB_FONTS.map((f) => f.family));
  const entries: FontEntry[] = [];

  for (const fd of allFonts) {
    if (seen.has(fd.family) || webFamilies.has(fd.family)) continue;
    seen.add(fd.family);
    entries.push({
      label: fd.family,
      family: fd.family,
      source: 'system',
      category: 'sans-serif',
    });
  }

  entries.sort((a, b) => a.label.localeCompare(b.label));
  systemFontsCache = entries;
  return entries;
}

export function getSystemFonts(): FontEntry[] {
  return systemFontsCache ?? [];
}

/**
 * 确保指定字体可用（blob URL 已缓存）。
 * 对 Web 字体为 no-op；对系统字体则通过 queryLocalFonts().blob() 加载。
 */
export async function ensureFontLoaded(family: string): Promise<void> {
  if (!family) return;
  if (WEB_FONTS.some((f) => f.family === family)) return;
  if (blobUrlCache.has(family)) return;
  if (!isSystemFontsSupported()) return;

  const allFonts = await getFontDataList();
  const match =
    allFonts.find((f) => f.family === family && f.style === 'Regular') ??
    allFonts.find((f) => f.family === family);
  if (!match) return;

  const blob = await match.blob();
  blobUrlCache.set(family, URL.createObjectURL(blob));
}

// ── 主 API ────────────────────────────────────────────────────

export function getAvailableFonts(): FontEntry[] {
  return [...WEB_FONTS, ...(systemFontsCache ?? [])];
}

export function getWebFonts(): FontEntry[] {
  return WEB_FONTS;
}

/**
 * 解析 family → 字体文件 URL。
 * - '' (空) → 平台默认字体 URL
 * - Web 字体 → CDN URL
 * - 系统字体 → 缓存的 blob URL（未加载时返回 undefined，troika 回退 Roboto）
 */
export function getFontUrl(family: string): string | undefined {
  const resolved = family || getDefaultFamily();
  const webFont = WEB_FONTS.find((f) => f.family === resolved);
  if (webFont) return webFont.url;
  return blobUrlCache.get(resolved);
}

export function isFontLoaded(family: string): boolean {
  if (!family) return true;
  if (WEB_FONTS.some((f) => f.family === family)) return true;
  return blobUrlCache.has(family);
}

// ── 字体预加载与失败追踪 ─────────────────────────────────────

const _failedUrls = new Set<string>();
const _preloadCache = new Map<string, Promise<boolean>>();

/**
 * 预加载并验证字体 URL 是否可用。
 * 结果缓存：同一 URL 只发送一次请求。
 * 返回 false 时不应将该字体应用到 <Text>。
 */
export function preloadFont(url: string): Promise<boolean> {
  if (_failedUrls.has(url)) return Promise.resolve(false);
  const cached = _preloadCache.get(url);
  if (cached) return cached;

  const promise = fetch(url, { method: 'HEAD' })
    .then((res) => {
      if (!res.ok) _failedUrls.add(url);
      return res.ok;
    })
    .catch(() => {
      _failedUrls.add(url);
      return false;
    });
  _preloadCache.set(url, promise);
  return promise;
}

/** 检查字体 URL 是否已知失败 */
export function isFontUrlFailed(url: string): boolean {
  return _failedUrls.has(url);
}

/** 测试用：重置失败缓存 */
export function _resetFailedFonts(): void {
  _failedUrls.clear();
  _preloadCache.clear();
}
