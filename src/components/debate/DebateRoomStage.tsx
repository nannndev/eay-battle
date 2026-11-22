import { useEffect, useMemo, useState } from 'react';
import {
  AudioLines,
  ChevronLeft,
  ChevronRight,
  Dices,
  Expand,
  Mic,
  Sofa,
  Tv,
  X,
} from 'lucide-react';
import type { DebateTurn, JudgeVerdict } from '../../types/battle';
import type { CharacterHeadgear } from '../../types/character';
import type { DebateParticipant } from '../../hooks/useDebateRunner';
import { formatMs } from '../../lib/battle/metrics';
import { RoundRobotSvg } from '../stage/CharacterAvatar';
import { MarkdownRenderer } from '../ui/MarkdownRenderer';

export type DebateSetScene = 'podium' | 'desk' | 'lounge';

interface DebateRoomStageProps {
  presetId: string;
  topic: string;
  participants: DebateParticipant[];
  turns: DebateTurn[];
  isRunning: boolean;
  verdict: JudgeVerdict | null;
  onSelectTurn: (turn: DebateTurn) => void;
}

const DEBATER_COLORS: {
  primary: string;
  accent: string;
  headgear: CharacterHeadgear;
}[] = [
  { primary: '#fb7185', accent: '#fde047', headgear: 'hood' },
  { primary: '#2dd4bf', accent: '#38bdf8', headgear: 'visor_helm' },
  { primary: '#fbbf24', accent: '#fb7185', headgear: 'fox_mask' },
  { primary: '#818cf8', accent: '#f472b6', headgear: 'goggles' },
];

const SET_SCENES: {
  id: DebateSetScene;
  label: string;
  subtitle: string;
  icon: typeof Mic;
}[] = [
  {
    id: 'podium',
    label: 'Podium Debat',
    subtitle: 'Karakter berdiri di podium kayu hangat dengan mikrofon aktif',
    icon: Mic,
  },
  {
    id: 'desk',
    label: 'Meja Panel',
    subtitle: 'Karakter duduk rapi di balik meja diskusi panjang dengan monitor & kopi',
    icon: Tv,
  },
  {
    id: 'lounge',
    label: 'Cozy Lounge',
    subtitle: 'Set obrolan santai di sofa studio dengan lampu hangat & meja kopi',
    icon: Sofa,
  },
];

const GOLD_OVERLAY_PARTICLES = Array.from({ length: 18 }, (_, i) => ({
  id: i,
  leftPct: (i * 17.3 + 4) % 92 + 4,
  topPct: (i * 23.7 + 12) % 76 + 10,
  size: i % 3 === 0 ? 5 : 3,
  dur: `${3.0 + (i % 4) * 0.65}s`,
  delay: `${(i % 6) * 0.42}s`,
}));

