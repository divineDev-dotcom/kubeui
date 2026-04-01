import { useState } from 'react';
import { KubernetesResource } from '@kubeui/shared';
import { MoreVertical, Terminal, Play, Pause, Trash2, Gauge, Code2, Terminal as TerminalIcon, SparklesIcon, ChevronDownIcon, ChevronRightIcon } from 'lucide-react';
import { clsx } from 'clsx';
import AIFailureAnalysis from './AIFailureAnalysis';

interface ResourceTableProps {
  resources: KubernetesResource[];
  kind: string;
  clusterId: string;
  onAction: (action: string, resource: KubernetesResource) => void;
}

export default function ResourceTable({ resources, kind, clusterId, onAction }: ResourceTableProps) {
  const [expandedPod, setExpandedPod] = useState<string | null>(null);

  const getStatusColor = (status: any) => {
    const phase = status?.phase?.toLowerCase();
    const reason = status?.containerStatuses?.[0]?.state?.waiting?.reason?.toLowerCase();
    
    if (phase === 'running' || phase === 'active' || phase === 'ready') return 'bg-green-500/10 text-green-400 border-green-500/20';
    if (phase === 'pending') return 'bg-yellow-500/10 text-yellow-400 border-yellow-500/20';
    if (phase === 'failed' || reason?.includes('boom') || reason?.includes('error') || reason?.includes('crash')) return 'bg-red-500/10 text-red-400 border-red-500/20';
    return 'bg-gray-500/10 text-gray-400 border-gray-500/20';
  };

  const isErrorState = (resource: KubernetesResource) => {
    if (kind !== 'pods') return false;
    const phase = resource.status?.phase?.toLowerCase();
    const reason = resource.status?.containerStatuses?.[0]?.state?.waiting?.reason;
    return phase === 'failed' || !!reason;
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
            <React.Fragment key={resource.metadata.uid}>
              <tr className={clsx(
                "hover:bg-white/5 transition-colors group",
                expandedPod === resource.metadata.name && "bg-white/5"
              )}>
                <td className="px-6 py-4">
                  <div className="flex items-center gap-2">
                    {kind === 'pods' && (
                        <button 
                            onClick={() => setExpandedPod(expandedPod === resource.metadata.name ? null : resource.metadata.name)}
                            className="p-1 hover:bg-white/10 rounded transition-colors text-gray-500"
                        >
                            {expandedPod === resource.metadata.name ? <ChevronDownIcon className="w-3 h-3" /> : <ChevronRightIcon className="w-3 h-3" />}
                        </button>
                    )}
                    <div>
                        <div className="font-medium text-white">{resource.metadata.name}</div>
                        <div className="text-[10px] text-gray-500 font-bold uppercase tracking-widest">{resource.kind}</div>
                    </div>
                  </div>
                </td>
                {kind !== 'nodes' && (
                  <td className="px-6 py-4">
                    <span className="px-2 py-1 bg-white/5 rounded text-[10px] font-bold text-gray-400 border border-white/5 uppercase tracking-widest">
                      {resource.metadata.namespace}
                    </span>
                  </td>
                )}
                <td className="px-6 py-4">
                  <div className="flex items-center gap-2">
                    <span className={clsx(
                      "px-2.5 py-0.5 rounded-full text-[10px] font-bold border uppercase tracking-widest",
                      getStatusColor(resource.status)
                    )}>
                      {resource.status?.containerStatuses?.[0]?.state?.waiting?.reason || resource.status?.phase || 'Unknown'}
                    </span>
                    {isErrorState(resource) && (
                        <SparklesIcon className="w-3 h-3 text-primary animate-pulse" />
                    )}
                  </div>
                </td>
                <td className="px-6 py-4 text-[11px] text-gray-500 font-medium">
                  {new Date(resource.metadata.creationTimestamp).toLocaleString()}
                </td>
                <td className="px-6 py-4 text-right">
                  <div className="flex items-center justify-end gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                    {kind === 'pods' && (
                      <button 
                        onClick={() => onAction('logs', resource)}
                        className="p-2 hover:bg-white/10 rounded-lg text-gray-400 hover:text-primary transition-colors"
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
              {expandedPod === resource.metadata.name && (
                <tr>
                  <td colSpan={kind === 'nodes' ? 4 : 5} className="px-6 py-4 bg-white/[0.02] border-b border-white/5">
                    <div className="max-w-3xl animate-in slide-in-from-top-2 duration-300">
                        <AIFailureAnalysis 
                            clusterId={clusterId}
                            namespace={resource.metadata.namespace!}
                            podName={resource.metadata.name}
                        />
                    </div>
                  </td>
                </tr>
              )}
            </React.Fragment>
          ))}
        </tbody>
      </table>
    </div>
  );
}
