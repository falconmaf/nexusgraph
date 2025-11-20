import React, { memo } from 'react';
import { Handle, Position, NodeProps } from 'reactflow';
import { Box, Cpu, Code2, Terminal } from 'lucide-react';
import { CustomNodeData, NodeType } from '../types';
import clsx from 'clsx';

const GenericNode = ({ data, id, selected }: NodeProps<CustomNodeData>) => {
  const isRuntime = data.type === NodeType.RUNTIME;
  const isScript = data.definition?.type === 'custom.script';
  
  // Count how many parameters are set
  const configCount = data.definition?.parameters 
    ? Object.keys(data.configuration || {}).length 
    : 0;

  return (
    <div
      className={clsx(
        "min-w-[180px] rounded-lg shadow-lg transition-all duration-200 border group",
        selected ? "ring-2 ring-blue-500 border-transparent" : "border-slate-700",
        isRuntime 
          ? "bg-slate-800/90 backdrop-blur-sm" 
          : "bg-slate-900/90 backdrop-blur-sm"
      )}
    >
      {/* Header */}
      <div className={clsx(
        "px-3 py-2 border-b rounded-t-lg flex items-center gap-2",
        isRuntime 
          ? "bg-indigo-950/50 border-indigo-900/50" 
          : isScript 
            ? "bg-emerald-950/50 border-emerald-900/50"
            : "bg-slate-800/50 border-slate-700/50"
      )}>
        {isRuntime ? (
          <Cpu size={14} className="text-indigo-400" />
        ) : isScript ? (
          <Terminal size={14} className="text-emerald-400" />
        ) : (
          <Code2 size={14} className="text-slate-400" />
        )}
        <span className="text-xs font-semibold text-slate-200 uppercase tracking-wide truncate max-w-[150px]">
          {data.label}
        </span>
      </div>

      {/* Body */}
      <div className="p-3 space-y-2">
        {isRuntime && (
          <div className="text-xs text-slate-400">
            <div className="flex items-center gap-1 mb-1">
              <span className="font-medium text-indigo-300">{data.runtimeLanguage}</span>
            </div>
            <div className="text-[10px] leading-tight text-slate-500 line-clamp-2">
              {data.description}
            </div>
          </div>
        )}

        {!isRuntime && data.definition && (
           <div className="space-y-3">
              {/* Inputs Section */}
              {data.definition.inputs.length > 0 && (
                <div className="relative space-y-2">
                  {data.definition.inputs.map((input, idx) => (
                    <div key={input.id} className="relative flex items-center h-5">
                      <Handle
                        type="target"
                        position={Position.Left}
                        id={input.id}
                        className="!w-2 !h-2 !bg-emerald-500 !border-slate-900 left-[-18px] transition-transform hover:scale-125"
                      />
                      <span className="text-[10px] text-slate-400 ml-1">{input.label}</span>
                    </div>
                  ))}
                </div>
              )}
              
              {/* Simple Value Display (Legacy) */}
              {data.value !== undefined && !data.definition.parameters && (
                 <div className="bg-slate-950 rounded px-2 py-1 text-xs text-cyan-300 font-mono border border-slate-800 truncate">
                    {String(data.value)}
                 </div>
              )}
              
              {/* Script Preview */}
              {isScript && data.configuration?.code && (
                 <div className="bg-slate-950 rounded px-2 py-1 text-[9px] text-emerald-500 font-mono border border-slate-800/50 truncate opacity-70">
                    {data.configuration.code.substring(0, 25)}...
                 </div>
              )}

              {/* Outputs Section */}
              {data.definition.outputs.length > 0 && (
                <div className="relative space-y-2 text-right">
                   {data.definition.outputs.map((output, idx) => (
                    <div key={output.id} className="relative flex items-center justify-end h-5">
                      <span className="text-[10px] text-slate-400 mr-1">{output.label}</span>
                      <Handle
                        type="source"
                        position={Position.Right}
                        id={output.id}
                        className="!w-2 !h-2 !bg-blue-500 !border-slate-900 right-[-18px] transition-transform hover:scale-125"
                      />
                    </div>
                  ))}
                </div>
              )}
           </div>
        )}

        {/* Footer Status */}
        <div className="pt-2 mt-1 border-t border-slate-800/50 flex justify-between items-center">
            {isRuntime ? (
                 <span className="text-[9px] text-indigo-400 font-medium">Runtime Container</span>
            ) : (
                <span className="text-[9px] text-slate-600">
                    {configCount > 0 ? `${configCount} configs set` : 'No configs'}
                </span>
            )}
            {selected && (
                <span className="text-[9px] bg-blue-500/20 text-blue-300 px-1.5 py-0.5 rounded">Selected</span>
            )}
        </div>
      </div>
    </div>
  );
};

export default memo(GenericNode);
