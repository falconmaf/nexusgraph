import { GoogleGenAI, Type } from "@google/genai";
import { NodeDefinition, CustomNodeData } from "../types";
import { Edge, Node } from "reactflow";

const getAi = () => {
  const apiKey = process.env.API_KEY || '';
  return new GoogleGenAI({ apiKey });
};

export const generateNodePalette = async (
  language: string,
  libraries: string
): Promise<NodeDefinition[]> => {
  const ai = getAi();
  
  const prompt = `
    I am building a node-based editor for ${language} using the libraries: ${libraries}.
    Please generate a list of 10-15 essential, atomic node definitions that a user would need to build logic with these tools.
    
    Include standard types (Math, Logic, IO) and library-specific nodes (e.g. read_csv for pandas).
    
    CRITICAL: 
    - If a node requires user configuration (like a file path, a number, a math operation selector, or a SQL query), define it in the 'parameters' list.
    - Ensure 'inputs' and 'outputs' have unique IDs.
    - 'codeTemplate' should be a short snippet.
    
    Return the response in JSON format.
  `;

  const response = await ai.models.generateContent({
    model: "gemini-1.5-flash",
    contents: prompt,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            type: { type: Type.STRING, description: "Unique type identifier" },
            label: { type: Type.STRING },
            category: { type: Type.STRING },
            description: { type: Type.STRING },
            codeTemplate: { type: Type.STRING },
            inputs: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  id: { type: Type.STRING },
                  label: { type: Type.STRING },
                  type: { type: Type.STRING }
                }
              }
            },
            outputs: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  id: { type: Type.STRING },
                  label: { type: Type.STRING },
                  type: { type: Type.STRING }
                }
              }
            },
            parameters: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  name: { type: Type.STRING },
                  label: { type: Type.STRING },
                  type: { type: Type.STRING, enum: ['string', 'number', 'boolean', 'code', 'select'] },
                  defaultValue: { type: Type.STRING },
                  description: { type: Type.STRING },
                  options: { type: Type.ARRAY, items: { type: Type.STRING } }
                }
              }
            }
          }
        }
      }
    }
  });

  let nodes: NodeDefinition[] = [];
  try {
    const text = response.text || "[]";
    // Sanitize potential markdown wrapping
    const jsonStr = text.replace(/```json\n?|\n?```/g, '').trim();
    nodes = JSON.parse(jsonStr) as NodeDefinition[];
  } catch (e) {
    console.error("Failed to parse Gemini response", e);
  }

  // Define a robust Python Script node if applicable, or generic script
  const scriptLabel = language.toLowerCase().includes('python') ? 'Python Script' : 'Custom Script';
  
  const customScriptNode: NodeDefinition = {
    type: 'custom.script',
    label: scriptLabel,
    category: 'Core',
    description: 'Execute custom code in a sandboxed environment. Access inputs via `inputs` dictionary.',
    inputs: [
      { id: 'in-vars', label: 'Inputs (Dict)', type: 'object' },
      { id: 'in-trigger', label: 'Trigger', type: 'signal' }
    ],
    outputs: [
      { id: 'out-result', label: 'Result', type: 'any' },
      { id: 'out-log', label: 'Logs', type: 'string' }
    ],
    parameters: [
      { 
        name: 'code', 
        label: 'Script Code', 
        type: 'code', 
        defaultValue: language.toLowerCase().includes('python') 
          ? "# Access inputs via `inputs['key']`\n# Return value is passed to Result\n\nresult = 'Hello World'\n" 
          : "// Write your code here\nreturn 'Hello World';",
        description: 'The source code to execute.'
      },
      {
        name: 'timeout',
        label: 'Timeout (ms)',
        type: 'number',
        defaultValue: 1000,
        description: 'Execution time limit.'
      }
    ],
    codeTemplate: 'Custom user script execution'
  };

  return [customScriptNode, ...nodes];
};

export const executeGraph = async (
  language: string,
  nodes: Node<CustomNodeData>[],
  edges: Edge[]
): Promise<{ output: string; logs: string[] }> => {
  const ai = getAi();

  // Serialize graph to a readable format for the LLM
  const graphRepresentation = {
    language,
    nodes: nodes.map(n => ({
      id: n.id,
      type: n.data.definition?.type || n.type,
      label: n.data.label,
      // Include configuration for parameter-based nodes
      configuration: n.data.configuration || {},
      // Fallback for legacy value
      value: n.data.value,
      function: n.data.definition?.codeTemplate
    })),
    connections: edges.map(e => ({
      from: e.source,
      fromPort: e.sourceHandle,
      to: e.target,
      toPort: e.targetHandle
    }))
  };

  const prompt = `
    You are a runtime engine simulator. 
    The user has defined a logic graph in ${language}.
    
    Graph Definition JSON:
    ${JSON.stringify(graphRepresentation, null, 2)}
    
    Your task:
    1. Topologically sort and traverse the graph to simulate execution.
    2. If a node has 'configuration', use those values as arguments (e.g. code, file paths, numbers).
    3. For 'custom.script' nodes, simulate the execution of the user-provided code in the 'code' parameter.
    4. Trace the data flow.
    
    Return a JSON object with:
    - "output": The final result of the end-most node(s).
    - "logs": An array of strings describing the step-by-step execution.
    
    Be strictly accurate to the logic defined.
  `;

  const response = await ai.models.generateContent({
    model: "gemini-1.5-flash",
    contents: prompt,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          output: { type: Type.STRING },
          logs: { 
            type: Type.ARRAY, 
            items: { type: Type.STRING } 
          }
        }
      }
    }
  });

  try {
    const text = response.text || "{}";
    const jsonStr = text.replace(/```json\n?|\n?```/g, '').trim();
    return JSON.parse(jsonStr);
  } catch (e) {
    return { output: "Error executing graph", logs: ["Failed to parse execution result from AI simulator."] };
  }
};
