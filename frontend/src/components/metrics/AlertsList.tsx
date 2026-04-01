'use client';

import React, { useState, useEffect } from 'react';
import { apiFetch } from '@/lib/api';
import { Bell, AlertTriangle, Info, ShieldAlert, Filter, Search } from 'lucide-react';
import { clsx } from 'clsx';

interface AlertsListProps {
  clusterId: string;
}

export default function AlertsList({ clusterId }: AlertsListProps) {
  const [alerts, setAlerts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | 'firing' | 'pending'>('all');
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    const fetchAlerts = async () => {
      setLoading(true);
      const res = await apiFetch<any[]>(`/api/clusters/${clusterId}/metrics/alerts`);
      if (res.success) {
        setAlerts(res.data || []);
      }
      setLoading(false);
    };

    if (clusterId) fetchAlerts();
  }, [clusterId]);

  const filteredAlerts = alerts.filter(a => {
    const matchesFilter = filter === 'all' || a.state === filter;
    const matchesSearch = JSON.stringify(a).toLowerCase().includes(searchTerm.toLowerCase());
    return matchesFilter && matchesSearch;
  });

  const getSeverityColor = (severity: string) => {
    switch (severity?.toLowerCase()) {
      case 'critical': return 'text-red-400 bg-red-400/10 border-red-400/20';
      case 'warning': return 'text-yellow-400 bg-yellow-400/10 border-yellow-400/20';
      default: return 'text-blue-400 bg-blue-400/10 border-blue-400/20';
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="flex items-center justify-between border-b border-white/5 pb-6">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight flex items-center gap-3">
            <Bell className="w-6 h-6 text-blue-400" />
            Prometheus Alerts
          </h1>
          <p className="text-sm text-gray-400 font-medium mt-1">Live monitoring alerts from the cluster</p>
        </div>
        <div className="flex items-center gap-3">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
            <input 
              type="text" 
              placeholder="Search alerts..." 
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-10 pr-4 py-2 bg-white/5 border border-white/10 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/50 transition-all w-64"
            />
          </div>
          <div className="flex bg-white/5 p-1 rounded-xl border border-white/5">
            {['all', 'firing', 'pending'].map(f => (
              <button 
                key={f}
                onClick={() => setFilter(f as any)}
                className={clsx(
                  "px-3 py-1.5 rounded-lg text-xs font-bold capitalize transition-all",
                  filter === f ? "bg-white/10 text-white shadow-lg" : "text-gray-500 hover:text-white"
                )}
              >
                {f}
              </button>
            ))}
          </div>
        </div>
      </div>

      {loading ? (
        <div className="flex flex-col items-center justify-center py-20 gap-4">
          <div className="w-10 h-10 border-4 border-white/10 border-t-blue-500 rounded-full animate-spin" />
          <p className="text-sm font-medium text-gray-500">Scanning cluster for alerts...</p>
        </div>
      ) : filteredAlerts.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 bg-white/[0.02] border border-dashed border-white/10 rounded-2xl">
          <ShieldAlert className="w-12 h-12 text-white/5 mb-4" />
          <h3 className="text-lg font-bold text-white">No Alerts Found</h3>
          <p className="text-sm text-gray-500">Your cluster is currently healthy and no alerts are firing.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4">
          {filteredAlerts.map((alert, idx) => (
            <div key={idx} className="group bg-white/5 border border-white/10 rounded-2xl p-6 hover:bg-white/[0.07] transition-all flex flex-col md:flex-row gap-6 items-start">
              <div className={clsx("p-3 rounded-xl border shrink-0", getSeverityColor(alert.labels.severity))}>
                <AlertTriangle className="w-6 h-6" />
              </div>
              <div className="flex-1 space-y-2">
                <div className="flex items-center gap-3">
                  <h3 className="text-lg font-bold text-white">{alert.labels.alertname}</h3>
                  <span className={clsx("px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider", alert.state === 'firing' ? 'bg-red-500 text-white shadow-lg shadow-red-500/20' : 'bg-yellow-500 text-black')}>
                    {alert.state}
                  </span>
                </div>
                <p className="text-sm text-gray-400 font-medium leading-relaxed max-w-3xl">
                  {alert.annotations.description || alert.annotations.summary || 'No description provided.'}
                </p>
                <div className="flex flex-wrap gap-2 mt-4">
                  {Object.entries(alert.labels).map(([key, val]: [string, any]) => (
                    <div key={key} className="px-2 py-1 bg-white/5 border border-white/5 rounded-md text-[10px] font-medium text-gray-500 flex items-center gap-2">
                      <span className="text-gray-600 uppercase tracking-tighter">{key}:</span>
                      <span className="text-gray-300">{String(val)}</span>
                    </div>
                  ))}
                </div>
              </div>
              <div className="text-right shrink-0">
                <div className="text-[10px] font-bold text-gray-500 uppercase tracking-widest mb-1">Active Since</div>
                <div className="text-sm font-semibold text-gray-300">{new Date(alert.activeAt).toLocaleString()}</div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
