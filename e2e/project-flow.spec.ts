import { test, expect } from '@playwright/test';

// ─── 每个测试在干净状态开始 ──────────────────────────────────
test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await page.evaluate(async () => {
    const databases = await indexedDB.databases();
    for (const db of databases) {
      if (db.name) indexedDB.deleteDatabase(db.name);
    }
    localStorage.clear();
    // 跳过 onboarding 遮罩，避免阻挡交互
    localStorage.setItem('zedlo:onboarding-completed', 'true');
  });
  await page.reload();
  await expect(page.locator('.app-loading')).toBeHidden({ timeout: 15_000 });
});

// ─── 辅助函数 ────────────────────────────────────────────────

/** 点击菜单栏的指定菜单 → 指定菜单项 */
async function clickMenuItem(
  page: import('@playwright/test').Page,
  menuText: RegExp,
  itemText: RegExp,
) {
  await page.locator('.menubar__trigger', { hasText: menuText }).click();
  await page.locator('.menubar__item', { hasText: itemText }).click();
}

/** 在项目列表页点击 header 区域的"创建项目"按钮 */
async function clickCreateProject(page: import('@playwright/test').Page) {
  await page.locator('.project-list-page__header .btn--primary').click();
}

/** 创建项目并进入编辑器 */
async function createProjectAndEnterEditor(
  page: import('@playwright/test').Page,
  projectName: string,
) {
  await clickCreateProject(page);
  await expect(
    page.locator('.modal__title', { hasText: /创建新项目|Create New Project/ }),
  ).toBeVisible();
  await page.locator('.modal input').first().fill(projectName);
  await page.getByRole('button', { name: /^创建$|^Create$/ }).click();
  await expect(page.locator('.editor-layout')).toBeVisible({ timeout: 10_000 });
}

/** 从编辑器返回项目列表（通过菜单栏 文件 → 返回项目列表） */
async function navigateBackToProjects(page: import('@playwright/test').Page) {
  page.on('dialog', (dialog) => dialog.accept());
  await clickMenuItem(page, /文件|File/, /返回项目列表|Back to Projects/);
  await expect(page.locator('.project-list-page__title', { hasText: 'Zedlo' })).toBeVisible({
    timeout: 10_000,
  });
}

/** 通过菜单栏 文件 → 导入 打开导入对话框 */
async function openImportDialog(page: import('@playwright/test').Page) {
  await clickMenuItem(page, /文件|File/, /导入|Import/);
  await expect(page.locator('.import-dialog')).toBeVisible();
}

// ─── 测试用例 ────────────────────────────────────────────────

