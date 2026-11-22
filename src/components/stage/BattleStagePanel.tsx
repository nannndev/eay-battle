import { useEffect, useState } from 'react';
import { Pause, Play, Sparkles, Volume2, VolumeX, Zap } from 'lucide-react';
import type { SlotId } from '../../types/battle';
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
  onOpenForge: (slotId: SlotId) => void;
  onHitTarget: (attackerSlot: SlotId, victimSlot: SlotId) => void;
}

export function BattleStagePanel({
  fighters,
  soundEnabled,
  onToggleSound,
  theme,
  battleEvent,
  isBattleStreaming,
  onOpenForge,
  onHitTarget,
}: BattleStagePanelProps) {
  const [autoDuel, setAutoDuel] = useState(false);
  const [activeEvent, setActiveEvent] = useState<ArenaBattleEventEnvelope | null>(null);

  useEffect(() => {
    if (battleEvent) {
      setActiveEvent(battleEvent);
    }
  }, [battleEvent]);

  const handleManualWhip = () => {
    const attackerSlotId = fighters[0]?.slotId ?? 'A';
    setActiveEvent({
      id: Date.now() + Math.random(),
      event: {
        type: 'manual_whip',
        attackerSlotId,
        counterWhip: true,
      },
    });
  };

  return (
    <section className="stage-frame relative">
      {/* Live Animated Round-Robot Whip Stage */}
      <WhipArenaCanvas
        fighters={fighters}
        autoDuel={autoDuel}
        soundEnabled={soundEnabled}
        theme={theme}
        battleEvent={activeEvent}
        isBattleStreaming={isBattleStreaming}
        onHitTarget={onHitTarget}
      />

      {/* Floating Arcade Controls Dock — Bottom Left of Stage */}
      <div className="absolute bottom-3 left-3.5 z-10 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={handleManualWhip}
          className="cozy-cta inline-flex items-center gap-1.5 px-4 py-2 text-xs font-extrabold rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-foreground)] whitespace-nowrap"
        >
          <Zap size={13} />
          <span>Pecut!</span>
        </button>

        <button
          type="button"
          onClick={() => setAutoDuel((a) => !a)}
          className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-xl border backdrop-blur-md transition-colors whitespace-nowrap ${
            autoDuel
              ? 'border-[var(--slot-b)]/65 bg-[var(--bg-surface)]/92 text-[var(--slot-b)]'
              : 'border-[var(--border-subtle)] bg-[var(--bg-surface)]/84 text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
          }`}
        >
          {autoDuel ? <Pause size={12} /> : <Play size={12} />}
          <span>{autoDuel ? 'Auto Duel' : 'Auto Off'}</span>
        </button>

        <button
          type="button"
          onClick={() => onOpenForge('A')}
          className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-xl border border-[var(--border-subtle)] hover:border-[var(--border-strong)] bg-[var(--bg-surface)]/84 backdrop-blur-md text-[var(--text-primary)] transition-colors whitespace-nowrap"
        >
          <Sparkles size={12} className="text-[var(--slot-d)]" />
          <span>Karakter</span>
        </button>

        <button
          type="button"
          onClick={onToggleSound}
          aria-label={soundEnabled ? 'Mute sound effects' : 'Enable sound effects'}
          title={soundEnabled ? 'Suara aktif' : 'Suara mati'}
          className="p-2 rounded-xl border border-[var(--border-subtle)] hover:border-[var(--border-strong)] bg-[var(--bg-surface)]/84 backdrop-blur-md text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
        >
          {soundEnabled ? <Volume2 size={14} /> : <VolumeX size={14} />}
        </button>
      </div>
    </section>
  );
}
