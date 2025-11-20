import React from 'react';
import { useStore } from '../store';
import { NodeType } from '../types';
import { Settings2, AlertCircle, Code, BookOpen } from 'lucide-react';

const PropertyEditor: React.FC = () => {
  const { currentScopeId, graphs, updateNodeData } = useStore();
  
  const currentGraph = graphs[currentScopeId] || { nodes: [], edges: [] };
  
  // Find the selected node
  const selectedNode = currentGraph.nodes.find((n) => n.selected);

  const handleConfigChange = (key: string, value: any) => {
    if (!selectedNode) return;
    
    const newConfig = {
      ...(selectedNode.data.configuration || {}),
      [key]: value
    };
    
    updateNodeData(selectedNode.id, { configuration: newConfig });
  };

  const handleMetaChange = (key: string, value: string) => {
    if (!selectedNode) return;
    updateNodeData(selectedNode.id, { [key]: value });
  };

  if (!selectedNode) {
    return (
      <div className="w-80 bg-slate-900 border-l border-slate-800 p-6 flex flex-col items-center justify-center text-center text-slate-500 shrink-0">
        <div className="w-12 h-12 rounded-full bg-slate-800 flex items-center justify-center mb-4">
           <Settings2 size={24} className="opacity-50" />
        </div>
        <h3 className="text-sm font-medium text-slate-400 mb-1">No Node Selected</h3>
        <p className="text-xs leading-relaxed">
          Select a node in the graph to view and edit its properties.
        </p>
      </div>
    );
  }

  const { data } = selectedNode;
  const isRuntime = data.type === NodeType.RUNTIME;

  return (
    <div className="w-80 bg-slate-900 border-l border-slate-800 flex flex-col h-full shrink-0">
      <div className="p-4 border-b border-slate-800 bg-slate-900">
        <div className="flex items-center gap-2 text-white font-medium">
          <Settings2 size={16} className="text-indigo-400" />
          <span>Property Editor</span>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-6">
        {/* Basic Info */}
        <div className="space-y-3">
          <h4 className="text-xs font-semibold text-slate-500 uppercase tracking-wider">General</h4>
          <div>
            <label className="block text-[10px] text-slate-400 uppercase font-medium mb-1">Label</label>
            <input 
              type="text"
              value={data.label}
              onChange={(e) => handleMetaChange('label', e.target.value)}
              className="w-full bg-slate-950 border border-slate-700 rounded px-2 py-1.5 text-sm text-slate-200 focus:border-indigo-500 outline-none transition-colors"
            />
          </div>
          {isRuntime && (
            <div>
              <label className="block text-[10px] text-slate-400 uppercase font-medium mb-1">Description</label>
              <textarea 
                value={data.description || ''}
                onChange={(e) => handleMetaChange('description', e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 rounded px-2 py-1.5 text-xs text-slate-300 focus:border-indigo-500 outline-none transition-colors resize-none h-20"
              />
            </div>
          )}
        </div>

        {/* Documentation / Description */}
        {!isRuntime && data.definition?.description && (
           <div className="space-y-2 pt-4 border-t border-slate-800">
              <h4 className="text-xs font-semibold text-slate-500 uppercase tracking-wider flex items-center gap-2">
                 <BookOpen size={12} />
                 Documentation
              </h4>
              <div className="bg-slate-800/30 p-3 rounded border border-slate-800/50">
                 <p className="text-xs text-slate-300 whitespace-pre-wrap leading-relaxed font-mono">
                    {data.definition.description}
                 </p>
              </div>
           </div>
        )}

        {/* Dynamic Parameters */}
        {!isRuntime && data.definition?.parameters && data.definition.parameters.length > 0 && (
          <div className="space-y-5 pt-4 border-t border-slate-800">
            <h4 className="text-xs font-semibold text-slate-500 uppercase tracking-wider flex items-center gap-2">
               Configuration
               {data.definition.type === 'custom.script' && <Code size={10} />}
            </h4>
            
            {data.definition.parameters.map((param) => {
              const currentValue = data.configuration?.[param.name] ?? param.defaultValue ?? '';
              
              return (
                <div key={param.name} className="space-y-1">
                  <label className="flex items-center justify-between text-[10px] text-slate-400 uppercase font-medium">
                    {param.label}
                    {param.type === 'code' && <span className="text-[9px] bg-emerald-950/50 text-emerald-400 px-1.5 py-0.5 rounded border border-emerald-900/50">SCRIPT</span>}
                  </label>
                  
                  {param.description && (
                    <p className="text-[10px] text-slate-600 mb-1.5">{param.description}</p>
                  )}

                  {param.type === 'select' && param.options ? (
                    <select
                      value={currentValue}
                      onChange={(e) => handleConfigChange(param.name, e.target.value)}
                      className="w-full bg-slate-950 border border-slate-700 rounded px-2 py-1.5 text-sm text-slate-200 focus:border-indigo-500 outline-none"
                    >
                       {param.options.map(opt => <option key={opt} value={opt}>{opt}</option>)}
                    </select>
                  ) : param.type === 'code' ? (
                    <div className="relative">
                        <textarea
                          value={currentValue}
                          onChange={(e) => handleConfigChange(param.name, e.target.value)}
                          className="w-full bg-slate-950 border border-slate-700 rounded px-2 py-2 text-xs font-mono text-emerald-300 focus:border-indigo-500 outline-none resize-none min-h-[200px] leading-relaxed"
                          spellCheck={false}
                          placeholder="# Enter your Python code here..."
                        />
                    </div>
                  ) : param.type === 'boolean' ? (
                    <div className="flex items-center gap-2 mt-1">
                      <input 
                        type="checkbox"
                        checked={Boolean(currentValue)}
                        onChange={(e) => handleConfigChange(param.name, e.target.checked)}
                        className="w-4 h-4 rounded border-slate-700 bg-slate-950 text-indigo-600 focus:ring-indigo-500 focus:ring-offset-slate-900"
                      />
                      <span className="text-xs text-slate-300">{currentValue ? 'Enabled' : 'Disabled'}</span>
                    </div>
                  ) : (
                    <input
                      type={param.type === 'number' ? 'number' : 'text'}
                      value={currentValue}
                      onChange={(e) => handleConfigChange(param.name, param.type === 'number' ? parseFloat(e.target.value) : e.target.value)}
                      className="w-full bg-slate-950 border border-slate-700 rounded px-2 py-1.5 text-sm text-slate-200 focus:border-indigo-500 outline-none"
                    />
                  )}
                </div>
              );
            })}
          </div>
        )}
        
        {/* Fallback for Simple Value (Legacy) */}
        {!isRuntime && (!data.definition?.parameters || data.definition.parameters.length === 0) && (
          <div className="space-y-3 pt-4 border-t border-slate-800">
             <h4 className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Simple Value</h4>
             <div className="bg-slate-800/50 p-3 rounded border border-slate-800 flex items-start gap-2">
                <AlertCircle size={14} className="shrink-0 mt-0.5 text-blue-400" />
                <p className="text-xs text-slate-400">
                  This node has no specific parameters. You can set a generic value below.
                </p>
             </div>
             <input 
               type="text"
               placeholder="Value..."
               value={String(data.value ?? '')}
               onChange={(e) => updateNodeData(selectedNode.id, { value: e.target.value })}
               className="w-full bg-slate-950 border border-slate-700 rounded px-2 py-1.5 text-sm text-slate-200 focus:border-indigo-500 outline-none"
             />
          </div>
        )}
        
        {isRuntime && (
           <div className="pt-4 border-t border-slate-800 text-xs text-slate-500">
              <p>Runtime ID: <span className="font-mono text-slate-400">{selectedNode.id}</span></p>
              <p className="mt-1">Language: <span className="text-indigo-400">{data.runtimeLanguage}</span></p>
           </div>
        )}
      </div>
    </div>
  );
};

export default PropertyEditor;
