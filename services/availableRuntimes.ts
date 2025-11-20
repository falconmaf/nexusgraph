export interface RuntimeOption {
  id: string;
  label: string;
  category: 'Python' | 'JavaScript' | 'C# / .NET' | 'Utility';
  description: string;
  shimKey: string; // Key in RuntimeShims
}

export const AVAILABLE_RUNTIMES: RuntimeOption[] = [
  {
    id: 'py-numpy',
    label: 'NumPy',
    category: 'Python',
    description: 'Scientific computing with arrays and matrices.',
    shimKey: 'numpy'
  },
  {
    id: 'py-pandas',
    label: 'Pandas',
    category: 'Python',
    description: 'Data manipulation and analysis (DataFrames).',
    shimKey: 'pandas'
  },
  {
    id: 'js-core',
    label: 'JS Standard Lib',
    category: 'JavaScript',
    description: 'Math, JSON, Date, and Console utilities.',
    shimKey: 'Math,JSON,Date,console' // Special handling for multiple
  },
  {
    id: 'cs-system',
    label: 'System (C#)',
    category: 'C# / .NET',
    description: 'Base Class Library (Console, Math).',
    shimKey: 'System'
  }
];
