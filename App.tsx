import React, { useState, useCallback } from 'react';
import ReactFlow, { 
  Background, 
  Controls, 
  ReactFlowProvider,
  useNodesState,
  useEdgesState,
  addEdge,
  Connection,
  Node,
  Edge,
  MiniMap,
  BackgroundVariant,
  Panel,
  OnConnectStart,
  OnConnectEnd
} from 'reactflow';
import { useStore } from './store';
import GenericNode from './components/GenericNode';
import Sidebar from './components/Sidebar';
import CreateRuntimeModal from './components/CreateRuntimeModal';
import ConsolePanel from './components/ConsolePanel';
import PropertyEditor from './components/PropertyEditor';
import ContextMenu from './components/ContextMenu';
import { ChevronRight, Home, Play } from 'lucide-react';
import { executeGraph } from './services/geminiService';
import { executeLocalGraph } from './services/localExecutor';
import { NodeType, NodeDefinition } from './types';
import { nanoid } from 'nanoid';

// Define node types outside component to avoid re-renders
const nodeTypes = {
  genericNode: GenericNode,
};

const EditorContent = () => {
  const { 
    currentScopeId,
    graphs, 
    palettes,
    onNodesChange, 
    onEdgesChange, 
    onConnect,
    addNode,
    enterScope,
    breadcrumbs,
    goToRoot,
    goUpLevel,
    setExecuting,
    setExecutionResult,
    updateNodeData
  } = useStore();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [reactFlowInstance, setReactFlowInstance] = useState<any>(null);
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number } | null>(null);
  const [connectionStartParams, setConnectionStartParams] = useState<any>(null);

  const currentGraph = graphs[currentScopeId] || { nodes: [], edges: [] };

  // Handle double click on node
  const onNodeDoubleClick = useCallback((event: React.MouseEvent, node: Node) => {
    if (node.data.type === NodeType.RUNTIME) {
      enterScope(node.id, node.data.label);
    }
  }, [enterScope]);

  const onPaneContextMenu = useCallback(
    (event: React.MouseEvent) => {
      event.preventDefault();
      setContextMenu({ x: event.clientX, y: event.clientY });
    },
    []
  );

  const onContextMenuClose = useCallback(() => {
    setContextMenu(null);
    setConnectionStartParams(null);
  }, []);

  const onConnectStart: OnConnectStart = useCallback((_, params) => {
    setConnectionStartParams(params);
  }, []);

  const onConnectEnd: OnConnectEnd = useCallback(
    (event) => {
      const target = event.target as Element;
      const targetIsPane = target.classList.contains('react-flow__pane');
      
      if (targetIsPane && connectionStartParams) {
        const { clientX, clientY } = event as any; // Cast to any to access clientX/Y from Mouse/Touch event
        setContextMenu({ x: clientX, y: clientY });
      }
    },
    [connectionStartParams]
  );

  const handleAddNodeFromMenu = useCallback((def: NodeDefinition, position: { x: number, y: number }) => {
    // If it's a special "Runtime" definition (we might add this to the palette for root)
    if (def.type === 'runtime_creator') {
       setIsModalOpen(true);
       setContextMenu(null);
       return;
    }

    // Convert screen coordinates to flow coordinates
    let flowPos = position;
    if (reactFlowInstance) {
       const bounds = document.querySelector('.react-flow')?.getBoundingClientRect();
       if (bounds) {
          flowPos = reactFlowInstance.project({
             x: position.x - bounds.left,
             y: position.y - bounds.top
          });
       }
    }

    const newNode: Node = {
      id: nanoid(),
      type: 'genericNode',
      position: flowPos,
      data: { 
          label: def.label, 
          type: NodeType.FUNCTION,
          definition: def,
          configuration: def.parameters?.reduce((acc: any, param: any) => {
            acc[param.name] = param.defaultValue;
            return acc;
          }, {})
      },
    };

    addNode(newNode);

    // Auto-connect if dropped from a connection line
    if (connectionStartParams) {
       const { nodeId, handleId, handleType } = connectionStartParams;
       
       let sourceId = handleType === 'source' ? nodeId : newNode.id;
       let targetId = handleType === 'source' ? newNode.id : nodeId;
       let sourceHandle = handleType === 'source' ? handleId : null;
       let targetHandle = handleType === 'target' ? handleId : null;

       // Find compatible handle on the new node
       if (handleType === 'source') {
          // We need an input on the new node
          if (def.inputs.length > 0) {
             targetHandle = def.inputs[0].id;
          }
       } else {
          // We need an output on the new node
          if (def.outputs.length > 0) {
             sourceHandle = def.outputs[0].id;
          }
       }

       if (sourceId && targetId && sourceHandle && targetHandle) {
          onConnect({
             source: sourceId,
             target: targetId,
             sourceHandle,
             targetHandle
          });
       }
    }

    setContextMenu(null);
    setConnectionStartParams(null);
  }, [addNode, reactFlowInstance, connectionStartParams, onConnect]);

  const handleRun = async () => {
    const nodes = currentGraph.nodes;
    const edges = currentGraph.edges;
    
    if (nodes.length === 0) {
      alert("Graph is empty.");
      return;
    }

    setExecuting(true);
    const language = currentScopeId === 'root' ? 'Meta-Orchestration' : 'Generic Runtime'; 

    try {
       // Use Local Executor by default as per user request
       const result = await executeLocalGraph(nodes, edges, graphs);
       setExecutionResult(result);
    } catch (e) {
       console.error(e);
       setExecutionResult({ output: "Error", logs: ["Execution failed"] });
    } finally {
       setExecuting(false);
    }
  };

  const onDragOver = useCallback((event: React.DragEvent) => {
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
  }, []);

  const onDrop = useCallback(
    (event: React.DragEvent) => {
      event.preventDefault();

      const type = event.dataTransfer.getData('application/reactflow');
      const payload = event.dataTransfer.getData('application/payload');

      if (typeof type === 'undefined' || !type || !payload) {
        return;
      }

      const def = JSON.parse(payload);
      
      // Use project() to get correct coordinates if instance is available, otherwise estimate
      let position = { x: event.clientX - 270, y: event.clientY - 70 };
      
      if (reactFlowInstance) {
        const bounds = event.currentTarget.getBoundingClientRect();
        position = reactFlowInstance.project({
          x: event.clientX - bounds.left,
          y: event.clientY - bounds.top,
        });
      }

      const newNode: Node = {
        id: nanoid(),
        type: 'genericNode',
        position,
        data: { 
            label: def.label, 
            type: NodeType.FUNCTION,
            definition: def,
            // Initialize default configuration from parameters
            configuration: def.parameters?.reduce((acc: any, param: any) => {
              acc[param.name] = param.defaultValue;
              return acc;
            }, {})
        },
      };

      addNode(newNode);
    },
    [addNode, reactFlowInstance]
  );

  // Prepare palette for Context Menu
  let activePalette: NodeDefinition[] = [];
  if (currentScopeId === 'root') {
     activePalette = [{
        type: 'runtime_creator',
        label: 'New Runtime',
        category: 'System',
        description: 'Create a new runtime environment',
        inputs: [],
        outputs: [],
        codeTemplate: ''
     }];
  } else {
     activePalette = palettes[currentScopeId] || [];
  }

  // Filter palette if dragging a connection
  if (connectionStartParams) {
     if (connectionStartParams.handleType === 'source') {
        // Dragging from Output -> Show nodes with Inputs
        activePalette = activePalette.filter(n => n.inputs.length > 0);
     } else {
        // Dragging from Input -> Show nodes with Outputs
        activePalette = activePalette.filter(n => n.outputs.length > 0);
     }
  }

  return (
    <div className="flex h-screen w-screen bg-slate-950 text-slate-200 overflow-hidden font-sans">
      <Sidebar onOpenRuntimeModal={() => setIsModalOpen(true)} />
      
      <div className="flex-1 flex flex-col relative h-full min-w-0">
        {/* Breadcrumbs / Top Bar */}
        <div className="h-14 bg-slate-900 border-b border-slate-800 flex items-center justify-between px-4 z-20 shrink-0">
           <div className="flex items-center gap-2 text-sm">
              <button onClick={goToRoot} className="p-1.5 hover:bg-slate-800 rounded text-slate-400 hover:text-white transition-colors">
                 <Home size={16} />
              </button>
              {breadcrumbs.map((crumb, index) => (
                 <React.Fragment key={crumb.id}>
                    <ChevronRight size={14} className="text-slate-600" />
                    <button 
                       onClick={() => index < breadcrumbs.length - 1 ? goUpLevel() : null}
                       className={`${index === breadcrumbs.length - 1 ? 'text-white font-medium' : 'text-slate-400 hover:text-white'}`}
                    >
                       {crumb.label}
                    </button>
                 </React.Fragment>
              ))}
           </div>
           
           <div className="flex items-center gap-3">
              {currentScopeId !== 'root' && (
                <button 
                  onClick={handleRun}
                  className="flex items-center gap-2 bg-emerald-600 hover:bg-emerald-500 text-white px-3 py-1.5 rounded text-xs font-bold tracking-wide transition-colors shadow-lg shadow-emerald-900/20"
                >
                  <Play size={12} fill="currentColor" />
                  RUN GRAPH
                </button>
              )}
           </div>
        </div>

        {/* Graph Canvas */}
        <div className="flex-1 relative h-full w-full" onDrop={onDrop} onDragOver={onDragOver}>
          <ReactFlow
            nodes={currentGraph.nodes}
            edges={currentGraph.edges}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            onConnect={onConnect}
            onConnectStart={onConnectStart}
            onConnectEnd={onConnectEnd}
            onNodeDoubleClick={onNodeDoubleClick}
            onPaneContextMenu={onPaneContextMenu}
            onInit={setReactFlowInstance}
            nodeTypes={nodeTypes}
            fitView
            className="bg-slate-950"
            selectionMode={undefined} // Default enables multi-selection
            deleteKeyCode={['Backspace', 'Delete']}
            multiSelectionKeyCode={['Control', 'Meta', 'Shift']}
            selectionOnDrag={true}
            panOnDrag={[1, 2]} // Left click drags selection, Middle/Right pans? No, usually Left pans.
            // To enable selection box, we usually need panOnDrag={false} or specific key
            // By default ReactFlow uses Shift+Drag for selection box if panOnDrag is true.
          >
            <Background 
              color="#1e293b" 
              variant={BackgroundVariant.Dots} 
              gap={20} 
              size={1} 
            />
            <Controls className="!bg-slate-800 !border-slate-700 !shadow-xl" />
            <MiniMap 
               className="!bg-slate-900 !border-slate-800" 
               nodeColor={(n) => n.data.type === NodeType.RUNTIME ? '#6366f1' : '#10b981'}
               maskColor="rgba(15, 23, 42, 0.6)"
            />
            <Panel position="top-right" className="mr-4 mt-4 text-slate-500 text-xs select-none pointer-events-none">
               {currentScopeId === 'root' ? 'Double-click a Runtime Node to edit logic' : 'Right-click to add nodes • Drag to select multiple'}
            </Panel>
          </ReactFlow>
          
          <ConsolePanel />
          
          {contextMenu && (
            <ContextMenu 
              x={contextMenu.x} 
              y={contextMenu.y} 
              onClose={onContextMenuClose} 
              onAddNode={handleAddNodeFromMenu}
              palette={activePalette}
            />
          )}
        </div>
      </div>

      {/* Property Editor Panel (Right Side) */}
      <PropertyEditor />

      <CreateRuntimeModal 
        isOpen={isModalOpen} 
        onClose={() => setIsModalOpen(false)} 
      />
    </div>
  );
};

const App = () => (
  <ReactFlowProvider>
    <EditorContent />
  </ReactFlowProvider>
);

export default App;