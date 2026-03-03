import type { Vec3 } from '../types';

export type ExportViewPreset = 'current' | 'top' | 'front' | 'isometric' | 'multi-view';

/**
 * 将 Three.js Canvas 导出为 PNG 图片并触发下载。
 *
 * 依赖 Canvas GL 设置 preserveDrawingBuffer: true。
 */
export function exportCanvasPNG(fileName: string): boolean {
  const canvas = document.querySelector('canvas') as HTMLCanvasElement | null;
  if (!canvas) return false;

  try {
    const dataUrl = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = fileName.endsWith('.png') ? fileName : `${fileName}.png`;
    a.click();
    return true;
  } catch {
    return false;
  }
}

/**
 * 将 Three.js Canvas 导出为 PDF 并触发下载。
 *
 * 使用 jsPDF 将 Canvas 截图嵌入 PDF 页面（横向 A4）。
 */
export async function exportCanvasPDF(fileName: string): Promise<boolean> {
  const canvas = document.querySelector('canvas') as HTMLCanvasElement | null;
  if (!canvas) return false;

  try {
    const { jsPDF } = await import('jspdf');
    const dataUrl = canvas.toDataURL('image/png');

    // 横向 A4，单位 mm
    const pdf = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
    const pageWidth = pdf.internal.pageSize.getWidth();
    const pageHeight = pdf.internal.pageSize.getHeight();

    // 计算图片缩放（保持宽高比，留 10mm 边距）
    const margin = 10;
    const maxW = pageWidth - margin * 2;
    const maxH = pageHeight - margin * 2;
    const ratio = Math.min(maxW / canvas.width, maxH / canvas.height);
    const imgW = canvas.width * ratio;
    const imgH = canvas.height * ratio;

    // 居中放置
    const x = (pageWidth - imgW) / 2;
    const y = (pageHeight - imgH) / 2;

    pdf.addImage(dataUrl, 'PNG', x, y, imgW, imgH);

    const outputName = fileName.endsWith('.pdf') ? fileName : `${fileName}.pdf`;
    pdf.save(outputName);
    return true;
  } catch {
    return false;
  }
}

// ─── 预设视角导出 ────────────────────────────────────────────

/**
 * 根据节点位置计算场景包围盒中心和相机距离。
 */
function computeExportView(
  positions: Map<string, Vec3>,
  fov: number,
): { center: [number, number, number]; distance: number } {
  if (positions.size === 0) {
    return { center: [0, 3, 0], distance: 20 };
  }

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

  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;
  const cz = (minZ + maxZ) / 2;

  const sx = maxX - minX + 6;
  const sy = maxY - minY + 6;
  const sz = maxZ - minZ + 6;
  const radius = Math.sqrt(sx * sx + sy * sy + sz * sz) / 2;

  const fovRad = (fov * Math.PI) / 180;
  const distance = (radius / Math.tan(fovRad / 2)) * 1.2;

  return { center: [cx, cy, cz], distance };
}

/**
 * 用预设视角渲染一帧并返回 data URL。
 * 通过克隆相机避免干扰 OrbitControls，渲染后立刻还原原始视图。
 */
function renderPresetDataUrl(
  preset: ExportViewPreset,
  positions: Map<string, Vec3>,
  fov: number,
): string | null {
  const canvas = document.querySelector('canvas') as HTMLCanvasElement | null;
  if (!canvas) return null;

  if (preset === 'current') {
    try {
      return canvas.toDataURL('image/png');
    } catch {
      return null;
    }
  }

  // Access R3F internals for off-camera rendering
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const r3f = (canvas as any).__r3f;
  if (!r3f) {
    // Fallback: export current view
    try {
      return canvas.toDataURL('image/png');
    } catch {
      return null;
    }
  }

  const { camera, gl, scene } = r3f.store.getState();
  const { center, distance } = computeExportView(positions, fov);
  const [cx, cy, cz] = center;

  // Clone camera to avoid disturbing OrbitControls
  const exportCam = camera.clone();

  switch (preset) {
    case 'top':
      exportCam.position.set(cx, cy + distance, cz + 0.001);
      break;
    case 'front':
      exportCam.position.set(cx, cy + distance * 0.15, cz + distance);
      break;
    case 'isometric': {
      const d = distance / Math.sqrt(3);
      exportCam.position.set(cx + d, cy + d, cz + d);
      break;
    }
  }

  exportCam.lookAt(cx, cy, cz);
  exportCam.updateProjectionMatrix();

  try {
    gl.render(scene, exportCam);
    const dataUrl = canvas.toDataURL('image/png');
    // Restore original view
    gl.render(scene, camera);
    return dataUrl;
  } catch {
    return null;
  }
}

