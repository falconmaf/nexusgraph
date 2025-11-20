import { Edge, Node } from 'reactflow';

export enum NodeType {
  RUNTIME = 'RUNTIME',
  FUNCTION = 'FUNCTION',
}

export interface PortDefinition {
  id: string;
  label: string;
  type: string;
}

export interface NodeParameter {
  name: string;
  label: string;
  type: 'string' | 'number' | 'boolean' | 'code' | 'select';
  options?: string[];
  defaultValue?: any;
  description?: string;
}

export interface NodeDefinition {
  type: string; // e.g., 'math.add', 'pandas.read_csv'
  label: string;
  category: string;
  description: string;
  inputs: PortDefinition[];
  outputs: PortDefinition[];
  parameters?: NodeParameter[]; // Configurable properties
  // Code snippet or logic hint for the AI execution engine
  codeTemplate?: string; 
}

// Data stored inside a React Flow Node
export interface CustomNodeData {
  label: string;
  type: NodeType;
  
  // For RUNTIME nodes
  runtimeLanguage?: string; // e.g., "Python", "NodeJS"
  runtimeLibraries?: string; // e.g., "Pandas, NumPy"
  description?: string;
  
  // For FUNCTION nodes (inside a runtime)
  definition?: NodeDefinition;
  
  // Configuration Values (User inputs from Property Editor)
  configuration?: Record<string, any>;
  
  // Legacy simple value (can be migrated to configuration)
  value?: string | number | boolean;
  
  // The subgraph if this is a container node (RUNTIME)
  subGraphId?: string;
}

export interface GraphData {
  nodes: Node<CustomNodeData>[];
  edges: Edge[];
}

// The "Palette" of available nodes for a specific Runtime
export interface NodePalette {
  runtimeId: string;
  availableNodes: NodeDefinition[];
}

export interface SimulationResult {
  output: string;
  logs: string[];
  status: 'success' | 'error';
}