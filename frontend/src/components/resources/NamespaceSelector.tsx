'use client';

import { useState, useEffect } from 'react';
import { apiFetch } from '@/lib/api';
import { KubernetesResource } from '@kubeui/shared';
import { Filter, Search } from 'lucide-react';

interface NamespaceSelectorProps {
  clusterId: string | null;
  selectedNamespace: string;
  onNamespaceChange: (namespace: string) => void;
  onSearchChange: (search: string) => void;
}

export default function NamespaceSelector({ clusterId, selectedNamespace, onNamespaceChange, onSearchChange }: NamespaceSelectorProps) {
  const [namespaces, setNamespaces] = useState<string[]>(['All Namespaces']);

  useEffect(() => {
    if (clusterId) {
      loadNamespaces();
    }
  }, [clusterId]);

  const loadNamespaces = async () => {
    const res = await apiFetch<KubernetesResource[]>(`/api/clusters/${clusterId}/resources/namespaces`);
    if (res.success && res.data) {
      setNamespaces(['All Namespaces', ...res.data.map(n => n.metadata.name)]);
    }
  };

  return (
    <div className="flex items-center gap-4 mb-6">
      <div className="relative flex-1 max-w-md">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
        <input 
          type="text"
          placeholder="Search resources..."
          onChange={(e) => onSearchChange(e.target.value)}
          className="w-full bg-white/5 border border-white/10 rounded-xl pl-10 pr-4 py-2 text-sm text-white focus:outline-none focus:border-primary transition-colors"
        />
      </div>

      <div className="flex items-center gap-2 px-3 py-2 bg-white/5 border border-white/10 rounded-xl">
        <Filter className="w-4 h-4 text-gray-500" />
        <select 
          value={selectedNamespace === '' ? 'All Namespaces' : selectedNamespace}
          onChange={(e) => onNamespaceChange(e.target.value === 'All Namespaces' ? '' : e.target.value)}
          className="bg-transparent text-sm text-gray-300 focus:outline-none cursor-pointer"
        >
          {namespaces.map(ns => (
            <option key={ns} value={ns} className="bg-background text-foreground">
              {ns}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}
