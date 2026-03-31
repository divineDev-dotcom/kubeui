'use client';

import { useEffect, useRef, useState } from 'react';
import { Terminal } from 'xterm';
import { FitAddon } from 'xterm-addon-fit';
import 'xterm/css/xterm.css';
import { X, Maximize2, Minimize2, Terminal as TerminalIcon } from 'lucide-react';
import { clsx } from 'clsx';

interface ExecTerminalProps {
  clusterId: string;
  namespace: string;
  podName: string;
  containerName: string;
  onClose: () => void;
}

export default function ExecTerminal({ clusterId, namespace, podName, containerName, onClose }: ExecTerminalProps) {
  const terminalRef = useRef<HTMLDivElement>(null);
  const xtermRef = useRef<Terminal | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const [fullScreen, setFullScreen] = useState(false);

  useEffect(() => {
    if (!terminalRef.current) return;

    // Initialize xterm.js
    const term = new Terminal({
      cursorBlink: true,
      fontSize: 14,
      fontFamily: 'JetBrains Mono, Menlo, Monaco, Courier New, monospace',
      theme: {
        background: '#000000',
        foreground: '#ffffff',
        cursor: '#00ff00',
      },
    });

    const fitAddon = new FitAddon();
    term.loadAddon(fitAddon);
    term.open(terminalRef.current);
    fitAddon.fit();
    xtermRef.current = term;

    // Initialize WebSocket
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${protocol}//${window.location.host}/api/clusters/${clusterId}/exec/${namespace}/${podName}/${containerName}?command=/bin/sh`;
    const ws = new WebSocket(wsUrl);
    wsRef.current = ws;

    ws.onopen = () => {
      term.writeln('\x1b[1;32mCONNECTED TO CONTAINER\x1b[0m');
    };

    ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data);
        if (msg.type === 'stdout' || msg.type === 'stderr') {
          term.write(msg.data);
        } else if (msg.type === 'error') {
          term.writeln(`\r\n\x1b[1;31mERROR: ${msg.data}\x1b[0m`);
        }
      } catch (e) {
        term.write(event.data);
      }
    };

    ws.onclose = () => {
      term.writeln('\r\n\x1b[1;31mDISCONNECTED\x1b[0m');
    };

    // Terminal Input -> WebSocket
    term.onData((data) => {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: 'input', data }));
      }
    });

    // Handle resize
    const handleResize = () => fitAddon.fit();
    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
      ws.close();
      term.dispose();
    };
  }, [clusterId, namespace, podName, containerName]);

  return (
    <div className={clsx(
      "fixed z-[200] glass border-white/10 shadow-full flex flex-col transition-all duration-300 overflow-hidden",
      fullScreen ? "inset-0 rounded-none" : "bottom-12 right-12 w-[800px] h-[500px] rounded-2xl border"
    )}>
      <div className="p-4 border-b border-white/5 flex items-center justify-between bg-black/40">
        <div className="flex items-center gap-3">
          <TerminalIcon className="w-5 h-5 text-primary" />
          <div>
            <div className="text-sm font-bold">{podName}</div>
            <div className="text-[10px] text-gray-500 uppercase tracking-widest">{containerName}</div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => setFullScreen(!fullScreen)} className="p-2 hover:bg-white/5 rounded-lg text-gray-400 hover:text-white transition-colors">
            {fullScreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>
          <button onClick={onClose} className="p-2 hover:bg-red-500/20 rounded-lg text-gray-400 hover:text-red-400 transition-colors">
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
      <div ref={terminalRef} className="flex-1 bg-black p-2 overflow-hidden" />
    </div>
  );
}
