import { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { Crown, Square } from 'lucide-react';
import type { BattleFighter, FighterResult } from '../../types/battle';
import type { FighterCharacter } from '../../types/character';
import { CharacterAvatar } from '../stage/CharacterAvatar';
import { extractRunnableHtml } from '../../lib/battle/htmlExtractor';
import { formatCost, formatMs, formatTokPerSec } from '../../lib/battle/metrics';
import { getSlotTheme } from '../../lib/battle/slotPalette';
import { MarkdownRenderer } from '../ui/MarkdownRenderer';
import { getProviderFromModelId, ProviderIcon } from '../ui/ProviderIcon';
import { LivePreviewFrame } from './LivePreviewFrame';

interface FighterSlotCardProps {
  fighter: BattleFighter;
  character: FighterCharacter;
  result: FighterResult;
  revealed: boolean;
  isWinner: boolean;
  eloDelta?: number;
  defaultPreviewMode?: boolean;
  tall?: boolean;
  canvas?: boolean;
  onAbort: () => void;
}

export function FighterSlotCard({
  fighter,
  character,
  result,
  revealed,
  isWinner,
  eloDelta,
  defaultPreviewMode = false,
  tall = false,
  canvas = false,
  onAbort,
}: FighterSlotCardProps) {
  const preview = useMemo(() => extractRunnableHtml(result.content), [result.content]);
  const bodyRef = useRef<HTMLDivElement>(null);
  const followLatest = useRef(true);
  const scrollingSelf = useRef(false);

  useEffect(() => {
    const body = bodyRef.current;
    if (!body || !followLatest.current) return;
    scrollingSelf.current = true;
    body.scrollTop = body.scrollHeight;
  }, [result.content, result.status]);
  const [viewMode, setViewMode] = useState<'code' | 'preview' | 'split'>(
    defaultPreviewMode ? 'preview' : 'code'
  );

  const settledPreview = preview && result.status === 'done' ? preview : null;
  const effectiveView = settledPreview ? viewMode : 'code';
  const provider = getProviderFromModelId(fighter.model);
  const slotTheme = getSlotTheme(fighter.slotId);
  const showIdentity = revealed;

  return (
    <motion.section
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
      className="cozy-card flex flex-col overflow-hidden transition-colors"
      style={{
        borderColor: isWinner
          ? 'var(--slot-c)'
          : result.status === 'error'
            ? 'rgba(248, 113, 113, 0.55)'
            : undefined,
      }}
    >
      {/* Colorful top player-corner trim bar */}
      <div
        aria-hidden="true"
        className="h-1 w-full"
        style={{ backgroundColor: isWinner ? 'var(--slot-c)' : character.primaryColor }}
      />

      {/* Header row */}
      <div className="flex items-center gap-3 border-b border-[var(--border-subtle)] px-4 py-3">
        <CharacterAvatar character={character} size="sm" className="!h-10 !w-10 shrink-0 !rounded-lg" />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span className="truncate text-sm font-medium" style={{ color: character.primaryColor }}>
              {character.name}
            </span>
            {showIdentity && <ProviderIcon provider={provider} size={14} />}
          </div>
          <div className="truncate text-xs text-[var(--text-muted)]">
            {showIdentity ? (
              <span className="font-mono text-[var(--text-secondary)]">{fighter.model}</span>
            ) : (
              `Slot ${fighter.slotId} · Hidden model`
            )}
            {showIdentity && fighter.skills && fighter.skills.length > 0
              ? ` · ${fighter.skills.map((skill) => `+${skill}`).join(' ')}`
              : ''}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2.5">
          {isWinner && (
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-400">
              <Crown size={14} aria-hidden="true" />
              <span>Winner</span>
            </span>
          )}
          {showIdentity && eloDelta !== undefined && eloDelta !== 0 && (
            <span
              className={`font-mono text-xs font-semibold tabular-nums ${
                eloDelta > 0 ? 'text-emerald-400' : 'text-rose-400'
              }`}
            >
              {eloDelta > 0 ? `+${eloDelta}` : eloDelta} ELO
            </span>
          )}
          {result.status === 'streaming' && (
            <button
              type="button"
              onClick={onAbort}
              aria-label={`Stop Fighter ${fighter.slotId}`}
              title="Stop stream"
              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-[var(--radius-sm)] border border-[var(--border-strong)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-rose-400 hover:border-rose-400/60 transition-colors"
            >
              <Square size={11} />
              <span>Stop</span>
            </button>
          )}
        </div>
      </div>

      {/* Telemetry & Preview Switcher row — clean unboxed tabular metadata */}
      <div className="px-4 py-2 border-b border-[var(--border-subtle)]/70 bg-[var(--bg-canvas)]/45 flex flex-wrap items-center justify-between gap-2 text-xs font-mono tabular-nums text-[var(--text-muted)]">
        <div className="flex items-center gap-2 flex-wrap">
          <span
            style={{
              color:
                result.status === 'streaming'
                  ? slotTheme.color
                  : result.status === 'done'
                    ? '#34d399'
                    : result.status === 'error'
                      ? '#fb7185'
                      : undefined,
            }}
          >
            {result.status === 'streaming'
              ? 'Casting'
              : result.status === 'done'
                ? 'Done'
                : result.status === 'aborted'
                  ? 'Stopped'
                  : result.status === 'error'
                    ? 'Error'
                    : 'Ready'}
          </span>
          <span aria-hidden="true">·</span>
          <span>TTFT {formatMs(result.ttftMs)}</span>
          <span aria-hidden="true">·</span>
          <span>{formatTokPerSec(result.tokensPerSec)}</span>
          <span aria-hidden="true">·</span>
          <span>{formatMs(result.durationMs)}</span>
          {result.completionTokens ? (
            <>
              <span aria-hidden="true">·</span>
              <span>{result.completionTokens} tok</span>
            </>
          ) : null}
          {result.estimatedCostUsd !== null && result.estimatedCostUsd !== undefined ? (
            <>
              <span aria-hidden="true">·</span>
              <span>{formatCost(result.estimatedCostUsd)}</span>
            </>
          ) : null}
        </div>

        {settledPreview && (
          <div className="flex items-center gap-1 p-0.5 rounded-lg bg-[var(--bg-elevated)] font-sans">
            {(['preview', 'code', 'split'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setViewMode(tab)}
                className={`px-2.5 py-0.5 text-[11px] font-semibold rounded-md transition-colors capitalize ${
                  effectiveView === tab
                    ? 'bg-[var(--bg-surface)] text-[var(--text-primary)]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Content body */}
      <div
        ref={bodyRef}
        onScroll={() => {
          if (scrollingSelf.current) {
            scrollingSelf.current = false;
            return;
          }
          const body = bodyRef.current;
          if (!body) return;
          followLatest.current = body.scrollHeight - body.scrollTop - body.clientHeight < 64;
        }}
        className={`min-h-[260px] flex-1 overflow-y-auto ${tall ? '' : 'max-h-[540px]'}`}
      >
        {result.status === 'error' ? (
          <div className="p-4 text-sm text-rose-400">
            Request failed: {result.error || 'Unknown gateway error'}
          </div>
        ) : result.status === 'streaming' && !result.content ? (
          <div className="p-5 space-y-2.5">
            <div className="h-3.5 w-3/4 rounded-md eay-shimmer" />
            <div className="h-3.5 w-full rounded-md eay-shimmer" />
            <div className="h-3.5 w-5/6 rounded-md eay-shimmer" />
          </div>
        ) : effectiveView === 'preview' && settledPreview ? (
          <LivePreviewFrame html={settledPreview.html} title={`Preview Fighter ${fighter.slotId}`} tall={tall} canvas={canvas} />
        ) : effectiveView === 'split' && settledPreview ? (
          <div className="grid grid-cols-1 divide-y divide-[var(--border-subtle)]">
            <LivePreviewFrame html={settledPreview.html} title={`Preview Fighter ${fighter.slotId}`} tall={tall} canvas={canvas} />
            <div className="p-4">
              <MarkdownRenderer content={result.content} />
            </div>
          </div>
        ) : (
          <div className="p-5">
            <MarkdownRenderer content={result.content || 'Awaiting prompt...'} />
          </div>
        )}
      </div>
    </motion.section>
  );
}
