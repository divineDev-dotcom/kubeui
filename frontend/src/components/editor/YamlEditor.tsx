'use client';

import { useState, useEffect } from 'react';
import Editor, { loader } from '@monaco-editor/react';
import { setDiagnosticsOptions } from 'monaco-yaml';
import { Loader2 } from 'lucide-react';

// Configure monaco-yaml
setDiagnosticsOptions({
  enableSchemaRequest: true,
  hover: true,
  completion: true,
  validate: true,
  format: true,
  schemas: [
    {
      uri: 'https://raw.githubusercontent.com/yannh/kubernetes-json-schema/master/v1.29.0-standalone-strict/all.json',
      fileMatch: ['*'],
    },
  ],
});

interface YamlEditorProps {
  value: string;
  onChange: (value: string | undefined) => void;
  height?: string;
  readOnly?: boolean;
}

export default function YamlEditor({ value, onChange, height = '500px', readOnly = false }: YamlEditorProps) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) {
    return (
      <div className="flex items-center justify-center bg-black/20 rounded-xl border border-white/5" style={{ height }}>
        <Loader2 className="w-6 h-6 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-white/10 overflow-hidden bg-black/20 shadow-inner">
      <Editor
        height={height}
        defaultLanguage="yaml"
        theme="vs-dark"
        value={value}
        onChange={onChange}
        options={{
          minimap: { enabled: false },
          fontSize: 12,
          fontFamily: 'JetBrains Mono, Menlo, Monaco, Courier New, monospace',
          scrollBeyondLastLine: false,
          automaticLayout: true,
          readOnly,
          lineNumbers: 'on',
          renderLineHighlight: 'all',
          padding: { top: 16, bottom: 16 },
          glyphMargin: false,
          folding: true,
          lineDecorationsWidth: 10,
          scrollbar: {
            vertical: 'visible',
            horizontal: 'visible',
            verticalScrollbarSize: 10,
            horizontalScrollbarSize: 10,
          },
        }}
      />
    </div>
  );
}
