import type { PluginParser } from '../types';
import { JsonPlugin } from './jsonPlugin';
import { MermaidPlugin } from './mermaidPlugin';
import { DrawIOPlugin } from './drawioPlugin';
import { PlantUMLPlugin } from './plantumlPlugin';
import { DotPlugin } from './dotPlugin';

const registry: PluginParser[] = [];

export function registerPlugin(plugin: PluginParser) {
  registry.push(plugin);
}

export function detectPlugin(content: string): PluginParser | undefined {
  return registry.find((p) => p.detect(content));
}

export function getPluginByName(name: string): PluginParser | undefined {
  return registry.find((p) => p.name === name);
}

// Register built-in plugins
// JSON 检测更精确，优先匹配
registerPlugin(new JsonPlugin());
registerPlugin(new MermaidPlugin());
registerPlugin(new DrawIOPlugin());
registerPlugin(new PlantUMLPlugin());
registerPlugin(new DotPlugin());
