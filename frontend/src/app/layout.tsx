import './globals.css';
import type { Metadata } from 'next';
import { Inter } from 'next/font/google';

const inter = Inter({ subsets: ['latin'] });

export const metadata: Metadata = {
  title: 'KubeUI — Kubernetes Control Plane',
  description: 'A next-generation Kubernetes control panel with AI assistance.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className={`${inter.className} min-h-screen flex flex-col`}>
        <header className="h-16 glass sticky top-0 z-50 flex items-center px-6 justify-between border-b border-white/5">
          <div className="flex items-center gap-3">
            <div className="gradient-header w-8 h-8 rounded-lg flex items-center justify-center font-bold text-white shadow-lg shadow-primary/20">
              K
            </div>
            <span className="font-semibold text-lg tracking-tight">KubeUI</span>
          </div>
          <nav className="flex items-center gap-6">
            <div className="h-4 w-[1px] bg-white/10" />
            <div className="flex items-center gap-2">
              <div className="w-2 h-2 rounded-full bg-green-400 animate-pulse" />
              <span className="text-sm text-gray-400">Backend Connected</span>
            </div>
          </nav>
        </header>

        <div className="flex flex-1 overflow-hidden">
          <aside className="w-64 border-r border-white/5 bg-black/40 flex flex-col">
            <div className="p-4 flex flex-col gap-1">
              <div className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2 px-2">Navigation</div>
              <button className="flex items-center gap-3 px-3 py-2 rounded-md bg-white/5 text-white">
                Dashboard
              </button>
              <button className="flex items-center gap-3 px-3 py-2 rounded-md hover:bg-white/5 text-gray-400 hover:text-white transition-colors">
                Resources
              </button>
              <button className="flex items-center gap-3 px-3 py-2 rounded-md hover:bg-white/5 text-gray-400 hover:text-white transition-colors">
                Clusters
              </button>
            </div>
          </aside>

          <main className="flex-1 overflow-y-auto p-8">
            {children}
          </main>
        </div>
      </body>
    </html>
  );
}
