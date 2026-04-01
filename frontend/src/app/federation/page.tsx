'use client';

import { useState, useEffect } from 'react';
import { apiFetch } from '@/lib/api';
import { Cluster, ApiResponse } from '@kubeui/shared';
import { 
  CheckCircle2Icon, 
  AlertCircleIcon, 
  ActivityIcon, 
  ServerIcon, 
  LayersIcon, 
  ShieldCheckIcon 
} from 'lucide-react';
import { motion } from 'framer-motion';

export default function FederationPage() {
  const [clusters, setClusters] = useState<Cluster[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchClusters = async () => {
      try {
        const res = await apiFetch<ApiResponse<Cluster[]>>('/api/clusters');
        if (res.success && res.data) {
          setClusters(res.data);
        } else {
          setError(res.error?.message || 'Failed to fetch clusters.');
        }
      } catch (err) {
        setError('Connection error.');
      } finally {
        setLoading(false);
      }
    };
    fetchClusters();
  }, []);

  if (loading) return (
    <div className="flex flex-col items-center justify-center h-64 gap-4">
      <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
      <div className="text-[10px] font-black uppercase text-gray-500 tracking-widest">Aggregating Global Fleet...</div>
    </div>
  );

  const totalNodes = clusters.reduce((acc, c) => acc + (c.nodeCount || 0), 0);
  const totalNamespaces = clusters.reduce((acc, c) => acc + (c.namespaceCount || 0), 0);
  const healthyCount = clusters.filter(c => c.status === 'active').length;

  return (
    <div className="space-y-8 max-w-7xl mx-auto">
      {/* Global Stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        {[
          { label: 'Active Clusters', value: clusters.length, icon: LayersIcon, color: 'text-blue-400', sub: `${healthyCount} Healthy` },
          { label: 'Total Nodes', value: totalNodes, icon: ServerIcon, color: 'text-green-400', sub: 'Managed API Fleet' },
          { label: 'Total Namespaces', value: totalNamespaces, icon: ActivityIcon, color: 'text-purple-400', sub: 'Logical Isolation' },
          { label: 'Security State', value: 'Verified', icon: ShieldCheckIcon, color: 'text-amber-400', sub: 'WORKSPACE-ISOLATION-ON' },
        ].map((stat, idx) => (
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: idx * 0.1 }}
            key={stat.label} 
            className="p-6 rounded-2xl bg-black/40 border border-white/5 hover:border-white/10 transition-colors group"
          >
            <div className="flex items-center justify-between mb-4">
              <div className={`p-2 rounded-lg bg-white/5 ${stat.color}`}>
                <stat.icon className="w-5 h-5" />
              </div>
              <div className="h-1.5 w-1.5 rounded-full bg-white/10 group-hover:bg-primary transition-colors" />
            </div>
            <div className="text-2xl font-black text-white">{stat.value}</div>
            <div className="text-[10px] font-black uppercase tracking-widest text-gray-500 mt-1">{stat.label}</div>
            <div className="text-[8px] font-medium text-gray-600 uppercase mt-2">{stat.sub}</div>
          </motion.div>
        ))}
      </div>

      <div>
        <h2 className="text-[11px] font-black uppercase tracking-[0.3em] text-gray-500 mb-6 flex items-center gap-2">
            <span className="w-2 h-[1px] bg-gray-500" /> Cluster Fleet Overview
        </h2>
        
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {clusters.map((cluster, idx) => (
            <motion.div 
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: idx * 0.05 }}
              key={cluster.id} 
              className="p-1 rounded-2xl bg-gradient-to-br from-white/10 to-transparent group"
            >
              <div className="p-5 rounded-2xl bg-[#0b0b0b] h-full flex flex-col justify-between border border-transparent group-hover:border-white/5 transition-colors">
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <div className={`flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[8px] font-black uppercase tracking-tighter border ${
                      cluster.status === 'active' 
                        ? 'bg-green-500/10 text-green-500 border-green-500/20' 
                        : 'bg-red-500/10 text-red-500 border-red-500/20'
                    }`}>
                      {cluster.status === 'active' ? <CheckCircle2Icon className="w-2 h-2" /> : <AlertCircleIcon className="w-2 h-2" />}
                      {cluster.status === 'active' ? 'Operational' : 'Critical'}
                    </div>
                    <span className="text-[8px] font-bold text-gray-600 uppercase tracking-widest">{cluster.version || 'v?.?.?'}</span>
                  </div>
                  <h3 className="text-base font-bold text-white mb-1 group-hover:text-primary transition-colors">{cluster.name}</h3>
                  <div className="text-[10px] font-medium text-gray-500 mb-6 font-mono text-xs">{cluster.context}</div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="p-3 rounded-xl bg-white/5 border border-white/5 group-hover:bg-white/[0.08] transition-colors">
                    <div className="text-lg font-black text-white">{cluster.nodeCount || 0}</div>
                    <div className="text-[8px] font-black uppercase tracking-widest text-gray-600">Nodes</div>
                  </div>
                  <div className="p-3 rounded-xl bg-white/5 border border-white/5 group-hover:bg-white/[0.08] transition-colors">
                    <div className="text-lg font-black text-white">{cluster.namespaceCount || 0}</div>
                    <div className="text-[8px] font-black uppercase tracking-widest text-gray-600">Namespaces</div>
                  </div>
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </div>
  );
}
