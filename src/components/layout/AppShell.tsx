import type { ReactNode } from 'react';
import { TopNav } from './TopNav';

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen flex flex-col text-[var(--text-primary)]">
      <TopNav />
      <main className="flex-1 w-full max-w-[1320px] mx-auto px-4 sm:px-6 py-4 sm:py-5">
        {children}
      </main>
    </div>
  );
}
