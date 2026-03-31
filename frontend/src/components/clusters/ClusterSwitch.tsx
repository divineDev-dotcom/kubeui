'use client';

import { useState, useEffect } from 'react';
import { apiFetch } from '@/lib/api';
import { Cluster } from '@kubeui/shared';
import { ChevronDown, Server, Check } from 'lucide-react';
import { clsx } from 'clsx';

interface ClusterSwitchProps {
  onClusterSelect: (id: string | null) => void;
}

export default function ClusterSwitch({ onClusterSelect }: ClusterSwitchProps) {
  const [clusters, setClusters] = useState<Cluster[]>([]);
  const [activeCluster, setActiveCluster] = useState<Cluster | null>(null);
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    loadClusters();
  }, []);

  const loadClusters = async () => {
    const res = await apiFetch<Cluster[]>('/api/clusters');
    if (res.success && res.data) {
      setClusters(res.data);
      if (res.data.length > 0 && !activeCluster) {
        setActiveCluster(res.data[0]);
        onClusterSelect(res.data[0].id);
      }
    }
  };

  return (
    <div className="relative">
      <button 
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-3 px-4 py-2 rounded-lg bg-white/5 hover:bg-white/10 transition-colors border border-white/5"
      >
        <Server className="w-4 h-4 text-primary" />
        <span className="text-sm font-medium">
          {activeCluster ? activeCluster.name : 'Select Cluster'}
        </span>
        <ChevronDown className={clsx("w-4 h-4 text-gray-500 transition-transform", isOpen && "rotate-180")} />
      </button>

      {isOpen && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setIsOpen(false)} />
          <div className="absolute top-full left-0 mt-2 w-64 glass rounded-xl border border-white/10 shadow-2xl z-50 overflow-hidden py-2 animate-in fade-in slide-in-from-top-2">
            <div className="px-3 py-1 text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1">
              Your Clusters
            </div>
            {clusters.map((cluster) => (
              <button
                key={cluster.id}
                onClick={() => {
                  setActiveCluster(cluster);
                  onClusterSelect(cluster.id);
                  setIsOpen(false);
                }}
                className={clsx(
                  "w-full flex items-center justify-between px-3 py-2 text-sm transition-colors",
                  activeCluster?.id === cluster.id ? "bg-primary/10 text-white" : "text-gray-400 hover:bg-white/5 hover:text-white"
                )}
              >
                <span>{cluster.name}</span>
                {activeCluster?.id === cluster.id && <Check className="w-4 h-4 text-primary" />}
              </button>
            ))}
            {clusters.length === 0 && (
              <div className="px-3 py-2 text-sm text-gray-500 italic">No clusters found</div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
