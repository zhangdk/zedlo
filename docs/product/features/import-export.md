# 功能规格：导入导出

> 模块：Import / Export
> 阶段：Phase 1 (MVP) ~ Phase 2
> 依赖：数据管理（data-management.md）、编辑器（editor.md）

---

## 概述

导入导出是 Zedlo 的关键转化路径。用户已有大量 Mermaid、DrawIO 格式的流程图，能直接导入是吸引用户的核心卖点。导出能力让用户将编辑结果带到其他工具或分享。

技术层面，所有导入格式通过插件 registry 实现，核心只关注抽象的 FlowGraph 数据模型，具体格式解析由插件负责。

---

## 用户故事

### 一、导入

#### IE-01 导入入口

**作为** 用户，**我希望** 有清晰的导入入口，**以便** 快速将已有图导入 Zedlo。

**验收标准：**
- [ ] 项目列表页有"导入"按钮
- [ ] 编辑器内有"导入"菜单项
- [ ] 点击后打开导入对话框

#### IE-02 文件导入

**作为** 用户，**我希望** 通过文件选择器导入图文件，**以便** 导入本地文件。

**验收标准：**
- [ ] 支持拖拽文件到导入对话框
- [ ] 支持点击"选择文件"打开系统文件选择器
- [ ] 根据文件扩展名和内容自动检测格式（调用 detectPlugin）
- [ ] 检测到支持的格式后显示格式名称和预览信息
- [ ] 检测失败时提示"不支持的格式"并列出支持的格式清单

#### IE-03 文本粘贴导入

**作为** 用户，**我希望** 直接粘贴文本内容（如 Mermaid 代码）来导入，**以便** 快速导入简短的图定义。

**验收标准：**
- [ ] 导入对话框有文本输入区域（textarea）
- [ ] 粘贴文本后自动检测格式
- [ ] 支持的格式同文件导入

#### IE-04 JSON 格式导入

**作为** 用户，**我希望** 导入 Zedlo 原生 JSON 格式的图数据，**以便** 恢复之前导出的图或加载他人分享的图。

**验收标准：**
- [ ] 支持符合 FlowGraph JSON Schema 的 JSON 文件
- [ ] 导入时校验数据合法性（必填字段、ID 唯一性、引用完整性）
- [ ] 校验失败时显示具体错误信息（如"节点 X 引用了不存在的层 Y"）
- [ ] 导入成功后创建新图并进入编辑器

#### IE-05 Mermaid 格式导入（Phase 1）

**作为** 用户，**我希望** 导入 Mermaid 流程图语法，**以便** 将已有的 Mermaid 图转换为 3D 视图。

**验收标准：**
- [ ] 支持 Mermaid flowchart/graph 语法（`graph TD`、`graph LR` 等）
- [ ] 节点形状映射：`[]` → box、`()` → sphere、`{}` → diamond、`[()]` → cylinder
- [ ] 图方向映射：`TD/TB` → 纵向分层、`LR` → 水平分层
- [ ] 边标签正确解析（`-->|label|`）
- [ ] 边样式映射：`-->` → solid、`-.->` → dashed
- [ ] 子图（subgraph）映射为 Layer
- [ ] 不支持的 Mermaid 特性（如 class 定义、click 事件）静默忽略，不报错
- [ ] 导入后自动应用布局算法计算坐标

#### IE-06 DrawIO 格式导入（Phase 2）

**作为** 用户，**我希望** 导入 DrawIO (.drawio / .xml) 文件，**以便** 将已有的 DrawIO 图转换为 3D 视图。

**验收标准：**
- [ ] 解析 DrawIO 的 mxGraph XML 格式
- [ ] 节点形状根据 DrawIO 的 style 属性映射到 Zedlo 形状
- [ ] 边的连接关系和标签正确解析
- [ ] DrawIO 的分组/泳道映射为 Layer
- [ ] 节点的 2D 坐标作为布局参考（映射到 XZ 平面）

### 二、导出

#### IE-07 JSON 格式导出

**作为** 用户，**我希望** 将当前图导出为 Zedlo JSON 格式，**以便** 备份或分享给他人。

**验收标准：**
- [ ] 编辑器内有"导出"菜单
- [ ] 导出的 JSON 符合 FlowGraph JSON Schema
- [ ] 导出文件名默认为 `{图名称}.zedlo.json`
- [ ] 导出的 JSON 格式化为可读形式（pretty print）
- [ ] 导出包含完整的 FlowGraph 数据（nodes、edges、layers、metadata）

#### IE-08 图片导出（Phase 2）

**作为** 用户，**我希望** 将当前 3D 视图导出为图片，**以便** 在文档/演示中使用。

**验收标准：**
- [ ] 支持 PNG 格式导出
- [ ] 导出当前相机视角的截图
- [ ] 分辨率可选（1x / 2x / 4x）
- [ ] 导出时可选择是否包含背景（透明或白色）

---

## 插件架构

导入通过 PluginParser 接口实现：

```typescript
interface PluginParser {
  name: string;
  detect(input: string): boolean;       // 判断输入是否匹配此格式
  parse(input: string): FlowGraph;      // 解析为 FlowGraph
}
```

- `registerPlugin(parser)` — 注册新插件
- `detectPlugin(input)` — 遍历已注册插件，返回第一个 detect 为 true 的
- `getPluginByName(name)` — 按名称获取插件

详细插件开发指南见 [guides/plugin-development.md](../../guides/plugin-development.md)。

---

## 当前实现状态

> 最后更新：2026-02-23

| 用户故事 | 状态 | 说明 |
|----------|------|------|
| IE-01 导入入口 | 已完成 | 项目列表页 + 编辑器均有导入按钮 |
| IE-02 文件导入 | 已完成 | 拖拽 + 文件选择器，自动格式检测 |
| IE-03 文本粘贴导入 | 已完成 | textarea 粘贴，自动检测格式 |
| IE-04 JSON 导入 | 已完成 | FlowGraph JSON Schema 校验 + 错误提示 |
| IE-05 Mermaid 导入 | 已完成 | flowchart/graph 语法，subgraph→Layer，6 种形状映射 |
| IE-06 DrawIO 导入 | 已完成 | mxGraph XML 解析，15+ 形状映射，分组→Layer。**已知问题：** 泳道/嵌套容器/container 属性未解析，层级丢失（→ 3.4.2） |
| IE-07 JSON 导出 | 已完成 | 编辑器导出菜单，pretty print JSON |
| IE-08 图片导出 | 已完成 | PNG 截图导出 |

**额外完成（Phase 3）：**

| 插件 | 状态 | 说明 |
|------|------|------|
| PlantUML 导入 | 已完成 | component/actor/database 等语法，package→Layer |
| Graphviz DOT 导入 | 已完成 | digraph/graph 语法，subgraph→Layer |
