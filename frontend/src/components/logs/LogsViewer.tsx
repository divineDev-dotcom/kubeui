'use client';

import { useState, useEffect, useRef } from 'react';
import { X, Terminal, Maximize2, Minimize2, Play, Square, Download } from 'lucide-react';
import { clsx } from 'clsx';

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
  const [container, setContainer] = useState<string>(''); // Placeholder for container selection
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

  return (
    <div className={clsx(
      "fixed z-[150] glass border-white/10 shadow-full flex flex-col transition-all duration-300",
      fullScreen ? "inset-0 rounded-none" : "bottom-6 right-6 w-[800px] h-[500px] rounded-2xl border"
    )}>
      <div className="p-4 border-b border-white/5 flex items-center justify-between bg-black/20">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center">
            <Terminal className="w-4 h-4 text-primary" />
          </div>
          <div>
            <div className="text-sm font-bold truncate max-w-[300px]">{podName}</div>
            <div className="text-[10px] text-gray-500 uppercase tracking-widest">{namespace}</div>
          </div>
        </div>
        
        <div className="flex items-center gap-2">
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
          <div className="w-[1px] h-4 bg-white/10 mx-1" />
          <button onClick={() => setFullScreen(!fullScreen)} className="p-2 hover:bg-white/5 rounded-lg text-gray-400 hover:text-white transition-colors">
            {fullScreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>
          <button onClick={onClose} className="p-2 hover:bg-red-500/20 rounded-lg text-gray-400 hover:text-red-400 transition-colors">
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div 
        ref={scrollRef}
        className="flex-1 overflow-y-auto p-4 font-mono text-[11px] leading-relaxed bg-black/40"
      >
        {logs.map((line, i) => (
          <div key={i} className="flex gap-4 group">
            <span className="text-gray-600 select-none w-8 text-right shrink-0">{i + 1}</span>
            <span className={clsx(
              "whitespace-pre-wrap break-all",
              line.startsWith('[ERROR]') ? 'text-red-400' : 
              line.startsWith('[SYSTEM]') ? 'text-primary font-bold' : 
              'text-gray-300'
            )}>
              {line}
            </span>
          </div>
        ))}
        {logs.length === 0 && <div className="text-gray-600 italic">Connecting to pod stream...</div>}
      </div>
      
      <div className="p-2 bg-black/20 border-t border-white/5 flex justify-between items-center px-4">
        <div className="text-[10px] text-gray-500">
          Showing last 1000 lines • Auto-scroll enabled
        </div>
        <button className="text-[10px] text-gray-500 hover:text-white flex items-center gap-1.5 transition-colors">
          <Download className="w-3 h-3" />
          Download Logs
        </button>
      </div>
    </div>
  );
}
