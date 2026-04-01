'use client';

import React from 'react';
import { usePathname } from 'next/navigation';
import { AuthProvider, useAuth } from '@/context/AuthContext';
import ProtectedRoute from '@/components/ProtectedRoute';
import Sidebar from '@/components/Sidebar';
import AIAssistantDrawer from '@/components/AIAssistantDrawer';
import { Button } from '@/components/ui/button';
import { LogOutIcon, UserIcon } from 'lucide-react';

function HeaderContent() {
  const { user, logout } = useAuth();
  
  if (!user) return (
    <div className="flex items-center gap-2">
      <div className="w-2 h-2 rounded-full bg-yellow-400" />
      <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Unauthorized</span>
    </div>
  );

  return (
    <div className="flex items-center gap-4">
      {/* Workspace Indicator */}
      <div className="hidden md:flex items-center gap-2 px-3 py-1.5 rounded-full bg-blue-500/10 border border-blue-500/20">
        <div className="w-2 h-2 rounded-full bg-blue-500 animate-pulse" />
        <span className="text-[10px] font-black text-blue-400 uppercase tracking-tighter">Workspace: {user.workspaceId}</span>
      </div>

      <div className="flex items-center gap-3 px-3 py-1.5 rounded-full bg-white/5 border border-white/10">
        <div className="w-5 h-5 rounded-full bg-primary/20 flex items-center justify-center">
            <UserIcon className="w-3 h-3 text-primary" />
        </div>
        <div className="flex flex-col -space-y-1">
            <span className="text-[10px] font-bold text-white uppercase tracking-tight">{user.username}</span>
            <span className="text-[8px] font-medium text-gray-400 uppercase tracking-widest">{user.role}</span>
        </div>
      </div>
      <div className="h-4 w-[1px] bg-white/10" />
      <Button 
        variant="ghost" 
        size="sm" 
        onClick={logout}
        className="h-8 text-gray-400 hover:text-red-400 hover:bg-red-400/10 gap-2 font-bold text-[10px] uppercase tracking-widest"
      >
        <LogOutIcon className="w-3.5 h-3.5" />
        Logout
      </Button>
    </div>
  );
}

export function ClientLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isLoginPage = pathname === '/login';

  if (isLoginPage) {
    return <AuthProvider>{children}</AuthProvider>;
  }

  return (
    <AuthProvider>
      <ProtectedRoute>
        <div className="flex flex-1 overflow-hidden">
          <Sidebar />
          <main className="flex-1 overflow-y-auto p-8 relative scroll-smooth h-[calc(100vh-64px)]">
            <div className="max-w-7xl mx-auto min-h-full">
              {children}
            </div>
          </main>
          <AIAssistantDrawer />
        </div>
      </ProtectedRoute>
    </AuthProvider>
  );
}

export { HeaderContent };
