import { useState } from 'react';
import { RotateCw } from 'lucide-react';

interface LivePreviewFrameProps {
  html: string;
  title: string;
  tall?: boolean;
  canvas?: boolean;
}

export function LivePreviewFrame({ html, title, tall = false, canvas = false }: LivePreviewFrameProps) {
  const [reloadKey, setReloadKey] = useState(0);

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center justify-between px-3 py-1.5 border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)]/60 text-[11px] font-mono text-[var(--text-muted)]">
        <span>Sandboxed Preview · allow-scripts only</span>
        <button
          type="button"
          onClick={() => setReloadKey((k) => k + 1)}
          aria-label="Reload preview"
          title="Reload preview"
          className="inline-flex items-center gap-1 text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors"
        >
          <RotateCw size={12} />
          <span>Reload</span>
        </button>
      </div>
      <iframe
        key={reloadKey}
        title={title}
        srcDoc={html}
        sandbox="allow-scripts"
        className={`preview-in w-full border-0 bg-white ${canvas ? 'aspect-[4/3] h-auto' : tall ? 'h-[560px]' : 'h-[360px]'}`}
      />
    </div>
  );
}
