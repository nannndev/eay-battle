import { useEffect, useRef } from 'react';

export interface CssBattleFrame {
  id: string;
  name: string;
  color: string;
  html: string | null;
  /** Partial HTML while the fighter is still streaming. */
  live?: string | null;
}

// Swaps the document in place on each message, so streaming never reloads (and flashes) the frame.
const LIVE_SHELL =
  '<!doctype html><html><head></head><body style="margin:0"></body><script>addEventListener("message",function(e){if(typeof e.data==="string")document.documentElement.innerHTML=e.data})</script></html>';

function LiveCanvas({ html, title }: { html: string; title: string }) {
  const ref = useRef<HTMLIFrameElement>(null);
  const send = () => ref.current?.contentWindow?.postMessage(html, '*');
  useEffect(send, [html]);
  return <iframe ref={ref} title={title} srcDoc={LIVE_SHELL} sandbox="allow-scripts" onLoad={send} className="h-full w-full border-0 bg-white" />;
}

export function CssBattleBoard({ frames }: { frames: readonly CssBattleFrame[] }) {
  return (
    <section className="overflow-hidden rounded-xl border border-white/10 bg-[#090909]">
      <div className="flex items-center justify-between gap-3 px-4 py-3">
        <p className="text-xs text-zinc-400">CSS battle</p>
        <p className="font-mono text-[11px] text-zinc-500">400 × 300 · HTML + CSS only</p>
      </div>
      <div
        className={`grid gap-6 px-4 pb-6 sm:px-6 ${
          frames.length === 2 ? 'md:grid-cols-2' : frames.length === 3 ? 'md:grid-cols-3' : 'md:grid-cols-2 xl:grid-cols-4'
        }`}
      >
        {frames.map((frame) => (
          <figure key={frame.id} className="mx-auto w-full max-w-[400px]">
            <figcaption className="mb-2 flex items-center justify-between gap-2 text-xs">
              <span className="truncate font-medium" style={{ color: frame.color }}>
                {frame.name}
              </span>
              <span className="font-mono text-[11px] text-zinc-500">{!frame.html && frame.live ? 'drawing…' : '400×300'}</span>
            </figcaption>
            <div className="aspect-[4/3] overflow-hidden rounded-md bg-white shadow-[0_0_0_1px_rgba(255,255,255,0.12)]">
              {frame.html ? (
                <iframe
                  title={`${frame.name} CSS battle`}
                  srcDoc={frame.html}
                  sandbox="allow-scripts"
                  className="h-full w-full border-0 bg-white"
                />
              ) : frame.live ? (
                <LiveCanvas html={frame.live} title={`${frame.name} CSS battle (drawing)`} />
              ) : (
                <div className="grid h-full place-items-center bg-[#111] font-mono text-[11px] text-zinc-500">
                  Drawing
                </div>
              )}
            </div>
          </figure>
        ))}
      </div>
    </section>
  );
}
