import type { FlowGraph } from './graph';

export interface PluginParser {
  name: string;
  extensions: string[];
  detect(content: string): boolean;
  parse(content: string): FlowGraph;
}
