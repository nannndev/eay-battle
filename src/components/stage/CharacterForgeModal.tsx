import { useState } from 'react';
import { Dices, Sparkles, X } from 'lucide-react';
import type {
  CharacterArchetype,
  CharacterHeadgear,
  CharacterWeapon,
  FighterCharacter,
} from '../../types/character';
import type { SlotId } from '../../types/battle';
import {
  COLOR_SWATCHES,
  generateRandomCharacter,
  STUDIO_PORTRAITS,
} from '../../lib/characters/characterCatalog';
import { CharacterAvatar } from './CharacterAvatar';

interface CharacterForgeModalProps {
  initialSlot: SlotId;
  roster: FighterCharacter[];
  onClose: () => void;
  onSaveAndEquip: (slotId: SlotId, character: FighterCharacter, isNew: boolean) => void;
}

const ARCHETYPES: { id: CharacterArchetype; label: string }[] = [
  { id: 'mage', label: 'Lantern Mage' },
  { id: 'mech', label: 'Tactical Mech' },
  { id: 'ronin', label: 'Fox Ronin' },
  { id: 'rogue', label: 'Starlight Rogue' },
  { id: 'paladin', label: 'Aegis Paladin' },
];

const WEAPONS: { id: CharacterWeapon; label: string }[] = [
  { id: 'lantern_staff', label: 'Lantern Staff' },
  { id: 'plasma_blaster', label: 'Plasma Blaster' },
  { id: 'energy_katana', label: 'Energy Katana' },
  { id: 'drone_orb', label: 'Orbit Drones' },
  { id: 'aegis_hammer', label: 'Aegis Hammer' },
];

const HEADGEARS: { id: CharacterHeadgear; label: string }[] = [
  { id: 'hood', label: 'Arcane Hood' },
  { id: 'visor_helm', label: 'Visor Helm' },
  { id: 'fox_mask', label: 'Fox Mask' },
  { id: 'goggles', label: 'Synth Goggles' },
  { id: 'crown', label: 'Star Crown' },
];

