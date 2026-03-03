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

/** 创建项目并进入编辑器 */
async function createProjectAndEnterEditor(
  page: import('@playwright/test').Page,
  projectName: string,
) {
  await page.locator('.project-list-page__header .btn--primary').click();
  await expect(
    page.locator('.modal__title', { hasText: /创建新项目|Create New Project/ }),
  ).toBeVisible();
  await page.locator('.modal input').first().fill(projectName);
  await page.getByRole('button', { name: /^创建$|^Create$/ }).click();
  await expect(page.locator('.editor-layout')).toBeVisible({ timeout: 10_000 });
}

/** 通过菜单栏打开导入对话框，导入文本内容并验证 */
async function importTextContent(page: import('@playwright/test').Page, content: string) {
  await clickMenuItem(page, /文件|File/, /导入|Import/);
  await expect(page.locator('.import-dialog')).toBeVisible();
  await page.locator('.import-dialog__textarea').fill(content);
  await expect(page.locator('.import-dialog__status--success')).toBeVisible({ timeout: 5_000 });
  await page.locator('.import-dialog .btn--primary').click();
  await expect(page.locator('.editor-layout')).toBeVisible({ timeout: 10_000 });
  await expect(page.locator('.viewport canvas')).toBeVisible({ timeout: 10_000 });
}

// ─── 测试用例 ────────────────────────────────────────────────

test.describe('导入格式验证', () => {
  test('JSON 格式导入', async ({ page }) => {
    await createProjectAndEnterEditor(page, 'JSON 导入测试');

    const jsonContent = JSON.stringify({
      version: '2.0.0',
      layers: [{ id: 'L1', label: 'Layer 1', zIndex: 0, color: '#6366f1', opacity: 0.15 }],
      nodes: [
        { id: 'n1', label: 'Node A', layerId: 'L1', shape: 'box', color: '#4a90d9' },
        { id: 'n2', label: 'Node B', layerId: 'L1', shape: 'sphere', color: '#e74c3c' },
      ],
      edges: [{ id: 'e1', source: 'n1', target: 'n2', label: 'connects' }],
    });

    await importTextContent(page, jsonContent);

    // 验证导入成功：状态栏应显示 2 个节点
    const nodesItem = page.locator('.statusbar__item').first();
    await expect(nodesItem).toContainText('2', { timeout: 10_000 });
  });

  test('Mermaid 格式导入', async ({ page }) => {
    await createProjectAndEnterEditor(page, 'Mermaid 导入测试');

    const mermaidCode = `graph TD
  A[用户] --> B[API网关]
  B --> C[服务A]
  B --> D[服务B]
  C --> E[数据库]
  D --> E`;

    await importTextContent(page, mermaidCode);

    // 验证导入成功：5 个节点
    const nodesItem = page.locator('.statusbar__item').first();
    await expect(nodesItem).toContainText('5', { timeout: 10_000 });
  });

  test('PlantUML 格式导入', async ({ page }) => {
    await createProjectAndEnterEditor(page, 'PlantUML 导入测试');

    const plantumlCode = `@startuml
start
:输入数据;
if (验证通过?) then (是)
  :处理数据;
else (否)
  :返回错误;
endif
stop
@enduml`;

    await importTextContent(page, plantumlCode);

    // 验证导入成功
    await expect(page.locator('.viewport canvas')).toBeVisible({ timeout: 10_000 });
  });

  test('Graphviz DOT 格式导入', async ({ page }) => {
    await createProjectAndEnterEditor(page, 'DOT 导入测试');

    const dotCode = `digraph G {
  rankdir=TB;
  A [label="前端"];
  B [label="后端"];
  C [label="数据库"];
  A -> B;
  B -> C;
}`;

    await importTextContent(page, dotCode);

    // 验证导入成功：3 个节点
    const nodesItem = page.locator('.statusbar__item').first();
    await expect(nodesItem).toContainText('3', { timeout: 10_000 });
  });

  test('DrawIO XML 格式导入', async ({ page }) => {
    await createProjectAndEnterEditor(page, 'DrawIO 导入测试');

    const drawioXml = `<mxfile>
  <diagram name="Page-1">
    <mxGraphModel>
      <root>
        <mxCell id="0"/>
        <mxCell id="1" parent="0"/>
        <mxCell id="2" value="服务器" style="rounded=1;" vertex="1" parent="1">
          <mxGeometry x="200" y="100" width="120" height="60" as="geometry"/>
        </mxCell>
        <mxCell id="3" value="客户端" style="rounded=1;" vertex="1" parent="1">
          <mxGeometry x="200" y="250" width="120" height="60" as="geometry"/>
        </mxCell>
        <mxCell id="4" source="2" target="3" edge="1" parent="1">
          <mxGeometry relative="1" as="geometry"/>
        </mxCell>
      </root>
    </mxGraphModel>
  </diagram>
</mxfile>`;

    await importTextContent(page, drawioXml);

    // 验证导入成功：2 个节点
    const nodesItem = page.locator('.statusbar__item').first();
    await expect(nodesItem).toContainText('2', { timeout: 10_000 });
  });
});

test.describe('撤销/重做操作', () => {
  test('Ctrl+Z 撤销和 Ctrl+Y 重做', async ({ page }) => {
    await createProjectAndEnterEditor(page, '撤销重做测试');

    // 导入初始数据
    const mermaidCode = 'graph TD\n  A[开始] --> B[结束]';
    await importTextContent(page, mermaidCode);

    // 等待图加载完成
    const nodesItem = page.locator('.statusbar__item').first();
    await expect(nodesItem).toContainText('2', { timeout: 10_000 });

    // 执行 Ctrl+Z（撤销导入）
    await page.keyboard.press('Control+z');

    // 等待 store 更新
    await page.waitForTimeout(500);

    // 执行 Ctrl+Y（重做）
    await page.keyboard.press('Control+y');

    // 编辑器应仍可用
    await expect(page.locator('.viewport canvas')).toBeVisible();
  });
});
