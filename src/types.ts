export type ScreenName = 'title' | 'level_select' | 'playing' | 'victory' | 'gameover';

export type BgFarKey =
  | 'bg_glade_far'
  | 'bg_blight_far'
  | 'bg_mushroom_far'
  | 'bg_crystal_far'
  | 'bg_autumn_far'
  | 'bg_frost_far'
  | 'bg_heartwood_far';

export type BgMidKey =
  | 'bg_forest_mid'
  | 'bg_mushroom_mid'
  | 'bg_crystal_mid';

export type BiomeParticleStyle =
  | 'leaves'
  | 'spores'
  | 'crystals'
  | 'autumn'
  | 'snow'
  | 'runes';

export type BossId =
  | 'canopy'
  | 'mushroom'
  | 'crystal'
  | 'autumn'
  | 'frost'
  | 'heartwood';

export interface BiomeConfig {
  id: number; // 1..6
  key: string;
  name: string;
  shortName: string;
  description: string;
  bgmKey: string;
  bgFarKey: BgFarKey;
  bgMidKey: BgMidKey;
  bgMidTint: number;
  platformTint: number;
  cameraBg: string;
  ambientLeafColor: number;
  fireflyColor: number;
  particleStyle: BiomeParticleStyle;
  accentHex: string;
  accentNum: number;
  cardBgNum: number;
}

export interface PlatformDef {
  x: number;
  y: number;
  w: number;
  h?: number;
  kind?: 'moss' | 'leaf';
}

export interface MovingLeafDef {
  x: number;
  y: number;
  w: number;
  dx: number;
  dy: number;
  speed: number;
  phase?: number;
}

export interface BlightNodeDef {
  x: number;
  y: number;
}

export interface BlightWispDef {
  x: number;
  y: number;
  patrolMinX: number;
  patrolMaxX: number;
  speed?: number;
}

export interface BrambleDef {
  x: number;
  y: number;
  w: number;
}

export interface CheckpointDef {
  x: number;
  y: number;
}

export interface PollenDef {
  x: number;
  y: number;
}

export type SecretRoomKind = 'vine_curtain' | 'cracked_wall' | 'high_alcove' | 'rune_switch';
export type TreasureKind = 'sun_dew_gem' | 'starlight_relic';

export interface SecretTreasureDef {
  x: number;
  y: number;
  kind: TreasureKind;
  value: number;
}

export interface SecretRoomDef {
  id: string;
  kind: SecretRoomKind;
  name: string;
  x: number;
  y: number;
  w: number;
  h: number;
  coverX: number;
  coverY: number;
  coverW: number;
  coverH: number;
  switchPos?: { x: number; y: number };
  bridgePlat?: PlatformDef;
  floorPlat: PlatformDef;
  pollen: PollenDef[];
  treasures: SecretTreasureDef[];
}

export interface BossDef {
  id: BossId;
  name: string;
  title: string;
  textureKey: string;
  x: number;
  y: number;
  arenaMinX: number;
  arenaMaxX: number;
  groundY: number;
  maxHp: number;
  accentColor: number;
  projectileColor: number;
  flying: boolean;
}

export interface LevelConfig {
  id: number; // 1..36
  biomeId: number; // 1..6
  name: string;
  subtitle: string;
  worldWidth: number;
  worldHeight: number;
  bgFarKey: BgFarKey;
  bgMidKey: BgMidKey;
  bgMidTint: number;
  platformTint: number;
  cameraBg: string;
  ambientLeafColor: number;
  fireflyColor: number;
  particleStyle: BiomeParticleStyle;
  spawn: { x: number; y: number };
  platforms: PlatformDef[];
  movingLeaves: MovingLeafDef[];
  nodes: BlightNodeDef[];
  wisps: BlightWispDef[];
  brambles: BrambleDef[];
  checkpoints: CheckpointDef[];
  pollen: PollenDef[];
  secrets: SecretRoomDef[];
  boss?: BossDef;
  sanctuaryGate?: { x: number; y: number };
  greatHeart?: { x: number; y: number };
}

export interface ProgressData {
  schemaVersion: number;
  highestUnlocked: number;
  lastPlayedLevel: number;
  completedLevels: number[];
  bestScores: Record<string, number>;
  bestPollen: Record<string, number>;
  highScore: number;
}

export interface GameStateSnapshot {
  screen: ScreenName;
  level: number;
  totalLevels: number;
  biomeId: number;
  biomeName: string;
  levelName: string;
  score: number;
  lives: number;
  maxLives: number;
  blightCleansed: number;
  blightTotal: number;
  pollenCollected: number;
  pollenTotal: number;
  secretsFound: number;
  secretsTotal: number;
  treasuresCollected: number;
  treasuresTotal: number;
  activeMusicBiome: number | null;
  bossActive: boolean;
  bossHp: number;
  bossMaxHp: number;
  bossDefeated: boolean;
  bossName: string;
  gateOpen: boolean;
  paused: boolean;
  muted: boolean;
  highestUnlocked: number;
  completedCount: number;
  player: {
    x: number;
    y: number;
    vx: number;
    vy: number;
    onGround: boolean;
    jumpsRemaining: number;
    doubleJumped: boolean;
  };
}

export interface GameHandle {
  state: GameStateSnapshot;
  sim(seconds: number): void;
  pause(): void;
  resume(): void;
  startLevel?(levelIndex: number): void;
  openLevelSelect?(): void;
  toggleMute?(): void;
}

declare global {
  interface Window {
    game?: GameHandle;
  }
}
