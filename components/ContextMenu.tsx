import React, { useState, useMemo, useEffect, useRef } from 'react';
import { Search, Box, Type } from 'lucide-react';
import { NodeDefinition } from '../types';

interface ContextMenuProps {
  x: number;
  y: number;
  onClose: () => void;
  onAddNode: (nodeDef: NodeDefinition, position: { x: number, y: number }) => void;
  palette: NodeDefinition[];
}

const ContextMenu: React.FC<ContextMenuProps> = ({ x, y, onClose, onAddNode, palette }) => {
  const [search, setSearch] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (inputRef.current) {
      inputRef.current.focus();
    }
    
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        onClose();
      }
    };
    
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [onClose]);

  const filteredNodes = useMemo(() => {
    if (!search) return palette.slice(0, 10); // Show top 10 by default
    const lower = search.toLowerCase();
    return palette.filter(n => 
      n.label.toLowerCase().includes(lower) || 
      n.type.toLowerCase().includes(lower) ||
      n.category.toLowerCase().includes(lower)
    ).slice(0, 20);
  }, [palette, search]);

  return (
    <div 
      ref={menuRef}
      className="fixed z-50 bg-slate-900 border border-slate-700 rounded-lg shadow-2xl w-64 flex flex-col overflow-hidden"
      style={{ top: y, left: x }}
    >
      <div className="p-2 border-b border-slate-800">
        <div className="relative">
          <Search size={14} className="absolute left-2 top-2 text-slate-500" />
          <input
            ref={inputRef}
            type="text"
            placeholder="Search nodes..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-slate-800 border border-slate-700 rounded px-2 pl-8 py-1 text-xs text-white focus:ring-1 focus:ring-indigo-500 outline-none"
          />
        </div>
      </div>
      
      <div className="max-h-64 overflow-y-auto">
        {filteredNodes.length === 0 ? (
          <div className="p-3 text-xs text-slate-500 text-center">No nodes found</div>
        ) : (
          filteredNodes.map((node) => (
            <button
              key={node.type}
              onClick={() => onAddNode(node, { x, y })}
              className="w-full text-left px-3 py-2 hover:bg-slate-800 flex items-center gap-2 group transition-colors"
            >
              <div className={`p-1 rounded ${node.category === 'Input' || node.category === 'Output' ? 'bg-emerald-500/20 text-emerald-400' : 'bg-indigo-500/20 text-indigo-400'}`}>
                <Box size={14} />
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-xs font-medium text-slate-200 truncate">{node.label}</div>
                <div className="text-[10px] text-slate-500 truncate">{node.category}</div>
              </div>
            </button>
          ))
        )}
      </div>
    </div>
  );
};

export default ContextMenu;
