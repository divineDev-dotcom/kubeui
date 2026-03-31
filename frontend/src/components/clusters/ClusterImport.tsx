'use client';

import { useState } from 'react';
import { apiFetch } from '@/lib/api';
import { X, Upload, Terminal } from 'lucide-react';
import { clsx } from 'clsx';

interface ClusterImportProps {
  onClose: () => void;
  onSuccess: () => void;
}

export default function ClusterImport({ onClose, onSuccess }: ClusterImportProps) {
  const [name, setName] = useState('');
  const [kubeconfig, setKubeconfig] = useState('');
  const [context, setContext] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleImport = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const res = await apiFetch('/api/clusters/import', {
      method: 'POST',
      body: JSON.stringify({ name, kubeconfig, context }),
    });

    if (res.success) {
      onSuccess();
      onClose();
    } else {
      setError(res.error?.message || 'Failed to import cluster');
    }
    setLoading(false);
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      <div className="relative w-full max-w-2xl glass rounded-2xl border border-white/10 shadow-full overflow-hidden animate-in zoom-in-95 fade-in duration-200">
        <div className="p-6 border-b border-white/5 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-primary/20 flex items-center justify-center">
              <Upload className="w-5 h-5 text-primary" />
            </div>
            <div>
              <h2 className="text-xl font-bold">Import Cluster</h2>
              <p className="text-sm text-gray-400 text-balance">Add a new cluster context by providing a kubeconfig.</p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-white/5 rounded-lg transition-colors text-gray-500 hover:text-white">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleImport} className="p-6 space-y-4">
          <div className="space-y-2">
            <label className="text-sm font-medium text-gray-300">Display Name</label>
            <input 
              required
              className="w-full bg-white/5 border border-white/10 rounded-lg px-4 py-2 text-white focus:outline-none focus:border-primary transition-colors"
              placeholder="e.g. Production Cluster"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium text-gray-300">Context Name</label>
            <input 
              required
              className="w-full bg-white/5 border border-white/10 rounded-lg px-4 py-2 text-white focus:outline-none focus:border-primary transition-colors"
              placeholder="e.g. gke-production-1"
              value={context}
              onChange={(e) => setContext(e.target.value)}
            />
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium text-gray-300">Kubeconfig Content</label>
            <textarea 
              required
              rows={8}
              className="w-full bg-white/5 border border-white/10 rounded-lg px-4 py-2 text-white focus:outline-none focus:border-primary transition-colors font-mono text-xs"
              placeholder="apiVersion: v1..."
              value={kubeconfig}
              onChange={(e) => setKubeconfig(e.target.value)}
            />
          </div>

          {error && (
            <div className="p-3 bg-red-500/10 border border-red-500/20 text-red-400 text-sm rounded-lg flex items-center gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-red-500 shrink-0" />
              {error}
            </div>
          )}

          <div className="pt-4 flex justify-end gap-3">
            <button 
              type="button" 
              onClick={onClose}
              className="px-4 py-2 rounded-lg hover:bg-white/5 text-gray-400 transition-colors"
            >
              Cancel
            </button>
            <button 
              type="submit"
              disabled={loading}
              className="px-6 py-2 rounded-lg bg-primary hover:bg-primary/90 text-white font-medium transition-all shadow-lg shadow-primary/20 disabled:opacity-50"
            >
              {loading ? 'Importing...' : 'Add Cluster'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
