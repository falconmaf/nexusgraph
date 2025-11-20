import { NodeDefinition } from '../types';
import { inspectObject } from './libraryInspector';
import { RuntimeShims } from './runtimeShim';
import { inspectPythonLibrary, installPythonLibrary } from './pythonRuntime';


const getStandardNodes = (language: string): NodeDefinition[] => {
  const commonNodes: NodeDefinition[] = [
    {
      type: 'io.number',
      label: 'Number Input',
      category: 'Input',
      description: 'Outputs a configurable number.',
      inputs: [],
      outputs: [{ id: 'out', label: 'Value', type: 'number' }],
      parameters: [
        { name: 'value', label: 'Value', type: 'number', defaultValue: 0 }
      ],
      codeTemplate: 'return value;' // Universal enough
    },
    {
      type: 'io.text',
      label: 'Text Input',
      category: 'Input',
      description: 'Outputs a configurable string.',
      inputs: [],
      outputs: [{ id: 'out', label: 'Value', type: 'string' }],
      parameters: [
        { name: 'value', label: 'Value', type: 'string', defaultValue: '' }
      ],
      codeTemplate: 'return value;' // Universal enough
    }
  ];

  if (language === 'Python') {
    return [
      ...commonNodes,
      {
        type: 'io.print',
        label: 'Print',
        category: 'Output',
        description: 'Python print()',
        inputs: [{ id: 'val', label: 'Value', type: 'any' }],
        outputs: [{ id: 'out', label: 'Passed Value', type: 'any' }],
        codeTemplate: 'print(val)\nreturn val'
      },
      {
        type: 'logic.if',
        label: 'If / Else',
        category: 'Logic',
        description: 'Python Ternary',
        inputs: [
          { id: 'condition', label: 'Condition', type: 'boolean' },
          { id: 'trueVal', label: 'True Value', type: 'any' },
          { id: 'falseVal', label: 'False Value', type: 'any' }
        ],
        outputs: [{ id: 'result', label: 'Result', type: 'any' }],
        codeTemplate: 'return trueVal if condition else falseVal'
      },
      {
        type: 'python.script',
        label: 'Python Script',
        category: 'Core',
        description: 'Execute custom Python code.',
        inputs: [
          { id: 'in-vars', label: 'Inputs (Dict)', type: 'object' }
        ],
        outputs: [
          { id: 'out-result', label: 'Result', type: 'any' }
        ],
        parameters: [
          { 
            name: 'code', 
            label: 'Code', 
            type: 'code', 
            defaultValue: 'return inputs.get("in-vars")',
            description: 'Python Code. Access inputs via `inputs` dict.'
          }
        ],
        codeTemplate: 'custom'
      }
    ];
  }

  // Default to JS
  return [
    ...commonNodes,
    {
      type: 'io.print',
      label: 'Print / Log',
      category: 'Output',
      description: 'Logs the input value to the console.',
      inputs: [{ id: 'val', label: 'Value', type: 'any' }],
      outputs: [{ id: 'out', label: 'Passed Value', type: 'any' }],
      codeTemplate: 'console.log(val); return val;'
    },
    {
      type: 'logic.if',
      label: 'If / Else',
      category: 'Logic',
      description: 'Outputs TrueVal if Condition is true, else FalseVal.',
      inputs: [
        { id: 'condition', label: 'Condition', type: 'boolean' },
        { id: 'trueVal', label: 'True Value', type: 'any' },
        { id: 'falseVal', label: 'False Value', type: 'any' }
      ],
      outputs: [{ id: 'result', label: 'Result', type: 'any' }],
      codeTemplate: 'return condition ? trueVal : falseVal;'
    },
    {
      type: 'custom.script',
      label: 'Custom Script',
      category: 'Core',
      description: 'Execute custom JavaScript code.',
      inputs: [
        { id: 'in-vars', label: 'Inputs (Dict)', type: 'object' }
      ],
      outputs: [
        { id: 'out-result', label: 'Result', type: 'any' }
      ],
      parameters: [
        { 
          name: 'code', 
          label: 'Code', 
          type: 'code', 
          defaultValue: 'return inputs["in-vars"];',
          description: 'JS Code. Access inputs via `inputs` object.'
        }
      ],
      codeTemplate: 'custom'
    }
  ];
};

export const getNodesForRuntime = async (language: string, libraries: string): Promise<NodeDefinition[]> => {
  const requestedLibs = libraries ? libraries.split(',').map(s => s.trim().toLowerCase()) : [];
  let nodes: NodeDefinition[] = [...getStandardNodes(language)];


  // 0. Language Core / Built-ins
  if (language === 'Python') {
     try {
        // Inspect Python Builtins (str, int, print, len, etc.)
        // We treat 'builtins' as a library to inspect
        const builtinNodes = await inspectPythonLibrary('builtins');
        nodes = [...nodes, ...builtinNodes];
     } catch (e) {
        console.warn("Failed to inspect Python builtins", e);
     }
  } else if (language === 'JavaScript') {
     // Inspect JS Global Objects
     nodes = [...nodes, ...inspectObject('Math', Math)];
     nodes = [...nodes, ...inspectObject('JSON', JSON)];
     nodes = [...nodes, ...inspectObject('Date', Date)];
     // We could add more globals here
  }

  // 2. Dynamic Python Library Inspection
  if (language === 'Python') {
     for (const lib of requestedLibs) {
        if (!lib) continue;
        
        // Skip if already handled by builtins logic (though builtins is usually implicit)
        if (lib === 'builtins') continue;

        try {
           await installPythonLibrary(lib);
           const pyNodes = await inspectPythonLibrary(lib);
           nodes = [...nodes, ...pyNodes];
        } catch (e) {
           console.warn(`Failed to load/inspect Python library ${lib}`, e);
           // Fallback to Shim if it exists (for backward compatibility or specific mocks)
           if (RuntimeShims[lib]) {
              nodes = [...nodes, ...inspectObject(lib, RuntimeShims[lib])];
           }
        }
     }
  } else {
      // Legacy JS/Shim handling
      if (requestedLibs.includes('math')) {
        nodes = [...nodes, ...inspectObject('Math', Math)];
      }
      if (requestedLibs.includes('json')) {
        nodes = [...nodes, ...inspectObject('JSON', JSON)];
      }
      
      // Check shims for other languages
      for (const lib of requestedLibs) {
         if (RuntimeShims[lib]) {
            nodes = [...nodes, ...inspectObject(lib, RuntimeShims[lib])];
         }
      }
  }

  return nodes;
};

// Legacy wrapper for backward compatibility if needed, or just remove
export const getNodesForLibrary = (libraries: string) => getNodesForRuntime('JavaScript', libraries);
