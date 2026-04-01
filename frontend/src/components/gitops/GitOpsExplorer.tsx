'use client';

import React, { useState, useEffect } from 'react';
import { apiFetch } from '@/utils/api';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { GitBranchIcon, GithubIcon, FileCode2Icon, RefreshCwIcon, CheckCircle2Icon, AlertCircleIcon } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

interface Repository {
  id: string;
  name: string;
  url: string;
  branch: string;
  provider: string;
}

interface RepoFile {
  path: string;
  sha: string;
}

interface GitOpsExplorerProps {
  clusterId: string;
  namespace: string;
}

export default function GitOpsExplorer({ clusterId, namespace }: GitOpsExplorerProps) {
  const [repos, setRepos] = useState<Repository[]>([]);
  const [selectedRepo, setSelectedRepo] = useState<Repository | null>(null);
  const [files, setFiles] = useState<RepoFile[]>([]);
  const [loading, setLoading] = useState(false);
  const [syncStatuses, setSyncStatuses] = useState<Record<string, any>>({});

  useEffect(() => {
    fetchRepos();
  }, []);

  const fetchRepos = async () => {
    const res = await apiFetch<Repository[]>('/api/git/repositories');
    if (res.success) setRepos(res.data!);
  };

  const selectRepo = async (repo: Repository) => {
    setSelectedRepo(repo);
    setLoading(true);
    const res = await apiFetch<RepoFile[]>(`/api/git/repositories/${repo.id}/files`);
    if (res.success) {
        setFiles(res.data!);
        // Batch check sync status
        res.data!.slice(0, 10).forEach(file => checkSync(repo.id, file.path));
    }
    setLoading(false);
  };

  const checkSync = async (repoId: string, path: string) => {
    const res = await apiFetch<any>(`/api/clusters/${clusterId}/git/${repoId}/sync-status?path=${path}&namespace=${namespace}`);
    if (res.success) {
      setSyncStatuses(prev => ({ ...prev, [path]: res.data }));
    }
  };

  return (
    <div className="grid grid-cols-12 gap-6 h-[70vh]">
      {/* Sidebar: Repositories */}
      <Card className="col-span-4 bg-white/5 border-white/10 p-4 space-y-4 overflow-y-auto">
        <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-widest text-gray-400">Repositories</h3>
            <Button size="icon" variant="ghost" className="h-6 w-6"><RefreshCwIcon className="w-3 h-3" onClick={fetchRepos}/></Button>
        </div>
        <div className="space-y-2">
          {repos.map(repo => (
            <div 
              key={repo.id}
              onClick={() => selectRepo(repo)}
              className={`p-3 rounded-lg border cursor-pointer transition-all ${
                selectedRepo?.id === repo.id ? 'bg-primary/20 border-primary shadow-lg shadow-primary/10' : 'bg-black/20 border-white/5 hover:border-white/20'
              }`}
            >
              <div className="flex items-center gap-3">
                <GithubIcon className="w-4 h-4 text-gray-400" />
                <div>
                  <div className="text-xs font-bold text-white">{repo.name}</div>
                  <div className="text-[10px] text-gray-500 flex items-center gap-1">
                    <GitBranchIcon className="w-2 h-2" /> {repo.branch}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </Card>

      {/* Main: Manifest Browser */}
      <Card className="col-span-8 bg-white/5 border-white/10 p-6 flex flex-col relative overflow-hidden">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h2 className="text-lg font-bold text-white">{selectedRepo ? selectedRepo.name : 'Select a Repository'}</h2>
            <p className="text-xs text-gray-500">Supervised manifest synchronization</p>
          </div>
          {selectedRepo && (
             <div className="flex items-center gap-2 px-3 py-1 bg-green-500/10 border border-green-500/20 rounded-full">
                <div className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse" />
                <span className="text-[10px] font-bold text-green-500 uppercase tracking-widest">Connected</span>
             </div>
          )}
        </div>

        <div className="flex-1 overflow-y-auto space-y-3 pr-2">
           {loading ? (
             <div className="flex items-center justify-center h-full opacity-50 space-x-2">
                <RefreshCwIcon className="w-4 h-4 animate-spin text-primary" />
                <span className="text-xs font-bold uppercase tracking-tighter">Fetching Manifests...</span>
             </div>
           ) : files.length > 0 ? (
             files.map(file => {
               const status = syncStatuses[file.path];
               return (
                <motion.div 
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  key={file.path} 
                  className="p-3 bg-black/40 border border-white/5 rounded-xl flex items-center justify-between group hover:border-white/20 transition-colors"
                >
                  <div className="flex items-center gap-4">
                    <div className="p-2 bg-white/5 rounded-lg group-hover:bg-primary/10 transition-colors">
                      <FileCode2Icon className="w-4 h-4 text-gray-400 group-hover:text-primary transition-colors" />
                    </div>
                    <div>
                      <div className="text-xs font-medium text-gray-200">{file.path}</div>
                      <div className="flex items-center gap-2 mt-1">
                         {status ? (
                            <>
                                <div className={`flex items-center gap-1 px-1.5 py-0.5 rounded text-[8px] font-black uppercase tracking-tighter border ${
                                    status.isSynced ? 'bg-green-500/10 text-green-500 border-green-500/20' : 'bg-amber-500/10 text-amber-500 border-amber-500/20'
                                }`}>
                                    {status.isSynced ? <CheckCircle2Icon className="w-2 h-2" /> : <RefreshCwIcon className="w-2 h-2" />}
                                    {status.isSynced ? 'Synced' : 'Out of Sync'}
                                </div>
                                {status.validation && (
                                    <div className={`flex items-center gap-1 px-1.5 py-0.5 rounded text-[8px] font-black uppercase tracking-tighter border ${
                                        status.validation.isValid ? 'bg-blue-500/10 text-blue-500 border-blue-500/20' : 'bg-red-500/10 text-red-500 border-red-500/20'
                                    }`}>
                                        <ShieldCheckIcon className="w-2 h-2" />
                                        {status.validation.isValid ? 'Verified' : 'Validation Failed'}
                                    </div>
                                )}
                            </>
                         ) : (
                            <span className="text-[9px] text-gray-500 animate-pulse">Checking sync & safety...</span>
                         )}
                      </div>
                    </div>
                  </div>
                  <Button 
                    size="sm" 
                    variant="outline" 
                    className="h-8 text-[10px] font-bold uppercase tracking-widest border-white/10 hover:border-primary/50"
                    disabled={status?.validation && !status.validation.isValid}
                    onClick={() => {
                        if (status?.diff) {
                            alert(`Sync Review: Reviewing ${file.path}\n\nOperation: ${status.action.toUpperCase()}\n\nDiff Loaded. Please confirm in the modal.`);
                        }
                    }}
                  >
                    Review & Sync
                  </Button>
                </motion.div>
               );
             })
           ) : (
             <div className="flex flex-col items-center justify-center h-full text-center space-y-4 opacity-30">
                <FileCode2Icon className="w-12 h-12" />
                <p className="text-xs font-medium max-w-[200px]">No YAML manifests found in this branch.</p>
             </div>
           )}
        </div>
      </Card>
    </div>
  );
}
