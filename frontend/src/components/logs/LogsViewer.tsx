import { useState, useEffect, useRef } from 'react';
import { X, Terminal, Maximize2, Minimize2, Play, Square, Download, SparklesIcon, Loader2Icon, AlertCircleIcon } from 'lucide-react';
import { clsx } from 'clsx';
import { apiFetch } from '@/lib/api';

interface LogsViewerProps {
  clusterId: string;
  namespace: string;
  podName: string;
  onClose: () => void;
}

export default function LogsViewer({ clusterId, namespace, podName, onClose }: LogsViewerProps) {
  const [logs, setLogs] = useState<string[]>([]);
  const [isFollowing, setIsFollowing] = useState(true);
  const [fullScreen, setFullScreen] = useState(false);
  const [container, setContainer] = useState<string>(''); 
  const [aiAnalysis, setAiAnalysis] = useState<string | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  
  const scrollRef = useRef<HTMLDivElement>(null);
  const abortController = useRef<AbortController | null>(null);

  useEffect(() => {
    startStreaming();
    return () => stopStreaming();
  }, [clusterId, namespace, podName, container]);

  useEffect(() => {
    if (isFollowing && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [logs, isFollowing]);

  const startStreaming = async () => {
    setLogs(['[SYSTEM] Initializing log stream...']);
    stopStreaming();
    abortController.current = new AbortController();

    try {
      const response = await fetch(`/api/clusters/${clusterId}/logs/${namespace}/${podName}/${container || '_'}?follow=true&tail=200`, {
        signal: abortController.current.signal,
      });

      if (!response.ok) throw new Error('Failed to connect to log stream');
      const reader = response.body?.getReader();
      if (!reader) throw new Error('Response body is null');

      const decoder = new TextDecoder();
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        const chunk = decoder.decode(value);
        setLogs(prev => [...prev, ...chunk.split('\n').filter(l => l.trim())].slice(-1000));
      }
    } catch (err: any) {
      if (err.name !== 'AbortError') {
        setLogs(prev => [...prev, `[ERROR] ${err.message}`]);
      }
    }
  };

  const stopStreaming = () => {
    if (abortController.current) {
      abortController.current.abort();
      abortController.current = null;
    }
  };

  const analyzeWithAI = async () => {
    if (aiLoading) return;
    setAiLoading(true);
    setAiAnalysis(null);

    const res = await apiFetch<string>(`/api/clusters/${clusterId}/ai/analyze-logs/${namespace}/${podName}/${container || 'main'}`, {
        method: 'POST'
    });

    if (res.success) {
        setAiAnalysis(res.data!);
    } else {
        setAiAnalysis(`Failed: ${res.error?.message}`);
    }
    setAiLoading(false);
  };

  return (
    <div className={clsx(
      "fixed z-[150] glass border-white/10 shadow-full flex flex-col transition-all duration-300 overflow-hidden",
      fullScreen ? "inset-0 rounded-none" : "bottom-6 right-6 w-[800px] h-[500px] rounded-2xl border"
    )}>
      <div className="p-4 border-b border-white/5 flex items-center justify-between bg-black/20">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center">
            <Terminal className="w-4 h-4 text-primary" />
          </div>
          <div>
            <div className="text-sm font-bold truncate max-w-[300px] text-white">{podName}</div>
            <div className="text-[10px] text-gray-500 uppercase tracking-widest font-bold tracking-tighter">{namespace}</div>
          </div>
        </div>
        
        <div className="flex items-center gap-2">
          <button 
            onClick={analyzeWithAI}
            disabled={aiLoading}
            className="px-3 py-1.5 bg-primary/10 hover:bg-primary/20 text-primary border border-primary/20 rounded-lg text-[10px] font-bold uppercase tracking-widest flex items-center gap-2 transition-all disabled:opacity-50"
          >
            {aiLoading ? <Loader2Icon className="w-3 h-3 animate-spin" /> : <SparklesIcon className="w-3 h-3" />}
            AI Insight
          </button>
          <div className="w-[1px] h-4 bg-white/10 mx-1" />
          <button 
            onClick={() => setIsFollowing(!isFollowing)}
            className={clsx(
              "px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-2 transition-colors border border-white/5",
              isFollowing ? "bg-primary/20 text-primary border-primary/20" : "bg-white/5 text-gray-400 hover:text-white"
            )}
          >
            {isFollowing ? <Play className="w-3 h-3" /> : <Square className="w-3 h-3" />}
            {isFollowing ? 'Following' : 'Stopped'}
          </button>
          <button onClick={() => setFullScreen(!fullScreen)} className="p-2 hover:bg-white/5 rounded-lg text-gray-400 hover:text-white transition-colors">
            {fullScreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>
          <button onClick={onClose} className="p-2 hover:bg-red-500/20 rounded-lg text-gray-400 hover:text-red-400 transition-colors">
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="flex-1 flex overflow-hidden">
        <div 
          ref={scrollRef}
          className="flex-1 overflow-y-auto p-4 font-mono text-[11px] leading-relaxed bg-black/40 scrollbar-thin scrollbar-thumb-white/10"
        >
          {logs.map((line, i) => (
            <div key={i} className="flex gap-4 group">
              <span className="text-gray-600 select-none w-8 text-right shrink-0">{i + 1}</span>
              <span className={clsx(
                "whitespace-pre-wrap break-all",
                line.includes('ERROR') || line.includes('ERR') || line.includes('Fail') ? 'text-red-400' : 
                line.includes('WARN') ? 'text-yellow-400' :
                line.startsWith('[SYSTEM]') ? 'text-primary font-bold' : 
                'text-gray-300'
              )}>
                {line}
              </span>
            </div>
          ))}
        </div>

        {aiAnalysis && (
          <div className="w-80 border-l border-white/10 bg-black/60 backdrop-blur-md p-4 overflow-y-auto animate-in slide-in-from-right duration-300">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-xs font-bold text-primary uppercase tracking-widest flex items-center gap-2">
                <SparklesIcon className="w-3 h-3" />
                AI Analysis
              </h3>
              <button onClick={() => setAiAnalysis(null)} className="p-1 hover:bg-white/10 rounded-full text-gray-500 hover:text-white">
                <X className="w-3 h-3" />
              </button>
            </div>
            <div className="text-[11px] leading-relaxed text-gray-300 whitespace-pre-wrap font-sans bg-white/5 p-3 rounded-lg border border-white/5">
                {aiAnalysis}
            </div>
          </div>
        )}
      </div>
      
      <div className="p-2 bg-black/20 border-t border-white/5 flex justify-between items-center px-4">
        <div className="text-[10px] text-gray-500 font-medium">
          Last 1000 lines • Stream status: {isFollowing ? 'Active' : 'Paused'}
        </div>
        <button className="text-[10px] text-gray-500 hover:text-white flex items-center gap-1.5 transition-colors font-bold uppercase tracking-widest">
          <Download className="w-3 h-3" />
          Export Buffer
        </button>
      </div>
    </div>
  );
}
