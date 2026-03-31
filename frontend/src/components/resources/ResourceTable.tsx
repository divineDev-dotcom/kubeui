'use client';

import { KubernetesResource } from '@kubeui/shared';
import { MoreVertical, Terminal, Play, Pause, Trash2, Gauge, Code2, Terminal as TerminalIcon } from 'lucide-react';
import { clsx } from 'clsx';

interface ResourceTableProps {
  resources: KubernetesResource[];
  kind: string;
  onAction: (action: string, resource: KubernetesResource) => void;
}

export default function ResourceTable({ resources, kind, onAction }: ResourceTableProps) {
  const getStatusColor = (status: any) => {
    const phase = status?.phase?.toLowerCase();
    if (phase === 'running' || phase === 'active' || phase === 'ready') return 'bg-green-500/10 text-green-400 border-green-500/20';
    if (phase === 'pending') return 'bg-yellow-500/10 text-yellow-400 border-yellow-500/20';
    if (phase === 'failed' || phase === 'crashloopbackoff') return 'bg-red-500/10 text-red-400 border-red-500/20';
    return 'bg-gray-500/10 text-gray-400 border-gray-500/20';
  };

  return (
    <div className="w-full overflow-x-auto glass rounded-2xl border border-white/10 shadow-xl">
      <table className="w-full text-left border-collapse">
        <thead>
          <tr className="border-b border-white/5 bg-white/5">
            <th className="px-6 py-4 text-xs font-semibold text-gray-400 uppercase tracking-wider">Name</th>
            {kind !== 'nodes' && <th className="px-6 py-4 text-xs font-semibold text-gray-400 uppercase tracking-wider">Namespace</th>}
            <th className="px-6 py-4 text-xs font-semibold text-gray-400 uppercase tracking-wider">Status</th>
            <th className="px-6 py-4 text-xs font-semibold text-gray-400 uppercase tracking-wider">Created</th>
            <th className="px-6 py-4 text-xs font-semibold text-gray-400 uppercase tracking-wider text-right">Actions</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-white/5">
          {resources.map((resource) => (
            <tr key={resource.metadata.uid} className="hover:bg-white/5 transition-colors group">
              <td className="px-6 py-4">
                <div className="font-medium text-white">{resource.metadata.name}</div>
                <div className="text-xs text-gray-500">{resource.kind}</div>
              </td>
              {kind !== 'nodes' && (
                <td className="px-6 py-4">
                  <span className="px-2 py-1 bg-white/5 rounded text-xs text-gray-400 border border-white/5">
                    {resource.metadata.namespace}
                  </span>
                </td>
              )}
              <td className="px-6 py-4">
                <span className={clsx(
                  "px-2.5 py-0.5 rounded-full text-xs font-medium border animate-in fade-in zoom-in-95",
                  getStatusColor(resource.status)
                )}>
                  {resource.status?.phase || (resource.status?.conditions?.[0]?.type) || 'Unknown'}
                </span>
              </td>
              <td className="px-6 py-4 text-sm text-gray-500">
                {new Date(resource.metadata.creationTimestamp).toLocaleString()}
              </td>
              <td className="px-6 py-4 text-right">
                <div className="flex items-center justify-end gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                  {kind === 'pods' && (
                    <button 
                      onClick={() => onAction('logs', resource)}
                      className="p-2 hover:bg-white/10 rounded-lg text-gray-400 hover:text-primary transition-colors tooltip"
                      title="View Logs"
                    >
                      <Terminal className="w-4 h-4" />
                    </button>
                  )}
                  {kind === 'pods' && (
                    <button 
                      onClick={() => onAction('exec', resource)}
                      className="p-2 hover:bg-white/10 rounded-lg text-gray-400 hover:text-accent transition-colors"
                      title="Terminal"
                    >
                      <TerminalIcon className="w-4 h-4" />
                    </button>
                  )}
                  <button 
                    onClick={() => onAction('edit', resource)}
                    className="p-2 hover:bg-white/10 rounded-lg text-gray-400 hover:text-yellow-400 transition-colors"
                    title="Edit YAML"
                  >
                    <Code2 className="w-4 h-4" />
                  </button>
                  {kind === 'deployments' && (
                    <>
                      <button 
                        onClick={() => onAction('scale', resource)}
                        className="p-2 hover:bg-white/10 rounded-lg text-gray-400 hover:text-accent transition-colors"
                        title="Scale"
                      >
                        <Gauge className="w-4 h-4" />
                      </button>
                      <button 
                        onClick={() => onAction('restart', resource)}
                        className="p-2 hover:bg-white/10 rounded-lg text-gray-400 hover:text-yellow-400 transition-colors"
                        title="Restart"
                      >
                        <Play className="w-4 h-4" />
                      </button>
                    </>
                  )}
                  <button 
                    onClick={() => onAction('delete', resource)}
                    className="p-2 hover:bg-white/10 rounded-lg text-gray-400 hover:text-red-400 transition-colors"
                    title="Delete"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </td>
            </tr>
          ))}
          {resources.length === 0 && (
            <tr>
              <td colSpan={5} className="px-6 py-20 text-center text-gray-500">
                <div className="flex flex-col items-center gap-2">
                  <div className="w-12 h-12 rounded-full bg-white/5 flex items-center justify-center text-gray-600">
                    <Server className="w-6 h-6" />
                  </div>
                  No {kind} found in this scope.
                </div>
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
