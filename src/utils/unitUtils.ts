/** 基准：12pt = 0.35 world units（与 NodeLabel 原始 fontSize 一致） */
const PT_SCALE = 0.35 / 12;

export function ptToWorld(pt: number): number {
  return Math.round(pt * PT_SCALE * 100) / 100;
}

export function worldToPt(world: number): number {
  return Math.round((world / PT_SCALE) * 100) / 100;
}