function stripMarkdownSnippet(text: string, maxLen = 140): string {
  const clean = text
    .replace(/```[\s\S]*?```/g, '[kode]')
    .replace(/[#*_>`~]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (clean.length <= maxLen) return clean;
  return `${clean.slice(0, maxLen).trimEnd()}…`;
}

export function DebateRoomStage({
  presetId,
  topic,
  participants,
  turns,
  isRunning,
  verdict,
  onSelectTurn,
}: DebateRoomStageProps) {
  const [scene, setScene] = useState<DebateSetScene>('podium');
  const [showVoiceSoon, setShowVoiceSoon] = useState(false);

  // Automatically pick a fitting set when preset changes
  useEffect(() => {
    if (presetId.includes('roast') || presetId.includes('mafia')) {
      setScene('lounge');
    } else if (presetId.includes('red-blue') || presetId.includes('security')) {
      setScene('desk');
    } else {
      setScene('podium');
    }
  }, [presetId]);

  const handleRandomSet = () => {
    const others = SET_SCENES.filter((s) => s.id !== scene);
    const pick = others[Math.floor(Math.random() * others.length)] ?? SET_SCENES[0];
    setScene(pick.id);
  };

  const streamingTurn = useMemo(
    () => [...turns].reverse().find((t) => t.status === 'streaming') ?? null,
    [turns]
  );

  const latestTurnByFighter = useMemo(() => {
    const map = new Map<number, DebateTurn>();
    for (const t of turns) {
      if (t.fighterIndex >= 0) {
        map.set(t.fighterIndex, t);
      }
    }
    return map;
  }, [turns]);

  const latestModerator = useMemo(
    () => [...turns].reverse().find((t) => t.status === 'interjection') ?? null,
    [turns]
  );

  const currentSceneMeta = SET_SCENES.find((s) => s.id === scene) ?? SET_SCENES[0];
  const gridColsClass =
    participants.length === 2 ? 'grid-cols-1 md:grid-cols-2' : 'grid-cols-1 md:grid-cols-3';

  return (
    <section className="stage-frame">
      {/* Studio Set Toolbar */}
      <div className="px-4 py-3 border-b border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h2 className="font-display text-sm font-bold text-[var(--text-primary)] truncate">
              Stage Set: {currentSceneMeta.label}
            </h2>
            <span className="text-xs font-mono text-[var(--accent)]">
              {isRunning ? '· ON AIR' : turns.length > 0 ? `· ${turns.length} Turn` : '· Standby'}
            </span>
          </div>
          <p className="text-[11px] text-[var(--text-muted)] truncate">
            {currentSceneMeta.subtitle} · Klik bubble chat karakter untuk baca argumen penuh
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Set Switcher: Podium / Meja Panel / Cozy Lounge */}
          <div className="flex items-center p-1 rounded-[var(--radius-sm)] bg-[var(--bg-elevated)] border border-[var(--border-subtle)]">
            {SET_SCENES.map((item) => {
              const Icon = item.icon;
              const active = scene === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setScene(item.id)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <Icon size={12} aria-hidden="true" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={handleRandomSet}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-[var(--radius-sm)] border border-[var(--border-subtle)] hover:border-[var(--accent)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors whitespace-nowrap"
          >
            <Dices size={13} className="text-[var(--accent)]" />
            <span>Random Set</span>
          </button>

          <button
            type="button"
            onClick={() => setShowVoiceSoon((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-[var(--radius-sm)] border transition-colors whitespace-nowrap ${
              showVoiceSoon
                ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--text-primary)]'
                : 'border-[var(--border-subtle)] hover:border-[var(--accent)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <AudioLines size={13} className="text-[var(--accent)]" />
            <span>Voice Mode</span>
            <span className="font-mono text-[10px] uppercase tracking-wider text-[var(--accent)] font-bold">
              Soon
            </span>
          </button>
        </div>
      </div>

      {/* Expandable Voice Mode (Coming Soon) Studio Preview */}
      {showVoiceSoon && (
        <div className="px-5 py-3.5 border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)]/75 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start sm:items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-[var(--accent-soft)] text-[var(--accent)] flex items-center justify-center shrink-0">
              <AudioLines size={16} aria-hidden="true" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-display text-xs font-bold text-[var(--text-primary)]">
                  Live Voice Debate &amp; Speech-to-Speech
                </span>
                <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[var(--accent)]">
                  Coming Soon
                </span>
              </div>
              <p className="text-xs text-[var(--text-muted)]">
                Setiap karakter robot akan punya suara sintetis unik, intonasi debat real-time, dan interjeksi moderator via mikrofon langsung lewat <code className="font-mono">eay-gateway</code>.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {participants.map((p, idx) => {
              const palette = DEBATER_COLORS[idx % DEBATER_COLORS.length];
              const voiceProfiles = ['Nova Vocal', 'Orion Deep', 'Kitsune Crisp', 'Echo Synth'];
              return (
                <div
                  key={`${p.name}-voice-${idx}`}
                  className="px-2.5 py-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] flex items-center gap-2 text-[11px]"
                >
                  <span
                    className="font-bold truncate max-w-[90px]"
                    style={{ color: palette.primary }}
                  >
                    {p.name}
                  </span>
                  <span className="text-[var(--text-muted)]">·</span>
                  <span className="font-mono text-[var(--text-secondary)]">
                    {voiceProfiles[idx % voiceProfiles.length]}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Studio Backdrop & Character Set */}
      <div className="relative px-5 sm:px-8 pt-6 pb-8 bg-gradient-to-b from-[var(--bg-elevated)]/75 via-[var(--bg-canvas)]/90 to-[var(--bg-surface)] overflow-hidden">
        {/* Subtle Architectural Studio Backdrop Wall */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-44 opacity-30"
          style={{
            backgroundImage:
              'radial-gradient(36rem 16rem at 50% 0%, var(--accent-soft), transparent 75%)',
          }}
        />

        {/* Subtle Gold Particle Overlay across stage when a winner is crowned */}
        {Boolean(verdict?.winner) && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-30 overflow-hidden"
          >
            {GOLD_OVERLAY_PARTICLES.map((pt) => (
              <span
                key={pt.id}
                className="eay-gold-particle absolute rounded-full"
                style={
                  {
                    left: `${pt.leftPct}%`,
                    top: `${pt.topPct}%`,
                    width: `${pt.size}px`,
                    height: `${pt.size}px`,
                    backgroundColor: pt.id % 2 === 0 ? '#fef08a' : '#fbbf24',
                    boxShadow: '0 0 8px rgba(251, 191, 36, 0.75)',
                    '--gold-dur': pt.dur,
                    '--gold-delay': pt.delay,
                  } as React.CSSProperties
                }
              />
            ))}
          </div>
        )}

        {/* Top Studio Topic Screen / Banner */}
        <div className="relative z-10 max-w-2xl mx-auto mb-7 rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)]/95 px-5 py-3 shadow-sm text-center">
          <div className="flex items-center justify-center gap-2 text-[10px] font-mono uppercase tracking-wider text-[var(--accent)] font-bold">
            <span>Topik Debat</span>
            {turns.length > 0 && (
              <span>· Ronde {turns[turns.length - 1]?.round ?? 1}</span>
            )}
          </div>
          <p className="mt-0.5 font-display text-xs sm:text-sm font-bold text-[var(--text-primary)] line-clamp-2">
            {topic || 'Pilih atau ketik topik debat di bawah untuk memulai'}
          </p>
          {latestModerator && (
            <button
              type="button"
              onClick={() => onSelectTurn(latestModerator)}
              className="mt-1.5 text-[11px] font-medium text-[var(--accent)] hover:underline truncate max-w-full inline-block"
            >
              Interjeksi Moderator: “{stripMarkdownSnippet(latestModerator.content, 65)}”
            </button>
          )}
        </div>

        {/* Characters + Speech Bubbles + Set Furniture */}
        <div className={`relative z-10 grid gap-6 max-w-5xl mx-auto items-end ${gridColsClass}`}>
          {participants.map((p, idx) => {
            const palette = DEBATER_COLORS[idx % DEBATER_COLORS.length];
            const latestTurn = latestTurnByFighter.get(idx);
            const isSpeaking = streamingTurn?.fighterIndex === idx;
            const isWinner =
              Boolean(verdict?.winner) &&
              (verdict!.winner.toLowerCase().includes(p.name.toLowerCase()) ||
                verdict!.winner.toLowerCase().includes(p.roleLabel.toLowerCase()));
            const isReceded = Boolean(verdict?.winner) && !isWinner;

            return (
              <div
                key={`${p.name}-${idx}`}
                className={`relative flex flex-col items-center transition-opacity duration-500 ${
                  isReceded ? 'opacity-70' : 'opacity-100'
                }`}
              >
                {/* Overhead Volumetric Spotlight Beam illuminating the Winner's Podium */}
                {isWinner && (
                  <>
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute -top-28 bottom-0 left-1/2 -translate-x-1/2 w-[118%] -z-10"
                      style={{
                        clipPath: 'polygon(36% 0%, 64% 0%, 100% 100%, 0% 100%)',
                        background:
                          'linear-gradient(180deg, rgba(254, 243, 199, 0.32) 0%, rgba(251, 191, 36, 0.14) 62%, rgba(251, 191, 36, 0.02) 100%)',
                      }}
                    />
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute -bottom-3 left-1/2 -translate-x-1/2 w-56 h-10 rounded-full blur-xl -z-10"
                      style={{
                        background:
                          'radial-gradient(circle, rgba(251, 191, 36, 0.45) 0%, transparent 72%)',
                      }}
                    />
                  </>
                )}
                {/* 1. Interactive Character Speech Bubble */}
                <button
                  type="button"
                  disabled={!latestTurn}
                  onClick={() => {
                    if (latestTurn) onSelectTurn(latestTurn);
                  }}
                  className={`group relative w-full text-left rounded-2xl p-4 border transition-all mb-4 ${
                    latestTurn
                      ? 'cursor-pointer hover:-translate-y-0.5 bg-[var(--bg-surface)]'
                      : 'cursor-default bg-[var(--bg-surface)]/75'
                  }`}
                  style={{
                    borderColor: isSpeaking
                      ? palette.primary
                      : latestTurn
                        ? 'var(--border-strong)'
                        : 'var(--border-subtle)',
                    boxShadow: isSpeaking
                      ? `0 0 0 2px ${palette.primary}33, var(--card-shadow)`
                      : 'var(--card-shadow)',
                  }}
                >
                  <div className="flex items-center justify-between gap-2 text-[11px] mb-1.5">
                    <span className="font-bold truncate" style={{ color: palette.primary }}>
                      {p.roleLabel}
                    </span>
                    <span className="font-mono text-[var(--text-muted)] shrink-0">
                      {isSpeaking
                        ? 'Sedang Bicara...'
                        : latestTurn
                          ? `Ronde ${latestTurn.round}`
                          : 'Siap'}
                    </span>
                  </div>

                  {latestTurn ? (
                    <>
                      <p className="text-xs text-[var(--text-secondary)] leading-relaxed min-h-[54px]">
                        {latestTurn.content
                          ? stripMarkdownSnippet(latestTurn.content, 155)
                          : 'Menyusun argumen...'}
                      </p>
                      <div className="mt-2.5 pt-2 border-t border-[var(--border-subtle)] flex items-center justify-between text-[11px]">
                        <span className="font-mono text-[var(--text-muted)] truncate">
                          {latestTurn.durationMs ? formatMs(latestTurn.durationMs) : 'Live stream'}
                        </span>
                        <span className="inline-flex items-center gap-1 font-semibold text-[var(--accent)] group-hover:underline shrink-0">
                          <Expand size={11} />
                          <span>Lihat Detail</span>
                        </span>
                      </div>
                    </>
                  ) : (
                    <p className="text-xs text-[var(--text-muted)] italic min-h-[54px] flex items-center">
                      “{p.stance}”
                    </p>
                  )}

                  {/* Speech Bubble Tail pointing to the robot */}
                  <span
                    aria-hidden="true"
                    className="absolute -bottom-2 left-1/2 -translate-x-1/2 w-3.5 h-3.5 rotate-45 bg-[var(--bg-surface)] border-r border-b"
                    style={{
                      borderColor: isSpeaking
                        ? palette.primary
                        : latestTurn
                          ? 'var(--border-strong)'
                          : 'var(--border-subtle)',
                    }}
                  />
                </button>

                {/* 2. Character + Set Furniture (Podium / Desk / Cozy Lounge) */}
                {scene === 'podium' && (
                  <div className="w-full flex flex-col items-center">
                    {/* Standing Round Robot behind Podium */}
                    <div
                      className={`relative w-24 h-24 -mb-6 z-10 transition-transform duration-300 ${
                        isSpeaking ? '-translate-y-1.5 scale-105' : ''
                      }`}
                    >
                      <RoundRobotSvg
                        primaryColor={palette.primary}
                        accentColor={palette.accent}
                        headgear={isWinner ? 'crown' : palette.headgear}
                        expression={isWinner ? 'happy' : isSpeaking ? 'talking' : 'normal'}
                        label={`${p.name} di podium`}
                      />
                    </div>

                    {/* Broadcast Lectern / Podium with Gooseneck Mic */}
                    <div className="relative z-20 w-44 sm:w-48">
                      {/* Dual Gooseneck Microphones on Podium Top */}
                      <svg
                        viewBox="0 0 180 28"
                        className="w-full h-7 overflow-visible pointer-events-none"
                        aria-hidden="true"
                      >
                        <path
                          d="M 58 28 Q 52 8 68 6"
                          fill="none"
                          stroke="var(--text-muted)"
                          strokeWidth="2.2"
                          strokeLinecap="round"
                        />
                        <ellipse
                          cx="71"
                          cy="6"
                          rx="4.5"
                          ry="3"
                          fill={isSpeaking ? palette.primary : 'var(--text-secondary)'}
                        />
                        <path
                          d="M 122 28 Q 128 8 112 6"
                          fill="none"
                          stroke="var(--text-muted)"
                          strokeWidth="2.2"
                          strokeLinecap="round"
                        />
                        <ellipse
                          cx="109"
                          cy="6"
                          rx="4.5"
                          ry="3"
                          fill={isSpeaking ? palette.primary : 'var(--text-secondary)'}
                        />
                      </svg>

                      {/* Podium Slanted Top Shelf */}
                      <div
                        className="h-3.5 rounded-t-lg border-2 border-b-0 bg-[var(--bg-elevated)]"
                        style={{
                          borderColor: isWinner
                            ? '#fbbf24'
                            : isSpeaking
                              ? palette.primary
                              : 'var(--border-strong)',
                        }}
                      />

                      {/* Podium Front Column with Emblem & Nameplate */}
                      <div
                        className="mx-2 rounded-b-xl border-2 bg-[var(--bg-surface)] px-3 py-3 text-center shadow-md"
                        style={{
                          borderColor: isWinner
                            ? '#fbbf24'
                            : isSpeaking
                              ? palette.primary
                              : 'var(--border-strong)',
                          boxShadow: isWinner
                            ? '0 0 24px -4px rgba(251, 191, 36, 0.45)'
                            : undefined,
                        }}
                      >
                        <div
                          className="mx-auto mb-1.5 w-8 h-1.5 rounded-full"
                          style={{ backgroundColor: palette.primary }}
                        />
                        <div
                          className="font-display text-sm font-extrabold truncate"
                          style={{ color: palette.primary }}
                        >
                          {p.name} {isWinner ? '★' : ''}
                        </div>
                        <div className="text-[11px] font-mono text-[var(--text-muted)] truncate">
                          {p.model}
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {scene === 'desk' && (
                  <div className="w-full flex flex-col items-center">
                    {/* Seated Round Robot behind Studio Desk */}
                    <div className="relative flex items-end justify-center w-full">
                      {/* High-backed studio chair silhouette behind robot */}
                      <div
                        aria-hidden="true"
                        className="w-24 h-20 rounded-t-2xl border-2 border-b-0 bg-[var(--bg-elevated)]/85 flex items-start justify-center pt-2"
                        style={{ borderColor: 'var(--border-strong)' }}
                      >
                        <div
                          className="w-10 h-1.5 rounded-full opacity-60"
                          style={{ backgroundColor: palette.primary }}
                        />
                      </div>

                      <div
                        className={`absolute -top-4 w-24 h-24 z-10 transition-transform duration-300 ${
                          isSpeaking ? '-translate-y-1.5 scale-105' : ''
                        }`}
                      >
                        <RoundRobotSvg
                          primaryColor={palette.primary}
                          accentColor={palette.accent}
                          headgear={isWinner ? 'crown' : palette.headgear}
                          expression={isWinner ? 'happy' : isSpeaking ? 'talking' : 'normal'}
                          label={`${p.name} duduk di meja panel`}
                        />
                      </div>
                    </div>

                    {/* Studio Desk Surface with Laptop, Coffee Mug & Broadcast Mic */}
                    <div
                      className="relative z-20 w-full rounded-xl border-2 bg-[var(--bg-surface)] px-4 pt-3 pb-3.5 shadow-md"
                      style={{ borderColor: isSpeaking ? palette.primary : 'var(--border-strong)' }}
                    >
                      {/* Props sitting on top edge of desk */}
                      <div
                        aria-hidden="true"
                        className="absolute -top-6 inset-x-6 flex items-end justify-between pointer-events-none"
                      >
                        {/* Warm Coffee Mug */}
                        <div className="flex flex-col items-center">
                          <div className="w-3.5 h-4 rounded-b-md border border-[var(--border-strong)] bg-[var(--bg-elevated)]" />
                        </div>

                        {/* Laptop Backplate with glowing logo dot */}
                        <div className="w-14 h-8 rounded-t-md border-2 border-b-0 border-[var(--border-strong)] bg-[var(--bg-elevated)] flex items-center justify-center">
                          <span
                            className="w-2 h-2 rounded-full"
                            style={{ backgroundColor: palette.primary }}
                          />
                        </div>

                        {/* Desk Broadcast Mic */}
                        <div className="flex flex-col items-center">
                          <div
                            className="w-2.5 h-3.5 rounded-full"
                            style={{
                              backgroundColor: isSpeaking
                                ? palette.primary
                                : 'var(--text-muted)',
                            }}
                          />
                          <div className="w-0.5 h-2.5 bg-[var(--border-strong)]" />
                        </div>
                      </div>

                      {/* Desk Front Nameplate */}
                      <div className="flex items-center justify-between gap-2 pt-0.5">
                        <div className="min-w-0">
                          <div
                            className="font-display text-sm font-extrabold truncate"
                            style={{ color: palette.primary }}
                          >
                            {p.name} {isWinner ? '★' : ''}
                          </div>
                          <div className="text-[11px] font-mono text-[var(--text-muted)] truncate">
                            {p.model}
                          </div>
                        </div>
                        <span
                          className="px-2 py-0.5 text-[10px] font-mono font-bold rounded-md border"
                          style={{
                            borderColor: palette.primary,
                            color: palette.primary,
                            backgroundColor: 'var(--bg-canvas)',
                          }}
                        >
                          MEJA {idx + 1}
                        </span>
                      </div>
                    </div>
                  </div>
                )}

                {scene === 'lounge' && (
                  <div className="w-full flex flex-col items-center">
                    {/* Cozy Armchair + Seated Round Robot + Side Lamp/Table */}
                    <div className="relative w-52 flex flex-col items-center">
                      {/* Plush Lounge Armchair Backrest */}
                      <div
                        className="relative w-36 h-24 rounded-t-3xl border-2 bg-[var(--bg-elevated)] flex items-center justify-center shadow-inner"
                        style={{
                          borderColor: isSpeaking ? palette.primary : 'var(--border-strong)',
                        }}
                      >
                        {/* Armrests */}
                        <div
                          aria-hidden="true"
                          className="absolute -left-3 bottom-0 w-5 h-14 rounded-t-xl border-2 bg-[var(--bg-surface)]"
                          style={{ borderColor: 'var(--border-strong)' }}
                        />
                        <div
                          aria-hidden="true"
                          className="absolute -right-3 bottom-0 w-5 h-14 rounded-t-xl border-2 bg-[var(--bg-surface)]"
                          style={{ borderColor: 'var(--border-strong)' }}
                        />

                        {/* Robot Nestled in the Cozy Armchair */}
                        <div
                          className={`w-24 h-24 -mt-4 z-10 transition-transform duration-300 ${
                            isSpeaking ? '-translate-y-1.5 scale-105' : ''
                          }`}
                        >
                          <RoundRobotSvg
                            primaryColor={palette.primary}
                            accentColor={palette.accent}
                            headgear={isWinner ? 'crown' : palette.headgear}
                            expression={isWinner ? 'happy' : isSpeaking ? 'talking' : 'normal'}
                            label={`${p.name} di sofa lounge`}
                          />
                        </div>
                      </div>

                      {/* Low Wooden Coffee Table in front of armchair */}
                      <div
                        className="relative z-20 -mt-1 w-48 rounded-xl border-2 bg-[var(--bg-surface)] px-3.5 py-2.5 text-center shadow-md"
                        style={{
                          borderColor: isSpeaking ? palette.primary : 'var(--border-strong)',
                        }}
                      >
                        <div
                          className="font-display text-sm font-extrabold truncate"
                          style={{ color: palette.primary }}
                        >
                          {p.name} {isWinner ? '★' : ''}
                        </div>
                        <div className="text-[11px] font-mono text-[var(--text-muted)] truncate">
                          {p.model}
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Studio Floor Horizon Line */}
        <div
          aria-hidden="true"
          className="mt-4 h-1.5 max-w-5xl mx-auto rounded-full bg-gradient-to-r from-transparent via-[var(--border-strong)] to-transparent opacity-60"
        />
      </div>
    </section>
  );
}

interface DebateTurnDetailModalProps {
  turn: DebateTurn;
  turns: DebateTurn[];
  onSelectTurn: (turn: DebateTurn) => void;
  onClose: () => void;
}

export function DebateTurnDetailModal({
  turn,
  turns,
  onSelectTurn,
  onClose,
}: DebateTurnDetailModalProps) {
  const currentIdx = turns.findIndex((t) => t.id === turn.id);
  const prevTurn = currentIdx > 0 ? turns[currentIdx - 1] : null;
  const nextTurn = currentIdx >= 0 && currentIdx < turns.length - 1 ? turns[currentIdx + 1] : null;

  const palette =
    turn.fighterIndex >= 0
      ? DEBATER_COLORS[turn.fighterIndex % DEBATER_COLORS.length]
      : { primary: '#f97316', accent: '#fde047', headgear: 'crown' as CharacterHeadgear };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Detail argumen ${turn.fighterName}`}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="cozy-card w-full max-w-2xl max-h-[85vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="h-1 w-full" style={{ backgroundColor: palette.primary }} aria-hidden="true" />

        <div className="px-5 py-4 border-b border-[var(--border-subtle)] flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 shrink-0">
              <RoundRobotSvg
                primaryColor={palette.primary}
                accentColor={palette.accent}
                headgear={palette.headgear}
                expression="talking"
                label={turn.fighterName}
              />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h3 className="font-display text-base font-extrabold text-[var(--text-primary)] truncate">
                  {turn.fighterName}
                </h3>
                <span className="text-xs font-bold" style={{ color: palette.primary }}>
                  {turn.roleLabel}
                </span>
              </div>
              <div className="text-xs font-mono text-[var(--text-muted)] truncate">
                Ronde {turn.round} · {turn.model}
                {turn.ttftMs !== null && ` · TTFT ${formatMs(turn.ttftMs)}`}
                {turn.durationMs !== null && ` · ${formatMs(turn.durationMs)}`}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup detail argumen"
            title="Tutup"
            className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
          >
            <X size={16} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          <MarkdownRenderer content={turn.content || '(Belum ada teks)'} />
        </div>

        <div className="px-5 py-3 border-t border-[var(--border-subtle)] flex items-center justify-between gap-2">
          <span className="text-xs font-mono text-[var(--text-muted)]">
            Giliran {currentIdx + 1} dari {turns.length}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={!prevTurn}
              onClick={() => prevTurn && onSelectTurn(prevTurn)}
              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded-[var(--radius-sm)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] text-[var(--text-secondary)] disabled:opacity-40"
            >
              <ChevronLeft size={13} />
              <span>Sebelumnya</span>
            </button>
            <button
              type="button"
              disabled={!nextTurn}
              onClick={() => nextTurn && onSelectTurn(nextTurn)}
              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded-[var(--radius-sm)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] text-[var(--text-secondary)] disabled:opacity-40"
            >
              <span>Berikutnya</span>
              <ChevronRight size={13} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
