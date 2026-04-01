import './globals.css';
import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import { ClientLayout, HeaderContent } from '@/components/ClientLayout';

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
    <html lang="en" className="dark">
      <body className={`${inter.className} min-h-screen bg-black text-gray-200 antialiased flex flex-col`}>
        <header className="h-16 glass sticky top-0 z-50 flex items-center px-6 justify-between border-b border-white/5">
          <div className="flex items-center gap-3">
            <div className="gradient-header w-8 h-8 rounded-lg flex items-center justify-center font-bold text-white shadow-lg shadow-primary/20">
              K
            </div>
            <span className="font-semibold text-lg tracking-tight text-white uppercase tracking-[0.2em]">KubeUI</span>
          </div>
          <nav className="flex items-center gap-6">
            <HeaderContent />
          </nav>
        </header>

        <ClientLayout>
          {children}
        </ClientLayout>
      </body>
    </html>
  );
}
