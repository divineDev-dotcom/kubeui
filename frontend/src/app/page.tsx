'use client';

import { useState, useEffect } from 'react';
import { apiFetch } from '@/lib/api';
import { Cluster } from '@kubeui/shared';
import ResourceExplorer from '@/components/resources/ResourceExplorer';
import ClusterSwitch from '@/components/clusters/ClusterSwitch';
import ClusterImport from '@/components/clusters/ClusterImport';
import { Plus } from 'lucide-react';

export default function HomePage() {
  const [activeClusterId, setActiveClusterId] = useState<string | null>(null);
  const [showImport, setShowImport] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  const handleImportSuccess = () => {
    setRefreshKey(prev => prev + 1);
    setShowImport(false);
  };

  return (
    <div className="max-w-7xl mx-auto space-y-8">
      <div className="flex items-center justify-between border-b border-white/5 pb-6">
        <div className="flex items-center gap-6">
          <div>
            <h1 className="text-2xl font-bold text-white tracking-tight">Infrastructure</h1>
            <p className="text-sm text-gray-400">Context: Production Multi-Cluster</p>
          </div>
          <div className="h-8 w-[1px] bg-white/10" />
          <ClusterSwitch key={refreshKey} onClusterSelect={(id) => setActiveClusterId(id)} />
        </div>
        <button 
          onClick={() => setShowImport(true)}
          className="flex items-center gap-2 px-4 py-2 bg-white/5 hover:bg-white/10 rounded-xl text-sm font-medium transition-all text-white border border-white/5"
        >
          <Plus className="w-4 h-4" />
          Import Cluster
        </button>
      </div>

      <ResourceExplorer clusterId={activeClusterId} />

      {showImport && (
        <ClusterImport 
          onClose={() => setShowImport(false)} 
          onSuccess={handleImportSuccess} 
        />
      )}
    </div>
  );
}
