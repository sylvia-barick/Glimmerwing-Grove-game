import { getBiomeById } from './biomes';
import type {
  BlightNodeDef,
  BlightWispDef,
  BossDef,
  BossId,
  BrambleDef,
  CheckpointDef,
  LevelConfig,
  MovingLeafDef,
  PlatformDef,
  PollenDef,
  SecretRoomDef,
  SecretRoomKind,
} from './types';

type Archetype =
  | 'crossing'
  | 'ascent'
  | 'twin_tiers'
  | 'chasm_bridges'
  | 'spire_gauntlet'
  | 'heart_sanctuary';

interface LevelBlueprint {
  id: number;
  biomeId: number;
  name: string;
  subtitle: string;
  archetype: Archetype;
  seed: number;
  nodeCount: number;
  isBiomeFinale?: boolean;
}

interface BossTemplate {
  id: BossId;
  name: string;
  title: string;
  textureKey: string;
  maxHp: number;
  accentColor: number;
  projectileColor: number;
  flying: boolean;
}

const BIOME_BOSS_TEMPLATES: Record<number, BossTemplate> = {
  1: {
    id: 'canopy',
    name: 'Blighted Canopy Treant',
    title: 'Guardian of the Sunlit Boughs',
    textureKey: 'boss_canopy',
    maxHp: 5,
    accentColor: 0x9b5de5,
    projectileColor: 0xb87aff,
    flying: false,
  },
  2: {
    id: 'mushroom',
    name: 'Sporeweaver Matriarch',
    title: 'Queen of the Twilight Caps',
    textureKey: 'boss_mushroom',
    maxHp: 6,
    accentColor: 0x7bf0e3,
    projectileColor: 0xc792ff,
    flying: false,
  },
  3: {
    id: 'crystal',
    name: 'Crystalline Blight Golem',
    title: 'Colossus of the Brook Cavern',
    textureKey: 'boss_crystal',
    maxHp: 7,
    accentColor: 0x7de8ff,
    projectileColor: 0xd07cff,
    flying: false,
  },
  4: {
    id: 'autumn',
    name: 'Emberwood Wisp Lord',
    title: 'Stag of the Burning Canopy',
    textureKey: 'boss_autumn',
    maxHp: 8,
    accentColor: 0xff9a44,
    projectileColor: 0xffb35c,
    flying: false,
  },
  5: {
    id: 'frost',
    name: 'Frostglade Weaver',
    title: 'Wraith of the Starlight Aurora',
    textureKey: 'boss_frost',
    maxHp: 9,
    accentColor: 0xb8d8ff,
    projectileColor: 0x9ef7e6,
    flying: true,
  },
  6: {
    id: 'heartwood',
    name: 'Ancient Heartwood Core',
    title: 'Avatar of the Great Blight',
    textureKey: 'boss_heartwood',
    maxHp: 10,
    accentColor: 0xffe885,
    projectileColor: 0xd580ff,
    flying: true,
  },
};

const BIOME_1 = getBiomeById(1);

