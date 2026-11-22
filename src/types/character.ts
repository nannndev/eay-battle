export type CharacterArchetype = 'mage' | 'mech' | 'ronin' | 'rogue' | 'paladin';

export type CharacterWeapon =
  | 'lantern_staff'
  | 'plasma_blaster'
  | 'energy_katana'
  | 'drone_orb'
  | 'aegis_hammer';

export type CharacterHeadgear = 'hood' | 'visor_helm' | 'fox_mask' | 'goggles' | 'crown';

export interface FighterCharacter {
  id: string;
  name: string;
  title: string;
  archetype: CharacterArchetype;
  weapon: CharacterWeapon;
  headgear: CharacterHeadgear;
  primaryColor: string;
  accentColor: string;
  portraitUrl?: string;
  stats: {
    power: number;
    speed: number;
    craft: number;
  };
  isCustom?: boolean;
}
