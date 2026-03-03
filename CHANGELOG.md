# Changelog

所有重要变更记录在此文件中。

---

## [Unreleased]

### Changed
- **BREAKING**: Open3DFlow 规范提取到独立包 `@open3dflow/core`
- 转换器移动到 `@open3dflow/converters` 包
- 内部导入更新为使用 workspace 包

### Migration Guide
- 推荐直接从 `@open3dflow/core` 和 `@open3dflow/converters` 导入
- `src/types/open3dflow.ts` 和 `src/converters/open3dflow.ts` 保留为 re-export（已弃用但仍可用）

### 产品化待办
- 浏览器兼容性测试（Chrome / Firefox / Safari / Edge）
- 安全加固（CSP 策略、iframe sandbox 强化）
- 公开分享链接（短链、有效期）
- 右键上下文菜单
- 节点搜索功能

---

## Phase 3：平台化 — 2026-02-23

### 新增
- **PlantUML 导入插件**：支持活动图、组件图语法解析，自动转换为 FlowGraph
- **Graphviz DOT 导入插件**：支持 digraph/graph 语法，子图映射为 Layer
- **SDK 组件**：`<ZedloViewer>` React 组件，支持独立集成（Vite library mode 打包，ESM/CJS）
- **SDK 多实例支持**：Store 从全局单例改为 Context-based 多实例架构，每个 Viewer 实例独立状态

### 修复
- ESLint 错误：drawioPlugin `let` 改为 `const`，排除 dist-sdk 目录
- React 反模式：ProjectListPage EditProjectDialog 从 useEffect setState 改为 key 重置模式
- CompoundCommand merge 支持：防止复合命令导致撤销栈膨胀
- EditorPage 错误恢复：loadGraph 失败时重置状态允许重试

---

## Phase 2：核心差异化 — 2026-02-22

### 新增
- **撤销重做**：完整 undo/redo 栈（最大 100 条），13 种 Command 类，连续同类操作自动合并
- **嵌入模式**：iframe 嵌入代码生成、只读查看模式、两阶段渲染（静态预览→3D 交互）
- **postMessage 通信**：入站 setGraph/setCamera/highlight，出站 ready/nodeClicked/cameraChanged
- **移动端降级**：触屏设备降级为静态占位图 + "在新标签中查看" 链接
- **框选**：3D 视口中拖拽矩形区域框选节点（投影到屏幕空间计算）
- **对齐辅助线**：拖拽节点时显示 X/Z 轴对齐参考线
- **网格吸附**：拖拽时可选开启，按固定步长对齐位置
- **力导向布局**：适合无明确层级的网络图
- **布局切换 UI**：布局算法选择 + 切换前确认（清除手动调整）
- **版本历史**：浏览保存历史，选择历史版本预览并回滚
- **DrawIO 导入插件**：解析 .drawio XML 格式
- **图片导出（PNG）**：将 3D 视口截图为 PNG 下载
- **InstancedMesh 批量渲染**：相同形状节点用单个 InstancedMesh，减少 draw call
- **LOD 细节层次**：根据相机距离自动切换几何体精度
- **视锥裁剪优化**：跳过视口外节点的渲染和交互检测
- **无障碍**：焦点管理、ARIA 标签、3D 场景键盘操作、Canvas 替代描述、窄屏响应式适配

### 改进
- 嵌入模式性能调优：降低渲染分辨率、关闭阴影、减少边的曲线段数

---

## Phase 1：最小可用产品 (MVP) — 2026-02-20

### 新增
- **3D 查看器**：8 种 3D 形状（box/sphere/cylinder/diamond/cone/torus/rounded-box/capsule）、节点三维尺寸、边方向箭头、节点/边标签、跨层边视觉、相机控制（OrbitControls）
- **编辑器**：完整编辑器 UI（菜单栏 + 工具栏 + 形状面板 + 属性面板 + 状态栏）
- **节点编辑**：添加/删除/修改节点（形状、颜色、尺寸、标签、透明度、发光）、拖拽移动、修改所属层
- **边编辑**：添加/删除/修改边（标签、线型、颜色、线宽）
- **层编辑**：层 CRUD、调整层顺序、修改层属性（颜色、透明度、可见性、锁定）
- **多选**：Shift+Click 多选、Ctrl+A 全选、批量编辑属性
- **数据持久化**：浏览器端 SQLite（sql.js WASM），项目管理（创建/打开/删除）、手动保存（Ctrl+S）、自动保存、关闭前提醒
- **导入**：JSON 导入导出、Mermaid 导入（自动格式检测）
- **布局引擎**：层次布局算法，导入后自动应用布局，Fit to View
- **国际化**：中文 / English 双语，180+ 个翻译词条，语言选择持久化
- **键盘快捷键**：工具切换（V/N/E/H）、撤销重做（Ctrl+Z/Ctrl+Shift+Z）、删除（Del）、全选（Ctrl+A）、保存（Ctrl+S）、相机控制（F/R）
- **错误边界**：WebGL 崩溃不白屏，降级 UI + 重试
- **Toast 通知系统**：操作反馈，自动过期

### 技术基础
- React Three Fiber + drei：3D 渲染
- Zustand（slices pattern）：状态管理（8 个 slice）
- Vite + TypeScript (strict)：构建与类型安全
- i18next：国际化
- Vitest + jsdom：单元测试（391 个用例）
- Playwright：E2E 测试框架
- GitHub Actions CI：typecheck → lint → format:check → test → build
