# 功能规格：嵌入模式

> 模块：Embed Mode
> 阶段：Phase 2 ~ Phase 3
> 依赖：3D 查看器（viewer.md）、数据管理（data-management.md）

---

## 概述

嵌入模式是 Zedlo 的核心分发策略。用户可以将 3D 流程图以 iframe 形式嵌入到 Notion、Confluence、飞书等产品中，让读者在原有平台内直接交互浏览 3D 架构图。

---

## 用户故事

### 一、嵌入生成

#### EM-01 生成嵌入代码

**作为** 用户，**我希望** 为当前图生成 iframe 嵌入代码，**以便** 将 3D 图嵌入到其他平台。

**验收标准：**
- [ ] 编辑器内有"分享/嵌入"按钮
- [ ] 点击后生成 iframe HTML 代码片段
- [ ] 嵌入代码包含图的 ID 和只读模式参数
- [ ] 提供"复制到剪贴板"一键操作
- [ ] 可配置嵌入尺寸（宽高）

#### EM-02 嵌入链接

**作为** 用户，**我希望** 生成一个只读查看链接，**以便** 直接分享给他人。

**验收标准：**
- [ ] 生成的链接以 URL 参数传递图数据（小图）或图 ID（需后端，Phase 3）
- [ ] 链接打开后直接进入只读 3D 查看模式
- [ ] 只读模式隐藏编辑器 UI（无工具栏、无属性面板）
- [ ] 保留相机控制（旋转/缩放/平移）

### 二、嵌入渲染

#### EM-03 两阶段渲染

**作为** 嵌入平台的读者，**我希望** 嵌入的图加载快速且不消耗大量资源，**以便** 不影响宿主页面的浏览体验。

**验收标准：**
- [ ] **预览态**（默认）：显示静态缩略图 + "点击查看 3D" 按钮，零 JS 开销
- [ ] **交互态**（点击后）：异步加载 Three.js，替换为 3D 交互视图
- [ ] 预览态到交互态的切换有 loading 过渡动画
- [ ] 交互态加载失败时回退到预览态 + 错误提示

#### EM-04 嵌入模式性能

**作为** 嵌入平台的读者，**我希望** 嵌入的 3D 图不拖慢页面，**以便** 正常浏览其他内容。

**验收标准：**
- [ ] 嵌入模式支持 100 节点 + 150 边，30fps
- [ ] 不在视口内的嵌入 iframe 不加载 3D（IntersectionObserver）
- [ ] Three.js 模块按需加载（dynamic import），不包含在预览态的初始 bundle 中

#### EM-05 移动端降级

**作为** 移动端用户，**我希望** 在手机上也能看到嵌入的图，**以便** 不受设备限制。

**验收标准：**
- [ ] 移动端检测到低性能设备时，降级为 2D 静态图
- [ ] 静态图附带"在新标签中查看 3D"链接
- [ ] 判断条件：`navigator.maxTouchPoints > 0` 且 WebGL 性能评分低于阈值

### 三、宿主通信

#### EM-06 postMessage 通信

**作为** 嵌入集成开发者，**我希望** 通过 postMessage API 控制嵌入视图，**以便** 与宿主页面深度集成。

**验收标准：**
- [ ] 支持的入站消息：`setGraph(data)`、`setCamera(state)`、`highlight(nodeIds)`
- [ ] 支持的出站消息：`ready`、`nodeClicked(nodeId)`、`cameraChanged(state)`
- [ ] 消息格式使用 JSON，有 type 字段区分消息类型
- [ ] 验证消息来源（origin 白名单）

---

## 技术约束

| 约束 | 说明 |
|------|------|
| Three.js 包体积 | ~200KB gzip，必须异步加载 |
| WebGL context | 初始化 200~500ms，预览态避免创建 |
| iframe 沙箱 | 使用 `sandbox="allow-scripts allow-same-origin"` |
| CSP | 嵌入代码不能依赖 eval 或 inline script |

---

## 目标平台优先级

| 优先级 | 平台 | 集成方式 |
|--------|------|---------|
| P0 | 通用 iframe | 标准 HTML iframe embed |
| P1 | Notion | Notion embed block（支持 iframe URL） |
| P2 | Confluence | Confluence macro / iframe |
| P3 | 飞书文档 | 飞书嵌入块 |

---

## 当前实现状态

> 最后更新：2026-02-23

| 用户故事 | 状态 | 说明 |
|----------|------|------|
| EM-01 嵌入代码生成 | 已完成 | 编辑器"分享"按钮，生成含项目 ID 的 iframe 代码片段 |
| EM-02 嵌入链接 | 已完成 | 只读查看模式，隐藏编辑 UI，保留相机控制 |
| EM-03 两阶段渲染 | 已完成 | 静态预览 + "点击查看 3D" 按钮，异步加载 Three.js |
| EM-04 嵌入性能 | 已完成 | 降低渲染分辨率、关闭阴影、减少曲线段数 |
| EM-05 移动端降级 | 已完成 | 触屏检测，降级为静态占位 + 全屏查看链接 |
| EM-06 postMessage | 已完成 | 入站：setGraph/setCamera/highlight；出站：ready/nodeClicked/cameraChanged |

### SDK 多实例支持

> 2026-02-23 完成

Store 从全局单例改为 Context-based 多实例架构。每个 `<ZedloViewer>` 实例通过 `createFlowStore()` 创建独立 store，通过 `FlowStoreProvider` 注入。同一页面可同时渲染多个 Viewer 实例，状态互不干扰。

```tsx
import { ZedloViewer } from '@zedlo/sdk';

// 两个独立实例，各自拥有独立的 graph/camera/selection 状态
<ZedloViewer graph={graphA} width="400px" height="300px" />
<ZedloViewer graph={graphB} width="400px" height="300px" />
```

SDK 还导出底层 store 工具供高级用法：`createFlowStore`、`FlowStoreProvider`、`useFlowStore`、`useFlowStoreApi`。
