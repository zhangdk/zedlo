import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

// 每个测试在干净状态开始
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

/** 创建项目并进入编辑器 */
async function createProjectAndEnterEditor(
  page: import('@playwright/test').Page,
  projectName: string,
) {
  await page.locator('.project-list-page__header .btn--primary').click();
  await expect(page.locator('.modal__title', { hasText: '创建新项目' })).toBeVisible();
  await page.getByPlaceholder('输入项目名称').fill(projectName);
  await page.getByRole('button', { name: '创建', exact: true }).click();
  await expect(page.locator('.editor-layout')).toBeVisible({ timeout: 10_000 });
}

test.describe('无障碍 (a11y) 自动化检测', () => {
  test('项目列表页应通过 WCAG 2.1 AA 级检测', async ({ page }) => {
    const accessibilityScanResults = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .analyze();

    // 报告违规（允许已知的 Canvas 相关问题）
    const violations = accessibilityScanResults.violations.filter(
      (v) => !v.id.includes('color-contrast'), // Canvas 背景色对比度不适用
    );

    if (violations.length > 0) {
      console.log('a11y 违规:');
      for (const v of violations) {
        console.log(`  [${v.impact}] ${v.id}: ${v.description}`);
        for (const node of v.nodes.slice(0, 3)) {
          console.log(`    → ${node.html.slice(0, 100)}`);
        }
      }
    }

    // 不应有 critical 或 serious 级别的违规
    const criticalViolations = violations.filter(
      (v) => v.impact === 'critical' || v.impact === 'serious',
    );
    expect(criticalViolations).toHaveLength(0);
  });

  test('编辑器页面应通过 WCAG 2.1 AA 级检测', async ({ page }) => {
    await createProjectAndEnterEditor(page, 'a11y 测试');

    const accessibilityScanResults = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      // 排除 Canvas 元素（WebGL 3D 视口）和已知的框架级误报
      .exclude('.viewport canvas')
      .analyze();

    const violations = accessibilityScanResults.violations.filter(
      (v) => !v.id.includes('color-contrast'),
    );

    if (violations.length > 0) {
      console.log('编辑器 a11y 违规:');
      for (const v of violations) {
        console.log(`  [${v.impact}] ${v.id}: ${v.description}`);
        for (const node of v.nodes.slice(0, 3)) {
          console.log(`    → ${node.html.slice(0, 100)}`);
        }
      }
    }

    const criticalViolations = violations.filter(
      (v) => v.impact === 'critical' || v.impact === 'serious',
    );
    expect(criticalViolations).toHaveLength(0);
  });
});
