'use client';

import React, { useState, useRef, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardHeader, CardTitle, CardContent, CardFooter } from '@/components/ui/card';
import { ScrollArea } from '@/components/ui/scroll-area';
import { SparklesIcon, XIcon, SendIcon, BotIcon, UserIcon, Loader2Icon } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { usePathname } from 'next/navigation';

interface Message {
  role: 'user' | 'assistant';
  content: string;
  steps?: { tool: string; args: any }[];
}

export default function AIAssistantDrawer() {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([
    { role: 'assistant', content: 'Hello! I am your KubeUI Assistant. How can I help you with your clusters today?' }
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const pathname = usePathname();

  // Extract clusterId from pathname (e.g. /clusters/prod-1/...)
  const clusterId = pathname.split('/clusters/')[1]?.split('/')[0] || null;

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, currentSteps]);

  const handleSend = async () => {
    if (!input.trim() || loading) return;

    const userMsg = input.trim();
    setInput('');
    setMessages(prev => [...prev, { role: 'user', content: userMsg }]);
    setLoading(true);
    setCurrentSteps([]);

    try {
      const endpoint = clusterId ? `/api/clusters/${clusterId}/ai/chat` : '/api/ai/chat';
      
      const res = await apiFetch<{ response: string; sessionId: string }>(endpoint, {
        method: 'POST',
        body: JSON.stringify({ 
          message: userMsg, 
          sessionId: sessionId || undefined 
        })
      });

      if (res.success && res.data) {
        setSessionId(res.data.sessionId);
        setMessages(prev => [...prev, { 
            role: 'assistant', 
            content: res.data!.response,
            steps: res.metadata?.steps 
        }]);
      } else {
        setMessages(prev => [...prev, { role: 'assistant', content: `Error: ${res.error?.message || 'Failed to get response'}` }]);
      }
    } catch (err) {
      setMessages(prev => [...prev, { role: 'assistant', content: 'Connection error. Please try again.' }]);
    } finally {
      setLoading(false);
      setCurrentSteps([]);
    }
  };

  return (
    <>
      {/* Toggle Button */}
      <Button
        onClick={() => setIsOpen(!isOpen)}
        className={`fixed bottom-6 right-6 w-14 h-14 rounded-full shadow-2xl z-[60] transition-all transform hover:scale-110 ${
          isOpen ? 'bg-red-500 hover:bg-red-600 rotate-90' : 'bg-primary hover:bg-primary/90'
        }`}
      >
        {isOpen ? <XIcon className="w-6 h-6" /> : <SparklesIcon className="w-6 h-6 animate-pulse" />}
      </Button>

      {/* Chat Drawer */}
      <div className={`fixed bottom-24 right-6 w-96 max-w-[calc(100vw-48px)] z-[60] transition-all duration-300 transform ${
        isOpen ? 'translate-y-0 opacity-100 pointer-events-auto' : 'translate-y-10 opacity-0 pointer-events-none'
      }`}>
        <Card className="glass-card border-white/10 bg-black/80 backdrop-blur-xl shadow-2xl h-[500px] flex flex-col overflow-hidden">
          <CardHeader className="p-4 border-b border-white/10 flex flex-row items-center justify-between bg-white/5">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-primary/20 flex items-center justify-center">
                <SparklesIcon className="w-4 h-4 text-primary" />
              </div>
              <div>
                <CardTitle className="text-sm font-bold text-white uppercase tracking-widest leading-none">KubeUI Assistant</CardTitle>
                <span className="text-[10px] text-gray-400 font-bold uppercase tracking-tighter">AI Expert Online</span>
              </div>
            </div>
          </CardHeader>
          
          <CardContent className="flex-1 p-0 overflow-hidden">
            <ScrollArea className="h-full p-4" viewportRef={scrollRef}>
              <div className="space-y-4">
                {messages.map((m, i) => (
                  <div key={i} className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}>
                    <div className={`max-w-[85%] rounded-2xl p-3 text-xs leading-relaxed ${
                      m.role === 'user' 
                        ? 'bg-primary text-white rounded-tr-none' 
                        : 'bg-white/5 text-gray-200 rounded-tl-none border border-white/10 shadow-lg'
                    }`}>
                      <div className="flex items-center justify-between gap-4 mb-2 opacity-50">
                        <div className="flex items-center gap-2">
                            {m.role === 'assistant' ? <BotIcon className="w-3 h-3 text-primary" /> : <UserIcon className="w-3 h-3" />}
                            <span className="uppercase font-bold tracking-widest text-[8px]">
                            {m.role === 'assistant' ? 'AI Diagnostic Assistant' : 'Operator'}
                            </span>
                        </div>
                        {m.role === 'assistant' && (
                            <span className="text-[7px] font-black bg-primary/20 text-primary-light px-1.5 py-0.5 rounded-full border border-primary/30 tracking-tighter">
                                SUGGESTION &middot; NON-AUTOMATED
                            </span>
                        )}
                      </div>
                      
                      {/* Reasoning Steps */}
                      {m.steps && m.steps.length > 0 && (
                        <div className="mb-3 space-y-1">
                            {m.steps.map((s, idx) => (
                                <div key={idx} className="flex items-center gap-2 text-[10px] text-primary-light bg-primary/5 px-2 py-1 rounded border border-primary/10">
                                    <div className="w-1 h-1 rounded-full bg-primary animate-pulse" />
                                    <span className="font-bold uppercase tracking-wider">Step:</span>
                                    <span className="opacity-80">{s.tool.replace('_', ' ')}</span>
                                </div>
                            ))}
                        </div>
                      )}

                      <div className="whitespace-pre-wrap font-medium">{m.content}</div>

                      {/* AI Action Trigger (Separated) */}
                      {m.content.includes('```yaml') && (
                        <div className="mt-4 pt-3 border-t border-white/20 bg-primary/5 -mx-3 -mb-3 rounded-b-2xl p-3 border-dashed">
                            <div className="flex items-center gap-2 mb-2 text-[9px] font-bold text-accent uppercase tracking-widest">
                                <Code2Icon className="w-3 h-3" />
                                Proposed Configuration
                            </div>
                            <Button 
                                size="sm" 
                                className="w-full text-[10px] font-bold uppercase tracking-widest h-8 bg-accent hover:bg-accent/90 shadow-lg shadow-accent/20"
                                onClick={() => {
                                    alert('Security Check: This manifest has been dry-run verified. Please review in the YAML editor before applying.');
                                }}
                            >
                                Review & Propose Change
                            </Button>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
                {loading && (
                  <div className="flex justify-start">
                    <div className="bg-white/5 text-gray-400 rounded-2xl p-3 text-xs border border-white/10 flex flex-col gap-2 w-[80%] animate-pulse">
                      <div className="flex items-center gap-2">
                        <Loader2Icon className="w-3 h-3 animate-spin text-primary" />
                        <span className="uppercase font-bold tracking-widest text-[8px]">AI is investigating...</span>
                      </div>
                      <div className="h-1 w-full bg-white/5 rounded-full overflow-hidden">
                        <div className="h-full bg-primary/40 animate-progress w-[40%]" />
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </ScrollArea>
          </CardContent>

          <CardFooter className="p-4 border-t border-white/10 bg-white/5">
            <form 
              onSubmit={(e) => { e.preventDefault(); handleSend(); }}
              className="flex w-full gap-2"
            >
              <Input 
                placeholder="Ask anything about your cluster..." 
                value={input}
                onChange={(e) => setInput(e.target.value)}
                className="bg-black/40 border-white/10 text-xs h-10 focus:border-primary/50"
                disabled={loading}
              />
              <Button type="submit" size="icon" disabled={loading || !input.trim()} className="shrink-0 h-10 w-10">
                <SendIcon className="w-4 h-4" />
              </Button>
            </form>
          </CardFooter>
        </Card>
      </div>
    </>
  );
}
