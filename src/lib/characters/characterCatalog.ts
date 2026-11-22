import type {
  CharacterArchetype,
  CharacterHeadgear,
  CharacterWeapon,
  FighterCharacter,
} from '../../types/character';
import { readStorage, writeStorage } from '../storage';

export const CHARACTER_STORAGE_KEY = 'eay_battle_characters_v1';

export const STAGE_BACKDROP_URL =
  '/src/assets/images/arena_twilight_stage_1795271894833.jpg';

export const STUDIO_PORTRAITS = [
  {
    id: 'coral-mage',
    label: 'Lantern Mage',
    url: '/src/assets/images/fighter_coral_mage_1795271893759.jpg',
  },
  {
    id: 'mint-mech',
    label: 'Mint Mech',
    url: '/src/assets/images/fighter_mint_mech_1795271893846.jpg',
  },
  {
    id: 'amber-ronin',
    label: 'Fox Ronin',
    url: '/src/assets/images/fighter_amber_ronin_1795271893783.jpg',
  },
  {
    id: 'violet-rogue',
    label: 'Starlight Rogue',
    url: '/src/assets/images/fighter_violet_rogue_1795271894177.jpg',
  },
] as const;

export const DEFAULT_CHARACTERS: FighterCharacter[] = [
  {
    id: 'char-kael',
    name: 'Bibo-01',
    title: 'Coral Whip Bot',
    archetype: 'mage',
    weapon: 'lantern_staff',
    headgear: 'hood',
    primaryColor: '#fb7185',
    accentColor: '#fbbf24',
    stats: { power: 88, speed: 79, craft: 94 },
  },
  {
    id: 'char-mint04',
    name: 'Mint-04',
    title: 'Turbo Round Bot',
    archetype: 'mech',
    weapon: 'plasma_blaster',
    headgear: 'visor_helm',
    primaryColor: '#2dd4bf',
    accentColor: '#38bdf8',
    stats: { power: 92, speed: 74, craft: 86 },
  },
  {
    id: 'char-ren',
    name: 'Mochi-7',
    title: 'Fox-Ear Bot',
    archetype: 'ronin',
    weapon: 'energy_katana',
    headgear: 'fox_mask',
    primaryColor: '#fbbf24',
    accentColor: '#fb7185',
    stats: { power: 85, speed: 95, craft: 82 },
  },
  {
    id: 'char-nova',
    name: 'Zuzu-9',
    title: 'Goggle Spark Bot',
    archetype: 'rogue',
    weapon: 'drone_orb',
    headgear: 'goggles',
    primaryColor: '#818cf8',
    accentColor: '#f472b6',
    stats: { power: 81, speed: 92, craft: 91 },
  },
];

export const COLOR_SWATCHES = [
  { name: 'Coral', primary: '#fb7185', accent: '#fbbf24' },
  { name: 'Mint', primary: '#2dd4bf', accent: '#38bdf8' },
  { name: 'Amber', primary: '#fbbf24', accent: '#fb7185' },
  { name: 'Violet', primary: '#a78bfa', accent: '#f472b6' },
  { name: 'Sky', primary: '#38bdf8', accent: '#a78bfa' },
  { name: 'Tangerine', primary: '#ff7849', accent: '#fde047' },
  { name: 'Emerald', primary: '#34d399', accent: '#fef08a' },
  { name: 'Rosewood', primary: '#f472b6', accent: '#38bdf8' },
] as const;

const RANDOM_NAMES = [
  'Sora',
  'Mochi',
  'Kira',
  'Bolt-7',
  'Yuki',
  'Taro',
  'Vex',
  'Lumi',
  'Bento',
  'Zeph',
  'Hana',
  'Pyro',
];

const ARCHETYPE_TITLES: Record<CharacterArchetype, string[]> = {
  mage: ['Lantern Weaver', 'Ember Sage', 'Twilight Caster'],
  mech: ['Pocket Sentinel', 'Aegis Unit', 'Turbo Golem'],
  ronin: ['Neon Blader', 'Drift Ronin', 'Spark Duelist'],
  rogue: ['Orbit Trickster', 'Starlight Scout', 'Prism Hacker'],
  paladin: ['Bastion Knight', 'Sunforge Warden', 'Dawn Breaker'],
};

export function loadCustomCharacters(): FighterCharacter[] {
  return readStorage<FighterCharacter[]>(CHARACTER_STORAGE_KEY, []);
}

export function saveCustomCharacters(characters: FighterCharacter[]): void {
  writeStorage(CHARACTER_STORAGE_KEY, characters.slice(0, 24));
}

export function generateRandomCharacter(seed?: number): FighterCharacter {
  const rand = (max: number) =>
    Math.floor(((seed !== undefined ? Math.abs(Math.sin(seed * 91.7)) : Math.random()) * 997) % max);

  const archetypes: CharacterArchetype[] = ['mage', 'mech', 'ronin', 'rogue', 'paladin'];
  const weapons: CharacterWeapon[] = [
    'lantern_staff',
    'plasma_blaster',
    'energy_katana',
    'drone_orb',
    'aegis_hammer',
  ];
  const headgears: CharacterHeadgear[] = ['hood', 'visor_helm', 'fox_mask', 'goggles', 'crown'];

  const archetype = archetypes[rand(archetypes.length)];
  const weapon = weapons[rand(weapons.length)];
  const headgear = headgears[rand(headgears.length)];
  const swatch = COLOR_SWATCHES[rand(COLOR_SWATCHES.length)];
  const name = RANDOM_NAMES[rand(RANDOM_NAMES.length)];
  const titles = ARCHETYPE_TITLES[archetype];
  const title = titles[rand(titles.length)];

  return {
    id: `char-custom-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    name,
    title,
    archetype,
    weapon,
    headgear,
    primaryColor: swatch.primary,
    accentColor: swatch.accent,
    stats: {
      power: 72 + Math.floor(Math.random() * 25),
      speed: 72 + Math.floor(Math.random() * 25),
      craft: 72 + Math.floor(Math.random() * 25),
    },
    isCustom: true,
  };
}
