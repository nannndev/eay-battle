import { useEffect, useRef, useState } from 'react';
import { Maximize2, Minimize2 } from 'lucide-react';

export interface ComparePane {
  id: string;
  name: string;
  color: string;
  html: string;
}

interface PreviewCompareProps {
  panes: readonly ComparePane[];
}

export function PreviewCompare({ panes }: PreviewCompareProps) {
  const stageRef = useRef<HTMLDivElement>(null);
  const [stageWidth, setStageWidth] = useState(0);
  const [ratio, setRatio] = useState(0.5);
  const [leftId, setLeftId] = useState(panes[0]?.id ?? '');
  const [rightId, setRightId] = useState(panes[1]?.id ?? panes[0]?.id ?? '');
  const [fullscreen, setFullscreen] = useState(false);

  useEffect(() => {
    if (!fullscreen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setFullscreen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [fullscreen]);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const measure = () => setStageWidth(stage.clientWidth);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(stage);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!panes.some((pane) => pane.id === leftId)) setLeftId(panes[0]?.id ?? '');
    const fallback = panes.find((pane) => pane.id !== leftId) ?? panes[0];
    if (!panes.some((pane) => pane.id === rightId) || rightId === leftId) {
      setRightId(fallback?.id ?? '');
    }
  }, [leftId, panes, rightId]);

  const left = panes.find((pane) => pane.id === leftId) ?? panes[0];
  const right = panes.find((pane) => pane.id === rightId) ?? panes[1];
  if (!left || !right) return null;

  const move = (clientX: number) => {
    const box = stageRef.current?.getBoundingClientRect();
    if (!box || box.width <= 0) return;
    setRatio(Math.min(1, Math.max(0, (clientX - box.left) / box.width)));
  };

  return (
    <section className={fullscreen ? 'fixed inset-0 z-[80] flex flex-col bg-[var(--bg-canvas)]' : 'cozy-card overflow-hidden'}>
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
        <p className="text-xs text-[var(--text-muted)]">Drag the bar to compare the rendered replies.</p>
        <div className="flex items-center gap-2">
        {panes.length > 2 && (
          <div className="flex items-center gap-2 text-xs">
            <label className="sr-only" htmlFor="compare-left">Left preview</label>
            <select
              id="compare-left"
              value={left.id}
              onChange={(event) => setLeftId(event.target.value)}
              className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-1"
            >
              {panes.filter((pane) => pane.id !== right.id).map((pane) => (
                <option key={pane.id} value={pane.id}>{pane.name}</option>
              ))}
            </select>
            <label className="sr-only" htmlFor="compare-right">Right preview</label>
            <select
              id="compare-right"
              value={right.id}
              onChange={(event) => setRightId(event.target.value)}
              className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-1"
            >
              {panes.filter((pane) => pane.id !== left.id).map((pane) => (
                <option key={pane.id} value={pane.id}>{pane.name}</option>
              ))}
            </select>
          </div>
        )}
        <button
          type="button"
          onClick={() => setFullscreen((value) => !value)}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] px-2.5 py-1 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
        >
          {fullscreen ? <Minimize2 size={13} /> : <Maximize2 size={13} />}
          {fullscreen ? 'Exit' : 'Fullscreen'}
        </button>
        </div>
      </div>
      <div ref={stageRef} className={fullscreen ? 'relative min-h-0 flex-1 bg-white' : 'relative h-[420px] bg-white'}>
        <iframe
          title={`${right.name} preview`}
          srcDoc={right.html}
          sandbox="allow-scripts"
          className="absolute inset-0 h-full w-full border-0"
        />
        <div className="absolute inset-y-0 left-0 overflow-hidden" style={{ width: `${ratio * 100}%` }}>
          <iframe
            title={`${left.name} preview`}
            srcDoc={left.html}
            sandbox="allow-scripts"
            className="absolute left-0 top-0 h-full border-0"
            style={{ width: stageWidth > 0 ? stageWidth : '100%' }}
          />
        </div>
        <div
          role="slider"
          tabIndex={0}
          aria-label="Compare divider"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(ratio * 100)}
          className="group absolute inset-y-0 z-10 flex w-8 -translate-x-1/2 cursor-ew-resize items-center justify-center outline-none"
          style={{ left: `${ratio * 100}%` }}
          onPointerDown={(event) => {
            event.currentTarget.setPointerCapture(event.pointerId);
            move(event.clientX);
          }}
          onPointerMove={(event) => {
            if (event.currentTarget.hasPointerCapture(event.pointerId)) move(event.clientX);
          }}
          onKeyDown={(event) => {
            if (event.key === 'ArrowLeft') setRatio((value) => Math.max(0, value - 0.04));
            if (event.key === 'ArrowRight') setRatio((value) => Math.min(1, value + 0.04));
          }}
        >
          <span className="h-full w-0.5 bg-[var(--text-primary)]/80 shadow" />
          <span className="absolute top-1/2 h-8 w-8 -translate-y-1/2 rounded-full border border-[var(--border-strong)] bg-[var(--bg-surface)] shadow group-focus-visible:ring-2 group-focus-visible:ring-[var(--accent)]" />
        </div>
        <span
          className="pointer-events-none absolute left-3 top-3 rounded-md px-2 py-1 text-xs font-medium text-white"
          style={{ background: left.color }}
        >
          {left.name}
        </span>
        <span
          className="pointer-events-none absolute right-3 top-3 rounded-md px-2 py-1 text-xs font-medium text-white"
          style={{ background: right.color }}
        >
          {right.name}
        </span>
      </div>
    </section>
  );
}
