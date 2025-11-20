import React from 'react';
import { Terminal, XCircle, Play, Loader2 } from 'lucide-react';
import { useStore } from '../store';
import clsx from 'clsx';

const ConsolePanel: React.FC = () => {
  const { executionResult, isExecuting, setExecutionResult } = useStore();

  if (!executionResult && !isExecuting) return null;

  return (
    <div className="absolute bottom-6 left-1/2 -translate-x-1/2 w-full max-w-2xl z-40 px-4">
      <div className="bg-slate-950 rounded-xl border border-slate-800 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-2 bg-slate-900 border-b border-slate-800">
          <div className="flex items-center gap-2 text-slate-300">
            <Terminal size={16} />
            <span className="text-xs font-mono font-semibold">EXECUTION CONSOLE</span>
          </div>
          <button 
            onClick={() => setExecutionResult(null)}
            className="text-slate-500 hover:text-slate-300"
          >
            <XCircle size={16} />
          </button>
        </div>

        {/* Content */}
        <div className="p-4 max-h-60 overflow-y-auto font-mono text-sm">
          {isExecuting ? (
             <div className="flex items-center gap-3 text-indigo-400 py-4 justify-center">
                <Loader2 className="animate-spin" size={20} />
                <span>Compiling and simulating graph execution...</span>
             </div>
          ) : (
            <div className="space-y-2">
               <div className="text-emerald-400 pb-2 border-b border-slate-800/50 mb-2">
                 {'>'} Output: {executionResult?.output}
               </div>
               <div className="space-y-1">
                 {executionResult?.logs.map((log, i) => (
                   <div key={i} className="text-slate-500 flex gap-2">
                      <span className="text-slate-700 select-none">{i + 1}.</span>
                      <span>{log}</span>
                   </div>
                 ))}
               </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default ConsolePanel;