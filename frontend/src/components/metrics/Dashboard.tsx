'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { apiFetch } from '@/lib/api';
import { MetricSeries } from '@kubeui/shared';
import MetricCard from './MetricCard';
import ResourceChart from './ResourceChart';
import CustomDashboard from './CustomDashboard';
import { LayoutDashboard, Clock, RefreshCcw, Bell, BarChart2 } from 'lucide-react';

interface DashboardProps {
  clusterId: string | null;
}

import { LayoutDashboard, Clock, RefreshCcw, Bell, BarChart2, ShieldAlert } from 'lucide-react';
import { clsx } from 'clsx';

interface DashboardProps {
  clusterId: string | null;
}

export default function Dashboard({ clusterId }: DashboardProps) {
  const [activeTab, setActiveTab] = useState<'overview' | 'custom'>('overview');
  const [summary, setSummary] = useState<MetricSeries[]>([]);
  const [history, setHistory] = useState<MetricSeries[]>([]);
  const [alerts, setAlerts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [refreshInterval, setRefreshInterval] = useState(15000); // 15s default
  const [lastUpdated, setLastUpdated] = useState<Date>(new Date());
  const [error, setError] = useState<string | null>(null);

  // Track the current abort controller for the active fetch
  const abortControllerRef = React.useRef<AbortController | null>(null);

  const fetchData = useCallback(async (isInitial = false) => {
    if (!clusterId) return;
    
    // Cancel any existing in-flight request
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    
    abortControllerRef.current = new AbortController();
    const signal = abortControllerRef.current.signal;

    if (isInitial) setLoading(true);
    setIsRefreshing(true);
    setError(null);

    try {
      // Parallel fetch with signal awareness (though fetch itself needs to handle null/abort)
      const fetchOpts = { signal };
      
      const [summaryRes, historyRes, alertsRes] = await Promise.all([
        apiFetch<MetricSeries[]>(`/api/clusters/${clusterId}/metrics/summary`, fetchOpts),
        apiFetch<MetricSeries[]>(`/api/clusters/${clusterId}/metrics/history`, fetchOpts),
        apiFetch<any[]>(`/api/clusters/${clusterId}/metrics/alerts`, fetchOpts)
      ]);

      // If aborted, apiFetch should have returned or thrown, but we check again
      if (signal.aborted) return;

      if (summaryRes.success) setSummary(summaryRes.data || []);
      if (historyRes.success) setHistory(historyRes.data || []);
      if (alertsRes.success) setAlerts(alertsRes.data || []);
      
      if (!summaryRes.success || !historyRes.success) {
        setError('Partial metrics data. Check Prometheus configuration.');
      }

      setLastUpdated(new Date());
    } catch (err: any) {
      if (err.name === 'AbortError') return;
      console.error('Failed to fetch metrics:', err);
      setError(err.message || 'Connection to monitoring backend failed');
    } finally {
      if (!signal.aborted) {
        setLoading(false);
        setIsRefreshing(false);
      }
    }
  }, [clusterId]);

  useEffect(() => {
    fetchData(true);
    const timer = setInterval(() => fetchData(false), refreshInterval);
    return () => {
      clearInterval(timer);
      if (abortControllerRef.current) abortControllerRef.current.abort();
    };
  }, [fetchData, refreshInterval]);

  if (!clusterId) {
    return (
      <div className="flex flex-col items-center justify-center h-[60vh] text-center p-8 bg-white/5 border border-dashed border-white/10 rounded-3xl">
        <LayoutDashboard className="w-16 h-16 text-white/10 mb-6" />
        <h2 className="text-xl font-bold text-white mb-2 uppercase tracking-tight">Infrastructure Hub</h2>
        <p className="text-gray-400 max-w-sm font-medium">Select a cluster context to activate real-time monitoring and resource observability.</p>
      </div>
    );
  }

  // Safe data extraction for the summary cards
  const cpuSummary = summary.find(s => s.name.toLowerCase().includes('cpu'))?.values[0]?.value || 0;
  const memSummary = summary.find(s => s.name.toLowerCase().includes('memory'))?.values[0]?.value || 0;
  
  const cpuHistory = history.filter(s => s.name.toLowerCase().includes('cpu'));
  const memHistory = history.filter(s => s.name.toLowerCase().includes('memory'));

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
      {error && (
        <div className="bg-red-500/10 border border-red-500/20 p-4 rounded-2xl flex items-center gap-3 text-red-500 text-sm font-bold">
          <ShieldAlert className="w-5 h-5 shrink-0" />
          {error}
        </div>
      )}

      <div className="flex items-center justify-between border-b border-white/5 pb-6">
        <div className="flex items-center gap-6">
          <div>
            <h1 className="text-2xl font-bold text-white tracking-tight">Metrics & Monitoring</h1>
            <div className="flex items-center gap-2 mt-1">
              <div className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse" />
              <p className="text-sm text-gray-400 font-medium">Observability platform for cluster workloads</p>
            </div>
          </div>
          <div className="h-8 w-[1px] bg-white/10" />
          <div className="flex items-center gap-1 bg-white/5 p-1 rounded-xl border border-white/5">
            <button 
              onClick={() => setActiveTab('overview')}
              className={clsx(
                "flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition-all",
                activeTab === 'overview' ? "bg-white/10 text-white shadow-lg" : "text-gray-500 hover:text-white"
              )}
            >
              <LayoutDashboard className="w-3.5 h-3.5" />
              Overview
            </button>
            <button 
              onClick={() => setActiveTab('custom')}
              className={clsx(
                "flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition-all",
                activeTab === 'custom' ? "bg-white/10 text-white shadow-lg" : "text-gray-500 hover:text-white"
              )}
            >
              <BarChart2 className="w-3.5 h-3.5" />
              Custom Views
            </button>
          </div>
        </div>

        <div className="flex items-center gap-4">
          {activeTab === 'overview' && (
            <div className="flex items-center gap-2 bg-white/5 p-1 rounded-xl border border-white/5">
              {[15000, 30000, 60000].map(val => (
                <button 
                  key={val}
                  onClick={() => setRefreshInterval(val)}
                  className={clsx(
                    "px-3 py-1.5 rounded-lg text-[10px] font-black tracking-tighter uppercase transition-all",
                    refreshInterval === val ? "bg-blue-500 text-white shadow-lg shadow-blue-500/20" : "text-gray-600 hover:text-white"
                  )}
                >
                  {val / 1000}s
                </button>
              ))}
            </div>
          )}
          <button 
            onClick={() => fetchData(false)}
            disabled={isRefreshing}
            className="p-2.5 rounded-xl bg-white/5 border border-white/10 text-white hover:bg-white/10 transition-all active:scale-95 disabled:opacity-50"
          >
            <RefreshCcw className={clsx("w-4 h-4", isRefreshing && "animate-spin text-blue-400")} />
          </button>
        </div>
      </div>

      {activeTab === 'overview' ? (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            <MetricCard 
              title="CPU Resource Usage" 
              value={cpuSummary.toFixed(2)} 
              unit="Cores"
              points={cpuHistory[0]?.values || []}
              color="#3b82f6"
              loading={loading}
            />
            <MetricCard 
              title="Memory Utilization" 
              value={(memSummary / 1024 / 1024 / 1024).toFixed(2)} 
              unit="GB"
              points={memHistory[0]?.values.map(p => ({ ...p, value: p.value / 1024 / 1024 / 1024 })) || []}
              color="#a855f7"
              loading={loading}
            />
            <div className="bg-white/5 border border-white/10 rounded-2xl p-6 flex flex-col justify-between group hover:bg-white/[0.07] transition-all">
              <div className="flex items-center justify-between mb-4">
                <span className="text-xs font-bold text-gray-500 uppercase tracking-widest group-hover:text-gray-400">Active Alerts</span>
                <Bell className={clsx("w-4 h-4", alerts.length > 0 ? "text-red-400 animate-pulse" : "text-gray-600")} />
              </div>
              <div>
                <span className="text-3xl font-bold text-white tracking-tight">{alerts.length}</span>
                <div className="text-[10px] font-bold text-gray-500 mt-1 uppercase tracking-wider">
                  {alerts.length === 0 ? 'Cluster Status Optimal' : `${alerts.filter(a => a.state === 'firing').length} firing, ${alerts.filter(a => a.state === 'pending').length} pending`}
                </div>
              </div>
            </div>
            <div className="bg-white/5 border border-white/10 rounded-2xl p-6 flex flex-col justify-between group hover:bg-white/[0.07] transition-all">
              <div className="flex items-center justify-between mb-4">
                <span className="text-xs font-bold text-gray-500 uppercase tracking-widest group-hover:text-gray-400">Prometheus State</span>
                <div className="w-2 h-2 rounded-full bg-green-400 shadow-[0_0_8px_rgba(74,222,128,0.5)]" />
              </div>
              <div>
                <span className="text-xl font-bold text-white tracking-tight uppercase tracking-widest">Connected</span>
                <div className="text-[10px] font-bold text-gray-500 mt-1 uppercase tracking-wider">Historical Sync Active</div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-2 gap-8">
            <ResourceChart 
              title="Cluster CPU Pressure (Last 1 Hour)" 
              series={cpuHistory}
              loading={loading}
            />
            <ResourceChart 
              title="Cluster Memory Footprint (Last 1 Hour)" 
              series={memHistory.map(s => ({ 
                ...s, 
                values: s.values.map(p => ({ ...p, value: p.value / 1024 / 1024 / 1024 }))
              }))}
              loading={loading}
            />
          </div>

          {alerts.length > 0 && (
            <div className="bg-red-500/5 border border-red-500/20 rounded-3xl p-8 space-y-6">
              <div className="flex items-center gap-4">
                <div className="p-3 bg-red-500/20 rounded-2xl border border-red-500/30">
                  <ShieldAlert className="w-6 h-6 text-red-500" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-white tracking-tight uppercase tracking-wider">Critical Trigger Events</h3>
                  <p className="text-sm text-red-400/80 font-medium font-mono">Prometheus firing rules detected active infrastructure degradation.</p>
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {alerts.map((alert, idx) => (
                  <div key={idx} className="bg-white/5 border border-white/5 p-5 rounded-2xl flex flex-col gap-2 hover:bg-white/10 transition-all border-l-4 border-l-red-500">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-black text-white uppercase tracking-tight">{alert.labels.alertname}</span>
                      <span className={clsx(
                        "px-2 py-0.5 rounded-md text-[10px] font-black uppercase tracking-widest",
                        alert.state === 'firing' ? 'bg-red-500 text-white' : 'bg-yellow-500 text-black'
                      )}>
                        {alert.state}
                      </span>
                    </div>
                    <p className="text-xs text-gray-400 font-medium leading-relaxed opacity-80">{alert.annotations.description || alert.annotations.summary}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      ) : (
        <CustomDashboard clusterId={clusterId} />
      )}
    </div>
  );
}
      ) : (
        <CustomDashboard clusterId={clusterId} />
      )}
    </div>
  );
}
