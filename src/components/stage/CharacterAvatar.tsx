import { useState } from 'react';
import type { FighterCharacter } from '../../types/character';

interface CharacterAvatarProps {
  character: FighterCharacter;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export function RoundRobotSvg({
  primaryColor,
  accentColor,
  headgear = 'visor_helm',
  expression = 'normal',
  className = 'w-full h-full',
  label = 'Round robot character',
}: {
  primaryColor: string;
  accentColor: string;
  headgear?: FighterCharacter['headgear'];
  expression?: 'normal' | 'talking' | 'happy' | 'fierce';
  className?: string;
  label?: string;
}) {
  const gradId = `rbot-${primaryColor.replace(/[^a-zA-Z0-9]/g, '')}-${headgear}`;
  return (
    <svg viewBox="0 0 140 140" className={className} role="img" aria-label={label}>
      <defs>
        <radialGradient id={gradId} cx="36%" cy="28%" r="72%">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.45" />
          <stop offset="32%" stopColor={primaryColor} stopOpacity="1" />
          <stop offset="100%" stopColor="#161925" stopOpacity="1" />
        </radialGradient>
      </defs>

      {/* Soft ground shadow */}
      <ellipse cx="70" cy="124" rx="34" ry="7" fill="rgba(0,0,0,0.3)" />

      {/* Cute stubby robot feet */}
      <rect x="44" y="106" width="18" height="14" rx="7" fill="#232838" stroke={primaryColor} strokeWidth="2.5" />
      <rect x="78" y="106" width="18" height="14" rx="7" fill="#232838" stroke={primaryColor} strokeWidth="2.5" />

      {/* Antenna */}
      <line x1="70" y1="32" x2="70" y2="16" stroke={primaryColor} strokeWidth="4" strokeLinecap="round" />
      <circle cx="70" cy="14" r="5.5" fill={accentColor} />

      {/* Spherical Round Robot Body */}
      <circle cx="70" cy="74" r="40" fill={`url(#${gradId})`} stroke={primaryColor} strokeWidth="3" />

      {/* Subtle ear bolts */}
      <rect x="24" y="66" width="8" height="16" rx="4" fill="#232838" stroke={primaryColor} strokeWidth="2" />
      <rect x="108" y="66" width="8" height="16" rx="4" fill="#232838" stroke={primaryColor} strokeWidth="2" />

      {/* Metallic belly seam */}
      <path d="M34 88 Q70 98 106 88" fill="none" stroke="rgba(255,255,255,0.22)" strokeWidth="2" />
      <circle cx="70" cy="99" r="4.5" fill={accentColor} />

      {/* Glossy dark LED visor */}
      <rect x="40" y="55" width="60" height="28" rx="14" fill="#10131c" stroke="rgba(255,255,255,0.16)" strokeWidth="1.5" />

      {/* Expressive LED eyes */}
      {expression === 'happy' ? (
        <>
          <path d="M51 70 Q57 62 63 70" fill="none" stroke={accentColor} strokeWidth="3.5" strokeLinecap="round" />
          <path d="M77 70 Q83 62 89 70" fill="none" stroke={accentColor} strokeWidth="3.5" strokeLinecap="round" />
        </>
      ) : expression === 'fierce' ? (
        <>
          <path d="M51 64 L62 70 L51 75" fill="none" stroke={accentColor} strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M89 64 L78 70 L89 75" fill="none" stroke={accentColor} strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
        </>
      ) : (
        <>
          <ellipse cx="57" cy="69" rx="5.5" ry="6.5" fill={accentColor} />
          <ellipse cx="83" cy="69" rx="5.5" ry="6.5" fill={accentColor} />
          <circle cx="55" cy="66.5" r="2" fill="#ffffff" />
          <circle cx="81" cy="66.5" r="2" fill="#ffffff" />
          {expression === 'talking' && (
            <rect x="65" y="75" width="10" height="4.5" rx="2.2" fill={accentColor} />
          )}
        </>
      )}

      {/* Optional Headgear tailored to spherical dome */}
      {headgear === 'crown' && (
        <polygon
          points="52,37 56,22 64,31 70,19 76,31 84,22 88,37"
          fill="#fbbf24"
          stroke="#92400e"
          strokeWidth="1.6"
        />
      )}
      {headgear === 'fox_mask' && (
        <>
          <polygon points="44,44 38,22 58,36" fill="#fff7ed" stroke={primaryColor} strokeWidth="2.5" />
          <polygon points="96,44 102,22 82,36" fill="#fff7ed" stroke={primaryColor} strokeWidth="2.5" />
        </>
      )}
      {headgear === 'goggles' && (
        <>
          <rect x="44" y="37" width="52" height="11" rx="5.5" fill="#232838" stroke={primaryColor} strokeWidth="2" />
          <circle cx="58" cy="42.5" r="6" fill={accentColor} stroke="#10131c" strokeWidth="2" />
          <circle cx="82" cy="42.5" r="6" fill={accentColor} stroke="#10131c" strokeWidth="2" />
        </>
      )}
      {headgear === 'hood' && (
        <path
          d="M32 62 C36 28 104 28 108 62 C98 44 86 40 70 40 C54 40 42 44 32 62 Z"
          fill={primaryColor}
          opacity="0.92"
        />
      )}

      {/* Cute coiled whip handle peeking on right */}
      <path
        d="M108 92 Q126 84 122 66 Q118 54 128 48"
        fill="none"
        stroke={accentColor}
        strokeWidth="3.2"
        strokeLinecap="round"
      />
      <circle cx="128" cy="48" r="3" fill="#fef08a" />
    </svg>
  );
}

export function CharacterAvatar({
  character,
  size = 'md',
  className = '',
}: CharacterAvatarProps) {
  const [imgFailed, setImgFailed] = useState(false);

  const dims =
    size === 'sm' ? 'w-10 h-10 rounded-xl' : size === 'lg' ? 'w-28 h-28 rounded-2xl' : 'w-16 h-16 rounded-xl';

  return (
    <div
      className={`relative overflow-hidden shrink-0 border-2 bg-[var(--bg-elevated)] ${dims} ${className}`}
      style={{ borderColor: character.primaryColor }}
    >
      {character.portraitUrl && !imgFailed ? (
        <img
          src={character.portraitUrl}
          alt={`${character.name} — ${character.title}`}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover"
        />
      ) : (
        <RoundRobotSvg
          primaryColor={character.primaryColor}
          accentColor={character.accentColor}
          headgear={character.headgear}
          label={`${character.name} round robot`}
        />
      )}
    </div>
  );
}
