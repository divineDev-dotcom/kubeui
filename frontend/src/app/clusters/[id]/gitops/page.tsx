'use client';

import React, { useState } from 'react';
import { useParams } from 'next/navigation';
import GitOpsExplorer from '@/components/gitops/GitOpsExplorer';
import { Card } from '@/components/ui/card';
import { GitCompareIcon, ShieldCheckIcon, HistoryIcon } from 'lucide-react';

export default function GitOpsPage() {
  const params = useParams();
  const clusterId = params.id as string;
  const [namespace, setNamespace] = useState('default');

  return (
    <div className="flex-1 p-8 space-y-8 bg-black/40 min-h-screen">
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-white flex items-center gap-3">
             <GitCompareIcon className="w-8 h-8 text-primary" />
             GitOps & Automation
          </h1>
          <p className="text-gray-400 mt-1 max-w-2xl">
            Manage your cluster state using Git as the source of truth. Synchronize manifests with supervised diffs and dry-run validation.
          </p>
        </div>
        
        <div className="flex items-center gap-3 bg-white/5 p-1 rounded-xl border border-white/10">
          <button className="px-4 py-1.5 rounded-lg text-xs font-bold uppercase transition-all bg-primary text-white shadow-lg shadow-primary/20">
            Overview
          </button>
          <button className="px-4 py-1.5 rounded-lg text-xs font-bold uppercase transition-all text-gray-500 hover:text-white">
            History
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card className="bg-white/5 border-white/10 p-5 flex items-center gap-4">
          <div className="p-3 bg-primary/10 rounded-2xl">
            <ShieldCheckIcon className="w-6 h-6 text-primary" />
          </div>
          <div>
            <div className="text-sm font-bold text-white uppercase tracking-widest text-[10px] opacity-50">Security Mode</div>
            <div className="text-md font-medium text-gray-200">Supervised Sync</div>
          </div>
        </Card>
        
        <Card className="bg-white/5 border-white/10 p-5 flex items-center gap-4">
          <div className="p-3 bg-accent/10 rounded-2xl">
            <HistoryIcon className="w-6 h-6 text-accent" />
          </div>
          <div>
            <div className="text-sm font-bold text-white uppercase tracking-widest text-[10px] opacity-50">Last Push</div>
            <div className="text-md font-medium text-gray-200">2 minutes ago</div>
          </div>
        </Card>
      </div>

      {/* Main GitOps Workspace */}
      <GitOpsExplorer clusterId={clusterId} namespace={namespace} />
    </div>
  );
}
