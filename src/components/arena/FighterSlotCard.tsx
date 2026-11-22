import { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { Crown, Square } from 'lucide-react';
import type { BattleFighter, FighterResult } from '../../types/battle';
import type { FighterCharacter } from '../../types/character';
import { extractRunnableHtml } from '../../lib/battle/htmlExtractor';
import { formatCost, formatMs, formatTokPerSec } from '../../lib/battle/metrics';
import { getSlotTheme } from '../../lib/battle/slotPalette';
import { MarkdownRenderer } from '../ui/MarkdownRenderer';
import { getProviderFromModelId, ProviderIcon } from '../ui/ProviderIcon';
import { CharacterAvatar } from '../stage/CharacterAvatar';
import { LivePreviewFrame } from './LivePreviewFrame';

interface FighterSlotCardProps {
  fighter: BattleFighter;
  character: FighterCharacter;
  result: FighterResult;
  revealed: boolean;
  isWinner: boolean;
  eloDelta?: number;
  defaultPreviewMode?: boolean;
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
  onAbort,
}: FighterSlotCardProps) {
  const preview = useMemo(() => extractRunnableHtml(result.content), [result.content]);
  const [viewMode, setViewMode] = useState<'code' | 'preview' | 'split'>(
    defaultPreviewMode ? 'preview' : 'code'
  );

  const effectiveView = preview ? viewMode : 'code';
  const provider = getProviderFromModelId(fighter.model);
  const slotTheme = getSlotTheme(fighter.slotId);
  const showIdentity = revealed;

  return (
    <motion.section
      layout
      initial={{ opacity: 0, y: 10 }}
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
      <div className="px-4 py-3 border-b border-[var(--border-subtle)] flex items-center justify-between gap-3">
        <div className="min-w-0 flex items-center gap-3">
          <CharacterAvatar character={character} size="sm" />

          {showIdentity ? (
            <motion.div
              initial={{ opacity: 0, x: -4 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.2 }}
              className="min-w-0"
            >
              <div className="flex items-center gap-1.5">
                <span
                  className="font-display text-sm font-bold"
                  style={{ color: character.primaryColor }}
                >
                  {character.name}
                </span>
                <span className="text-xs text-[var(--text-muted)]" aria-hidden="true">·</span>
                <ProviderIcon provider={provider} size={14} />
                <span className="text-xs font-mono font-semibold text-[var(--text-primary)] truncate">
                  {fighter.model}
                </span>
              </div>
              {fighter.skills && fighter.skills.length > 0 && (
                <div className="text-[11px] font-mono text-[var(--text-muted)] truncate">
                  {fighter.skills.map((s) => `+${s}`).join(' ')}
                </div>
              )}
            </motion.div>
          ) : (
            <div className="min-w-0">
              <div className="font-display text-sm font-bold text-[var(--text-primary)]">
                {character.name} <span className="text-[var(--text-muted)] font-normal">({fighter.slotId})</span>
              </div>
              <div className="text-xs text-[var(--text-muted)]">
                {character.title} · Hidden Model
              </div>
            </div>
          )}
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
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

        {preview && (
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
      <div className="flex-1 min-h-[260px] max-h-[540px] overflow-y-auto">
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
        ) : effectiveView === 'preview' && preview ? (
          <LivePreviewFrame html={preview.html} title={`Preview Fighter ${fighter.slotId}`} />
        ) : effectiveView === 'split' && preview ? (
          <div className="grid grid-cols-1 divide-y divide-[var(--border-subtle)]">
            <LivePreviewFrame html={preview.html} title={`Preview Fighter ${fighter.slotId}`} />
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
