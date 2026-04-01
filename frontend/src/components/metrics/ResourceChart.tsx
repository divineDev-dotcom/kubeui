'use client';

import React from 'react';
import { 
  ResponsiveContainer, 
  AreaChart, 
  Area, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  Legend 
} from 'recharts';
import { MetricSeries } from '@kubeui/shared';

interface ResourceChartProps {
  title: string;
  series: MetricSeries[];
  height?: number;
  loading?: boolean;
}

export default function ResourceChart({ 
  title, 
  series, 
  height = 300,
  loading = false 
}: ResourceChartProps) {
  
  // Format data for Recharts (Combine multiple series into one data array mapped by timestamp)
  const chartData = React.useMemo(() => {
    if (!series || series.length === 0) return [];
    
    const dataMap = new Map<number, any>();
    
    series.forEach(s => {
      if (!s.values || !Array.isArray(s.values)) return;
      
      const label = s.name; // Use name as label fallback
      
      s.values.forEach(p => {
        if (!p || typeof p.timestamp === 'undefined' || typeof p.value === 'undefined') return;
        
        const existing = dataMap.get(p.timestamp) || { timestamp: p.timestamp };
        existing[label] = p.value;
        dataMap.set(p.timestamp, existing);
      });
    });

    return Array.from(dataMap.values())
      .filter(d => typeof d.timestamp === 'number')
      .sort((a, b) => a.timestamp - b.timestamp);
  }, [series]);

  const formatTimestamp = (timestamp: number) => {
    if (!timestamp) return '';
    const date = new Date(timestamp * 1000);
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  const colors = ['#3b82f6', '#8b5cf6', '#ec4899', '#f59e0b', '#10b981'];

  return (
    <div className="bg-white/5 border border-white/10 rounded-2xl p-8 relative overflow-hidden group hover:bg-white/[0.07] transition-all min-h-[200px]">
      <div className="flex items-center justify-between mb-8">
        <h3 className="text-lg font-bold text-white tracking-tight">{title}</h3>
        {loading && (
          <div className="flex items-center gap-2 text-xs text-blue-400 font-medium bg-blue-400/10 px-2.5 py-1 rounded-full border border-blue-400/20">
            <div className="w-3 h-3 border-2 border-blue-400/20 border-t-blue-400 rounded-full animate-spin" />
            Live Update
          </div>
        )}
      </div>

      <div style={{ height }} className="w-full opacity-90 group-hover:opacity-100 transition-opacity">
        {chartData.length === 0 && !loading ? (
          <div className="h-full flex flex-col items-center justify-center text-gray-500 gap-2 border border-dashed border-white/5 rounded-xl bg-black/20">
            <span className="text-sm font-semibold uppercase tracking-widest opacity-50">No Data Available</span>
          </div>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData}>
              <defs>
                {series.map((s, idx) => (
                  <linearGradient key={s.name + idx} id={`color-${s.name}-${idx}`} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={colors[idx % colors.length]} stopOpacity={0.4}/>
                    <stop offset="95%" stopColor={colors[idx % colors.length]} stopOpacity={0}/>
                  </linearGradient>
                ))}
              </defs>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#ffffff10" />
              <XAxis 
                dataKey="timestamp" 
                tickFormatter={formatTimestamp} 
                stroke="#ffffff40" 
                fontSize={11}
                fontWeight={500}
                tickLine={false}
                axisLine={false}
                dy={10}
                minTickGap={30}
              />
              <YAxis 
                stroke="#ffffff40" 
                fontSize={11}
                fontWeight={500}
                tickLine={false}
                axisLine={false}
                tickFormatter={(val) => val.toFixed(2)}
                dx={-10}
              />
              <Tooltip 
                contentStyle={{ backgroundColor: '#111111', border: '1px solid #ffffff15', borderRadius: '12px', fontSize: '13px', boxShadow: '0 10px 30px rgba(0,0,0,0.5)' }}
                itemStyle={{ fontWeight: '600' }}
                labelStyle={{ color: '#9ca3af', marginBottom: '8px', fontWeight: 'bold' }}
                labelFormatter={(ts) => `Time: ${new Date(ts * 1000).toLocaleTimeString()}`}
                cursor={{ stroke: '#3b82f640', strokeWidth: 2 }}
              />
              <Legend 
                verticalAlign="top" 
                align="right" 
                iconType="circle"
                wrapperStyle={{ top: -45, fontSize: '12px', color: '#9ca3af', fontWeight: '600' }}
              />
              {series.map((s, idx) => (
                <Area 
                  key={s.name + idx}
                  type="monotone" 
                  dataKey={s.name} 
                  stroke={colors[idx % colors.length]} 
                  fillOpacity={1} 
                  fill={`url(#color-${s.name}-${idx})`} 
                  strokeWidth={3}
                  isAnimationActive={false}
                  connectNulls={true}
                />
              ))}
            </AreaChart>
          </ResponsiveContainer>
        )}
      </div>
    </div>
  );
}
