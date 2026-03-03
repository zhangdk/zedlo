# Zedlo

<div align="center">

**Make complex system structures clear at a glance**

[![Build Status](https://img.shields.io/badge/build-passing-brightgreen)](https://github.com/zhangdk/zedlo)
[![Test Coverage](https://img.shields.io/badge/coverage-95%25-brightgreen)](https://github.com/zhangdk/zedlo)
[![License](https://img.shields.io/badge/license-MIT-blue)](LICENSE)
[![Version](https://img.shields.io/badge/version-0.0.0-blue)](package.json)

[English](README.md) | [简体中文](README.zh-CN.md)

</div>

---


### Introduction

**Zedlo** is a **3D flowchart/architecture diagram editor and visualization tool**. It supports importing existing formats like Mermaid, DrawIO, PlantUML, and Graphviz DOT, allowing you to edit, explore, and share interactive architecture diagrams in three-dimensional space.

While 2D flowchart tools meet 90% of needs, they fall short in scenarios like multi-layer architectures and large-scale systems. Zedlo fills this gap with 3D space — **logical layers become spatial layers**, making layered structures immediately visible.

### Why 3D?

- **Physical Hierarchy** — 2D uses swimlanes/colors to hint at layers; 3D turns logical layers into spatial layers, dramatically improving cognitive efficiency for complex architectures
- **Scale Capacity** — 2D becomes crowded with 30-50+ nodes and crossing lines. 3D adds an axis + rotation/zoom/perspective, allowing the same number of nodes to be distributed more sparsely and structurally
- **Immersive Exploration** — 2D is "viewing a diagram"; 3D is "entering the diagram". Fly to a layer for details, pull back for the big picture

### Core Features

#### 🎨 3D Visualization
- 8 built-in 3D shapes (box/sphere/cylinder/diamond/cone/torus/rounded-box/capsule)
- Adjustable node dimensions (width/height/depth)
- Layer spatial stratification (logical layers → physical height)
- 2D/3D view mode switching

#### ✏️ Full-Featured Editor
- Drag-and-drop node creation (from shape panel to 3D viewport)
- CRUD operations for nodes/edges/layers
- Real-time property panel editing (color, size, style)
- Box selection, multi-select, batch operations
- Grid snapping, alignment assistance

#### 📥 Multi-Format Import
- **Mermaid** — Supports flowchart/graph syntax, auto-detects shapes, arrows, styles
- **DrawIO** — Parses .drawio XML, maps shapes to 3D
- **PlantUML** — Supports @startuml activity/component diagrams
- **Graphviz DOT** — Parses digraph/graph, preserves hierarchy
- All formats unified into **Open3DFlow** standard

#### 🌐 Open3DFlow Open Standard
- **Industrial-grade 3D flowchart data format**, defined by JSON Schema
- **Independent npm package**: `@open3dflow/core` (protocol) + `@open3dflow/converters` (Zedlo converters)
- Coordinates separated from data (logical relationships + layout algorithm = render coordinates)
- AI-friendly (LLMs only generate nodes/edges/layers, no coordinate calculation needed)
- **Interoperability**: Exchange diagrams with other Open3DFlow-compatible tools
- Complete specification: [`../open3dflow/spec/`](../open3dflow/spec/)
- JSON Schema validation and reference integrity checks

#### 🔄 Auto Layout
- **Layered Layout** — Layered directed graph layout (default)
- **Force-Directed** — Force-directed layout
- **Hierarchical** — Tree-based hierarchical layout
- Pluggable layout algorithms (Layout Registry)

#### ↩️ Undo/Redo
- Command Pattern with complete undo/redo stack
- 13 Command classes covering all editing operations
- Up to 100 history records, supports operation merging
- Shortcuts: Ctrl/Cmd+Z / Ctrl/Cmd+Shift+Z

#### 💾 Data Persistence
- Browser-side SQLite (sql.js WASM)
- Project/graph/version management
- Auto-save (prevents data loss)
- Export to .zedlo.json / .png / .svg

#### 📦 Embed Mode & SDK
- React component: `<ZedloViewer graph={data} />`
- iframe embedding (postMessage communication)
- Isolated store (multi-instance support)
- Lazy loading (preview state → interactive state)

#### 🌍 i18n & Accessibility
- Chinese/English bilingual support (i18next)
- Keyboard navigation (Tab/Arrow/Enter/Delete)
- Screen reader friendly (ARIA labels)

---

### Tech Stack

| Technology | Purpose |
|------------|---------|
| **React Three Fiber** + drei | 3D rendering engine (based on Three.js) |
| **Zustand** | State management (slices pattern) |
| **Vite** + TypeScript | Build tool (strict mode) |
| **sql.js** | Browser-side SQLite (WASM) |
| **i18next** | Internationalization framework |
| **Vitest** + Playwright | Unit testing + E2E testing |

---

### Quick Start

```bash
# Clone repository
git clone https://github.com/zhangdk/zedlo.git
cd zedlo

# Install dependencies
npm install

# Start dev server (http://localhost:5173)
npm run dev
```

---

### Open3DFlow Open Standard

**Open3DFlow** is an industrial-grade 3D flowchart data format defined by Zedlo, aiming to become the open standard in the 3D flowchart domain.

#### Why an Open Standard?

- **Interoperability** — Different tools can exchange 3D flowchart data losslessly
- **AI-Friendly** — Coordinates separated from data; LLMs only generate logical relationships, layout algorithms auto-calculate coordinates
- **Extensibility** — JSON Schema definition, supports custom fields and plugin extensions
- **Long-Term Maintainability** — Open specification, not locked to a single vendor

#### Core Design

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

- **Coordinates Separated from Data** — `graph` only contains logical relationships, coordinates calculated by layout algorithms
- **Three-Layer Coordinate Model** — FlowGraph → LayoutResult → EffectivePositions
- **Shape Registry** — `shape` field is a string, extensible with custom shapes

#### Specification Documents

- 📖 [Open3DFlow Specification (English)](../open3dflow/spec/spec.md)
- 📖 [Open3DFlow 规范（中文）](../open3dflow/spec/spec.zh-CN.md)
- 📁 [Example Files](../open3dflow/examples/)

---

### Project Structure

```
src/
├── components/         # React components
│   ├── editor/        # Editor UI (Toolbar/PropertiesPanel/StatusBar)
│   ├── FlowGraph3D.tsx    # 3D scene root component
│   ├── FlowNode.tsx       # Node rendering
│   ├── FlowEdge.tsx       # Edge rendering
│   └── LayerPlane.tsx     # Layer plane rendering
├── store/             # Zustand state management
│   ├── StoreContext.tsx   # Context Provider
│   ├── graphSlice.ts      # Graph data (nodes/edges/layers)
│   ├── layoutSlice.ts     # Layout coordinates
│   ├── selectionSlice.ts  # Selection state
│   ├── historySlice.ts    # Undo/redo
│   └── ...                # Other slices
├── converters/        # Open3DFlow conversion layer
│   ├── toOpen3DFlow.ts    # Internal format → Open3DFlow
│   └── fromOpen3DFlow.ts  # Open3DFlow → Internal format
├── plugins/           # Import plugins
│   ├── mermaid/       # Mermaid parser
│   ├── drawio/        # DrawIO parser
│   ├── plantuml/      # PlantUML parser
│   └── dot/           # Graphviz DOT parser
├── layouts/           # Layout algorithms
│   ├── layered.ts     # Layered layout
│   ├── force.ts       # Force-directed layout
│   └── hierarchical.ts    # Tree layout
├── commands/          # Command Pattern
│   ├── AddNodeCommand.ts
│   ├── RemoveNodeCommand.ts
│   └── ...            # 13 Command classes
├── db/                # SQLite database
│   └── index.ts       # sql.js wrapper + legacy migration
├── sdk/               # SDK exports
│   ├── ZedloViewer.tsx    # React component
│   └── index.ts       # Public API
├── shapes/            # Shape registry
│   ├── BoxShape.tsx
│   ├── SphereShape.tsx
│   └── ...            # 8 built-in shapes
└── types/             # TypeScript types
    ├── graph.ts       # FlowGraph/Node/Edge/Layer
    ├── layout.ts      # LayoutAlgorithm/LayoutResult
    └── command.ts     # Command interface
```

---

### Development Commands

```bash
# Dev server (http://localhost:5173)
npm run dev

# Production build
npm run build

# Preview production build
npm run preview

# Unit tests (Vitest)
npm run test

# Test coverage
npm run test:coverage

# E2E tests (Playwright)
npm run test:e2e

# Linting
npm run lint

# Code formatting
npm run format
```

---

### Documentation

#### User Guides
- 📖 **Getting Started** — [5-minute quickstart guide](docs/guides/getting-started.md)
- 🔌 **SDK Integration** — [Embed Zedlo in React apps](docs/guides/sdk-integration.md)
- 🧩 **Plugin Development** — [Create custom import plugins](docs/guides/plugin-development.md)
- 📐 **Layout Algorithms** — [Develop new layout algorithms](docs/guides/layout-algorithm.md)

#### Developer Docs
- 🏗️ **Architecture Overview** — [Technical architecture and design principles](docs/architecture/overview.md)
- 🧱 **Component Architecture** — [Component hierarchy and patterns](docs/architecture/component-architecture.md)
- 🎨 **Rendering Pipeline** — [3D rendering flow and optimization](docs/architecture/rendering-pipeline.md)
- 📊 **Data Model** — [FlowGraph/Node/Edge/Layer definitions](docs/architecture/data-model.md)
- 💾 **Database Schema** — [SQLite table structure](docs/database/schema.md)

#### API Documentation
- 🌐 **Open3DFlow Specification** — [Complete spec](../open3dflow/spec/)
  - [Open3DFlow 规范（中文）](../open3dflow/spec/spec.zh-CN.md)
  - [Core JSON Schema](../open3dflow/schemas/core.schema.json)
  - [Package JSON Schema](../open3dflow/schemas/package.schema.json)

#### Product Docs
- 📋 **Product Requirements** — [PRD, vision, target users](docs/product/prd.md)
- 🗺️ **Roadmap** — [Phase planning and milestones](docs/product/roadmap.md)
- 🎨 **UI Design** — [Editor layout and visual specs](docs/product/ui-design.md)

---

### Contributing

We welcome all forms of contributions!

#### How to Contribute Code

1. Fork this repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'feat: add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Submit a Pull Request

#### How to Report Bugs

- Use [GitHub Issues](https://github.com/zhangdk/zedlo/issues)
- Provide reproduction steps, expected behavior, actual behavior
- Attach screenshots or recordings (if possible)

#### Code Style Requirements

- **TypeScript** — strict mode, `verbatimModuleSyntax` enabled
- **ESLint** — flat config + eslint-config-prettier
- **Prettier** — auto-formatting (`.prettierrc`)
- **Commit Messages** — Follow [Conventional Commits](https://www.conventionalcommits.org/)
  - `feat:` New feature
  - `fix:` Bug fix
  - `docs:` Documentation update
  - `refactor:` Code refactoring
  - `test:` Test-related
  - `chore:` Build/toolchain

---

### Roadmap

#### ✅ Completed (Phase 1-3)

- [x] 3D rendering engine (React Three Fiber)
- [x] 8 built-in shapes + shape registry
- [x] Layer spatial stratification
- [x] Node/edge/layer editor
- [x] Multi-format import (Mermaid/DrawIO/PlantUML/DOT)
- [x] Auto layout algorithms (Layered/Force/Hierarchical)
- [x] Undo/redo (Command Pattern)
- [x] Data persistence (SQLite WASM)
- [x] SDK export + embed mode
- [x] 2D/3D view mode switching
- [x] Internationalization (Chinese/English)

#### 🚧 In Progress

- [ ] Open3DFlow specification refinement
  - [ ] JSON Schema definition
  - [ ] Validation tools
  - [ ] Community feedback collection
- [ ] Performance optimization
  - [ ] InstancedMesh batch rendering (1000+ nodes)
  - [ ] LOD (Level of Detail)
  - [ ] Frustum culling

#### 📋 Future Plans

- [ ] Collaborative editing (WebSocket + CRDT)
- [ ] Custom shape libraries (Shape Pack)
- [ ] AI-assisted layout (LLM generates Open3DFlow)
- [ ] VR mode (@react-three/xr)
- [ ] Cloud storage (optional)
- [ ] Plugin marketplace

---

### License

This project is licensed under the [MIT License](LICENSE).

---

### Acknowledgments

- [Three.js](https://threejs.org/) — 3D graphics library
- [React Three Fiber](https://docs.pmnd.rs/react-three-fiber/) — React renderer
- [Zustand](https://zustand-demo.pmnd.rs/) — State management
- [sql.js](https://sql.js.org/) — SQLite WASM
- [Mermaid](https://mermaid.js.org/) — Flowchart syntax

---

<div align="center">

**Made with ❤️ by the Zedlo Team**

[Website](https://zedlo.dev) • [Documentation](https://docs.zedlo.dev) • [GitHub](https://github.com/zhangdk/zedlo)

</div>