/**
 * 渲染 2x2 多视角拼图（top, front, isometric, current）并返回 data URL。
 * 由于 Image.onload 是异步的，返回 Promise。
 */
async function renderMultiViewDataUrlAsync(
  positions: Map<string, Vec3>,
  fov: number,
): Promise<string | null> {
  const canvas = document.querySelector('canvas') as HTMLCanvasElement | null;
  if (!canvas) return null;

  const presets: ExportViewPreset[] = ['top', 'front', 'isometric', 'current'];
  const images: string[] = [];
  for (const p of presets) {
    const url = renderPresetDataUrl(p, positions, fov);
    if (!url) return null;
    images.push(url);
  }

  const w = canvas.width;
  const h = canvas.height;
  const stitchCanvas = document.createElement('canvas');
  stitchCanvas.width = w * 2;
  stitchCanvas.height = h * 2;
  const ctx = stitchCanvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, stitchCanvas.width, stitchCanvas.height);

  const labels = ['Top', 'Front', 'Isometric', 'Current'];

  for (let i = 0; i < images.length; i++) {
    const img = await loadImage(images[i]);
    if (!img) return null;
    const col = i % 2;
    const row = Math.floor(i / 2);
    ctx.drawImage(img, col * w, row * h, w, h);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.7)';
    ctx.fillRect(col * w, row * h, 120, 28);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '14px sans-serif';
    ctx.fillText(labels[i], col * w + 8, row * h + 19);
  }

  return stitchCanvas.toDataURL('image/png');
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

/** 用预设视角导出 PNG */
export function exportWithViewPNG(
  fileName: string,
  preset: ExportViewPreset,
  positions: Map<string, Vec3>,
  fov: number,
): boolean | Promise<boolean> {
  if (preset === 'current') {
    return exportCanvasPNG(fileName);
  }

  if (preset === 'multi-view') {
    return renderMultiViewDataUrlAsync(positions, fov).then((dataUrl) => {
      if (!dataUrl) return false;
      const a = document.createElement('a');
      a.href = dataUrl;
      a.download = fileName.endsWith('.png') ? fileName : `${fileName}.png`;
      a.click();
      return true;
    });
  }

  const dataUrl = renderPresetDataUrl(preset, positions, fov);
  if (!dataUrl) return false;

  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = fileName.endsWith('.png') ? fileName : `${fileName}.png`;
  a.click();
  return true;
}

/** 用预设视角导出 PDF */
export async function exportWithViewPDF(
  fileName: string,
  preset: ExportViewPreset,
  positions: Map<string, Vec3>,
  fov: number,
): Promise<boolean> {
  if (preset === 'current') {
    return exportCanvasPDF(fileName);
  }

  const canvas = document.querySelector('canvas') as HTMLCanvasElement | null;
  if (!canvas) return false;

  const dataUrl =
    preset === 'multi-view'
      ? await renderMultiViewDataUrlAsync(positions, fov)
      : renderPresetDataUrl(preset, positions, fov);
  if (!dataUrl) return false;

  try {
    const { jsPDF } = await import('jspdf');
    const pdf = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
    const pageWidth = pdf.internal.pageSize.getWidth();
    const pageHeight = pdf.internal.pageSize.getHeight();

    const margin = 10;
    const maxW = pageWidth - margin * 2;
    const maxH = pageHeight - margin * 2;
    const ratio = Math.min(maxW / canvas.width, maxH / canvas.height);
    const imgW = canvas.width * ratio;
    const imgH = canvas.height * ratio;
    const x = (pageWidth - imgW) / 2;
    const y = (pageHeight - imgH) / 2;

    pdf.addImage(dataUrl, 'PNG', x, y, imgW, imgH);
    const outputName = fileName.endsWith('.pdf') ? fileName : `${fileName}.pdf`;
    pdf.save(outputName);
    return true;
  } catch {
    return false;
  }
}