// =========================================================================
// ORIGINAL 3 HANDCRAFTED LEVELS (Preserved as Levels 1-3 in Biome 1)
// =========================================================================
const HANDCRAFTED_OPENING_LEVELS: LevelConfig[] = [
  {
    id: 1,
    biomeId: 1,
    name: 'Sunlit Glade',
    subtitle: 'Cleanse the creeping blight and awaken the Sanctuary Gate',
    worldWidth: 2650,
    worldHeight: 740,
    bgFarKey: 'bg_glade_far',
    bgMidKey: 'bg_forest_mid',
    bgMidTint: 0xffffff,
    platformTint: BIOME_1.platformTint,
    cameraBg: BIOME_1.cameraBg,
    ambientLeafColor: 0x9be564,
    fireflyColor: 0xffe885,
    particleStyle: 'leaves',
    spawn: { x: 140, y: 540 },
    platforms: [
      { x: 250, y: 620, w: 500 },
      { x: 640, y: 550, w: 220 },
      { x: 1020, y: 620, w: 460 },
      { x: 1040, y: 445, w: 240, kind: 'leaf' },
      { x: 1420, y: 560, w: 220 },
      { x: 1750, y: 590, w: 340 },
      { x: 1960, y: 410, w: 240, kind: 'leaf' },
      { x: 2340, y: 580, w: 520 },
    ],
    movingLeaves: [
      { x: 1560, y: 465, w: 150, dx: 0, dy: 55, speed: 1.5 },
    ],
    nodes: [
      { x: 1040, y: 423 },
      { x: 1960, y: 388 },
    ],
    wisps: [
      { x: 960, y: 580, patrolMinX: 840, patrolMaxX: 1180, speed: 68 },
      { x: 1750, y: 550, patrolMinX: 1620, patrolMaxX: 1870, speed: 74 },
      { x: 2220, y: 540, patrolMinX: 2120, patrolMaxX: 2360, speed: 78 },
    ],
    brambles: [
      { x: 1170, y: 595, w: 96 },
    ],
    checkpoints: [
      { x: 1720, y: 566 },
    ],
    pollen: [
      { x: 430, y: 475 },
      { x: 640, y: 445 },
      { x: 840, y: 465 },
      { x: 1170, y: 510 },
      { x: 1040, y: 330 },
      { x: 1560, y: 345 },
      { x: 1960, y: 295 },
      { x: 2155, y: 445 },
    ],
    secrets: [
      {
        id: 'lv1_sec1',
        kind: 'vine_curtain',
        name: 'Sunbeam Nook',
        x: 240,
        y: 425,
        w: 174,
        h: 104,
        coverX: 240,
        coverY: 420,
        coverW: 162,
        coverH: 108,
        floorPlat: { x: 240, y: 472, w: 172, kind: 'leaf' },
        pollen: [
          { x: 186, y: 416 },
          { x: 240, y: 392 },
          { x: 294, y: 416 },
        ],
        treasures: [{ x: 240, y: 426, kind: 'sun_dew_gem', value: 150 }],
      },
      {
        id: 'lv1_sec2',
        kind: 'cracked_wall',
        name: 'Mossy Hollow',
        x: 1420,
        y: 368,
        w: 182,
        h: 104,
        coverX: 1344,
        coverY: 374,
        coverW: 54,
        coverH: 76,
        floorPlat: { x: 1420, y: 416, w: 180, kind: 'moss' },
        pollen: [
          { x: 1388, y: 358 },
          { x: 1435, y: 336 },
          { x: 1480, y: 358 },
        ],
        treasures: [{ x: 1446, y: 370, kind: 'starlight_relic', value: 250 }],
      },
    ],
    sanctuaryGate: { x: 2470, y: 556 },
  },
  {
    id: 2,
    biomeId: 1,
    name: 'Whispering Canopy',
    subtitle: 'Ride the floating canopy leaves and soar with your wings',
    worldWidth: 3050,
    worldHeight: 840,
    bgFarKey: 'bg_glade_far',
    bgMidKey: 'bg_forest_mid',
    bgMidTint: 0xe6f8dc,
    platformTint: BIOME_1.platformTint,
    cameraBg: BIOME_1.cameraBg,
    ambientLeafColor: 0x7be07d,
    fireflyColor: 0xc6ff9e,
    particleStyle: 'leaves',
    spawn: { x: 140, y: 610 },
    platforms: [
      { x: 210, y: 690, w: 400 },
      { x: 560, y: 590, w: 210 },
      { x: 840, y: 480, w: 230, kind: 'leaf' },
      { x: 1160, y: 390, w: 260 },
      { x: 1380, y: 620, w: 280 },
      { x: 1770, y: 540, w: 300 },
      { x: 1860, y: 315, w: 230, kind: 'leaf' },
      { x: 2290, y: 485, w: 240 },
      { x: 2530, y: 330, w: 230, kind: 'leaf' },
      { x: 2820, y: 485, w: 400 },
    ],
    movingLeaves: [
      { x: 1510, y: 460, w: 155, dx: 95, dy: 0, speed: 1.4 },
      { x: 1620, y: 385, w: 145, dx: 0, dy: 70, speed: 1.7, phase: 1.1 },
      { x: 2070, y: 455, w: 155, dx: 75, dy: 30, speed: 1.5, phase: 2.2 },
      { x: 2550, y: 525, w: 150, dx: 80, dy: 0, speed: 1.6, phase: 0.7 },
    ],
    nodes: [
      { x: 1160, y: 366 },
      { x: 1860, y: 293 },
      { x: 2530, y: 308 },
    ],
    wisps: [
      { x: 560, y: 550, patrolMinX: 480, patrolMaxX: 640, speed: 70 },
      { x: 1380, y: 580, patrolMinX: 1270, patrolMaxX: 1490, speed: 82 },
      { x: 2290, y: 445, patrolMinX: 2200, patrolMaxX: 2380, speed: 84 },
      { x: 2740, y: 445, patrolMinX: 2660, patrolMaxX: 2820, speed: 82 },
    ],
    brambles: [
      { x: 1100, y: 365, w: 84 },
      { x: 2240, y: 460, w: 84 },
    ],
    checkpoints: [
      { x: 1750, y: 516 },
    ],
    pollen: [
      { x: 420, y: 545 },
      { x: 840, y: 375 },
      { x: 1160, y: 275 },
      { x: 1380, y: 520 },
      { x: 1620, y: 260 },
      { x: 1860, y: 205 },
      { x: 2070, y: 345 },
      { x: 2530, y: 220 },
      { x: 2550, y: 445 },
    ],
    secrets: [
      {
        id: 'lv2_sec1',
        kind: 'high_alcove',
        name: 'Canopy Treasury',
        x: 560,
        y: 392,
        w: 172,
        h: 102,
        coverX: 560,
        coverY: 388,
        coverW: 160,
        coverH: 102,
        floorPlat: { x: 560, y: 438, w: 168, kind: 'leaf' },
        pollen: [
          { x: 510, y: 382 },
          { x: 560, y: 358 },
          { x: 610, y: 382 },
        ],
        treasures: [{ x: 560, y: 394, kind: 'sun_dew_gem', value: 150 }],
      },
      {
        id: 'lv2_sec2',
        kind: 'rune_switch',
        name: 'Whispering Nook',
        x: 2150,
        y: 265,
        w: 176,
        h: 104,
        coverX: 2150,
        coverY: 260,
        coverW: 164,
        coverH: 104,
        switchPos: { x: 1875, y: 506 },
        bridgePlat: { x: 2020, y: 410, w: 132, kind: 'leaf' },
        floorPlat: { x: 2150, y: 312, w: 172, kind: 'leaf' },
        pollen: [
          { x: 2098, y: 254 },
          { x: 2150, y: 230 },
          { x: 2202, y: 254 },
        ],
        treasures: [{ x: 2150, y: 266, kind: 'starlight_relic', value: 250 }],
      },
    ],
    sanctuaryGate: { x: 2910, y: 461 },
  },
  {
    id: 3,
    biomeId: 1,
    name: 'Heart of the Blight',
    subtitle: 'Purify the blight nodes and restore the twilight glade',
    worldWidth: 3250,
    worldHeight: 800,
    bgFarKey: 'bg_blight_far',
    bgMidKey: 'bg_forest_mid',
    bgMidTint: 0xb99fd8,
    platformTint: 0xdcc8f0,
    cameraBg: '#1e1936',
    ambientLeafColor: 0xc59bff,
    fireflyColor: 0xe6b8ff,
    particleStyle: 'leaves',
    spawn: { x: 130, y: 570 },
    platforms: [
      { x: 210, y: 650, w: 400 },
      { x: 640, y: 610, w: 340 },
      { x: 740, y: 420, w: 230, kind: 'leaf' },
      { x: 1120, y: 580, w: 280 },
      { x: 1580, y: 530, w: 260 },
      { x: 1650, y: 345, w: 230, kind: 'leaf' },
      { x: 2040, y: 570, w: 320 },
      { x: 2450, y: 440, w: 250 },
      { x: 2920, y: 550, w: 540 },
    ],
    movingLeaves: [
      { x: 930, y: 500, w: 145, dx: 0, dy: 70, speed: 1.65 },
      { x: 1365, y: 520, w: 150, dx: 75, dy: 0, speed: 1.6, phase: 0.9 },
      { x: 1840, y: 450, w: 145, dx: 65, dy: 45, speed: 1.7, phase: 1.8 },
      { x: 2295, y: 495, w: 145, dx: 0, dy: 60, speed: 1.8, phase: 2.5 },
      { x: 2655, y: 495, w: 145, dx: 55, dy: 0, speed: 1.5, phase: 0.4 },
    ],
    nodes: [
      { x: 740, y: 398 },
      { x: 1650, y: 323 },
      { x: 2450, y: 416 },
    ],
    wisps: [
      { x: 600, y: 570, patrolMinX: 500, patrolMaxX: 730, speed: 82 },
      { x: 1140, y: 540, patrolMinX: 1020, patrolMaxX: 1230, speed: 84 },
      { x: 1580, y: 490, patrolMinX: 1480, patrolMaxX: 1680, speed: 88 },
      { x: 2090, y: 530, patrolMinX: 1940, patrolMaxX: 2170, speed: 88 },
      { x: 2800, y: 510, patrolMinX: 2700, patrolMaxX: 2890, speed: 92 },
    ],
    brambles: [
      { x: 640, y: 585, w: 110 },
      { x: 1580, y: 505, w: 96 },
      { x: 2090, y: 545, w: 100 },
    ],
    checkpoints: [
      { x: 1070, y: 556 },
      { x: 1980, y: 546 },
    ],
    pollen: [
      { x: 430, y: 525 },
      { x: 740, y: 305 },
      { x: 930, y: 385 },
      { x: 1365, y: 410 },
      { x: 1650, y: 230 },
      { x: 1840, y: 335 },
      { x: 2090, y: 455 },
      { x: 2295, y: 380 },
      { x: 2655, y: 390 },
    ],
    secrets: [
      {
        id: 'lv3_sec1',
        kind: 'cracked_wall',
        name: 'Twilight Grotto',
        x: 1140,
        y: 382,
        w: 182,
        h: 104,
        coverX: 1064,
        coverY: 388,
        coverW: 54,
        coverH: 76,
        floorPlat: { x: 1140, y: 430, w: 180, kind: 'moss' },
        pollen: [
          { x: 1106, y: 372 },
          { x: 1152, y: 350 },
          { x: 1198, y: 372 },
        ],
        treasures: [{ x: 1166, y: 384, kind: 'starlight_relic', value: 250 }],
      },
      {
        id: 'lv3_sec2',
        kind: 'vine_curtain',
        name: 'Blighted Vault',
        x: 2040,
        y: 376,
        w: 176,
        h: 104,
        coverX: 2040,
        coverY: 370,
        coverW: 164,
        coverH: 108,
        floorPlat: { x: 2040, y: 422, w: 174, kind: 'leaf' },
        pollen: [
          { x: 1988, y: 366 },
          { x: 2040, y: 342 },
          { x: 2092, y: 366 },
        ],
        treasures: [{ x: 2040, y: 378, kind: 'sun_dew_gem', value: 150 }],
      },
    ],
    greatHeart: { x: 3040, y: 526 },
  },
];

