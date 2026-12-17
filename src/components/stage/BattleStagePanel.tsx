import { Volume2, VolumeX } from 'lucide-react';
import {
  WhipArenaCanvas,
  type ArenaBattleEventEnvelope,
  type StageFighterState,
} from './WhipArenaCanvas';

interface BattleStagePanelProps {
  fighters: StageFighterState[];
  soundEnabled: boolean;
  onToggleSound: () => void;
  theme: 'dark' | 'light';
  battleEvent: ArenaBattleEventEnvelope | null;
  isBattleStreaming: boolean;
  statusLabel: string;
  collapsed: boolean;
  onToggleCollapsed: () => void;
  onHitTarget: (attackerSlot: import('../../types/battle').SlotId, victimSlot: import('../../types/battle').SlotId) => void;
}

export function BattleStagePanel({
  fighters,
  soundEnabled,
  onToggleSound,
  theme,
  battleEvent,
  isBattleStreaming,
  statusLabel,
  collapsed,
  onToggleCollapsed,
  onHitTarget,
}: BattleStagePanelProps) {
  if (collapsed) {
    return (
      <section className="stage-frame flex items-center justify-between gap-3 px-3 py-2">
        <p className="min-w-0 truncate text-xs text-[var(--text-secondary)]">{statusLabel}</p>
        <button
          type="button"
          onClick={onToggleCollapsed}
          className="shrink-0 rounded-lg border border-[var(--border-subtle)] px-2.5 py-1 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
        >
          Show arena
        </button>
      </section>
    );
  }

  return (
    <section className="stage-frame relative overflow-hidden">
      <div className="flex items-center justify-between gap-3 border-b border-[var(--border-subtle)] px-3 py-2">
        <p className="min-w-0 truncate text-xs text-[var(--text-secondary)]">{statusLabel}</p>
        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={onToggleCollapsed}
            className="rounded-lg px-2 py-1 text-xs text-[var(--text-muted)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
          >
            Hide arena
          </button>
          <button
            type="button"
            onClick={onToggleSound}
            aria-label={soundEnabled ? 'Mute fight sounds' : 'Enable fight sounds'}
            className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
          >
            {soundEnabled ? <Volume2 size={14} /> : <VolumeX size={14} />}
          </button>
        </div>
      </div>
      <WhipArenaCanvas
        fighters={fighters}
        autoDuel={isBattleStreaming}
        soundEnabled={soundEnabled}
        theme={theme}
        battleEvent={battleEvent}
        isBattleStreaming={isBattleStreaming}
        onHitTarget={onHitTarget}
      />
      <p className="border-t border-[var(--border-subtle)] px-3 py-1.5 text-center text-[11px] text-[var(--text-muted)]">
        A / D or arrows to move · click a fighter to whip
      </p>
    </section>
  );
}
