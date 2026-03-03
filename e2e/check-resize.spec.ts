import { test, expect } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await page.evaluate(async () => {
    const databases = await indexedDB.databases();
    for (const db of databases) {
      if (db.name) indexedDB.deleteDatabase(db.name);
    }
    localStorage.clear();
    localStorage.setItem('zedlo:onboarding-completed', 'true');
  });
  await page.reload();
  await expect(page.locator('.app-loading')).toBeHidden({ timeout: 15_000 });
});

test('viewport canvas resizes correctly when toggling panels', async ({ page }) => {
  test.setTimeout(60_000);

  // 创建项目进入编辑器
  await page.locator('.project-list-page__header .btn--primary').click();
  await expect(page.locator('.modal__title', { hasText: '创建新项目' })).toBeVisible();
  await page.getByPlaceholder('输入项目名称').fill('Resize Test');
  await page.getByRole('button', { name: '创建', exact: true }).click();
  await expect(page.locator('.editor-layout')).toBeVisible({ timeout: 10_000 });
  await expect(page.locator('.viewport canvas')).toBeVisible({ timeout: 10_000 });
  await page.waitForTimeout(1500);

  // 用 aria-label 精确找到面板切换按钮
  const shapesToggle = page.locator('button[aria-label="切换形状面板"]');
  const panelToggle = page.locator('button[aria-label="切换属性面板"]');

  /** 获取 viewport 和 canvas 的像素尺寸 */
  async function getSizes() {
    return page.evaluate(() => {
      const vp = document.querySelector('.viewport') as HTMLElement;
      const cv = document.querySelector('.viewport canvas') as HTMLCanvasElement;
      return {
        viewport: { w: vp.offsetWidth, h: vp.offsetHeight },
        canvas: { w: cv.width, h: cv.height },
        canvasCSS: { w: cv.offsetWidth, h: cv.offsetHeight },
        hasShapes: !!document.querySelector('.shapes'),
        hasPanel: !!document.querySelector('.panel'),
      };
    });
  }

  // 状态 1: 两面板都打开
  const s1 = await getSizes();
  console.log('Both open:', JSON.stringify(s1));
  await page.screenshot({ path: 'test-results/resize-1-both-open.png' });

  // 状态 2: 关闭左侧面板
  await shapesToggle.click();
  await page.waitForTimeout(800);
  const s2 = await getSizes();
  console.log('Left closed:', JSON.stringify(s2));
  await page.screenshot({ path: 'test-results/resize-2-left-closed.png' });

  // 验证：左侧面板消失，viewport 变宽
  expect(s2.hasShapes).toBe(false);
  expect(s2.viewport.w).toBeGreaterThan(s1.viewport.w);
  // Canvas CSS 尺寸应该等于 viewport 尺寸
  expect(s2.canvasCSS.w).toBe(s2.viewport.w);
  expect(s2.canvasCSS.h).toBe(s2.viewport.h);

  // 状态 3: 两面板都关闭
  await panelToggle.click();
  await page.waitForTimeout(800);
  const s3 = await getSizes();
  console.log('Both closed:', JSON.stringify(s3));
  await page.screenshot({ path: 'test-results/resize-3-both-closed.png' });

  expect(s3.hasShapes).toBe(false);
  expect(s3.hasPanel).toBe(false);
  expect(s3.viewport.w).toBeGreaterThan(s2.viewport.w);
  expect(s3.canvasCSS.w).toBe(s3.viewport.w);

  // 状态 4: 只开左侧
  await shapesToggle.click();
  await page.waitForTimeout(800);
  const s4 = await getSizes();
  console.log('Left open, right closed:', JSON.stringify(s4));
  await page.screenshot({ path: 'test-results/resize-4-left-open-right-closed.png' });

  expect(s4.hasShapes).toBe(true);
  expect(s4.hasPanel).toBe(false);
  expect(s4.canvasCSS.w).toBe(s4.viewport.w);

  // 状态 5: 恢复原状
  await panelToggle.click();
  await page.waitForTimeout(800);
  const s5 = await getSizes();
  console.log('Restored:', JSON.stringify(s5));
  await page.screenshot({ path: 'test-results/resize-5-restored.png' });

  expect(s5.hasShapes).toBe(true);
  expect(s5.hasPanel).toBe(true);
  // 恢复后尺寸应与初始一致
  expect(s5.viewport.w).toBe(s1.viewport.w);
  expect(s5.canvasCSS.w).toBe(s5.viewport.w);

  // 输出汇总
  console.log('\n=== Viewport width changes ===');
  console.log(`Both open:       ${s1.viewport.w}x${s1.viewport.h}`);
  console.log(`Left closed:     ${s2.viewport.w}x${s2.viewport.h}`);
  console.log(`Both closed:     ${s3.viewport.w}x${s3.viewport.h}`);
  console.log(`Left open only:  ${s4.viewport.w}x${s4.viewport.h}`);
  console.log(`Restored:        ${s5.viewport.w}x${s5.viewport.h}`);

  // Canvas pixel 尺寸可能是 CSS 尺寸 × DPR，检查比例一致性
  for (const [label, s] of [
    ['Both open', s1],
    ['Left closed', s2],
    ['Both closed', s3],
    ['Left open', s4],
    ['Restored', s5],
  ] as const) {
    const dprW = s.canvas.w / s.canvasCSS.w;
    const dprH = s.canvas.h / s.canvasCSS.h;
    console.log(`${label}: canvas DPR ratio = ${dprW.toFixed(2)}x${dprH.toFixed(2)}`);
    // DPR should be consistent (same for both axes, not distorted)
    expect(Math.abs(dprW - dprH)).toBeLessThan(0.01);
  }
});