// =========================================================================
// BLUEPRINTS FOR LEVELS 4 TO 36 (6 Biomes x 6 Levels)
// =========================================================================
const LEVEL_BLUEPRINTS: LevelBlueprint[] = [
  // Biome 1: Sunlit Canopy (Levels 4-6)
  { id: 4, biomeId: 1, name: 'Fernbrook Crossing', subtitle: 'Flutter over mossy stepping stones and sunlit brooks', archetype: 'crossing', seed: 104, nodeCount: 3 },
  { id: 5, biomeId: 1, name: 'Mossy Bough Ascent', subtitle: 'Climb the towering sunlit oak branches to the crown', archetype: 'ascent', seed: 105, nodeCount: 3 },
  { id: 6, biomeId: 1, name: 'Sunlit Crown Altar', subtitle: 'Defeat the Blighted Canopy Treant and unlock Mushroom Hollow', archetype: 'heart_sanctuary', seed: 106, nodeCount: 3, isBiomeFinale: true },

  // Biome 2: Twilight Mushroom Hollow (Levels 7-12)
  { id: 7, biomeId: 2, name: 'Sporelight Entry', subtitle: 'Step into the glowing bioluminescent mushroom woods', archetype: 'crossing', seed: 207, nodeCount: 3 },
  { id: 8, biomeId: 2, name: 'Toadstool Terraces', subtitle: 'Leap across giant glowing caps in the violet mist', archetype: 'twin_tiers', seed: 208, nodeCount: 3 },
  { id: 9, biomeId: 2, name: 'Glowgill Ravine', subtitle: 'Ride floating leaf rafts across the twilight ravine', archetype: 'chasm_bridges', seed: 209, nodeCount: 3 },
  { id: 10, biomeId: 2, name: 'Mycelium Lifts', subtitle: 'Ascend through drifting spores and elevated root perches', archetype: 'ascent', seed: 210, nodeCount: 4 },
  { id: 11, biomeId: 2, name: 'Velvet Cap Spire', subtitle: 'Weave past twilight wisps atop the highest toadstools', archetype: 'spire_gauntlet', seed: 211, nodeCount: 4 },
  { id: 12, biomeId: 2, name: 'Hollow Heart Shrine', subtitle: 'Vanquish the Sporeweaver Matriarch to enter Crystal Cavern', archetype: 'heart_sanctuary', seed: 212, nodeCount: 4, isBiomeFinale: true },

  // Biome 3: Crystal Brook & Waterfall Cavern (Levels 13-18)
  { id: 13, biomeId: 3, name: 'Mistfall Grotto', subtitle: 'Follow the sparkling subterranean brook into the cavern', archetype: 'crossing', seed: 313, nodeCount: 3 },
  { id: 14, biomeId: 3, name: 'Quartz Stepping Stones', subtitle: 'Hop between mossy crystal ledges above turquoise pools', archetype: 'chasm_bridges', seed: 314, nodeCount: 3 },
  { id: 15, biomeId: 3, name: 'Cascade Bridges', subtitle: 'Glide over cascading waterfalls on floating cavern leaves', archetype: 'twin_tiers', seed: 315, nodeCount: 4 },
  { id: 16, biomeId: 3, name: 'Prism Archways', subtitle: 'Scale luminous crystal terraces toward the upper grotto', archetype: 'ascent', seed: 316, nodeCount: 4 },
  { id: 17, biomeId: 3, name: 'Sapphire Chasm', subtitle: 'Time your double-jump flaps across the sapphire abyss', archetype: 'spire_gauntlet', seed: 317, nodeCount: 4 },
  { id: 18, biomeId: 3, name: 'Crystal Heart Basin', subtitle: 'Shatter the Crystalline Blight Golem and reach Emberwood', archetype: 'heart_sanctuary', seed: 318, nodeCount: 4, isBiomeFinale: true },

  // Biome 4: Autumn Emberwood (Levels 19-24)
  { id: 19, biomeId: 4, name: 'Amber Trail', subtitle: 'Wander beneath golden-orange maple trees at sunset', archetype: 'crossing', seed: 419, nodeCount: 3 },
  { id: 20, biomeId: 4, name: 'Maple Windgusts', subtitle: 'Ride swaying autumn leaves across the ember valley', archetype: 'chasm_bridges', seed: 420, nodeCount: 4 },
  { id: 21, biomeId: 4, name: 'Crimson Canopy', subtitle: 'Explore high and low crimson boughs glowing with dusk', archetype: 'twin_tiers', seed: 421, nodeCount: 4 },
  { id: 22, biomeId: 4, name: 'Cider Creek Crossing', subtitle: 'Leap over briar ridges and misty amber terraces', archetype: 'ascent', seed: 422, nodeCount: 4 },
  { id: 23, biomeId: 4, name: 'Sunset Spire', subtitle: 'Ascend the glowing ember treetops above the autumn haze', archetype: 'spire_gauntlet', seed: 423, nodeCount: 4 },
  { id: 24, biomeId: 4, name: 'Emberwood Heart Altar', subtitle: 'Purify the Emberwood Wisp Lord to reach Starlight Frostglade', archetype: 'heart_sanctuary', seed: 424, nodeCount: 4, isBiomeFinale: true },

  // Biome 5: Starlight Frostglade (Levels 25-30)
  { id: 25, biomeId: 5, name: 'Snowdrift Meadow', subtitle: 'Drift beneath pastel aurora ribbons and gentle snowfall', archetype: 'crossing', seed: 525, nodeCount: 4 },
  { id: 26, biomeId: 5, name: 'Icicle Ledges', subtitle: 'Navigate frost-kissed shelves and serene snowy gaps', archetype: 'twin_tiers', seed: 526, nodeCount: 4 },
  { id: 27, biomeId: 5, name: 'Aurora Ridge', subtitle: 'Soar across floating winter leaves under the northern lights', archetype: 'chasm_bridges', seed: 527, nodeCount: 4 },
  { id: 28, biomeId: 5, name: 'Silver Birch Climb', subtitle: 'Flutter upward through quiet starlit birch branches', archetype: 'ascent', seed: 528, nodeCount: 4 },
  { id: 29, biomeId: 5, name: 'Starlight Chasm', subtitle: 'Brave brisk wisps and long moving-leaf bridges in the snow', archetype: 'spire_gauntlet', seed: 529, nodeCount: 5 },
  { id: 30, biomeId: 5, name: 'Frostglade Heart Sanctuary', subtitle: 'Defeat the Frostglade Weaver to unlock Ancient Heartwood', archetype: 'heart_sanctuary', seed: 530, nodeCount: 5, isBiomeFinale: true },

  // Biome 6: Ancient Heartwood Sanctuary (Levels 31-36)
  { id: 31, biomeId: 6, name: 'Rune-Carved Approach', subtitle: 'Enter the sacred elder trees glowing with ancient runes', archetype: 'crossing', seed: 631, nodeCount: 4 },
  { id: 32, biomeId: 6, name: 'Elder Root Bridges', subtitle: 'Cross vast temple ruins on shimmering floating leaves', archetype: 'chasm_bridges', seed: 632, nodeCount: 4 },
  { id: 33, biomeId: 6, name: 'Whispering Ruins', subtitle: 'Cleanse mossy stone sanctuaries on twin forest tiers', archetype: 'twin_tiers', seed: 633, nodeCount: 4 },
  { id: 34, biomeId: 6, name: 'Golden Bough Ascent', subtitle: 'Rise through golden sunbeams toward the ancient canopy', archetype: 'ascent', seed: 634, nodeCount: 5 },
  { id: 35, biomeId: 6, name: 'Sanctuary Gauntlet', subtitle: 'Master every wing-flap across the final temple bridges', archetype: 'spire_gauntlet', seed: 635, nodeCount: 5 },
  { id: 36, biomeId: 6, name: 'Ancient Heartwood Core', subtitle: 'Vanquish the Ancient Heartwood Core and restore all 6 realms!', archetype: 'heart_sanctuary', seed: 636, nodeCount: 5, isBiomeFinale: true },
];

function createRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function buildGeneratedLevel(bp: LevelBlueprint): LevelConfig {
  const biome = getBiomeById(bp.biomeId);
  const rng = createRng(bp.seed * 7919 + bp.id * 31);
  const difficulty = (bp.id - 1) / 35; // 0.0 -> 1.0

  const worldHeight =
    bp.archetype === 'ascent' || bp.archetype === 'spire_gauntlet' ? 860 : 800;
  const baseGroundY = worldHeight - 170;

  const segmentCount =
    bp.archetype === 'heart_sanctuary'
      ? 9
      : bp.archetype === 'spire_gauntlet'
        ? 9
        : 7 + (bp.id % 2);

  const platforms: PlatformDef[] = [];
  const movingLeaves: MovingLeafDef[] = [];
  const nodes: BlightNodeDef[] = [];
  const wisps: BlightWispDef[] = [];
  const brambles: BrambleDef[] = [];
  const checkpoints: CheckpointDef[] = [];
  const pollen: PollenDef[] = [];

  // 1. Safe starting terrace
  const startW = 360;
  const startX = 200;
  const startY = baseGroundY;
  platforms.push({ x: startX, y: startY, w: startW, kind: 'moss' });

  interface MainSeg {
    plat: PlatformDef;
    hasCheckpoint: boolean;
    hasNode: boolean;
  }
  const mainSegs: MainSeg[] = [{ plat: platforms[0], hasCheckpoint: false, hasNode: false }];

  let cursorRight = startX + startW / 2;
  let prevY = startY;

  for (let i = 1; i <= segmentCount; i++) {
    const progress = i / segmentCount;
    const isBridgeGap =
      (bp.archetype === 'chasm_bridges' && i % 2 === 0) ||
      (bp.archetype === 'spire_gauntlet' && (i === 3 || i === 6)) ||
      (bp.archetype === 'heart_sanctuary' && (i === 3 || i === 7));

    let gap = isBridgeGap
      ? Math.round(250 + rng() * 55)
      : Math.round(92 + difficulty * 38 + rng() * 34);

    let targetY = prevY;
    if (bp.archetype === 'crossing') {
      targetY = baseGroundY - Math.round(Math.sin(progress * Math.PI * 2.2) * 75);
    } else if (bp.archetype === 'ascent') {
      const climb = Math.round(progress * 260);
      targetY = baseGroundY - climb + Math.round((rng() - 0.5) * 45);
    } else if (bp.archetype === 'twin_tiers') {
      targetY = i % 2 === 0 ? baseGroundY - 125 : baseGroundY - 20;
    } else if (bp.archetype === 'chasm_bridges') {
      targetY = baseGroundY - 60 + Math.round(Math.cos(progress * Math.PI * 2.5) * 85);
    } else if (bp.archetype === 'spire_gauntlet') {
      const wave = Math.sin(progress * Math.PI) * 230;
      targetY = baseGroundY - Math.round(wave) + Math.round((rng() - 0.5) * 50);
    } else {
      const wave = Math.sin(progress * Math.PI * 1.6) * 140;
      targetY = baseGroundY - 60 - Math.round(wave);
    }

    const minY = 270;
    const maxY = worldHeight - 150;
    targetY = Math.max(minY, Math.min(maxY, targetY));
    if (prevY - targetY > 125) {
      targetY = prevY - 125;
    }
    if (targetY - prevY > 170) {
      targetY = prevY + 170;
    }

    const platW = Math.round(240 + rng() * 110 - difficulty * 24);
    const clampedW = Math.max(210, Math.min(350, platW));
    const kind: 'moss' | 'leaf' =
      (bp.archetype === 'ascent' || bp.archetype === 'twin_tiers') && i % 3 === 0
        ? 'leaf'
        : 'moss';

    const centerX = cursorRight + gap + clampedW / 2;
    const plat: PlatformDef = { x: centerX, y: targetY, w: clampedW, kind };
    platforms.push(plat);

    // Rewarding exploration pollen arc over selected gaps!
    if (i % 2 === 1 && pollen.length < 10) {
      const arcX = Math.round(cursorRight + gap * 0.5);
      const arcY = Math.max(130, Math.round(Math.min(prevY, targetY) - 105));
      pollen.push({ x: arcX, y: arcY });
    }

    if (isBridgeGap) {
      const midX = cursorRight + gap / 2;
      const midY = Math.round((prevY + targetY) / 2) - 10;
      const horizAmp = Math.min(68, Math.round(gap * 0.22));
      const vertAmp = i % 2 === 0 ? 0 : 38;
      movingLeaves.push({
        x: midX,
        y: midY,
        w: 148,
        dx: horizAmp,
        dy: vertAmp,
        speed: Number((1.35 + difficulty * 0.55).toFixed(2)),
        phase: Number((i * 0.85).toFixed(2)),
      });
      // High bonus pollen above moving bridge!
      pollen.push({ x: Math.round(midX), y: Math.max(125, midY - 110) });
    } else if (i % 3 === 1 && movingLeaves.length < 5) {
      const liftX = cursorRight + Math.round(gap / 2);
      const liftY = Math.round((prevY + targetY) / 2) - 55;
      movingLeaves.push({
        x: liftX,
        y: liftY,
        w: 138,
        dx: 0,
        dy: 46,
        speed: Number((1.4 + difficulty * 0.45).toFixed(2)),
        phase: Number((i * 1.1).toFixed(2)),
      });
    }

    mainSegs.push({ plat, hasCheckpoint: false, hasNode: false });
    cursorRight = centerX + clampedW / 2;
    prevY = targetY;
  }

  // 2. Final Sanctuary / Epic Boss Arena terrace
  const finalGap = 115;
  const finalW = bp.isBiomeFinale ? 760 : 440;
  const finalY = Math.max(360, Math.min(worldHeight - 165, prevY));
  const finalX = cursorRight + finalGap + finalW / 2;
  const finalPlat: PlatformDef = { x: finalX, y: finalY, w: finalW, kind: 'moss' };
  platforms.push(finalPlat);

  const worldWidth = Math.round(finalX + finalW / 2 + 120);

  // Add twin aerial leaf perches inside boss arenas for agile fairy combat & secret pollen!
  if (bp.isBiomeFinale) {
    const leftPerchX = Math.round(finalX - 185);
    const rightPerchX = Math.round(finalX + 115);
    const perchY = Math.max(210, finalY - 132);
    platforms.push({ x: leftPerchX, y: perchY, w: 165, kind: 'leaf' });
    platforms.push({ x: rightPerchX, y: perchY, w: 165, kind: 'leaf' });
    pollen.push({ x: leftPerchX, y: perchY - 72 });
    pollen.push({ x: rightPerchX, y: perchY - 72 });
  }

  // 3. Place Checkpoints (1 on regular levels, 2 + arena entrance lantern on boss finales)
  const cpIndices =
    segmentCount >= 9
      ? [Math.floor(segmentCount * 0.42), Math.floor(segmentCount * 0.76)]
      : [Math.floor(segmentCount * 0.52)];
  for (const idx of cpIndices) {
    const seg = mainSegs[idx];
    if (!seg) continue;
    seg.hasCheckpoint = true;
    checkpoints.push({
      x: Math.round(seg.plat.x - seg.plat.w * 0.18),
      y: seg.plat.y - 24,
    });
  }
  if (bp.isBiomeFinale) {
    // Guaranteed checkpoint right at the entrance of the boss arena!
    checkpoints.push({
      x: Math.round(finalX - finalW / 2 + 54),
      y: finalY - 24,
    });
  }

  // 4. Place Blight Nodes on elevated leaf perches (or high main platforms)
  const nodeCandidateIndices: number[] = [];
  for (let i = 1; i <= segmentCount; i++) {
    nodeCandidateIndices.push(i);
  }
  const step = nodeCandidateIndices.length / bp.nodeCount;
  for (let n = 0; n < bp.nodeCount; n++) {
    const segIdx = nodeCandidateIndices[Math.min(nodeCandidateIndices.length - 1, Math.floor((n + 0.5) * step))];
    const seg = mainSegs[segIdx];
    if (!seg) continue;
    seg.hasNode = true;

    const canElevate = seg.plat.y - 150 >= 180;
    if (canElevate && (n % 2 === 0 || bp.archetype === 'twin_tiers' || bp.archetype === 'ascent')) {
      const perchX = Math.round(seg.plat.x + (n % 2 === 0 ? 15 : -15));
      const perchY = seg.plat.y - 148;
      platforms.push({ x: perchX, y: perchY, w: 210, kind: 'leaf' });
      nodes.push({ x: perchX, y: perchY - 22 });
      // Rewarding high pollen floating right above the elevated blight perch!
      pollen.push({ x: perchX, y: Math.max(105, perchY - 108) });
    } else {
      const nodeX = Math.round(seg.plat.x + (seg.hasCheckpoint ? seg.plat.w * 0.22 : 0));
      nodes.push({ x: nodeX, y: seg.plat.y - (seg.plat.kind === 'leaf' ? 22 : 24) });
      // Secret high pollen above ground-level node
      pollen.push({ x: nodeX, y: Math.max(115, seg.plat.y - 145) });
    }
  }

  // 5. Place Blight Wisps patrolling safely inside platforms
  const baseWispSpeed = Math.round(72 + difficulty * 34);
  const maxWisps = Math.min(6, 3 + Math.floor(bp.biomeId * 0.55));
  for (let i = 1; i <= segmentCount && wisps.length < maxWisps; i++) {
    const seg = mainSegs[i];
    if (!seg || seg.plat.w < 220) continue;
    if (i % 2 === 1 || wisps.length < 2) {
      const margin = 38;
      const minX = Math.round(seg.plat.x - seg.plat.w / 2 + margin);
      const maxX = Math.round(seg.plat.x + seg.plat.w / 2 - margin);
      if (maxX - minX >= 80) {
        wisps.push({
          x: Math.round((minX + maxX) / 2),
          y: seg.plat.y - 40,
          patrolMinX: minX,
          patrolMaxX: maxX,
          speed: baseWispSpeed + (i % 3) * 6,
        });
      }
    }
  }

  // 6. Place Brambles on wide platforms that don't have checkpoints or ground-level nodes
  const maxBrambles = Math.min(4, 1 + Math.floor(bp.biomeId * 0.6));
  for (let i = 1; i <= segmentCount && brambles.length < maxBrambles; i++) {
    const seg = mainSegs[i];
    if (!seg || seg.hasCheckpoint || seg.plat.kind === 'leaf' || seg.plat.w < 260) continue;
    const hasGroundNode = nodes.some(
      (nd) => Math.abs(nd.x - seg.plat.x) < seg.plat.w / 2 && Math.abs(nd.y - (seg.plat.y - 24)) < 20
    );
    if (hasGroundNode) continue;

    if (i % 2 === 0 || brambles.length === 0) {
      const bx = Math.round(seg.plat.x + (i % 2 === 0 ? 12 : -12));
      brambles.push({
        x: bx,
        y: seg.plat.y - 25,
        w: Math.min(104, Math.round(80 + difficulty * 22)),
      });
      // Risk-reward glowing pollen hovering above the bramble hazard!
      pollen.push({ x: bx, y: seg.plat.y - 112 });
    }
  }

  // Ensure every level has at least 8 glowing pollen motes (adding a secret tucked high perch if needed)
  if (pollen.length < 8) {
    const midSeg = mainSegs[Math.floor(segmentCount * 0.5)];
    if (midSeg) {
      pollen.push({ x: Math.round(midSeg.plat.x + midSeg.plat.w * 0.3), y: Math.max(120, midSeg.plat.y - 135) });
    }
  }
  // Secret high pollen near the starting terrace to reward curious players looking up!
  pollen.unshift({ x: Math.round(startX + startW * 0.25), y: Math.max(140, startY - 155) });

  // 7. Place 2 Secret Hidden Rooms & Bonus Alcoves across every level!
  const BIOME_SECRET_NAMES: Record<number, string[]> = {
    1: ['Sunbeam Nook', 'Mossy Hollow', 'Canopy Treasury', 'Dewdrop Alcove'],
    2: ['Spore Vault', 'Glowcap Alcove', 'Twilight Grotto', 'Mycelium Nook'],
    3: ['Quartz Sanctum', 'Prism Nook', 'Waterfall Cove', 'Sapphire Vault'],
    4: ['Amber Den', 'Maple Treasury', 'Hearth Hollow', 'Ember Alcove'],
    5: ['Aurora Alcove', 'Frostlight Vault', 'Starfall Nook', 'Glacier Sanctum'],
    6: ['Elder Sanctum', 'Rune Treasury', 'Heartwood Vault', 'Golden Nook'],
  };
  const SECRET_KINDS: SecretRoomKind[] = ['vine_curtain', 'cracked_wall', 'high_alcove', 'rune_switch'];
  const secretNames = BIOME_SECRET_NAMES[bp.biomeId] ?? BIOME_SECRET_NAMES[1];
  const secrets: SecretRoomDef[] = [];

  const candidateSegIndices = [
    Math.max(1, Math.floor(segmentCount * 0.28)),
    Math.max(2, Math.floor(segmentCount * 0.72)),
  ];

  candidateSegIndices.forEach((rawIdx, slotIdx) => {
    // Find a nearby segment that doesn't already have an elevated leaf perch right above it
    let chosenSeg = mainSegs[rawIdx];
    for (let offset = 0; offset <= 2; offset++) {
      const tryIndices = offset === 0 ? [rawIdx] : [rawIdx + offset, rawIdx - offset];
      let found = false;
      for (const ti of tryIndices) {
        const seg = mainSegs[ti];
        if (!seg || ti <= 0 || ti > segmentCount) continue;
        const targetY = Math.max(185, seg.plat.y - 168);
        const overlapsExisting = platforms.some(
          (pl) => Math.abs(pl.x - seg.plat.x) < 165 && Math.abs(pl.y - targetY) < 95
        );
        const overlapsSecret = secrets.some((s) => Math.abs(s.x - seg.plat.x) < 280);
        if (!overlapsExisting && !overlapsSecret && seg.plat.y >= 335) {
          chosenSeg = seg;
          found = true;
          break;
        }
      }
      if (found) break;
    }

    if (!chosenSeg) return;
    const kind = SECRET_KINDS[(bp.id + slotIdx * 2) % SECRET_KINDS.length];
    const roomName = secretNames[(bp.id + slotIdx) % secretNames.length];
    const isRelic = slotIdx === 1 || bp.biomeId >= 5;
    const treasureKind = isRelic ? 'starlight_relic' : 'sun_dew_gem';
    const treasureValue = isRelic ? 250 : 150;

    // Position the cozy secret alcove above (or up-and-over from) the chosen segment
    const shiftX = kind === 'rune_switch' ? 95 : 0;
    const alcoveX = Math.max(
      140,
      Math.min(worldWidth - 220, Math.round(chosenSeg.plat.x + shiftX))
    );
    const floorY = Math.max(200, Math.min(worldHeight - 250, chosenSeg.plat.y - 162));
    const roomY = floorY - 46;
    const roomW = 178;
    const roomH = 104;

    const secret: SecretRoomDef = {
      id: `lv${bp.id}_sec${slotIdx + 1}`,
      kind,
      name: roomName,
      x: alcoveX,
      y: roomY,
      w: roomW,
      h: roomH,
      coverX: kind === 'cracked_wall' ? alcoveX - 72 : alcoveX,
      coverY: kind === 'cracked_wall' ? floorY - 40 : roomY - 4,
      coverW: kind === 'cracked_wall' ? 54 : 162,
      coverH: kind === 'cracked_wall' ? 76 : 106,
      floorPlat: {
        x: alcoveX,
        y: floorY,
        w: 174,
        kind: kind === 'cracked_wall' ? 'moss' : 'leaf',
      },
      pollen: [
        { x: alcoveX - 50, y: floorY - 56 },
        { x: alcoveX, y: floorY - 82 },
        { x: alcoveX + 50, y: floorY - 56 },
      ],
      treasures: [
        {
          x: kind === 'cracked_wall' ? alcoveX + 24 : alcoveX,
          y: floorY - 46,
          kind: treasureKind,
          value: treasureValue,
        },
      ],
      ...(kind === 'rune_switch'
        ? {
            switchPos: {
              x: Math.round(chosenSeg.plat.x - chosenSeg.plat.w * 0.28),
              y: chosenSeg.plat.y - 32,
            },
            bridgePlat: {
              x: Math.round((chosenSeg.plat.x + alcoveX) * 0.5),
              y: Math.round((chosenSeg.plat.y + floorY) * 0.5) + 8,
              w: 126,
              kind: 'leaf',
            },
          }
        : {}),
    };

    secrets.push(secret);
  });

  // Deduplicate pollen motes that happen to be very close (also against secret pollen)
  const cleanPollen: PollenDef[] = [];
  for (const pm of pollen) {
    const tooClose = cleanPollen.some((o) => Math.hypot(o.x - pm.x, o.y - pm.y) < 48);
    const insideSecret = secrets.some(
      (s) => Math.abs(pm.x - s.x) < s.w * 0.65 && Math.abs(pm.y - s.y) < s.h * 0.75
    );
    if (!tooClose && !insideSecret) cleanPollen.push(pm);
  }

  const goalX = bp.isBiomeFinale
    ? Math.round(finalX + finalW / 2 - 74)
    : Math.round(finalX + finalW * 0.22);
  const goalY = finalY - 24;

  let boss: BossDef | undefined;
  if (bp.isBiomeFinale) {
    const tpl = BIOME_BOSS_TEMPLATES[bp.biomeId] ?? BIOME_BOSS_TEMPLATES[1];
    boss = {
      id: tpl.id,
      name: tpl.name,
      title: tpl.title,
      textureKey: tpl.textureKey,
      x: Math.round(finalX + 90),
      y: finalY - 24,
      arenaMinX: Math.round(finalX - finalW / 2 + 24),
      arenaMaxX: Math.round(finalX + finalW / 2 - 24),
      groundY: finalY - 20,
      maxHp: tpl.maxHp,
      accentColor: tpl.accentColor,
      projectileColor: tpl.projectileColor,
      flying: tpl.flying,
    };
  }

  return {
    id: bp.id,
    biomeId: bp.biomeId,
    name: bp.name,
    subtitle: bp.subtitle,
    worldWidth,
    worldHeight,
    bgFarKey: biome.bgFarKey,
    bgMidKey: biome.bgMidKey,
    bgMidTint: biome.bgMidTint,
    platformTint: biome.platformTint,
    cameraBg: biome.cameraBg,
    ambientLeafColor: biome.ambientLeafColor,
    fireflyColor: biome.fireflyColor,
    particleStyle: biome.particleStyle,
    spawn: { x: 135, y: startY - 80 },
    platforms,
    movingLeaves,
    nodes,
    wisps,
    brambles,
    checkpoints,
    pollen: cleanPollen,
    secrets,
    ...(boss ? { boss } : {}),
    ...(bp.isBiomeFinale
      ? { greatHeart: { x: goalX, y: goalY } }
      : { sanctuaryGate: { x: goalX, y: goalY } }),
  };
}

export const LEVELS: LevelConfig[] = [
  ...HANDCRAFTED_OPENING_LEVELS,
  ...LEVEL_BLUEPRINTS.map(buildGeneratedLevel),
];

export function getLevelsByBiome(biomeId: number): LevelConfig[] {
  return LEVELS.filter((lvl) => lvl.biomeId === biomeId);
}

export function getTotalPollenCount(): number {
  return LEVELS.reduce(
    (acc, lvl) =>
      acc +
      lvl.pollen.length +
      lvl.secrets.reduce((sAcc, s) => sAcc + s.pollen.length, 0),
    0
  );
}
