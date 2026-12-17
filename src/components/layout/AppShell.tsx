import type { ReactNode } from 'react';
import { TopNav } from './TopNav';
import { useGateway } from '../../hooks/useGatewayConnection';

export function AppShell({ children }: { children: ReactNode }) {
  const { persistenceError } = useGateway();

  return (
    <div className="flex min-h-screen flex-col text-[var(--text-primary)]">
      <TopNav />
      {persistenceError && (
        <div className="border-b border-amber-500/30 bg-amber-500/10 px-4 py-2 text-center text-xs text-[var(--text-primary)]">
          {persistenceError}
        </div>
      )}
      <main className="mx-auto w-full max-w-[1180px] flex-1 px-4 py-6 sm:px-6">{children}</main>
    </div>
  );
}