export function CharacterForgeModal({
  initialSlot,
  roster,
  onClose,
  onSaveAndEquip,
}: CharacterForgeModalProps) {
  const [targetSlot, setTargetSlot] = useState<SlotId>(initialSlot);
  const [draft, setDraft] = useState<FighterCharacter>(() => generateRandomCharacter());

  const handleRandomize = () => {
    setDraft(generateRandomCharacter());
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Character Generator and Forge"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
      onClick={onClose}
    >
      <div
        className="cozy-card w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="h-1 w-full"
          style={{ backgroundColor: draft.primaryColor }}
          aria-hidden="true"
        />

        <div className="px-5 py-4 border-b border-[var(--border-subtle)] flex items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-lg font-extrabold text-[var(--text-primary)]">
              Customize Fighter
            </h2>
            <p className="text-xs text-[var(--text-muted)]">
              Create or customize a whip-duel character — headgear, colors, and portrait sync live to the arena stage.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close character forge"
            title="Close"
            className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
          >
            <X size={16} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 grid grid-cols-1 md:grid-cols-[240px_1fr] gap-6">
          {/* Live Character Preview Card */}
          <div className="space-y-4">
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4 flex flex-col items-center text-center gap-3">
              <CharacterAvatar character={draft} size="lg" />
              <div>
                <div className="font-display text-base font-extrabold text-[var(--text-primary)]">
                  {draft.name || 'Unnamed Fighter'}
                </div>
                <div className="text-xs text-[var(--text-muted)]">{draft.title}</div>
              </div>

              <div className="w-full space-y-1.5 pt-2 border-t border-[var(--border-subtle)] text-left text-[11px] font-mono tabular-nums">
                {(
                  [
                    ['PWR', draft.stats.power],
                    ['SPD', draft.stats.speed],
                    ['CRF', draft.stats.craft],
                  ] as const
                ).map(([label, val]) => (
                  <div key={label} className="flex items-center gap-2">
                    <span className="w-7 text-[var(--text-muted)]">{label}</span>
                    <div className="flex-1 h-1.5 rounded-full bg-[var(--bg-elevated)] overflow-hidden">
                      <div
                        className="h-full rounded-full"
                        style={{ width: `${val}%`, backgroundColor: draft.primaryColor }}
                      />
                    </div>
                    <span className="w-6 text-right text-[var(--text-secondary)]">{val}</span>
                  </div>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={handleRandomize}
              className="w-full inline-flex items-center justify-center gap-2 px-3 py-2.5 text-xs font-bold rounded-[var(--radius-sm)] border border-[var(--border-strong)] bg-[var(--bg-elevated)] text-[var(--text-primary)] hover:border-[var(--accent)] transition-colors"
            >
              <Dices size={14} />
              <span>Random Generate</span>
            </button>

            {/* Quick pick from existing roster */}
            <div className="space-y-2">
              <div className="text-[11px] font-semibold text-[var(--text-muted)]">
                Or Equip Existing Fighter
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {roster.slice(0, 6).map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => {
                      onSaveAndEquip(targetSlot, c, false);
                      onClose();
                    }}
                    className="flex items-center gap-1.5 p-1.5 rounded-lg border border-[var(--border-subtle)] hover:border-[var(--border-strong)] bg-[var(--bg-canvas)] text-left"
                  >
                    <CharacterAvatar character={c} size="sm" className="!w-7 !h-7" />
                    <span className="text-[11px] font-semibold text-[var(--text-primary)] truncate">
                      {c.name}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Customization Form */}
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label htmlFor="char-name" className="text-xs font-semibold text-[var(--text-muted)]">
                  Character Name
                </label>
                <input
                  id="char-name"
                  type="text"
                  value={draft.name}
                  onChange={(e) => setDraft((d) => ({ ...d, name: e.target.value }))}
                  className="w-full px-3 py-2 text-sm rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-primary)]"
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="char-title" className="text-xs font-semibold text-[var(--text-muted)]">
                  Class Title
                </label>
                <input
                  id="char-title"
                  type="text"
                  value={draft.title}
                  onChange={(e) => setDraft((d) => ({ ...d, title: e.target.value }))}
                  className="w-full px-3 py-2 text-sm rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-primary)]"
                />
              </div>
            </div>

            {/* Archetype */}
            <div className="space-y-1.5">
              <div className="text-xs font-semibold text-[var(--text-muted)]">
                Fighter Class
              </div>
              <div className="flex flex-wrap gap-1.5">
                {ARCHETYPES.map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => setDraft((d) => ({ ...d, archetype: a.id }))}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors ${
                      draft.archetype === a.id
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--text-primary)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {a.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Weapon */}
            <div className="space-y-1.5">
              <div className="text-xs font-semibold text-[var(--text-muted)]">Battle Weapon</div>
              <div className="flex flex-wrap gap-1.5">
                {WEAPONS.map((w) => (
                  <button
                    key={w.id}
                    type="button"
                    onClick={() => setDraft((d) => ({ ...d, weapon: w.id }))}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors ${
                      draft.weapon === w.id
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--text-primary)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {w.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Headgear */}
            <div className="space-y-1.5">
              <div className="text-xs font-semibold text-[var(--text-muted)]">Headgear</div>
              <div className="flex flex-wrap gap-1.5">
                {HEADGEARS.map((h) => (
                  <button
                    key={h.id}
                    type="button"
                    onClick={() => setDraft((d) => ({ ...d, headgear: h.id }))}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors ${
                      draft.headgear === h.id
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--text-primary)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {h.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Color Palette */}
            <div className="space-y-1.5">
              <div className="text-xs font-semibold text-[var(--text-muted)]">Color Palette</div>
              <div className="flex flex-wrap gap-2">
                {COLOR_SWATCHES.map((sw) => {
                  const active = draft.primaryColor === sw.primary;
                  return (
                    <button
                      key={sw.name}
                      type="button"
                      onClick={() =>
                        setDraft((d) => ({
                          ...d,
                          primaryColor: sw.primary,
                          accentColor: sw.accent,
                        }))
                      }
                      aria-label={`Select ${sw.name} palette`}
                      title={sw.name}
                      className={`w-8 h-8 rounded-lg border-2 transition-transform ${
                        active ? 'scale-110 border-white' : 'border-transparent opacity-80 hover:opacity-100'
                      }`}
                      style={{
                        background: `linear-gradient(135deg, ${sw.primary} 55%, ${sw.accent} 100%)`,
                      }}
                    />
                  );
                })}
              </div>
            </div>

            {/* Avatar Art Style */}
            <div className="space-y-1.5">
              <div className="text-xs font-semibold text-[var(--text-muted)]">Avatar Portrait</div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setDraft((d) => ({ ...d, portraitUrl: undefined }))}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-lg border ${
                    !draft.portraitUrl
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--text-primary)]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-muted)]'
                  }`}
                >
                  Procedural Custom SVG
                </button>
                {STUDIO_PORTRAITS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setDraft((d) => ({ ...d, portraitUrl: p.url }))}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-lg border ${
                      draft.portraitUrl === p.url
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--text-primary)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-muted)]'
                    }`}
                  >
                    {p.label} Art
                  </button>
                ))}
              </div>
            </div>

            {/* Target Slot */}
            <div className="space-y-1.5">
              <div className="text-xs font-semibold text-[var(--text-muted)]">Equip to Slot</div>
              <div className="flex items-center gap-2">
                {(['A', 'B', 'C', 'D'] as const).map((slot) => (
                  <button
                    key={slot}
                    type="button"
                    onClick={() => setTargetSlot(slot)}
                    className={`px-3.5 py-1.5 text-xs font-mono font-bold rounded-lg border ${
                      targetSlot === slot
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--text-primary)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-muted)]'
                    }`}
                  >
                    Slot {slot}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        <div className="px-5 py-3.5 border-t border-[var(--border-subtle)] flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold rounded-[var(--radius-sm)] border border-[var(--border-subtle)] text-[var(--text-secondary)]"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => {
              const saved: FighterCharacter = {
                ...draft,
                id: `char-custom-${Date.now()}`,
                name: draft.name.trim() || 'Nova',
                title: draft.title.trim() || 'Arena Fighter',
                isCustom: true,
              };
              onSaveAndEquip(targetSlot, saved, true);
              onClose();
            }}
            className="cozy-cta inline-flex items-center gap-1.5 px-5 py-2 text-xs font-bold rounded-[var(--radius-sm)] bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-foreground)]"
          >
            <Sparkles size={13} />
            <span>Forge &amp; Equip to Slot {targetSlot}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
