// This service provides browser-compatible shims for requested libraries
// allowing the "Local Executor" to run logic that mimics Python/Native libraries.

export const RuntimeShims: Record<string, any> = {
  // --- JavaScript Standards ---
  'Math': Math,
  'JSON': JSON,
  'Date': Date,
  'console': console,

  // --- Mock NumPy (Array Operations) ---
  'numpy': {
    array: (data: any) => {
      if (typeof data === 'string') return data.split(',').map(Number);
      if (Array.isArray(data)) return data;
      return [data];
    },
    mean: (arr: number[]) => {
      if (!Array.isArray(arr) || arr.length === 0) return 0;
      return arr.reduce((a, b) => a + b, 0) / arr.length;
    },
    sum: (arr: number[]) => {
      if (!Array.isArray(arr)) return 0;
      return arr.reduce((a, b) => a + b, 0);
    },
    max: (arr: number[]) => Math.max(...arr),
    min: (arr: number[]) => Math.min(...arr),
    random: {
      rand: (n: number) => Array.from({length: n}, () => Math.random())
    },
    linspace: (start: number, end: number, num: number) => {
      const step = (end - start) / (num - 1);
      return Array.from({length: num}, (_, i) => start + (step * i));
    }
  },

  // --- Mock Pandas (DataFrame Operations) ---
  'pandas': {
    read_csv: (filepath: string) => {
      console.log(`[Mock] Reading CSV from ${filepath}`);
      return [
        { id: 1, name: 'Alice', age: 25 },
        { id: 2, name: 'Bob', age: 30 },
        { id: 3, name: 'Charlie', age: 35 }
      ];
    },
    DataFrame: (data: any) => data,
    head: (df: any[], n: number = 5) => df.slice(0, n),
    describe: (df: any[]) => {
      return { count: df.length, info: "Mock DataFrame Description" };
    }
  },

  // --- Mock C# System (For Multi-Runtime Demo) ---
  'System': {
    Console: {
      WriteLine: (msg: any) => console.log(`[C# Console] ${msg}`),
      Write: (msg: any) => console.log(`[C# Console] ${msg}`)
    },
    Math: Math // Reuse JS Math for C# Math
  }
};
