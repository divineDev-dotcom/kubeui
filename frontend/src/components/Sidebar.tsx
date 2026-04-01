'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname, useParams } from 'next/navigation';
import { 
  LayoutDashboard, 
  Layers, 
  Settings, 
  Terminal, 
  Activity, 
  Bell,
  Box,
  Cpu,
  Database,
  Network
} from 'lucide-react';
import { clsx } from 'clsx';

export default function Sidebar() {
  const pathname = usePathname();
  const params = useParams();
  const clusterId = params?.id as string;

  const navItems = [
    { name: 'Infrastructure', icon: Layers, href: '/' },
    { name: 'Federation', icon: LayoutDashboard, href: '/federation' },
    { name: 'Resources', icon: Box, href: clusterId ? `/clusters/${clusterId}/resources` : '#', disabled: !clusterId },
    { name: 'Metrics', icon: Activity, href: clusterId ? `/clusters/${clusterId}/metrics` : '#', disabled: !clusterId },
    { name: 'Alerts', icon: Bell, href: clusterId ? `/clusters/${clusterId}/alerts` : '#', disabled: !clusterId },
    { name: 'Terminal', icon: Terminal, href: clusterId ? `/clusters/${clusterId}/terminal` : '#', disabled: !clusterId },
  ];

  const resourceGroups = [
    { name: 'Workloads', items: ['Pods', 'Deployments', 'StatefulSets'] },
    { name: 'Network', items: ['Services', 'Ingresses'] },
    { name: 'Storage', items: ['PersistentVolumes', 'PVCs'] },
  ];

  return (
    <aside className="w-64 border-r border-white/5 bg-black/40 flex flex-col h-full overflow-y-auto custom-scrollbar">
      <div className="p-6 flex flex-col gap-6">
        <div>
          <div className="text-[10px] font-bold text-gray-500 uppercase tracking-[0.2em] mb-4 px-2">Core Platform</div>
          <div className="flex flex-col gap-1">
            {navItems.map((item) => {
              const active = pathname === item.href;
              const Icon = item.icon;
              
              if (item.disabled) {
                return (
                  <div 
                    key={item.name}
                    className="flex items-center gap-3 px-3 py-2 text-gray-600 cursor-not-allowed grayscale"
                  >
                    <Icon className="w-4 h-4" />
                    <span className="text-sm font-medium">{item.name}</span>
                  </div>
                );
              }

              return (
                <Link 
                  key={item.name} 
                  href={item.href}
                  className={clsx(
                    "flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all duration-300 group",
                    active 
                      ? "bg-blue-500/10 text-blue-400 border border-blue-500/20" 
                      : "text-gray-400 hover:text-white hover:bg-white/5 border border-transparent"
                  )}
                >
                  <Icon className={clsx("w-4 h-4 transition-transform duration-300 group-hover:scale-110", active ? "text-blue-400" : "text-gray-500 group-hover:text-white")} />
                  <span className="text-sm font-semibold tracking-tight">{item.name}</span>
                  {active && <div className="ml-auto w-1 h-1 rounded-full bg-blue-400 shadow-[0_0_8px_rgba(96,165,250,1)]" />}
                </Link>
              );
            })}
          </div>
        </div>

        {clusterId && (
          <div>
            <div className="text-[10px] font-bold text-gray-500 uppercase tracking-[0.2em] mb-4 px-2">Resources</div>
            <div className="space-y-4">
              {resourceGroups.map(group => (
                <div key={group.name} className="space-y-1">
                  <div className="px-3 text-[10px] font-bold text-gray-600 uppercase tracking-widest">{group.name}</div>
                  {group.items.map(item => (
                    <Link 
                      key={item}
                      href={`/clusters/${clusterId}/resources?kind=${item.toLowerCase()}`}
                      className="flex items-center gap-3 px-3 py-1.5 text-xs font-medium text-gray-500 hover:text-white transition-colors"
                    >
                      {item}
                    </Link>
                  ))}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="mt-auto p-6 border-t border-white/5">
        <Link 
          href="/settings"
          className="flex items-center gap-3 px-3 py-2 text-gray-400 hover:text-white transition-colors group"
        >
          <Settings className="w-4 h-4 group-hover:rotate-45 transition-transform duration-500" />
          <span className="text-sm font-medium">Settings</span>
        </Link>
      </div>
    </aside>
  );
}
