import { Edge, Node } from 'reactflow';
import { CustomNodeData, GraphData, NodeDefinition, NodeType } from '../types';
import { RuntimeShims } from './runtimeShim';
import { executePythonCode } from './pythonRuntime';

interface ExecutionContext {
  [nodeId: string]: {
    outputs: { [portId: string]: any };
  };
}

export const executeLocalGraph = async (
  nodes: Node<CustomNodeData>[],
  edges: Edge[],
  graphs: Record<string, GraphData>
): Promise<{ output: string; logs: string[] }> => {
  const logs: string[] = [];
  const context: ExecutionContext = {};
  
  const log = (msg: string) => logs.push(msg);

  // 1. Build Dependency Graph
  const adjacency: Map<string, string[]> = new Map();
  const inDegree: Map<string, number> = new Map();

  nodes.forEach(node => {
    adjacency.set(node.id, []);
    inDegree.set(node.id, 0);
  });

  edges.forEach(edge => {
    const source = edge.source;
    const target = edge.target;
    if (adjacency.has(source) && adjacency.has(target)) {
      adjacency.get(source)!.push(target);
      inDegree.set(target, (inDegree.get(target) || 0) + 1);
    }
  });

  // 2. Topological Sort (Kahn's Algorithm)
  const queue: string[] = [];
  inDegree.forEach((degree, id) => {
    if (degree === 0) queue.push(id);
  });

  const sortedOrder: string[] = [];
  while (queue.length > 0) {
    const u = queue.shift()!;
    sortedOrder.push(u);

    const neighbors = adjacency.get(u) || [];
    neighbors.forEach(v => {
      inDegree.set(v, (inDegree.get(v) || 0) - 1);
      if (inDegree.get(v) === 0) {
        queue.push(v);
      }
    });
  }

  if (sortedOrder.length !== nodes.length) {
    return { output: "Error: Cycle detected in graph", logs };
  }

  // 3. Execute Nodes in Order
  for (const nodeId of sortedOrder) {
    const node = nodes.find(n => n.id === nodeId);
    if (!node) continue;

    log(`Executing ${node.data.label} (${node.id})...`);

    try {
      // Gather Inputs
      const inputValues: { [key: string]: any } = {};
      
      // Find edges connected to this node's inputs
      const incomingEdges = edges.filter(e => e.target === nodeId);
      
      for (const edge of incomingEdges) {
        const sourceNodeId = edge.source;
        const sourceHandle = edge.sourceHandle; // The output port of the source
        const targetHandle = edge.targetHandle; // The input port of this node

        if (sourceHandle && targetHandle && context[sourceNodeId]) {
          // Map input ID (targetHandle) to the value from the source
          inputValues[targetHandle] = context[sourceNodeId].outputs[sourceHandle];
        }
      }

      // Gather Configuration (Parameters)
      const config = node.data.configuration || {};
      
      // Execute Logic
      let result = {};

      if (node.data.type === NodeType.RUNTIME) {
         // Recursive Execution for Runtime Nodes
         const subGraphId = node.data.subGraphId;
         if (subGraphId && graphs[subGraphId]) {
            log(`  -> Entering Runtime Scope: ${node.data.label}`);
            const subGraph = graphs[subGraphId];
            
            // Execute Subgraph
            const subResult = await executeLocalGraph(subGraph.nodes, subGraph.edges, graphs);
            
            logs.push(...subResult.logs.map(l => `    [${node.data.label}] ${l}`));
            result = { 'out': subResult.output }; // Dummy output
         }
      } else {
         // Standard Node Execution
         result = await executeNodeLogic(node, inputValues, config, log);
      }
      
      context[nodeId] = { outputs: result };
      
      // Log result for debugging
      log(`  -> Result: ${JSON.stringify(result)}`);

    } catch (err: any) {
      log(`Error executing node ${node.id}: ${err.message}`);
      return { output: "Execution Failed", logs };
    }
  }

  // Find the "last" node's output to display as final result
  // Or just return the logs
  const lastNodeId = sortedOrder[sortedOrder.length - 1];
  const finalOutput = context[lastNodeId] ? JSON.stringify(context[lastNodeId].outputs) : "Done";

  return { output: finalOutput, logs };
};

const executeNodeLogic = async (
  node: Node<CustomNodeData>,
  inputs: { [key: string]: any },
  config: { [key: string]: any },
  log: (msg: string) => void
): Promise<{ [portId: string]: any }> => {
  const def = node.data.definition;
  if (!def) return {};

  // Special handling for Custom Script
  if (def.type === 'custom.script') {
    const code = config['code'] || '';
    
    // Inject Runtime Shims into Custom Script as well
    const shimNames = Object.keys(RuntimeShims);
    const shimValues = Object.values(RuntimeShims);

    // Function signature: (inputs, log, ...shims)
    const func = new Function('inputs', 'log', ...shimNames, code);
    const result = func(inputs, log, ...shimValues);
    return { 'out-result': result, 'out-log': 'Executed' };
  }

  // Special handling for Python Script
  if (def.type === 'python.script') {
     const code = config['code'] || '';
     const result = await executePythonCode(code, { ...inputs, ...config });
     return { 'out-result': result };
  }

  // Check if this is a Python Node (by category or type)
  if (def.category === 'builtins' || def.type.startsWith('python.') || def.category.startsWith('numpy') || def.category.startsWith('pandas')) {
     
     // Ensure all defined inputs are present, defaulting to null to avoid NameError
     const pythonInputs = { ...inputs, ...config };
     def.inputs.forEach(input => {
        if (!(input.id in pythonInputs)) {
           pythonInputs[input.id] = null;
        }
     });

     const result = await executePythonCode(def.codeTemplate || '', pythonInputs);
     
     if (def.outputs.length === 1) {
        return { [def.outputs[0].id]: result };
     }
     return result;
  }

  // Standard Registry Execution (JS)
  // We look up the node type in our registry to get the codeTemplate or logic
  // Since we are running locally, we can just switch on type or use the codeTemplate as a function body
  
  // Merge inputs and config for easier access
  const args = { ...inputs, ...config };
  
  // Create a function from the codeTemplate
  // The template assumes keys from inputs/parameters are available as variables
  const paramNames = Object.keys(args);
  const paramValues = Object.values(args);
  
  // Inject Runtime Shims into the function scope
  // This allows code like "return numpy.mean(arr)" to work if 'numpy' is not passed as arg
  const shimNames = Object.keys(RuntimeShims);
  const shimValues = Object.values(RuntimeShims);

  try {
    // We create a function that takes (params..., shims...)
    const func = new Function(...paramNames, ...shimNames, def.codeTemplate || '');
    
    // We call it with (values..., shimValues...)
    const result = func(...paramValues, ...shimValues);
    
    // If the node has multiple outputs, the codeTemplate should return an object
    // If it has one output, it might return a primitive.
    // We need to map the result back to output port IDs.
    
    if (def.outputs.length === 1) {
      return { [def.outputs[0].id]: result };
    } else if (typeof result === 'object') {
      return result;
    }
    return {};
  } catch (e: any) {
    throw new Error(`Logic error: ${e.message}`);
  }
};
