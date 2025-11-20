import { create } from 'zustand';
import { 
  Connection, 
  Edge, 
  EdgeChange, 
  Node, 
  NodeChange, 
  addEdge, 
  OnNodesChange, 
  OnEdgesChange, 
  OnConnect,
  applyNodeChanges,
  applyEdgeChanges
} from 'reactflow';
import { CustomNodeData, GraphData, NodeDefinition, NodePalette, NodeType } from './types';

interface AppState {
  // Navigation
  currentScopeId: string; // 'root' or a nodeId
  breadcrumbs: { id: string; label: string }[];
  
  // Graph Data Map: scopeId -> GraphData
  graphs: Record<string, GraphData>;
  
  // Palettes: runtimeId -> NodeDefinition[]
  palettes: Record<string, NodeDefinition[]>;
  
  // UI State
  isGeneratingPalette: boolean;
  isExecuting: boolean;
  executionResult: { output: string; logs: string[] } | null;
  
  // Actions
  onNodesChange: OnNodesChange;
  onEdgesChange: OnEdgesChange;
  onConnect: OnConnect;
  addNode: (node: Node<CustomNodeData>) => void;
  updateNodeData: (id: string, data: Partial<CustomNodeData>) => void;
  
  // Navigation Actions
  enterScope: (nodeId: string, label: string) => void;
  goUpLevel: () => void;
  goToRoot: () => void;
  
  // Data Actions
  setPalette: (runtimeId: string, nodes: NodeDefinition[]) => void;
  setGeneratingPalette: (loading: boolean) => void;
  setExecuting: (executing: boolean) => void;
  setExecutionResult: (result: { output: string; logs: string[] } | null) => void;
}

export const useStore = create<AppState>((set, get) => ({
  currentScopeId: 'root',
  breadcrumbs: [{ id: 'root', label: 'Root' }],
  graphs: {
    'root': { nodes: [], edges: [] }
  },
  palettes: {},
  isGeneratingPalette: false,
  isExecuting: false,
  executionResult: null,

  onNodesChange: (changes: NodeChange[]) => {
    const { currentScopeId, graphs } = get();
    const currentGraph = graphs[currentScopeId] || { nodes: [], edges: [] };
    
    const updatedNodes = applyNodeChanges(changes, currentGraph.nodes);
    
    set({
      graphs: {
        ...graphs,
        [currentScopeId]: {
          ...currentGraph,
          nodes: updatedNodes,
        }
      }
    });
  },

  onEdgesChange: (changes: EdgeChange[]) => {
    const { currentScopeId, graphs } = get();
    const currentGraph = graphs[currentScopeId] || { nodes: [], edges: [] };
    
    const updatedEdges = applyEdgeChanges(changes, currentGraph.edges);
    
    set({
      graphs: {
        ...graphs,
        [currentScopeId]: {
          ...currentGraph,
          edges: updatedEdges,
        }
      }
    });
  },

  onConnect: (connection: Connection) => {
    const { currentScopeId, graphs } = get();
    const currentGraph = graphs[currentScopeId] || { nodes: [], edges: [] };
    
    set({
      graphs: {
        ...graphs,
        [currentScopeId]: {
          ...currentGraph,
          edges: addEdge(connection, currentGraph.edges),
        }
      }
    });
  },

  addNode: (node: Node<CustomNodeData>) => {
    const { currentScopeId, graphs } = get();
    const currentGraph = graphs[currentScopeId] || { nodes: [], edges: [] };
    
    set({
      graphs: {
        ...graphs,
        [currentScopeId]: {
          ...currentGraph,
          nodes: [...currentGraph.nodes, node],
        }
      }
    });
  },

  updateNodeData: (id: string, data: Partial<CustomNodeData>) => {
    const { currentScopeId, graphs } = get();
    const currentGraph = graphs[currentScopeId];
    
    const updatedNodes = currentGraph.nodes.map((node) => {
      if (node.id === id) {
        return { ...node, data: { ...node.data, ...data } };
      }
      return node;
    });

    set({
      graphs: {
        ...graphs,
        [currentScopeId]: {
          ...currentGraph,
          nodes: updatedNodes,
        }
      }
    });
  },

  enterScope: (nodeId: string, label: string) => {
    const { graphs } = get();
    // Initialize graph if not exists
    if (!graphs[nodeId]) {
      set((state) => ({
        graphs: { ...state.graphs, [nodeId]: { nodes: [], edges: [] } }
      }));
    }
    
    set((state) => ({
      currentScopeId: nodeId,
      breadcrumbs: [...state.breadcrumbs, { id: nodeId, label }],
      executionResult: null
    }));
  },

  goUpLevel: () => {
    const { breadcrumbs } = get();
    if (breadcrumbs.length <= 1) return;
    
    const newBreadcrumbs = breadcrumbs.slice(0, -1);
    const last = newBreadcrumbs[newBreadcrumbs.length - 1];
    
    set({
      currentScopeId: last.id,
      breadcrumbs: newBreadcrumbs,
      executionResult: null
    });
  },
  
  goToRoot: () => {
    set({
      currentScopeId: 'root',
      breadcrumbs: [{ id: 'root', label: 'Root' }],
      executionResult: null
    });
  },

  setPalette: (runtimeId: string, nodes: NodeDefinition[]) => {
    set((state) => ({
      palettes: { ...state.palettes, [runtimeId]: nodes }
    }));
  },

  setGeneratingPalette: (loading: boolean) => set({ isGeneratingPalette: loading }),
  setExecuting: (executing: boolean) => set({ isExecuting: executing }),
  setExecutionResult: (result) => set({ executionResult: result }),
}));