test.describe('Zedlo 项目流程', () => {
  test('页面加载 - 数据库初始化后显示项目列表', async ({ page }) => {
    await expect(page.locator('.project-list-page__title', { hasText: 'Zedlo' })).toBeVisible();

    await expect(page.locator('.project-list-page__header .btn--primary')).toBeVisible();
  });

  test('创建项目 - 输入名称后进入编辑器', async ({ page }) => {
    await clickCreateProject(page);

    await expect(
      page.locator('.modal__title', { hasText: /创建新项目|Create New Project/ }),
    ).toBeVisible();

    await page.locator('.modal input').first().fill('测试项目');

    await page.getByRole('button', { name: /^创建$|^Create$/ }).click();

    await expect(page.locator('.editor-layout')).toBeVisible({ timeout: 10_000 });
    await expect(page.locator('.viewport canvas')).toBeVisible({ timeout: 10_000 });
  });

  test('编辑器基本交互 - 菜单栏/工具栏/状态栏可见', async ({ page }) => {
    await createProjectAndEnterEditor(page, '编辑器测试');

    // 验证菜单栏可见（含菜单触发按钮）
    await expect(page.locator('.menubar')).toBeVisible();
    await expect(page.locator('.menubar__trigger').first()).toBeVisible();

    // 验证工具栏可见
    await expect(page.locator('.toolbar')).toBeVisible();
    await expect(page.locator('.toolbar__button').first()).toBeVisible();

    // 验证状态栏可见
    await expect(page.locator('.statusbar')).toBeVisible();

    // 验证项目名称显示在菜单栏
    await expect(page.locator('.menubar__title', { hasText: '编辑器测试' })).toBeVisible();
  });

  test('返回项目列表 - 从编辑器返回并看到已创建的项目', async ({ page }) => {
    await createProjectAndEnterEditor(page, '返回测试项目');

    await navigateBackToProjects(page);

    // 验证刚创建的项目出现在列表中
    await expect(page.locator('.project-card__name', { hasText: '返回测试项目' })).toBeVisible();
  });

  test('导入图数据 - 通过粘贴 Mermaid 导入节点和边', async ({ page }) => {
    await createProjectAndEnterEditor(page, '导入测试');

    await openImportDialog(page);

    // 粘贴 Mermaid 代码
    const mermaidCode = 'graph TD\n  A[开始] --> B[处理]\n  B --> C[结束]';
    await page.locator('.import-dialog__textarea').fill(mermaidCode);

    // 验证格式检测成功
    await expect(page.locator('.import-dialog__status--success')).toBeVisible();

    // 点击导入按钮
    await page.locator('.import-dialog .btn--primary').click();

    // 验证编辑器显示
    await expect(page.locator('.editor-layout')).toBeVisible({ timeout: 10_000 });
    await expect(page.locator('.viewport canvas')).toBeVisible({ timeout: 10_000 });

    // 状态栏显示节点数（3 个节点：A, B, C）
    const nodesItem = page.locator('.statusbar__item').first();
    await expect(nodesItem).toContainText('3', { timeout: 10_000 });
  });

  test('保存并重新打开 - 数据持久化验证', async ({ page }) => {
    await createProjectAndEnterEditor(page, '持久化测试');

    await openImportDialog(page);

    // 粘贴 Mermaid 代码
    await page.locator('.import-dialog__textarea').fill('graph TD\n  X[节点X] --> Y[节点Y]');
    await expect(page.locator('.import-dialog__status--success')).toBeVisible();
    await page.locator('.import-dialog .btn--primary').click();

    // 等待编辑器加载
    await expect(page.locator('.editor-layout')).toBeVisible({ timeout: 10_000 });

    // 使用 Ctrl+S 保存
    await page.keyboard.press('Control+s');

    // 等待保存完成（toast 出现）
    await expect(page.locator('.toast', { hasText: /保存成功|Saved/ })).toBeVisible({
      timeout: 5_000,
    });

    // 返回项目列表
    await navigateBackToProjects(page);

    // 重新打开同一个项目
    await page.locator('.project-card', { hasText: '持久化测试' }).click();
    await expect(page.locator('.editor-layout')).toBeVisible({ timeout: 10_000 });
    await expect(page.locator('.viewport canvas')).toBeVisible({ timeout: 10_000 });

    // 验证数据持久化：状态栏显示节点数（2 个节点）
    const nodesItem = page.locator('.statusbar__item').first();
    await expect(nodesItem).toContainText('2', { timeout: 10_000 });
  });

  test('删除项目 - 从列表中删除并确认消失', async ({ page }) => {
    await createProjectAndEnterEditor(page, '待删除项目');

    // 返回项目列表
    await navigateBackToProjects(page);

    // 验证项目存在
    await expect(page.locator('.project-card__name', { hasText: '待删除项目' })).toBeVisible();

    // 点击删除按钮
    await page.locator('.project-card', { hasText: '待删除项目' }).locator('.btn--danger').click();

    // 确认删除对话框
    await page.locator('.modal .btn--danger').click();

    // 验证项目从列表中消失
    await expect(page.locator('.project-card__name', { hasText: '待删除项目' })).toBeHidden({
      timeout: 5_000,
    });
  });
});
