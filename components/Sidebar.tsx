import React, { useState } from 'react';
import { useStore } from '../store';
import { NodeType, NodeDefinition } from '../types';
import { Plus, Box, ChevronRight, AlertCircle, Search } from 'lucide-react';
import clsx from 'clsx';
import { nanoid } from 'nanoid';

interface Props {
  onOpenRuntimeModal: () => void;
}

const Sidebar: React.FC<Props> = ({ onOpenRuntimeModal }) => {
  const { currentScopeId, palettes, addNode } = useStore();
  const [searchQuery, setSearchQuery] = useState('');
  const isRoot = currentScopeId === 'root';
  const currentPalette = palettes[currentScopeId] || [];

  const filteredPalette = currentPalette.filter(def => 
    def.label.toLowerCase().includes(searchQuery.toLowerCase()) ||
    def.category.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleAddFunctionNode = (def: NodeDefinition) => {
    const newNode = {
      id: nanoid(),
      type: 'genericNode',
      position: { x: Math.random() * 300, y: Math.random() * 300 + 100 },
      data: {
        label: def.label,
        type: NodeType.FUNCTION,
        definition: def
      }
    };
    addNode(newNode);
  };

  const handleDragStart = (event: React.DragEvent, nodeType: string, payload: any) => {
    event.dataTransfer.setData('application/reactflow', nodeType);
    event.dataTransfer.setData('application/payload', JSON.stringify(payload));
    event.dataTransfer.effectAllowed = 'move';
  };

  return (
    <div className="w-64 bg-slate-900 border-r border-slate-800 flex flex-col h-full z-10">
      <div className="p-4 border-b border-slate-800">
        <h1 className="text-lg font-bold text-white tracking-tight flex items-center gap-2">
          <div className="w-6 h-6 bg-indigo-500 rounded flex items-center justify-center text-xs">N</div>
          NexusGraph
        </h1>
        <p className="text-xs text-slate-500 mt-1">
          {isRoot ? "Global Workspace" : "Runtime Context"}
        </p>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-6">
        {isRoot ? (
          <div>
             <h3 className="text-xs font-semibold text-slate-400 uppercase mb-3">Runtimes</h3>
             <button 
               onClick={onOpenRuntimeModal}
               className="w-full flex items-center gap-2 px-3 py-2 rounded-lg bg-indigo-600/10 text-indigo-400 hover:bg-indigo-600/20 border border-indigo-600/20 transition-all text-sm font-medium"
             >
               <Plus size={16} />
               New Runtime Node
             </button>
             <p className="text-[10px] text-slate-500 mt-2 leading-relaxed">
               Create a generic runtime container. The AI will parse your library requests and generate available nodes.
             </p>
          </div>
        ) : (
          <div>
             <h3 className="text-xs font-semibold text-slate-400 uppercase mb-3">Available Nodes</h3>
             
             <div className="relative mb-3">
                <Search size={14} className="absolute left-2.5 top-2.5 text-slate-500" />
                <input 
                  type="text" 
                  placeholder="Search nodes..." 
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full bg-slate-800 border border-slate-700 rounded-lg pl-8 pr-3 py-2 text-xs text-white focus:ring-1 focus:ring-indigo-500 outline-none"
                />
             </div>

             {currentPalette.length === 0 ? (
                <div className="text-sm text-slate-500 italic bg-slate-800/50 p-3 rounded border border-slate-800 flex items-start gap-2">
                  <AlertCircle size={16} className="shrink-0 mt-0.5" />
                  <span>No nodes generated. Did the AI fail or is this a new blank graph?</span>
                </div>
             ) : (
               <div className="space-y-2">
                 {filteredPalette.map((def, idx) => (
                   <div
                     key={idx}
                     draggable
                     onDragStart={(e) => handleDragStart(e, 'genericNode', def)}
                     onClick={() => handleAddFunctionNode(def)}
                     className="group flex flex-col bg-slate-800 border border-slate-700 hover:border-indigo-500/50 p-2 rounded-md cursor-grab active:cursor-grabbing transition-all"
                   >
                      <div className="flex items-center justify-between">
                        <span className="text-sm text-slate-200 font-medium">{def.label}</span>
                        <Box size={14} className="text-slate-500 group-hover:text-indigo-400" />
                      </div>
                      <span className="text-[10px] text-slate-500 mt-1 line-clamp-1">{def.description}</span>
                   </div>
                 ))}
               </div>
             )}
          </div>
        )}
      </div>

      <div className="p-4 border-t border-slate-800">
        <div className="text-[10px] text-slate-600">
          Powered by Gemini 1.5 Flash & Local Engine
        </div>
      </div>
    </div>
  );
};

export default Sidebar;