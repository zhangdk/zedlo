# Zedlo

<div align="center">

**让复杂系统的结构一目了然**

[![Build Status](https://img.shields.io/badge/build-passing-brightgreen)](https://github.com/zhangdk/zedlo)
[![Test Coverage](https://img.shields.io/badge/coverage-95%25-brightgreen)](https://github.com/zhangdk/zedlo)
[![License](https://img.shields.io/badge/license-MIT-blue)](LICENSE)
[![Version](https://img.shields.io/badge/version-0.0.0-blue)](package.json)

[English](README.md) | [简体中文](README.zh-CN.md)

</div>

---


### 项目简介

Zedlo 是一个 **3D 流程图/架构图编辑与可视化工具**。支持导入 Mermaid、DrawIO、PlantUML、Graphviz DOT 等已有格式，在三维空间中编辑、浏览和分享交互式架构图。

2D 流程图工具满足 90% 的需求，但在多层架构、大规模系统等场景下表达力不足。Zedlo 用 3D 空间填补这个空白——**逻辑层级变成空间层级**，一眼看到分层结构。

### 为什么选择 3D？

- **层级物理化** — 2D 用泳道/颜色暗示层次，3D 让逻辑层级变成空间层级，对复杂架构的认知效率提升最大
- **规模容纳** — 2D 超过 30~50 节点就拥挤、连线交叉。3D 多一个轴 + 旋转/缩放/透视，同等节点量可以分布得更稀疏、更有结构感
- **沉浸式探索** — 2D 是"看图"，3D 是"进入图"。飞到某层看细节，拉远看全局

### 核心特性

#### 🎨 3D 可视化
- 8 种内置 3D 形状（box/sphere/cylinder/diamond/cone/torus/rounded-box/capsule）
- 节点三维尺寸可调（width/height/depth）
- Layer 空间分层（逻辑层级 → 物理高度）
- 2D/3D 视图模式切换

#### ✏️ 完整编辑器
- 拖拽创建节点（从形状面板拖入 3D 视口）
- 节点/边/层的增删改查
- 属性面板实时编辑（颜色、尺寸、样式）
- 框选多选、批量操作
- 网格吸附、对齐辅助

#### 📥 多格式导入
- **Mermaid** — 支持 flowchart/graph 语法，自动识别形状、箭头、样式
- **DrawIO** — 解析 .drawio XML，映射形状到 3D
- **PlantUML** — 支持 @startuml 活动图/组件图
- **Graphviz DOT** — 解析 digraph/graph，保留层级关系
- 所有格式统一转换为 **Open3DFlow** 标准

#### 🌐 Open3DFlow 开放标准
- **工业级 3D 流程图数据格式**，JSON Schema 定义
- **独立 npm 包**：`@open3dflow/core`（协议）+ `@open3dflow/converters`（Zedlo 转换器）
- 坐标与数据分离（逻辑关系 + 布局算法 = 渲染坐标）
- AI 友好（LLM 只需生成节点/边/层，无需计算坐标）
- **互操作性**：与其他 Open3DFlow 兼容工具交换图表
- 完整规范文档：[`../open3dflow/spec/`](../open3dflow/spec/)
- JSON Schema 验证和引用完整性检查

#### 🔄 自动布局
- **Layered Layout** — 分层有向图布局（默认）
- **Force-Directed** — 力导向布局
- **Hierarchical** — 树形层次布局
- 可插拔布局算法（Layout Registry）

#### ↩️ 撤销重做
- Command Pattern 实现完整 undo/redo 栈
- 13 种 Command 类覆盖所有编辑操作
- 最多 100 条历史记录，支持操作合并
- 快捷键：Ctrl/Cmd+Z / Ctrl/Cmd+Shift+Z

#### 💾 数据持久化
- 浏览器端 SQLite（sql.js WASM）
- 项目/图/版本管理
- 自动保存（防丢失）
- 导出 .zedlo.json / .png / .svg

#### 📦 嵌入模式 & SDK
- React 组件：`<ZedloViewer graph={data} />`
- iframe 嵌入（postMessage 通信）
- 独立 store 隔离（多实例支持）
- 按需加载（预览态 → 交互态）

#### 🌍 国际化 & 无障碍
- 中文/英文双语支持（i18next）
- 键盘导航（Tab/Arrow/Enter/Delete）
- 屏幕阅读器友好（ARIA 标签）

---

### 技术栈

| 技术 | 用途 |
|------|------|
| **React Three Fiber** + drei | 3D 渲染引擎（基于 Three.js） |
| **Zustand** | 状态管理（slices pattern） |
| **Vite** + TypeScript | 构建工具（strict mode） |
| **sql.js** | 浏览器端 SQLite（WASM） |
| **i18next** | 国际化框架 |
| **Vitest** + Playwright | 单元测试 + E2E 测试 |

---

### 快速开始

```bash
# 克隆仓库
git clone https://github.com/zhangdk/zedlo.git
cd zedlo

# 安装依赖
npm install

# 启动开发服务器（http://localhost:5173）
npm run dev
```

---

### Open3DFlow 开放标准

**Open3DFlow** 是 Zedlo 定义的工业级 3D 流程图数据格式，旨在成为 3D 流程图领域的开放标准。

#### 为什么需要开放标准？

- **互操作性** — 不同工具之间可以无损交换 3D 流程图数据
- **AI 友好** — 坐标与数据分离，LLM 只需生成逻辑关系，布局算法自动计算坐标
- **可扩展性** — JSON Schema 定义，支持自定义字段和插件扩展
- **长期可维护** — 开放规范，不被单一厂商锁定

#### 核心设计

```json
{
  "format": "open3dflow",
  "version": "1.0.0",
  "graph": {
    "layers": [...],
    "nodes": [...],
    "edges": [...]
  }
}
```

- **坐标与数据分离** — `graph` 只包含逻辑关系，坐标由布局算法计算
- **三层坐标模型** — FlowGraph → LayoutResult → EffectivePositions
- **形状注册表** — `shape` 字段是 string，可扩展自定义形状

#### 规范文档

- 📖 [Open3DFlow 规范（中文）](../open3dflow/spec/spec.zh-CN.md)
- 📖 [Open3DFlow Specification (English)](../open3dflow/spec/spec.md)
- 📁 [示例文件](../open3dflow/examples/)

---

### 项目结构

```
src/
├── components/         # React 组件
│   ├── editor/        # 编辑器 UI（Toolbar/PropertiesPanel/StatusBar）
│   ├── FlowGraph3D.tsx    # 3D 场景根组件
│   ├── FlowNode.tsx       # 节点渲染
│   ├── FlowEdge.tsx       # 边渲染
│   └── LayerPlane.tsx     # 层平面渲染
├── store/             # Zustand 状态管理
│   ├── StoreContext.tsx   # Context Provider
│   ├── graphSlice.ts      # 图数据（nodes/edges/layers）
│   ├── layoutSlice.ts     # 布局坐标
│   ├── selectionSlice.ts  # 选择状态
│   ├── historySlice.ts    # 撤销重做
│   └── ...                # 其他 slices
├── converters/        # Open3DFlow 转换层
│   ├── toOpen3DFlow.ts    # 内部格式 → Open3DFlow
│   └── fromOpen3DFlow.ts  # Open3DFlow → 内部格式
├── plugins/           # 导入插件
│   ├── mermaid/       # Mermaid 解析器
│   ├── drawio/        # DrawIO 解析器
│   ├── plantuml/      # PlantUML 解析器
│   └── dot/           # Graphviz DOT 解析器
├── layouts/           # 布局算法
│   ├── layered.ts     # 分层布局
│   ├── force.ts       # 力导向布局
│   └── hierarchical.ts    # 树形布局
├── commands/          # Command Pattern
│   ├── AddNodeCommand.ts
│   ├── RemoveNodeCommand.ts
│   └── ...            # 13 种 Command 类
├── db/                # SQLite 数据库
│   └── index.ts       # sql.js 封装 + 旧库迁移
├── sdk/               # SDK 导出
│   ├── ZedloViewer.tsx    # React 组件
│   └── index.ts       # 公开 API
├── shapes/            # 形状注册表
│   ├── BoxShape.tsx
│   ├── SphereShape.tsx
│   └── ...            # 8 种内置形状
└── types/             # TypeScript 类型
    ├── graph.ts       # FlowGraph/Node/Edge/Layer
    ├── layout.ts      # LayoutAlgorithm/LayoutResult
    └── command.ts     # Command 接口
```

---

### 开发命令

```bash
# 开发服务器（http://localhost:5173）
npm run dev

# 生产构建
npm run build

# 预览生产构建
npm run preview

# 单元测试（Vitest）
npm run test

# 测试覆盖率
npm run test:coverage

# E2E 测试（Playwright）
npm run test:e2e

# 代码检查
npm run lint

# 代码格式化
npm run format
```

---

### 文档

#### 用户指南
- 📖 **快速开始** — [5 分钟上手指南](docs/guides/getting-started.md)
- 🔌 **SDK 集成** — [在 React 应用中嵌入 Zedlo](docs/guides/sdk-integration.md)
- 🧩 **插件开发** — [创建自定义导入插件](docs/guides/plugin-development.md)
- 📐 **布局算法** — [开发新的布局算法](docs/guides/layout-algorithm.md)

#### 开发者文档
- 🏗️ **架构概览** — [技术架构和设计原则](docs/architecture/overview.md)
- 🧱 **组件架构** — [组件层次和模式](docs/architecture/component-architecture.md)
- 🎨 **渲染管线** — [3D 渲染流程和优化](docs/architecture/rendering-pipeline.md)
- 📊 **数据模型** — [FlowGraph/Node/Edge/Layer 定义](docs/architecture/data-model.md)
- 💾 **数据库 Schema** — [SQLite 表结构](docs/database/schema.md)

#### API 文档
- 🌐 **Open3DFlow 规范** — [完整规范](../open3dflow/spec/)
  - [Open3DFlow 规范（中文）](../open3dflow/spec/spec.zh-CN.md)
  - [Core JSON Schema](../open3dflow/schemas/core.schema.json)
  - [Package JSON Schema](../open3dflow/schemas/package.schema.json)

#### 产品文档
- 📋 **产品需求** — [PRD、愿景、目标用户](docs/product/prd.md)
- 🗺️ **路线图** — [阶段规划和里程碑](docs/product/roadmap.md)
- 🎨 **UI 设计** — [编辑器布局和视觉规范](docs/product/ui-design.md)

---

### 贡献指南

我们欢迎所有形式的贡献！

#### 如何贡献代码

1. Fork 本仓库
2. 创建特性分支（`git checkout -b feature/amazing-feature`）
3. 提交更改（`git commit -m 'feat: add amazing feature'`）
4. 推送到分支（`git push origin feature/amazing-feature`）
5. 提交 Pull Request

#### 如何报告 Bug

- 使用 [GitHub Issues](https://github.com/zhangdk/zedlo/issues)
- 提供复现步骤、预期行为、实际行为
- 附上截图或录屏（如果可能）

#### 代码风格要求

- **TypeScript** — strict mode，`verbatimModuleSyntax` 开启
- **ESLint** — flat config + eslint-config-prettier
- **Prettier** — 自动格式化（`.prettierrc`）
- **Commit Message** — 遵循 [Conventional Commits](https://www.conventionalcommits.org/)
  - `feat:` 新功能
  - `fix:` Bug 修复
  - `docs:` 文档更新
  - `refactor:` 代码重构
  - `test:` 测试相关
  - `chore:` 构建/工具链

---

### 路线图

#### ✅ 已完成（Phase 1-3）

- [x] 3D 渲染引擎（React Three Fiber）
- [x] 8 种内置形状 + 形状注册表
- [x] Layer 空间分层
- [x] 节点/边/层编辑器
- [x] 多格式导入（Mermaid/DrawIO/PlantUML/DOT）
- [x] 自动布局算法（Layered/Force/Hierarchical）
- [x] 撤销重做（Command Pattern）
- [x] 数据持久化（SQLite WASM）
- [x] SDK 导出 + 嵌入模式
- [x] 2D/3D 视图模式切换
- [x] 国际化（中文/英文）

#### 🚧 进行中

- [ ] Open3DFlow 规范完善
  - [ ] JSON Schema 定义
  - [ ] 验证工具
  - [ ] 社区反馈收集
- [ ] 性能优化
  - [ ] InstancedMesh 批量渲染（1000+ 节点）
  - [ ] LOD（Level of Detail）
  - [ ] 视锥裁剪

#### 📋 未来计划

- [ ] 协作编辑（WebSocket + CRDT）
- [ ] 自定义形状库（Shape Pack）
- [ ] AI 辅助布局（LLM 生成 Open3DFlow）
- [ ] VR 模式（@react-three/xr）
- [ ] 云端存储（可选）
- [ ] 插件市场

---

### 许可证

本项目采用 [MIT License](LICENSE) 开源。

---

### 致谢

- [Three.js](https://threejs.org/) — 3D 图形库
- [React Three Fiber](https://docs.pmnd.rs/react-three-fiber/) — React 渲染器
- [Zustand](https://zustand-demo.pmnd.rs/) — 状态管理
- [sql.js](https://sql.js.org/) — SQLite WASM
- [Mermaid](https://mermaid.js.org/) — 流程图语法

---

