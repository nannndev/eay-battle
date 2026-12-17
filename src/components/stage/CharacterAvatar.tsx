import type { FighterCharacter } from '../../types/character';

interface CharacterAvatarProps {
  character: FighterCharacter;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export function StickmanSvg({
  primaryColor,
  accentColor,
  headgear = 'visor_helm',
  expression = 'normal',
  className = 'w-full h-full',
  label = 'Stickman character',
}: {
  primaryColor: string;
  accentColor: string;
  headgear?: FighterCharacter['headgear'];
  expression?: 'normal' | 'talking' | 'happy' | 'fierce';
  className?: string;
  label?: string;
}) {
  return (
    <svg viewBox="0 0 80 80" className={className} role="img" aria-label={label}>
      <ellipse cx="40" cy="72" rx="16" ry="3" fill="rgba(0,0,0,0.22)" />

      <circle cx="40" cy="16" r="8.5" fill="none" stroke={primaryColor} strokeWidth="2.4" />

      {expression === 'happy' ? (
        <>
          <path d="M35.2 15.2 Q36.6 13.4 38 15.2" fill="none" stroke={primaryColor} strokeWidth="1.5" strokeLinecap="round" />
          <path d="M42 15.2 Q43.4 13.4 44.8 15.2" fill="none" stroke={primaryColor} strokeWidth="1.5" strokeLinecap="round" />
          <path d="M36.4 18.6 Q40 21.2 43.6 18.6" fill="none" stroke={accentColor} strokeWidth="1.5" strokeLinecap="round" />
        </>
      ) : expression === 'fierce' ? (
        <>
          <path d="M34.6 13.6 L38.2 15.2" stroke={primaryColor} strokeWidth="1.5" strokeLinecap="round" />
          <path d="M45.4 13.6 L41.8 15.2" stroke={primaryColor} strokeWidth="1.5" strokeLinecap="round" />
          <circle cx="36.6" cy="16.4" r="1.15" fill={primaryColor} />
          <circle cx="43.4" cy="16.4" r="1.15" fill={primaryColor} />
          <path d="M37 19.4 H43" stroke={accentColor} strokeWidth="1.4" strokeLinecap="round" />
        </>
      ) : (
        <>
          <circle cx="36.7" cy="15.6" r="1.2" fill={primaryColor} />
          <circle cx="43.3" cy="15.6" r="1.2" fill={primaryColor} />
          {expression === 'talking' ? (
            <ellipse cx="40" cy="19.2" rx="1.7" ry="1.3" fill={accentColor} />
          ) : (
            <path d="M37.4 19.1 Q40 20.4 42.6 19.1" fill="none" stroke={primaryColor} strokeWidth="1.3" strokeLinecap="round" />
          )}
        </>
      )}

      {headgear === 'crown' && (
        <path d="M32.5 10.5 L35 5.5 L40 9 L45 5.5 L47.5 10.5" fill="none" stroke={accentColor} strokeWidth="1.8" strokeLinejoin="round" />
      )}
      {headgear === 'fox_mask' && (
        <>
          <path d="M33 12 L30 4.5 L37.5 9.5" fill="none" stroke={accentColor} strokeWidth="1.7" strokeLinejoin="round" />
          <path d="M47 12 L50 4.5 L42.5 9.5" fill="none" stroke={accentColor} strokeWidth="1.7" strokeLinejoin="round" />
        </>
      )}
      {headgear === 'goggles' && (
        <path d="M32.5 15.5 H47.5" stroke={accentColor} strokeWidth="2.2" strokeLinecap="round" />
      )}
      {headgear === 'hood' && (
        <path d="M31.5 16 C32 6.5 48 6.5 48.5 16" fill="none" stroke={accentColor} strokeWidth="2" strokeLinecap="round" />
      )}
      {headgear === 'visor_helm' && (
        <path d="M33 12.2 H47" stroke={accentColor} strokeWidth="2.1" strokeLinecap="round" />
      )}

      <path d="M40 24.5 V46" stroke={primaryColor} strokeWidth="2.5" strokeLinecap="round" />
      <path d="M40 30 L24 40" stroke={primaryColor} strokeWidth="2.4" strokeLinecap="round" />
      <path d="M40 30 L56 27" stroke={primaryColor} strokeWidth="2.4" strokeLinecap="round" />
      <path d="M40 46 L28 66" stroke={primaryColor} strokeWidth="2.5" strokeLinecap="round" />
      <path d="M40 46 L53 66" stroke={primaryColor} strokeWidth="2.5" strokeLinecap="round" />

      <path d="M56 27 L61 24" stroke={accentColor} strokeWidth="2" strokeLinecap="round" />
      <path
        d="M61 24 C70 20 74 30 68 36 C64 40 72 44 66 48"
        fill="none"
        stroke={accentColor}
        strokeWidth="1.7"
        strokeLinecap="round"
      />
    </svg>
  );
}

/** Previous name kept so debate and stage call sites keep rendering the fighter mark. */
export const RoundRobotSvg = StickmanSvg;

export function CharacterAvatar({
  character,
  size = 'md',
  className = '',
}: CharacterAvatarProps) {
  const dims =
    size === 'sm' ? 'h-10 w-10 rounded-lg' : size === 'lg' ? 'h-28 w-28 rounded-2xl' : 'h-16 w-16 rounded-xl';

  return (
    <div
      className={`relative shrink-0 overflow-hidden border bg-[var(--bg-elevated)] ${dims} ${className}`}
      style={{ borderColor: character.primaryColor }}
    >
      <StickmanSvg
        primaryColor={character.primaryColor}
        accentColor={character.accentColor}
        headgear={character.headgear}
        label={`${character.name} stickman`}
      />
    </div>
  );
}
