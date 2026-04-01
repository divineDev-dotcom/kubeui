'use client';

import { useState, useEffect } from 'react';
import { apiFetch, fetchResources } from '@/lib/api';
import { KubernetesResource } from '@kubeui/shared';
import ResourceTable from './ResourceTable';
import NamespaceSelector from './NamespaceSelector';
import LogsViewer from '../logs/LogsViewer';
import YamlEditor from '../editor/YamlEditor';
import ApplyModal from '../editor/ApplyModal';
import ExecTerminal from '../terminal/ExecTerminal';
import { LayoutGrid, Database, Share2, Layers, Cpu, Loader2, Code2, Sparkles, Wand2, Eraser, FileCode, Check } from 'lucide-react';
import { clsx } from 'clsx';

interface ResourceExplorerProps {
  clusterId: string | null;
}

const KINDS = [
  { id: 'pods', label: 'Pods', icon: LayoutGrid },
  { id: 'deployments', label: 'Deployments', icon: Layers },
  { id: 'nodes', label: 'Nodes', icon: Cpu },
  { id: 'services', label: 'Services', icon: Share2 },
  { id: 'namespaces', label: 'Namespaces', icon: Database },
];

export default function ResourceExplorer({ clusterId }: ResourceExplorerProps) {
  const [kind, setKind] = useState('pods');
  const [resources, setResources] = useState<KubernetesResource[]>([]);
  const [loading, setLoading] = useState(false);
  const [namespace, setNamespace] = useState('');
  const [search, setSearch] = useState('');
  const [selectedPod, setSelectedPod] = useState<{name: string, namespace: string, container?: string} | null>(null);
  const [selectedExec, setSelectedExec] = useState<{name: string, namespace: string, container: string} | null>(null);
  const [continueToken, setContinueToken] = useState<string | undefined>(undefined);
  
  // Editor State
  const [viewMode, setViewMode] = useState<'table' | 'editor'>('table');
  const [editorYaml, setEditorYaml] = useState<string>('');
  const [showApply, setShowApply] = useState(false);
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiLoading, setAiLoading] = useState(false);

  useEffect(() => {
    if (clusterId) {
      loadResources();
    }
  }, [clusterId, kind, namespace]);

  const loadResources = async (cont?: string) => {
    if (!clusterId) return;
    setLoading(true);
    
    const res = await fetchResources(clusterId, kind, {
      namespace,
      limit: 50,
      continue: cont
    });

    if (res.success && res.data) {
      if (cont) {
        setResources(prev => [...prev, ...res.data!]);
      } else {
        setResources(res.data);
      }
      setContinueToken(res.metadata?.continue as string | undefined);
    }
    setLoading(false);
  };

  const filteredResources = resources.filter(r => 
    r.metadata.name.toLowerCase().includes(search.toLowerCase())
  );

  const handleAction = async (action: string, resource: KubernetesResource) => {
    if (action === 'logs') {
      setSelectedPod({ name: resource.metadata.name, namespace: resource.metadata.namespace!, container: resource.spec?.containers?.[0]?.name });
      return;
    }

    if (action === 'exec') {
      setSelectedExec({ name: resource.metadata.name, namespace: resource.metadata.namespace!, container: resource.spec?.containers?.[0]?.name || 'main' });
      return;
    }

    if (action === 'edit') {
      setEditorYaml(JSON.stringify(resource, null, 2)); // Or fetch raw YAML if we had a dedicated endpoint
      setViewMode('editor');
      return;
    }

    const clusterPrefix = `/api/clusters/${clusterId}`;

    if (action === 'delete') {
      if (!confirm(`Are you sure you want to delete ${resource.kind} "${resource.metadata.name}"?`)) return;
      const res = await apiFetch(`${clusterPrefix}/resources/${resource.kind}/${resource.metadata.namespace || '_'}/${resource.metadata.name}`, { method: 'DELETE' });
      if (res.success) loadResources();
      return;
    }

    if (action === 'scale') {
      const replicas = prompt('Enter new replica count:', resource.status?.replicas || '1');
      if (replicas === null) return;
      const res = await apiFetch(`${clusterPrefix}/actions/scale`, {
        method: 'PATCH',
        body: JSON.stringify({ name: resource.metadata.name, namespace: resource.metadata.namespace, replicas: parseInt(replicas) }),
      });
      if (res.success) loadResources();
      return;
    }

    if (action === 'restart') {
      if (!confirm(`Trigger rollout restart for ${resource.metadata.name}?`)) return;
      const res = await apiFetch(`${clusterPrefix}/actions/restart`, {
        method: 'PATCH',
        body: JSON.stringify({ name: resource.metadata.name, namespace: resource.metadata.namespace }),
      });
      if (res.success) loadResources();
      return;
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-2">
      <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-hide">
        {KINDS.map((k) => (
          <button
            key={k.id}
            onClick={() => {
              setKind(k.id);
              setContinueToken(undefined);
            }}
            className={clsx(
              "flex items-center gap-2 px-4 py-2 rounded-xl border transition-all shrink-0 font-medium",
              kind === k.id 
                ? "bg-primary text-white border-primary shadow-lg shadow-primary/20" 
                : "bg-white/5 text-gray-400 border-white/5 hover:bg-white/10 hover:text-white"
            )}
          >
            <k.icon className="w-4 h-4" />
            {k.label}
          </button>
        ))}
      </div>

      <NamespaceSelector 
        clusterId={clusterId}
        selectedNamespace={namespace}
        onNamespaceChange={(ns) => {
          setNamespace(ns);
          setContinueToken(undefined);
        }}
        onSearchChange={setSearch}
      />

      {loading && resources.length === 0 ? (
        <div className="flex items-center justify-center py-20 grayscale brightness-150">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
        </div>
      ) : (
        <div className="space-y-4">
          <ResourceTable 
            resources={filteredResources}
            kind={kind}
            clusterId={clusterId!}
            onAction={handleAction}
          />
          
          {continueToken && (
            <div className="flex justify-center pt-4">
              <button 
                onClick={() => loadResources(continueToken)}
                className="flex items-center gap-2 px-6 py-2 bg-white/5 hover:bg-white/10 border border-white/10 rounded-xl text-sm font-semibold transition-all text-gray-300 hover:text-white"
              >
                Load More
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      )}

      {selectedPod && clusterId && (
        <LogsViewer 
          clusterId={clusterId}
          namespace={selectedPod.namespace}
          podName={selectedPod.name}
          onClose={() => setSelectedPod(null)}
        />
      )}
    </div>
  );
}
