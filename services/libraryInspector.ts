import { NodeDefinition, PortDefinition } from '../types';

/**
 * Inspects a JavaScript object and generates NodeDefinitions for its methods.
 * This allows for "Automatic Discovery" of functionalities.
 */
export const inspectObject = (namespace: string, obj: any, maxDepth: number = 2, currentDepth: number = 0): NodeDefinition[] => {
  const nodes: NodeDefinition[] = [];
  
  if (!obj || currentDepth > maxDepth) return [];

  // Get all properties
  const props = Object.getOwnPropertyNames(obj);

  for (const prop of props) {
    // Skip internal properties
    if (prop.startsWith('_')) continue;

    try {
      const value = obj[prop];
      const type = typeof value;

      if (type === 'function') {
        // It's a method -> Create a FUNCTION node
        nodes.push(createFunctionNode(namespace, prop, value));
      } else if (type === 'object' && value !== null) {
        // It's a nested module -> Recurse
        // e.g. numpy.random -> namespace="numpy.random"
        const subNodes = inspectObject(`${namespace}.${prop}`, value, maxDepth, currentDepth + 1);
        nodes.push(...subNodes);
      }
    } catch (e) {
      // Accessing some props might throw errors
      continue;
    }
  }

  return nodes;
};

const createFunctionNode = (namespace: string, methodName: string, func: Function): NodeDefinition => {
  const funcStr = func.toString();
  
  // Attempt to parse arguments from toString
  // Standard JS: "function (a, b) { ... }" or "(a, b) => ..."
  // This is a heuristic.
  const argsMatch = funcStr.match(/\(([^)]*)\)/);
  const argNames = argsMatch ? argsMatch[1].split(',').map(s => s.trim()).filter(s => s) : [];
  
  // If we can't find args (e.g. native code "function sin() { [native code] }"), 
  // we might need a manual map or just generic "args" input.
  // For Math.sin, it has length 1.
  
  const inputs: PortDefinition[] = [];
  
  if (argNames.length > 0 && !funcStr.includes('[native code]')) {
    argNames.forEach(arg => {
      inputs.push({ id: arg, label: arg, type: 'any' });
    });
  } else {
    // Fallback for native functions using .length
    for (let i = 0; i < func.length; i++) {
      inputs.push({ id: `arg${i}`, label: `Arg ${i+1}`, type: 'any' });
    }
  }

  return {
    type: `${namespace}.${methodName}`,
    label: `${methodName}`,
    category: namespace, // e.g. "numpy.random"
    description: `Executes ${namespace}.${methodName}`,
    inputs: inputs,
    outputs: [{ id: 'result', label: 'Result', type: 'any' }],
    codeTemplate: `return ${namespace}.${methodName}(${inputs.map(i => i.id).join(', ')});`
  };
};
