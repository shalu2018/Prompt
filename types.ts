
export interface Spirit {
  id: string;
  name: string;
  type: string;
  rarity: 'Common' | 'Rare' | 'Legendary' | 'Mythical';
  description: string;
  imageUrl: string;
  stats: {
    hp: number;
    attack: number;
    defense: number;
    speed: number;
  };
  capturedAt: number;
  location: {
    lat: number;
    lng: number;
    locality?: string;
  };
}

export interface GameState {
  inventory: Spirit[];
  discoveredCount: number;
  currentLocation: {
    lat: number;
    lng: number;
    locality: string;
  } | null;
  activeSpirit: Spirit | null;
}

export interface BattleLog {
  turn: number;
  message: string;
  attacker: 'Player' | 'Enemy';
  damage: number;
}
