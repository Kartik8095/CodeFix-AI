export function defineCodeFixTheme(monaco) {
  monaco.editor.defineTheme('codefix-dark', {
    base: 'vs-dark',
    inherit: true,
    rules: [
      { token: 'comment', foreground: '64748b', fontStyle: 'italic' },
      { token: 'keyword', foreground: '38bdf8' },
      { token: 'string', foreground: '86efac' },
      { token: 'number', foreground: 'fbbf24' },
    ],
    colors: {
      'editor.background': '#0d131f',
      'editor.foreground': '#e5edf7',
      'editor.lineHighlightBackground': '#162033',
      'editorLineNumber.foreground': '#475569',
      'editorLineNumber.activeForeground': '#94a3b8',
      'editor.selectionBackground': '#1d4ed844',
      'editorCursor.foreground': '#38bdf8',
      'editorIndentGuide.background': '#1e293b',
      'editorIndentGuide.activeBackground': '#334155',
      'diffEditor.insertedTextBackground': '#22c55e29',
      'diffEditor.insertedLineBackground': '#22c55e18',
      'diffEditor.removedTextBackground': '#ef44442e',
      'diffEditor.removedLineBackground': '#ef44441a',
      'diffEditor.diagonalFill': '#1e293b66',
    },
  });
}
