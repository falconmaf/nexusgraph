import React, { useState, useMemo } from 'react';
import { X, Cpu, Loader2, Database, Check, Search, ChevronDown } from 'lucide-react';
import { generateNodePalette } from '../services/geminiService';
import { getNodesForRuntime } from '../services/nodeRegistry';
import { AVAILABLE_RUNTIMES, RuntimeOption } from '../services/availableRuntimes';
import { useStore } from '../store';
import { NodeDefinition, NodeType } from '../types';
import { nanoid } from 'nanoid';

interface Props {
  isOpen: boolean;
  onClose: () => void;
}

const CreateRuntimeModal: React.FC<Props> = ({ isOpen, onClose }) => {
  const [language, setLanguage] = useState('Python');
  const [selectedRuntimes, setSelectedRuntimes] = useState<string[]>([]);
  const [librarySearch, setLibrarySearch] = useState('');
  const [desc, setDesc] = useState('');
  const [useAI, setUseAI] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const { addNode, setPalette } = useStore();

  // Extract unique languages from available runtimes
  const availableLanguages = useMemo(() => {
    const langs = new Set(AVAILABLE_RUNTIMES.map(r => r.category));
    return Array.from(langs);
  }, []);

  // Filter libraries based on selected language and search query
  const filteredLibraries = useMemo(() => {
    return AVAILABLE_RUNTIMES.filter(r => 
      r.category === language && 
      (r.label.toLowerCase().includes(librarySearch.toLowerCase()) || 
       r.description.toLowerCase().includes(librarySearch.toLowerCase()))
    );
  }, [language, librarySearch]);

  if (!isOpen) return null;

  const toggleRuntime = (id: string) => {
    setSelectedRuntimes(prev => 
      prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);

    try {
      let palette: NodeDefinition[];
      
      // Construct library string for AI or Registry
      // For Registry, we map IDs back to shim keys or labels
      // Handle both predefined and custom libraries
      const selectedOptions = AVAILABLE_RUNTIMES.filter(r => selectedRuntimes.includes(r.id));
      const customOptions = selectedRuntimes.filter(id => !AVAILABLE_RUNTIMES.find(r => r.id === id));
      
      const libString = [
         ...selectedOptions.map(r => r.shimKey),
         ...customOptions
      ].join(', ');
      
      const displayLibs = [
         ...selectedOptions.map(r => r.label),
         ...customOptions
      ].join(', ');

      if (useAI) {
         // 1. Generate palette via Gemini
         palette = await generateNodePalette(language, displayLibs);
      } else {
         // 1. Use Local Registry (Async now)
         palette = await getNodesForRuntime(language, libString);
      }
      
      // 2. Create the Runtime Node
      const nodeId = nanoid();
      const newNode = {
        id: nodeId,
        type: 'genericNode',
        position: { x: Math.random() * 400, y: Math.random() * 400 },
        data: {
          label: `${language} Runtime`,
          type: NodeType.RUNTIME,
          runtimeLanguage: language,
          runtimeLibraries: displayLibs,
          description: desc || `Runtime for ${language} with ${displayLibs}`,
          subGraphId: nodeId
        }
      };

      // 3. Update store
      addNode(newNode);
      setPalette(nodeId, palette);
      onClose();
    } catch (error: any) {
      console.error("Error creating runtime", error);
      alert(`Failed to generate runtime definition. Error: ${error.message || error}`);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
      <div className="bg-slate-900 border border-slate-700 rounded-xl w-full max-w-md shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        <div className="flex items-center justify-between p-4 border-b border-slate-800 bg-slate-950 shrink-0">
          <div className="flex items-center gap-2">
            <Cpu className="text-indigo-400" size={20} />
            <h2 className="text-lg font-semibold text-white">New Generic Runtime</h2>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-white transition-colors">
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 overflow-y-auto flex-1">
          <div>
            <label className="block text-xs font-medium text-slate-400 mb-1">Language / Runtime</label>
            <div className="relative">
              <select
                value={language}
                onChange={(e) => {
                  setLanguage(e.target.value);
                  setSelectedRuntimes([]); // Clear selection when language changes
                }}
                className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white focus:ring-2 focus:ring-indigo-500 outline-none appearance-none cursor-pointer"
              >
                {availableLanguages.map(lang => (
                  <option key={lang} value={lang}>{lang}</option>
                ))}
              </select>
              <ChevronDown size={16} className="absolute right-3 top-2.5 text-slate-400 pointer-events-none" />
            </div>
          </div>
          
          <div className="flex items-center gap-2 py-2">
             <button
               type="button"
               onClick={() => setUseAI(false)}
               className={`flex-1 py-2 px-3 rounded-lg border text-xs font-medium transition-all flex items-center justify-center gap-2 ${!useAI ? 'bg-emerald-600/20 border-emerald-500 text-emerald-400' : 'bg-slate-800 border-slate-700 text-slate-400'}`}
             >
                <Database size={14} />
                Standard Library
             </button>
             <button
               type="button"
               onClick={() => setUseAI(true)}
               className={`flex-1 py-2 px-3 rounded-lg border text-xs font-medium transition-all flex items-center justify-center gap-2 ${useAI ? 'bg-indigo-600/20 border-indigo-500 text-indigo-400' : 'bg-slate-800 border-slate-700 text-slate-400'}`}
             >
                <Cpu size={14} />
                AI Generated
             </button>
          </div>

          {!useAI && (
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-2">Available Libraries (Multi-Select)</label>
              
              {/* Search Bar */}
              <div className="relative mb-2">
                <Search size={14} className="absolute left-2.5 top-2.5 text-slate-500" />
                <input 
                  type="text" 
                  placeholder={`Search ${language} libraries...`}
                  value={librarySearch}
                  onChange={(e) => setLibrarySearch(e.target.value)}
                  className="w-full bg-slate-800 border border-slate-700 rounded-lg pl-8 pr-3 py-2 text-xs text-white focus:ring-1 focus:ring-indigo-500 outline-none"
                />
              </div>

              <div className="space-y-2 max-h-40 overflow-y-auto pr-1">
                {filteredLibraries.length === 0 && librarySearch ? (
                  <div 
                    onClick={() => {
                       // Add custom library
                       // We use the search term as ID and Label
                       if (!selectedRuntimes.includes(librarySearch)) {
                          setSelectedRuntimes(prev => [...prev, librarySearch]);
                       }
                    }}
                    className="flex items-center gap-2 p-2 rounded-lg border border-dashed border-indigo-500/50 bg-indigo-500/10 cursor-pointer hover:bg-indigo-500/20 text-indigo-300"
                  >
                    <Check size={14} />
                    <span className="text-xs">Add custom library: <strong>{librarySearch}</strong></span>
                  </div>
                ) : filteredLibraries.length === 0 ? (
                  <div className="text-xs text-slate-500 italic p-2 text-center border border-dashed border-slate-800 rounded">
                    No libraries found for {language}
                  </div>
                ) : (
                  filteredLibraries.map((runtime) => (
                    <div 
                      key={runtime.id}
                      onClick={() => toggleRuntime(runtime.id)}
                      className={`flex items-start gap-3 p-2 rounded-lg border cursor-pointer transition-all ${
                        selectedRuntimes.includes(runtime.id) 
                          ? 'bg-indigo-600/20 border-indigo-500/50' 
                          : 'bg-slate-800/50 border-slate-700 hover:border-slate-600'
                      }`}
                    >
                      <div className={`w-4 h-4 mt-0.5 rounded border flex items-center justify-center ${
                        selectedRuntimes.includes(runtime.id) ? 'bg-indigo-500 border-indigo-500' : 'border-slate-600'
                      }`}>
                        {selectedRuntimes.includes(runtime.id) && <Check size={10} className="text-white" />}
                      </div>
                      <div>
                        <div className="text-sm font-medium text-slate-200">{runtime.label}</div>
                        <div className="text-[10px] text-slate-500">{runtime.description}</div>
                      </div>
                    </div>
                  ))
                )}
                
                {/* Show selected custom libraries that are NOT in the filtered list (if any) */}
                {selectedRuntimes.filter(id => !AVAILABLE_RUNTIMES.find(r => r.id === id)).map(customLib => (
                   <div 
                      key={customLib}
                      onClick={() => toggleRuntime(customLib)}
                      className="flex items-start gap-3 p-2 rounded-lg border cursor-pointer transition-all bg-indigo-600/20 border-indigo-500/50"
                    >
                      <div className="w-4 h-4 mt-0.5 rounded border flex items-center justify-center bg-indigo-500 border-indigo-500">
                        <Check size={10} className="text-white" />
                      </div>
                      <div>
                        <div className="text-sm font-medium text-slate-200">{customLib} (Custom)</div>
                      </div>
                    </div>
                ))}
              </div>
            </div>
          )}

          {useAI && (
             <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">Libraries (Comma Separated)</label>
                <input
                  type="text"
                  placeholder="e.g. Pandas, Scikit-learn"
                  className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white focus:ring-2 focus:ring-indigo-500 outline-none"
                />
             </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-400 mb-1">Description (Optional)</label>
            <textarea
              value={desc}
              onChange={(e) => setDesc(e.target.value)}
              placeholder="What is this runtime for?"
              className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white focus:ring-2 focus:ring-indigo-500 outline-none h-20 resize-none"
            />
          </div>

          <button
            type="submit"
            disabled={isLoading}
            className="w-full bg-indigo-600 hover:bg-indigo-500 text-white font-medium py-2 rounded-lg flex items-center justify-center gap-2 transition-all disabled:opacity-50 disabled:cursor-not-allowed mt-4"
          >
            {isLoading ? (
              <>
                <Loader2 className="animate-spin" size={18} />
                <span>Generating Palette...</span>
              </>
            ) : (
              <span>Create Runtime</span>
            )}
          </button>
        </form>
      </div>
    </div>
  );
};

export default CreateRuntimeModal;