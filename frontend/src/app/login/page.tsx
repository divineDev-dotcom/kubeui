'use client';

import React, { useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { KeyIcon, UserIcon, ShieldCheckIcon, TerminalIcon } from 'lucide-react';

export default function LoginPage() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const router = useRouter();

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const result = await login(username, password);
    if (result.success) {
      router.push('/');
    } else {
      setError(result.error || 'Authentication Failed');
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-black flex items-center justify-center relative overflow-hidden">
      {/* Background Orbs */}
      <div className="absolute top-[-10%] right-[-10%] w-[40%] h-[40%] bg-primary/20 rounded-full blur-[120px] animate-pulse" />
      <div className="absolute bottom-[-10%] left-[-10%] w-[30%] h-[30%] bg-blue-500/10 rounded-full blur-[100px] animate-pulse" />

      <div className="w-full max-w-md p-4 z-10">
        <div className="text-center mb-8 flex flex-col items-center">
            <div className="gradient-header w-12 h-12 rounded-xl flex items-center justify-center font-bold text-2xl text-white shadow-2xl mb-4">
              K
            </div>
            <h1 className="text-3xl font-bold tracking-tighter text-white uppercase tracking-[0.3em]">KubeUI Vault</h1>
            <p className="text-gray-400 mt-2 text-sm uppercase tracking-widest font-medium">Accessing Highly Restricted Infrastructure</p>
        </div>

        <Card className="glass-card border-white/5 bg-white/5 backdrop-blur-2xl shadow-2xl overflow-hidden">
          <CardHeader className="space-y-1 pb-8 border-b border-white/5">
            <CardTitle className="text-lg font-medium text-white flex items-center gap-2">
                <ShieldCheckIcon className="w-4 h-4 text-primary" />
                Infrastructure Authenticator
            </CardTitle>
            <CardDescription className="text-xs text-gray-500 uppercase tracking-widest font-bold">
              Identity verification required
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-8 space-y-4">
            {error && (
              <Alert variant="destructive" className="bg-red-500/10 border-red-500/20 text-red-400">
                <AlertDescription className="text-xs font-medium uppercase tracking-tight">{error}</AlertDescription>
              </Alert>
            )}

            <form onSubmit={handleLogin} className="space-y-5">
              <div className="space-y-2">
                <div className="relative group">
                  <UserIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500 group-focus-within:text-primary transition-colors" />
                  <Input 
                    placeholder="USERNAME" 
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    className="bg-black/40 border-white/10 pl-10 focus:border-primary/50 text-xs tracking-widest font-bold h-12 transition-all hover:bg-black/60 focus:ring-0"
                    required
                  />
                </div>
              </div>

              <div className="space-y-2">
                <div className="relative group">
                  <KeyIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500 group-focus-within:text-primary transition-colors" />
                  <Input 
                    type="password" 
                    placeholder="VAULT KEY" 
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="bg-black/40 border-white/10 pl-10 focus:border-primary/50 text-xs tracking-widest font-bold h-12 transition-all hover:bg-black/60 focus:ring-0"
                    required
                  />
                </div>
              </div>

              <Button 
                type="submit" 
                className="w-full h-12 bg-primary hover:bg-primary/90 text-white font-bold uppercase tracking-[0.2em] shadow-lg shadow-primary/20 transition-all hover:translate-y-[-2px] active:translate-y-[0px]"
                disabled={loading}
              >
                {loading ? (
                    <div className="flex items-center gap-2">
                        <div className="w-4 h-4 border-2 border-white/20 border-t-white rounded-full animate-spin" />
                        Verifying...
                    </div>
                ) : 'Decrypt & Access'}
              </Button>
            </form>
          </CardContent>
          <CardFooter className="bg-white/[0.02] border-t border-white/5 py-6 flex flex-col gap-2">
            <div className="flex items-center gap-2 text-[10px] text-gray-500 font-bold uppercase tracking-[0.15em]">
                <TerminalIcon className="w-3 h-3" />
                Session auto-expires in 8 hours
            </div>
            <p className="text-[10px] text-gray-600 font-medium">
                Authorization logs are recorded and immutable.
            </p>
          </CardFooter>
        </Card>
        
        <div className="mt-8 text-center opacity-30 pointer-events-none select-none">
            <p className="text-[9px] font-bold text-white uppercase tracking-[0.4em]">Restricted Government & Enterprise System</p>
        </div>
      </div>
    </div>
  );
}
