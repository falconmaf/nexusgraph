import { NodeDefinition, PortDefinition } from '../types';

// Declare global Pyodide types
declare global {
  interface Window {
    loadPyodide: any;
  }
}

let pyodideInstance: any = null;

export const initializePyodide = async () => {
  if (pyodideInstance) return pyodideInstance;

  if (!window.loadPyodide) {
    throw new Error("Pyodide script not loaded");
  }

  console.log("Initializing Pyodide...");
  pyodideInstance = await window.loadPyodide();
  
  // Load Micropip for package installation
  await pyodideInstance.loadPackage("micropip");
  
  console.log("Pyodide Ready");
  return pyodideInstance;
};

export const installPythonLibrary = async (libName: string) => {
  const pyodide = await initializePyodide();
  console.log(`Installing ${libName}...`);
  
  try {
    // Try standard loadPackage first (cached/optimized)
    await pyodide.loadPackage(libName);
  } catch (e) {
    console.log(`loadPackage failed for ${libName}, trying micropip...`);
    try {
      const micropip = pyodide.pyimport("micropip");
      await micropip.install(libName);
    } catch (err: any) {
       throw new Error(`Failed to install ${libName}: ${err.message}`);
    }
  }
  console.log(`Installed ${libName}`);
};

export const inspectPythonLibrary = async (libName: string): Promise<NodeDefinition[]> => {
  const pyodide = await initializePyodide();
  
  // Ensure library is imported
  await pyodide.runPythonAsync(`import ${libName}`);

  // Python script to reflect on the library and return JSON
  // We look for functions and simple classes
  const reflectionCode = `
import ${libName}
import inspect
import json

nodes = []

def get_type_name(t):
    return t.__name__ if hasattr(t, '__name__') else "any"

def inspect_module(module, namespace):
    for name, obj in inspect.getmembers(module):
        if name.startswith("_"): continue
        
        full_name = f"{namespace}.{name}"
        
        if inspect.isfunction(obj) or inspect.isbuiltin(obj) or inspect.isclass(obj):
            # Parse arguments
            try:
                sig = inspect.signature(obj)
                inputs = []
                for param_name, param in sig.parameters.items():
                    if param_name == "self": continue
                    inputs.append({
                        "id": param_name, 
                        "label": param_name, 
                        "type": "any" # Simplified type mapping
                    })
            except ValueError:
                # Builtins might not have signature
                inputs = [{"id": "args", "label": "Args", "type": "any"}]

            # Determine type of node
            node_type = "function"
            if inspect.isclass(obj):
                node_type = "class_constructor"

            nodes.append({
                "type": full_name,
                "label": name,
                "category": namespace,
                "description": (obj.__doc__ or "No description"),
                "inputs": inputs,
                "outputs": [{"id": "out", "label": "Result", "type": "any"}],
                "codeTemplate": f"return {full_name}({', '.join([i['id'] for i in inputs])})"
            })
        
        # Recurse into submodules (limited depth to avoid infinite loops)
        # This is a simplified check. In production, we'd need depth control.
        # elif inspect.ismodule(obj) and obj.__name__.startswith(namespace):
        #     inspect_module(obj, full_name)

inspect_module(${libName}, "${libName}")
json.dumps(nodes)
`;

  const jsonResult = await pyodide.runPythonAsync(reflectionCode);
  return JSON.parse(jsonResult);
};

export const executePythonCode = async (code: string, inputs: any) => {
  const pyodide = await initializePyodide();
  
  // Convert JS inputs to Python dictionary
  const globals = pyodide.toPy(inputs);
  
  // Wrap code to return result
  // We assume the user code might be an expression or a block ending in return
  // But for "Function Nodes", the codeTemplate is usually "return func(...)"
  // So we wrap it in a function
  
  const wrappedCode = `
def __execution_wrapper__(inputs):
    import js
    # Mock input() to use browser prompt
    def input(prompt=""):
        p = prompt if prompt is not None else ""
        print(f"[Input Prompt]: {p}")
        val = js.prompt(p)
        return str(val) if val is not None else ""

    ${Object.keys(inputs).map(k => `${k} = inputs.get("${k}")`).join('\n    ')}
    ${code}

__result__ = __execution_wrapper__(inputs)
__result__
`;

  // We need to pass 'inputs' to the python scope
  pyodide.globals.set("inputs", globals);
  
  try {
    const result = await pyodide.runPythonAsync(wrappedCode);
    // Convert result back to JS
    return result && result.toJs ? result.toJs() : result;
  } catch (e: any) {
    throw new Error(`Python Error: ${e.message}`);
  }
};
