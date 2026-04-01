'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { apiFetch } from '@/lib/api';
import { Dashboard, Widget, MetricSeries } from '@kubeui/shared';
import MetricCard from './MetricCard';
import ResourceChart from './ResourceChart';
import { 
  Plus, 
  Save, 
  Trash2, 
  Edit3, 
  Layout, 
  BarChart2, 
  Settings2, 
  X,
  PlusCircle
} from 'lucide-react';
import { clsx } from 'clsx';

interface CustomDashboardProps {
  clusterId: string;
}

export default function CustomDashboard({ clusterId }: CustomDashboardProps) {
  const [dashboards, setDashboards] = useState<Dashboard[]>([]);
  const [activeDashboard, setActiveDashboard] = useState<Dashboard | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [loading, setLoading] = useState(true);
  
  // Widget metrics state
  const [widgetData, setWidgetData] = useState<Record<string, MetricSeries[]>>({});

  const loadDashboards = useCallback(async () => {
    setLoading(true);
    const res = await apiFetch<Dashboard[]>(`/api/clusters/${clusterId}/dashboards`);
    if (res.success && res.data) {
      setDashboards(res.data);
      if (res.data.length > 0 && !activeDashboard) {
        setActiveDashboard(res.data[0]);
      }
    }
    setLoading(false);
  }, [clusterId, activeCluster]);

  useEffect(() => {
    loadDashboards();
  }, [loadDashboards]);

  // Fetch data for all widgets in the active dashboard
  const fetchWidgetData = useCallback(async () => {
    if (!activeDashboard) return;

    const data: Record<string, MetricSeries[]> = {};
    const promises = activeDashboard.widgets.map(async (widget) => {
      const res = await apiFetch<MetricSeries[]>(`/api/clusters/${clusterId}/metrics/query`, {
        method: 'POST',
        body: JSON.stringify({ 
          promql: widget.promql,
          range: widget.type !== 'value' ? { 
            start: Math.floor(Date.now() / 1000) - 3600, 
            end: Math.floor(Date.now() / 1000),
            step: '60s'
          } : undefined
        })
      });
      if (res.success && res.data) {
        data[widget.id] = res.data;
      }
    });

    await Promise.all(promises);
    setWidgetData(data);
  }, [activeDashboard, clusterId]);

  useEffect(() => {
    if (activeDashboard) fetchWidgetData();
  }, [activeDashboard, fetchWidgetData]);

  const handleSave = async (dashboard: Dashboard) => {
    const res = await apiFetch<Dashboard>('/api/dashboards', {
      method: 'POST',
      body: JSON.stringify(dashboard)
    });
    if (res.success) {
      loadDashboards();
      setIsEditing(false);
    }
  };

  const handleCreate = () => {
    const newDash: Dashboard = {
      id: '',
      clusterId,
      name: 'New Dashboard',
      widgets: [],
      updatedAt: new Date().toISOString()
    };
    setActiveDashboard(newDash);
    setIsEditing(true);
  };

  const addWidget = () => {
    if (!activeDashboard) return;
    const newWidget: Widget = {
      id: Math.random().toString(36).substr(2, 9),
      type: 'area',
      title: 'New Metric',
      promql: 'sum(up)',
      width: 6
    };
    setActiveDashboard({
      ...activeDashboard,
      widgets: [...activeDashboard.widgets, newWidget]
    });
  };

  const removeWidget = (id: string) => {
    if (!activeDashboard) return;
    setActiveDashboard({
      ...activeDashboard,
      widgets: activeDashboard.widgets.filter(w => w.id !== id)
    });
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      <div className="flex items-center justify-between border-b border-white/5 pb-6">
        <div className="flex items-center gap-6">
          <div className="flex bg-white/5 p-1 rounded-xl border border-white/5">
            {dashboards.map(d => (
              <button 
                key={d.id}
                onClick={() => { setActiveDashboard(d); setIsEditing(false); }}
                className={clsx(
                  "px-4 py-2 rounded-lg text-sm font-bold transition-all",
                  activeDashboard?.id === d.id ? "bg-white/10 text-white shadow-lg" : "text-gray-500 hover:text-white"
                )}
              >
                {d.name}
              </button>
            ))}
            <button 
              onClick={handleCreate}
              className="px-4 py-2 rounded-lg text-sm font-bold text-blue-400 hover:bg-white/5 flex items-center gap-2"
            >
              <Plus className="w-4 h-4" />
              New
            </button>
          </div>
        </div>

        {activeDashboard && (
          <div className="flex items-center gap-3">
            <button 
              onClick={() => setIsEditing(!isEditing)}
              className={clsx(
                "flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold border transition-all",
                isEditing ? "bg-blue-500 text-white border-blue-600" : "bg-white/5 border-white/10 text-gray-400 hover:text-white"
              )}
            >
              {isEditing ? <Save className="w-4 h-4" /> : <Edit3 className="w-4 h-4" />}
              {isEditing ? 'Save Design' : 'Edit Dashboard'}
            </button>
            {isEditing && (
               <button 
                onClick={() => {
                  if (confirm('Are you sure you want to delete this dashboard?')) {
                    apiFetch(`/api/dashboards/${activeDashboard.id}`, { method: 'DELETE' }).then(() => loadDashboards());
                  }
                }}
                className="p-2.5 rounded-xl bg-red-500/10 border border-red-500/20 text-red-500 hover:bg-red-500/20 transition-all"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
          </div>
        )}
      </div>

      {isEditing && activeDashboard ? (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <input 
              type="text" 
              value={activeDashboard.name}
              onChange={(e) => setActiveDashboard({ ...activeDashboard, name: e.target.value })}
              className="bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white placeholder-gray-600 focus:outline-none focus:ring-2 focus:ring-blue-500/50"
              placeholder="Dashboard Name"
            />
            <button 
              onClick={addWidget}
              className="bg-blue-500/10 border border-dashed border-blue-500/30 rounded-xl py-3 text-blue-400 font-bold hover:bg-blue-500/20 transition-all flex items-center justify-center gap-2"
            >
              <PlusCircle className="w-4 h-4" />
              Add Widget
            </button>
          </div>

          <div className="grid grid-cols-12 gap-6">
            {activeDashboard.widgets.map((widget, idx) => (
              <div key={widget.id} className={clsx("col-span-12", widget.width === 6 ? "md:col-span-6" : "md:col-span-12", "bg-white/5 border border-white/10 rounded-2xl p-6 relative group")}>
                <button 
                  onClick={() => removeWidget(widget.id)}
                  className="absolute top-4 right-4 p-1.5 rounded-lg bg-red-500/10 text-red-500 opacity-0 group-hover:opacity-100 transition-opacity"
                >
                  <X className="w-3 h-3" />
                </button>
                <div className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <input 
                      type="text" 
                      value={widget.title}
                      onChange={(e) => {
                        const newWidgets = [...activeDashboard.widgets];
                        newWidgets[idx].title = e.target.value;
                        setActiveDashboard({ ...activeDashboard, widgets: newWidgets });
                      }}
                      className="bg-black/20 border border-white/5 rounded-lg px-3 py-1.5 text-sm text-white focus:outline-none"
                      placeholder="Title"
                    />
                    <select 
                      value={widget.type}
                      onChange={(e) => {
                        const newWidgets = [...activeDashboard.widgets];
                        newWidgets[idx].type = e.target.value as any;
                        setActiveDashboard({ ...activeDashboard, widgets: newWidgets });
                      }}
                      className="bg-black/20 border border-white/5 rounded-lg px-3 py-1.5 text-sm text-white focus:outline-none"
                    >
                      <option value="area">Area Chart</option>
                      <option value="line">Line Chart</option>
                      <option value="bar">Bar Chart</option>
                      <option value="value">Single Value</option>
                    </select>
                    <select 
                      value={widget.width}
                      onChange={(e) => {
                        const newWidgets = [...activeDashboard.widgets];
                        newWidgets[idx].width = parseInt(e.target.value);
                        setActiveDashboard({ ...activeDashboard, widgets: newWidgets });
                      }}
                      className="bg-black/20 border border-white/5 rounded-lg px-3 py-1.5 text-sm text-white focus:outline-none"
                    >
                      <option value={6}>50% Width</option>
                      <option value={12}>100% Width</option>
                    </select>
                  </div>
                  <textarea 
                    value={widget.promql}
                    onChange={(e) => {
                      const newWidgets = [...activeDashboard.widgets];
                      newWidgets[idx].promql = e.target.value;
                      setActiveDashboard({ ...activeDashboard, widgets: newWidgets });
                    }}
                    className="w-full bg-black/40 border border-white/5 rounded-xl p-4 text-xs font-mono text-blue-300 focus:outline-none min-h-[80px]"
                    placeholder="PromQL Query"
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : activeDashboard ? (
        <div className="grid grid-cols-12 gap-6">
          {activeDashboard.widgets.map(widget => (
            <div key={widget.id} className={clsx("col-span-12", widget.width === 6 ? "md:col-span-6" : "md:col-span-12")}>
              {widget.type === 'value' ? (
                <MetricCard 
                  title={widget.title}
                  value={String(widgetData[widget.id]?.[0]?.values[0]?.value || '0')}
                  points={widgetData[widget.id]?.[0]?.values || []}
                  loading={!widgetData[widget.id]}
                />
              ) : (
                <ResourceChart 
                  title={widget.title}
                  series={widgetData[widget.id] || []}
                  loading={!widgetData[widget.id]}
                />
              )}
            </div>
          ))}
          {activeDashboard.widgets.length === 0 && (
            <div className="col-span-12 py-20 bg-white/[0.02] border border-dashed border-white/10 rounded-2xl text-center">
              <Layout className="w-12 h-12 text-white/5 mx-auto mb-4" />
              <h3 className="text-lg font-bold text-white">Empty Dashboard</h3>
              <p className="text-sm text-gray-500 mb-6">This dashboard has no widgets. Switch to edit mode to add charts.</p>
              <button 
                onClick={() => setIsEditing(true)}
                className="px-6 py-2.5 bg-blue-500 text-white rounded-xl font-bold hover:bg-blue-600 transition-all shadow-lg shadow-blue-500/20"
              >
                Add Your First Widget
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="py-20 bg-white/[0.02] border border-dashed border-white/10 rounded-2xl text-center">
          <BarChart2 className="w-12 h-12 text-white/5 mx-auto mb-4" />
          <h3 className="text-lg font-bold text-white">No Custom Dashboards</h3>
          <p className="text-sm text-gray-500 mb-6">Create personalized monitoring views with custom PromQL queries.</p>
          <button 
            onClick={handleCreate}
            className="px-6 py-2.5 bg-blue-500 text-white rounded-xl font-bold hover:bg-blue-600 transition-all shadow-lg shadow-blue-500/20"
          >
            Create Dashboard
          </button>
        </div>
      )}
    </div>
  );
}
