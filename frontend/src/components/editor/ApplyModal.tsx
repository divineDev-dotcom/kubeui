'use client';

import { useState, useEffect } from 'react';
import * as Diff2Html from 'diff2html';
import 'diff2html/bundles/css/diff2html.min.css';
import { X, CheckCircle, AlertTriangle, Loader2, ArrowRight } from 'lucide-react';
import { clsx } from 'clsx';
import { apiFetch } from '@/lib/api';

interface ApplyModalProps {
  clusterId: string;
  yaml: string;
  onClose: () => void;
  onSuccess: () => void;
}

export default function ApplyModal({ clusterId, yaml, onClose, onSuccess }: ApplyModalProps) {
  const [dryRunResults, setDryRunResults] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [applying, setApplying] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    performDryRun();
  }, [clusterId, yaml]);

  const performDryRun = async () => {
    setLoading(true);
    const res = await apiFetch<any[]>(`/api/clusters/${clusterId}/apply/dry-run`, {
      method: 'POST',
      body: JSON.stringify({ yaml }),
    });

    if (res.success && res.data) {
      setDryRunResults(res.data);
    } else {
      setError(res.error?.message || 'Dry run failed');
    }
    setLoading(false);
  };

  const handleApply = async () => {
    setApplying(true);
    const res = await apiFetch<any[]>(`/api/clusters/${clusterId}/apply`, {
      method: 'POST',
      body: JSON.stringify({ yaml }),
    });

    if (res.success) {
      onSuccess();
      onClose();
    } else {
      setError(res.error?.message || 'Apply failed');
    }
    setApplying(false);
  };

  return (
    <div className="fixed inset-0 z-[250] flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-black/80 backdrop-blur-md" onClick={onClose} />
      <div className="relative w-full max-w-5xl h-[80vh] glass rounded-3xl border border-white/10 shadow-full flex flex-col overflow-hidden animate-in zoom-in-95 fade-in duration-300">
        
        <div className="p-6 border-b border-white/5 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-primary/20 flex items-center justify-center">
              <CheckCircle className="w-5 h-5 text-primary" />
            </div>
            <div>
              <h2 className="text-xl font-bold">Review Changes</h2>
              <p className="text-sm text-gray-400">Server-side dry-run result</p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-white/5 rounded-lg transition-colors text-gray-500 hover:text-white">
            <X className="w-6 h-6" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {loading ? (
            <div className="flex flex-col items-center justify-center h-full gap-4 text-gray-400">
              <Loader2 className="w-10 h-10 animate-spin text-primary" />
              Validating manifests...
            </div>
          ) : error ? (
            <div className="p-4 bg-red-500/10 border border-red-500/20 text-red-400 rounded-2xl flex items-center gap-3">
              <AlertTriangle className="w-5 h-5 shrink-0" />
              {error}
            </div>
          ) : (
            dryRunResults.map((result, idx) => (
              <div key={idx} className="space-y-3">
                <div className="flex items-center justify-between px-2">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold uppercase tracking-widest text-primary">{result.kind}</span>
                    <span className="text-sm font-medium">{result.name}</span>
                  </div>
                  {!result.success && <span className="text-xs text-red-400 font-bold">FAILED</span>}
                </div>
                
                {result.success ? (
                  result.diff ? (
                    <div 
                      className="rounded-xl border border-white/5 overflow-hidden text-xs"
                      dangerouslySetInnerHTML={{ 
                        __html: Diff2Html.html(result.diff, { 
                          drawFileList: false, 
                          matching: 'lines',
                          outputFormat: 'side-by-side' 
                        }) 
                      }} 
                    />
                  ) : (
                    <div className="p-10 bg-green-500/5 border border-green-500/10 rounded-2xl text-center text-green-400 text-sm">
                      Resource will be created (New).
                    </div>
                  )
                ) : (
                  <div className="p-4 bg-red-500/10 border border-red-500/20 text-red-400 text-xs rounded-xl font-mono">
                    {result.error}
                  </div>
                )}
              </div>
            ))
          )}
        </div>

        <div className="p-6 border-t border-white/5 flex justify-end gap-4 bg-black/20">
          <button 
            onClick={onClose} 
            className="px-6 py-2 rounded-xl hover:bg-white/5 text-gray-400 transition-colors font-medium"
          >
            Cancel
          </button>
          <button 
            onClick={handleApply}
            disabled={loading || applying || dryRunResults.some(r => !r.success)}
            className="px-8 py-2 rounded-xl bg-primary hover:bg-primary/90 text-white font-bold transition-all shadow-lg shadow-primary/30 disabled:opacity-50 flex items-center gap-2"
          >
            {applying ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Apply Changes'}
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

      </div>
    </div>
  );
}
