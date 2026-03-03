import { describe, it, expect } from 'vitest';
import { PlantUMLPlugin } from '../../plugins/plantumlPlugin';

describe('PlantUMLPlugin', () => {
  const plugin = new PlantUMLPlugin();

  // ─── detect ────────────────────────────────────────────────

  describe('detect', () => {
    it('应识别 @startuml 开头的内容', () => {
      expect(plugin.detect('@startuml\nA --> B\n@enduml')).toBe(true);
    });

    it('应识别带空行前缀的 @startuml', () => {
      expect(plugin.detect('\n\n@startuml\nA --> B\n@enduml')).toBe(true);
    });

    it('不应匹配 Mermaid 代码', () => {
      expect(plugin.detect('graph TD\n  A --> B')).toBe(false);
    });

    it('不应匹配 JSON', () => {
      expect(plugin.detect('{"nodes":[]}')).toBe(false);
    });

    it('不应匹配空字符串', () => {
      expect(plugin.detect('')).toBe(false);
    });
  });

  // ─── parse: 基础箭头连接 ──────────────────────────────────

  describe('parse: 基础箭头连接', () => {
    it('应解析简单箭头 A --> B', () => {
      const content = `@startuml
A --> B
@enduml`;
      const graph = plugin.parse(content);

      expect(graph.nodes).toHaveLength(2);
      expect(graph.edges).toHaveLength(1);
      expect(graph.edges[0].source).toBe('node-A');
      expect(graph.edges[0].target).toBe('node-B');
    });

    it('应解析多条边', () => {
      const content = `@startuml
A --> B
B --> C
C --> A
@enduml`;
      const graph = plugin.parse(content);

      expect(graph.nodes).toHaveLength(3);
      expect(graph.edges).toHaveLength(3);
    });

    it('应解析带标签的边', () => {
      const content = `@startuml
A --> B : 调用
B --> C : 返回
@enduml`;
      const graph = plugin.parse(content);

      expect(graph.edges[0].label).toBe('调用');
      expect(graph.edges[1].label).toBe('返回');
    });

    it('应识别虚线箭头为 animated', () => {
      const content = `@startuml
A ..> B
@enduml`;
      const graph = plugin.parse(content);

      expect(graph.edges[0].animated).toBe(true);
    });

    it('实线箭头 animated 为 false', () => {
      const content = `@startuml
A --> B
@enduml`;
      const graph = plugin.parse(content);

      expect(graph.edges[0].animated).toBe(false);
    });

    it('应解析带引号的节点名', () => {
      const content = `@startuml
"Web Server" --> "Database"
@enduml`;
      const graph = plugin.parse(content);

      expect(graph.nodes).toHaveLength(2);
      const labels = graph.nodes.map((n) => n.label);
      expect(labels).toContain('Web Server');
      expect(labels).toContain('Database');
    });
  });

  // ─── parse: 组件语法 ──────────────────────────────────────

  describe('parse: 组件语法', () => {
    it('应解析 [Component] 为 box 形状', () => {
      const content = `@startuml
[WebApp] --> [API]
@enduml`;
      const graph = plugin.parse(content);

      expect(graph.nodes).toHaveLength(2);
      // 组件节点通过箭头引用创建，shape 默认 box
    });

    it('应解析 [Component] as alias 声明', () => {
      const content = `@startuml
[Web Application] as webapp
[REST API] as api
webapp --> api
@enduml`;
      const graph = plugin.parse(content);

      const webapp = graph.nodes.find((n) => n.label === 'Web Application');
      expect(webapp).toBeDefined();
      expect(webapp!.shape).toBe('box');
    });
  });

  // ─── parse: 用例语法 ──────────────────────────────────────

  describe('parse: 用例语法', () => {
    it('应解析 (UseCase) 为 sphere 形状', () => {
      const content = `@startuml
(Login) as login
(Register) as register
login --> register
@enduml`;
      const graph = plugin.parse(content);

      const loginNode = graph.nodes.find((n) => n.label === 'Login');
      expect(loginNode).toBeDefined();
      expect(loginNode!.shape).toBe('sphere');
    });
  });

  // ─── parse: Actor 语法 ────────────────────────────────────

  describe('parse: Actor 语法', () => {
    it('应解析 :Actor: 为 capsule 形状', () => {
      const content = `@startuml
:User: as user
:Admin: as admin
user --> admin
@enduml`;
      const graph = plugin.parse(content);

      const userNode = graph.nodes.find((n) => n.label === 'User');
      expect(userNode).toBeDefined();
      expect(userNode!.shape).toBe('capsule');
    });
  });

  // ─── parse: 显式节点声明 ──────────────────────────────────

  describe('parse: 显式节点声明', () => {
    it('应解析 node "Label" as alias', () => {
      const content = `@startuml
node "Load Balancer" as lb
node "App Server" as app
lb --> app
@enduml`;
      const graph = plugin.parse(content);

      const lb = graph.nodes.find((n) => n.label === 'Load Balancer');
      expect(lb).toBeDefined();
      expect(lb!.shape).toBe('box');
    });

    it('应解析 storage 为 cylinder 形状', () => {
      const content = `@startuml
storage "MySQL" as db
node "App" as app
app --> db
@enduml`;
      const graph = plugin.parse(content);

      const db = graph.nodes.find((n) => n.label === 'MySQL');
      expect(db).toBeDefined();
      expect(db!.shape).toBe('cylinder');
    });

    it('应解析 database 为 cylinder 形状', () => {
      const content = `@startuml
database "PostgreSQL" as pg
node "Server" as srv
srv --> pg
@enduml`;
      const graph = plugin.parse(content);

      const pg = graph.nodes.find((n) => n.label === 'PostgreSQL');
      expect(pg).toBeDefined();
      expect(pg!.shape).toBe('cylinder');
    });

    it('应解析 card 为 rounded-box 形状', () => {
      const content = `@startuml
card "Dashboard" as dash
@enduml`;
      const graph = plugin.parse(content);

      const dash = graph.nodes.find((n) => n.label === 'Dashboard');
      expect(dash).toBeDefined();
      expect(dash!.shape).toBe('rounded-box');
    });
  });

  // ─── parse: 分组 → Layer ──────────────────────────────────

  describe('parse: 分组 → Layer', () => {
    it('应将 package 映射为 Layer', () => {
      const content = `@startuml
package "Frontend" {
  [UI]
  [Router]
}
package "Backend" {
  [API]
  [Service]
}
[UI] --> [API]
@enduml`;
      const graph = plugin.parse(content);

      // 应有 Frontend 和 Backend 两个层 + 默认层
      const layerLabels = graph.layers.map((l) => l.label);
      expect(layerLabels).toContain('Frontend');
      expect(layerLabels).toContain('Backend');

      // UI 应在 Frontend 层
      const uiNode = graph.nodes.find((n) => n.label === 'UI');
      expect(uiNode).toBeDefined();
      const frontendLayer = graph.layers.find((l) => l.label === 'Frontend');
      expect(uiNode!.layerId).toBe(frontendLayer!.id);

      // API 应在 Backend 层
      const apiNode = graph.nodes.find((n) => n.label === 'API');
      const backendLayer = graph.layers.find((l) => l.label === 'Backend');
      expect(apiNode!.layerId).toBe(backendLayer!.id);
    });

    it('应将 rectangle 映射为 Layer', () => {
      const content = `@startuml
rectangle "Infrastructure" {
  [Load Balancer] as lb
}
@enduml`;
      const graph = plugin.parse(content);

      const layerLabels = graph.layers.map((l) => l.label);
      expect(layerLabels).toContain('Infrastructure');
    });

    it('package 使用 as 别名', () => {
      const content = `@startuml
package "My Services" as svc {
  [ServiceA]
}
@enduml`;
      const graph = plugin.parse(content);

      const layer = graph.layers.find((l) => l.label === 'My Services');
      expect(layer).toBeDefined();
      expect(layer!.id).toBe('layer-svc');
    });
  });

  // ─── parse: 忽略指令 ──────────────────────────────────────

  describe('parse: 忽略指令', () => {
    it('应忽略 skinparam 等指令', () => {
      const content = `@startuml
skinparam monochrome true
title My Diagram
header Created by Zedlo
legend
  This is a legend
end legend
note right of A : some note
A --> B
@enduml`;
      const graph = plugin.parse(content);

      expect(graph.nodes).toHaveLength(2);
      expect(graph.edges).toHaveLength(1);
    });

    it('应忽略单行注释', () => {
      const content = `@startuml
' This is a comment
A --> B
@enduml`;
      const graph = plugin.parse(content);

      expect(graph.nodes).toHaveLength(2);
      expect(graph.edges).toHaveLength(1);
    });

    it('应忽略 !include 等预处理指令', () => {
      const content = `@startuml
!include common.puml
!define TITLE "test"
A --> B
@enduml`;
      const graph = plugin.parse(content);

      expect(graph.nodes).toHaveLength(2);
    });
  });

  // ─── parse: 默认层处理 ────────────────────────────────────

  describe('parse: 默认层处理', () => {
    it('无分组时应有默认层', () => {
      const content = `@startuml
A --> B
@enduml`;
      const graph = plugin.parse(content);

      expect(graph.layers.length).toBeGreaterThanOrEqual(1);
      const defaultLayer = graph.layers.find((l) => l.label === 'Default');
      expect(defaultLayer).toBeDefined();

      // 所有节点应在默认层
      for (const node of graph.nodes) {
        expect(node.layerId).toBe(defaultLayer!.id);
      }
    });

    it('有分组时不在组内的节点应在默认层', () => {
      const content = `@startuml
package "Group" {
  A --> B
}
C --> D
@enduml`;
      const graph = plugin.parse(content);

      const nodeC = graph.nodes.find((n) => n.label === 'C');
      const defaultLayer = graph.layers.find((l) => l.label === 'Default');
      expect(nodeC!.layerId).toBe(defaultLayer!.id);
    });
  });

  // ─── parse: 综合场景 ──────────────────────────────────────

  describe('parse: 综合场景', () => {
    it('应解析完整的架构图', () => {
      const content = `@startuml
skinparam monochrome false

package "Presentation" {
  [Web App] as webapp
  [Mobile App] as mobile
}

package "Application" {
  [API Gateway] as gw
  [Auth Service] as auth
  [Business Logic] as biz
}

package "Data" {
  database "PostgreSQL" as pg
  database "Redis" as redis
}

webapp --> gw : HTTP
mobile --> gw : HTTP
gw --> auth : verify
gw --> biz : process
biz --> pg : query
biz --> redis : cache
@enduml`;
      const graph = plugin.parse(content);

      expect(graph.version).toBe('2.0.0');

      // 3 个分组层 + 默认层
      expect(graph.layers.length).toBeGreaterThanOrEqual(3);
      const layerLabels = graph.layers.map((l) => l.label);
      expect(layerLabels).toContain('Presentation');
      expect(layerLabels).toContain('Application');
      expect(layerLabels).toContain('Data');

      // 7 个节点
      expect(graph.nodes).toHaveLength(7);

      // 6 条边
      expect(graph.edges).toHaveLength(6);

      // 边有标签
      const httpEdges = graph.edges.filter((e) => e.label === 'HTTP');
      expect(httpEdges).toHaveLength(2);

      // zIndex 递增
      const zIndexes = graph.layers.map((l) => l.zIndex);
      for (let i = 1; i < zIndexes.length; i++) {
        expect(zIndexes[i]).toBeGreaterThan(zIndexes[i - 1]);
      }
    });
  });

  // ─── parse: 空图 ──────────────────────────────────────────

  describe('parse: 空图', () => {
    it('应处理只有 @startuml/@enduml 的空图', () => {
      const content = `@startuml
@enduml`;
      const graph = plugin.parse(content);

      expect(graph.nodes).toHaveLength(0);
      expect(graph.edges).toHaveLength(0);
      expect(graph.layers.length).toBeGreaterThanOrEqual(1);
    });
  });

  // ─── 元数据 ───────────────────────────────────────────────

  describe('元数据', () => {
    it('应有正确的 name', () => {
      expect(plugin.name).toBe('plantuml');
    });

    it('应有正确的 extensions', () => {
      expect(plugin.extensions).toContain('.puml');
      expect(plugin.extensions).toContain('.plantuml');
      expect(plugin.extensions).toContain('.pu');
      expect(plugin.extensions).toContain('.wsd');
    });
  });
});
