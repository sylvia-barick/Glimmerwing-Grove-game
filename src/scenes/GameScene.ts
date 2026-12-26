import Phaser from 'phaser';
import { setTouchControls } from '@pillowfort/web-kit/platform';
import { LEVELS } from '../levels';
import { getBiomeById } from '../biomes';
import { getProgress, recordLevelCompletion, recordLevelPollen, setLastPlayedLevel } from '../storage';
import { groveAudio } from '../audio';
import { readAnimMeta, syncAnimatedSpriteBody } from '../animMeta';
import { ensureParticleTextures } from './BootScene';
import { BossEncounter } from '../boss';
import type { BossDef, LevelConfig, SecretRoomDef, TreasureKind } from '../types';

interface GameSceneData {
  levelIndex?: number;
  score?: number;
  totalCleansed?: number;
}

interface MovingLeafRuntime {
  sprite: Phaser.Physics.Arcade.Image;
  baseX: number;
  baseY: number;
  dx: number;
  dy: number;
  speed: number;
  phase: number;
  prevX: number;
  prevY: number;
}

interface BlightNodeRuntime {
  sprite: Phaser.GameObjects.Sprite;
  aura: Phaser.GameObjects.Arc;
  x: number;
  y: number;
  cleansed: boolean;
}

interface WispRuntime {
  sprite: Phaser.Physics.Arcade.Sprite;
  minX: number;
  maxX: number;
  speed: number;
  dir: number;
  defeated: boolean;
}

interface CheckpointRuntime {
  sprite: Phaser.GameObjects.Sprite;
  x: number;
  y: number;
  lit: boolean;
}

interface PollenRuntime {
  sprite: Phaser.GameObjects.Image;
  glow: Phaser.GameObjects.Image;
  x: number;
  baseY: number;
  phase: number;
  collected: boolean;
  secretRoomId?: string;
}

interface SecretTreasureRuntime {
  sprite: Phaser.GameObjects.Image;
  glow: Phaser.GameObjects.Image;
  x: number;
  baseY: number;
  phase: number;
  kind: TreasureKind;
  value: number;
  collected: boolean;
  roomId: string;
}

interface SecretRoomRuntime {
  def: SecretRoomDef;
  discovered: boolean;
  backdrop: Phaser.GameObjects.Rectangle;
  innerGlow: Phaser.GameObjects.Image;
  hintSparkle: Phaser.GameObjects.Image;
  coverSprite: Phaser.GameObjects.Image | null;
  wallCollider: Phaser.Physics.Arcade.Image | null;
  switchSprite: Phaser.GameObjects.Image | null;
  switchGlow: Phaser.GameObjects.Image | null;
  switchActivated: boolean;
}

interface CompanionSpriteRuntime {
  sprite: Phaser.GameObjects.Image;
  haloOuter: Phaser.GameObjects.Image;
  haloInner: Phaser.GameObjects.Image;
  x: number;
  y: number;
  vx: number;
  vy: number;
  baseScale: number;
  trailOffsetX: number;
  trailOffsetY: number;
  orbitRadiusX: number;
  orbitRadiusY: number;
  orbitSpeed: number;
  bobSpeed: number;
  bobAmp: number;
  phase: number;
  followStiffness: number;
  damping: number;
  glowColor: number;
  excitedUntil: number;
  moteTimer: number;
}

const FAIRY_BODY_W = 28;
const FAIRY_BODY_H = 58;
const WISP_BODY_W = 38;
const WISP_BODY_H = 34;

const MOVE_SPEED = 238;
const JUMP_VY = -430;
const DOUBLE_JUMP_VY = -405;
const MAX_FALL_VY = 385;
const COYOTE_MS = 115;
const JUMP_BUFFER_MS = 125;
const SPARKLE_COOLDOWN_MS = 420;
const SPARKLE_RADIUS = 104;

export class GameScene extends Phaser.Scene {
  private levelIndex = 0;
  private level!: LevelConfig;
  private score = 0;
  private levelStartScore = 0;
  private totalCleansed = 0;
  private lives = 3;
  private readonly maxLives = 3;

  private bgFar!: Phaser.GameObjects.TileSprite;
  private bgMid!: Phaser.GameObjects.TileSprite;
  private player!: Phaser.Physics.Arcade.Sprite;
  private currentAnim = 'fairy_idle';
  private actionLockUntil = 0;
  private invulnUntil = 0;
  private lastSparkleAt = 0;
  private coyoteUntil = 0;
  private jumpBufferUntil = 0;
  private jumpsRemaining = 2;
  private doubleJumpedInAir = false;
  private airborneDebounce = 0;

  private checkpointPos = { x: 140, y: 540 };
  private levelCleared = false;
  private paused = false;
  private gateOpen = false;
  private heartPurified = false;
  private elapsed = 0;

  private staticPlatforms!: Phaser.Physics.Arcade.StaticGroup;
  private secretWallGroup!: Phaser.Physics.Arcade.StaticGroup;
  private movingLeafGroup!: Phaser.Physics.Arcade.Group;
  private movingLeaves: MovingLeafRuntime[] = [];
  private blightNodes: BlightNodeRuntime[] = [];
  private wisps: WispRuntime[] = [];
  private brambles!: Phaser.Physics.Arcade.StaticGroup;
  private checkpoints: CheckpointRuntime[] = [];
  private pollenItems: PollenRuntime[] = [];
  private pollenCollected = 0;
  private pollenCombo = 0;
  private lastPollenAt = 0;
  private secretRooms: SecretRoomRuntime[] = [];
  private secretTreasures: SecretTreasureRuntime[] = [];
  private secretsFound = 0;
  private treasuresCollected = 0;
  private boss: BossEncounter | null = null;
  private companions: CompanionSpriteRuntime[] = [];
  private trailLeafEmitter: Phaser.GameObjects.Particles.ParticleEmitter | null = null;
  private trailStarEmitter: Phaser.GameObjects.Particles.ParticleEmitter | null = null;
  private trailLeafCooldown = 0;
  private trailStarCooldown = 0;
  private doubleJumpBoostUntil = 0;
  private sanctuaryGate: Phaser.GameObjects.Sprite | null = null;
  private gateGlow: Phaser.GameObjects.Arc | null = null;
  private greatHeart: Phaser.GameObjects.Sprite | null = null;
  private heartGlow: Phaser.GameObjects.Arc | null = null;

  // Input
  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  private keyA!: Phaser.Input.Keyboard.Key;
  private keyD!: Phaser.Input.Keyboard.Key;
  private keyW!: Phaser.Input.Keyboard.Key;
  private keySpace!: Phaser.Input.Keyboard.Key;
  private keyE!: Phaser.Input.Keyboard.Key;
  private keyShift!: Phaser.Input.Keyboard.Key;
  private keyX!: Phaser.Input.Keyboard.Key;
  private keyJ!: Phaser.Input.Keyboard.Key;
  private prevGamepadJump = false;
  private prevGamepadSparkle = false;

  // HUD
  private hudContainer!: Phaser.GameObjects.Container;
  private hudPlateLeft!: Phaser.GameObjects.Rectangle;
  private hudPlateRight!: Phaser.GameObjects.Rectangle;
  private heartIcons: Phaser.GameObjects.Image[] = [];
  private levelText!: Phaser.GameObjects.Text;
  private blightText!: Phaser.GameObjects.Text;
  private pollenText!: Phaser.GameObjects.Text;
  private scoreText!: Phaser.GameObjects.Text;
  private muteBtnBg!: Phaser.GameObjects.Rectangle;
  private muteBtnText!: Phaser.GameObjects.Text;
  private pauseBtnBg!: Phaser.GameObjects.Rectangle;
  private pauseBtnText!: Phaser.GameObjects.Text;
  private bossHudContainer!: Phaser.GameObjects.Container;
  private bossHudBg!: Phaser.GameObjects.Rectangle;
  private bossHudName!: Phaser.GameObjects.Text;
  private bossHudBarBg!: Phaser.GameObjects.Rectangle;
  private bossHudBarFill!: Phaser.GameObjects.Rectangle;
  private bossHudHpText!: Phaser.GameObjects.Text;
  private pauseOverlay!: Phaser.GameObjects.Container;
  private pauseBackdrop!: Phaser.GameObjects.Rectangle;
  private toastBg!: Phaser.GameObjects.Rectangle;
  private toastText!: Phaser.GameObjects.Text;
  private toastTween: Phaser.Tweens.Tween | null = null;

  private onResizeBound?: () => void;

  constructor() {
    super({ key: 'GameScene' });
  }

  public init(data?: GameSceneData): void {
    this.levelIndex = Math.max(0, Math.min(LEVELS.length - 1, data?.levelIndex ?? 0));
    this.level = LEVELS[this.levelIndex];
    this.score = data?.score ?? 0;
    this.levelStartScore = this.score;
    this.totalCleansed = data?.totalCleansed ?? 0;
    this.lives = this.maxLives;
    this.currentAnim = 'fairy_idle';
    this.actionLockUntil = 0;
    this.invulnUntil = 0;
    this.lastSparkleAt = 0;
    this.coyoteUntil = 0;
    this.jumpBufferUntil = 0;
    this.jumpsRemaining = 2;
    this.doubleJumpedInAir = false;
    this.airborneDebounce = 0;
    this.checkpointPos = { ...this.level.spawn };
    this.levelCleared = false;
    this.paused = false;
    this.gateOpen = false;
    this.heartPurified = false;
    this.elapsed = 0;
    this.movingLeaves = [];
    this.blightNodes = [];
    this.wisps = [];
    this.checkpoints = [];
    this.pollenItems = [];
    this.pollenCollected = 0;
    this.pollenCombo = 0;
    this.lastPollenAt = 0;
    this.secretRooms = [];
    this.secretTreasures = [];
    this.secretsFound = 0;
    this.treasuresCollected = 0;
    this.boss = null;
    this.companions = [];
    this.trailLeafEmitter = null;
    this.trailStarEmitter = null;
    this.trailLeafCooldown = 0;
    this.trailStarCooldown = 0;
    this.doubleJumpBoostUntil = 0;
    this.sanctuaryGate = null;
    this.gateGlow = null;
    this.greatHeart = null;
    this.heartGlow = null;
    this.heartIcons = [];
    this.prevGamepadJump = false;
    this.prevGamepadSparkle = false;
    setLastPlayedLevel(this.level.id);
  }

  public create(): void {
    ensureParticleTextures(this);
    groveAudio.playBiomeBgm(this.level.biomeId);
    groveAudio.startBiomeAmbient(this.level.biomeId);
    setTouchControls({
      dpad: 'arrows',
      a: { label: 'Jump', key: 'Space' },
      b: { label: 'Sparkle', key: 'KeyE' },
    });

    const { width, height } = this.scale;
    this.physics.world.setBounds(0, -180, this.level.worldWidth, this.level.worldHeight + 240);
    this.physics.world.setBoundsCollision(true, true, false, false);
    this.cameras.main.setBackgroundColor(this.level.cameraBg);

    // Parallax backgrounds (screen-anchored TileSprites scrolled by camera)
    this.bgFar = this.add.tileSprite(0, 0, width, height, this.level.bgFarKey)
      .setOrigin(0, 0)
      .setScrollFactor(0)
      .setDepth(-20);
    this.bgMid = this.add.tileSprite(0, 0, width, height, this.level.bgMidKey)
      .setOrigin(0, 0)
      .setScrollFactor(0)
      .setTint(this.level.bgMidTint)
      .setDepth(-10);

    // Biome-distinct ambient particles in world space
    this.createAmbientParticles();

    // Build level geometry & props
    this.buildPlatforms();
    this.buildCheckpoints();
    this.buildBlightNodes();
    this.buildPollen();
    this.buildSecretRooms();
    this.buildGoal();
    this.buildBrambles();
    this.buildPlayer();
    this.buildFairyTrail();
    this.buildCompanions();
    this.buildWisps();
    this.buildBoss();
    this.setupCollisions();
    this.setupInputs();
    this.buildHud();
    this.buildPauseOverlay();

    // Camera follow with cozy look-ahead
    this.cameras.main.setBounds(0, 0, this.level.worldWidth, this.level.worldHeight);
    this.cameras.main.startFollow(this.player, true, 0.1, 0.12, 0, 24);

    // Responsive layout & camera zoom
    this.applyLayout(width, height);
    this.onResizeBound = () => {
      if (!this.scene.isActive()) return;
      this.applyLayout(this.scale.width, this.scale.height);
    };
    this.scale.on('resize', this.onResizeBound);
    this.events.once('shutdown', () => {
      if (this.onResizeBound) this.scale.off('resize', this.onResizeBound);
      groveAudio.stopAmbient();
      this.boss?.destroy();
      setTouchControls(null);
    });

    const biome = getBiomeById(this.level.biomeId);
    this.showToast(`LV ${this.level.id}: ${this.level.name.toUpperCase()} (${biome.shortName.toUpperCase()})`, 2600);
    this.syncWindowGame();
  }

  private createAmbientParticles(): void {
    const style = this.level.particleStyle;
    const w = this.level.worldWidth;
    const h = this.level.worldHeight;

    if (style === 'spores') {
      // Rising bioluminescent mushroom spores + violet fireflies
      this.add.particles(0, 0, 'px_dot', {
        x: { min: 0, max: w },
        y: { min: h - 180, max: h - 20 },
        lifespan: { min: 4200, max: 7000 },
        speedX: { min: -16, max: 16 },
        speedY: { min: -34, max: -12 },
        scale: { start: 1.8, end: 0.4 },
        alpha: { start: 0, end: 0.9, ease: 'Sine.easeInOut' },
        tint: [0x6fffe9, 0xc792ff, 0x99f3ff],
        frequency: 110,
        quantity: 1,
      }).setDepth(25);
    } else if (style === 'crystals') {
      // Shimmering cyan crystal motes + gentle cavern mist droplets
      this.add.particles(0, 0, 'px_sparkle', {
        x: { min: 0, max: w },
        y: { min: 60, max: h - 60 },
        lifespan: { min: 2800, max: 5000 },
        speedX: { min: -10, max: 10 },
        speedY: { min: -20, max: 8 },
        scale: { start: 1.2, end: 0.2 },
        alpha: { start: 0, end: 0.85, ease: 'Sine.easeInOut' },
        tint: [0x7de8ff, 0xd6ffff, 0xffffff],
        frequency: 130,
        quantity: 1,
      }).setDepth(25);

      this.add.particles(0, 0, 'px_dot', {
        x: { min: 0, max: w },
        y: -10,
        lifespan: 6200,
        speedX: { min: -8, max: 8 },
        speedY: { min: 38, max: 72 },
        scale: { start: 1.1, end: 0.6 },
        alpha: { start: 0.6, end: 0 },
        tint: [0xa6f4ff, 0xffffff],
        frequency: 240,
        quantity: 1,
      }).setDepth(24);
    } else if (style === 'autumn') {
      // Swirling warm amber & crimson autumn leaves + golden embers
      this.add.particles(0, 0, 'px_leaf', {
        x: { min: 0, max: w },
        y: -12,
        lifespan: 7600,
        speedX: { min: -46, max: -14 },
        speedY: { min: 22, max: 48 },
        rotate: { min: 0, max: 360 },
        tint: [0xff9a44, 0xe85d3f, 0xffd166, 0xffb35c],
        frequency: 240,
        quantity: 1,
      }).setDepth(24);

      this.add.particles(0, 0, 'px_dot', {
        x: { min: 0, max: w },
        y: { min: 80, max: h - 80 },
        lifespan: { min: 3200, max: 5600 },
        speedX: { min: -18, max: 14 },
        speedY: { min: -22, max: -6 },
        scale: { start: 1.4, end: 0.3 },
        alpha: { start: 0, end: 0.85, ease: 'Sine.easeInOut' },
        tint: [0xffe27a, 0xffb35c, 0xffffff],
        frequency: 150,
        quantity: 1,
      }).setDepth(25);
    } else if (style === 'snow') {
      // Gentle drifting winter snowflakes + pastel aurora sparkles
      this.add.particles(0, 0, 'px_snow', {
        x: { min: 0, max: w },
        y: -10,
        lifespan: 8200,
        speedX: { min: -24, max: 14 },
        speedY: { min: 24, max: 52 },
        scale: { start: 1.2, end: 0.6 },
        alpha: { start: 0.9, end: 0.2 },
        tint: [0xffffff, 0xdcf4ff, 0xb8d8ff],
        frequency: 120,
        quantity: 1,
      }).setDepth(25);

      this.add.particles(0, 0, 'px_sparkle', {
        x: { min: 0, max: w },
        y: { min: 40, max: h * 0.55 },
        lifespan: { min: 2800, max: 4800 },
        speedX: { min: -10, max: 10 },
        speedY: { min: -12, max: 4 },
        scale: { start: 1.1, end: 0.2 },
        alpha: { start: 0, end: 0.75, ease: 'Sine.easeInOut' },
        tint: [0x9ef7e6, 0xd6b8ff, 0xffffff],
        frequency: 220,
        quantity: 1,
      }).setDepth(24);
    } else if (style === 'runes') {
      // Rising golden-emerald & violet ancient sanctuary runes + petals
      this.add.particles(0, 0, 'px_sparkle', {
        x: { min: 0, max: w },
        y: { min: 80, max: h - 40 },
        lifespan: { min: 3600, max: 6200 },
        speedX: { min: -12, max: 12 },
        speedY: { min: -28, max: -10 },
        scale: { start: 1.5, end: 0.3 },
        alpha: { start: 0, end: 0.9, ease: 'Sine.easeInOut' },
        tint: [0xffe885, 0xd5a6ff, 0xa8ff9e, 0xffffff],
        frequency: 120,
        quantity: 1,
      }).setDepth(25);

      this.add.particles(0, 0, 'px_leaf', {
        x: { min: 0, max: w },
        y: -10,
        lifespan: 7400,
        speedX: { min: -26, max: -8 },
        speedY: { min: 18, max: 38 },
        rotate: { min: 0, max: 360 },
        tint: [0xffe885, 0xb8f078],
        frequency: 360,
        quantity: 1,
      }).setDepth(24);
    } else {
      // Sunlit Canopy default: fireflies + gentle forest leaves
      this.add.particles(0, 0, 'px_dot', {
        x: { min: 0, max: w },
        y: { min: 60, max: h - 80 },
        lifespan: { min: 3200, max: 5800 },
        speedX: { min: -14, max: 14 },
        speedY: { min: -18, max: -4 },
        scale: { start: 1.5, end: 0.4 },
        alpha: { start: 0, end: 0.85, ease: 'Sine.easeInOut' },
        tint: [this.level.fireflyColor, 0xffffff],
        frequency: 140,
        quantity: 1,
      }).setDepth(25);

      this.add.particles(0, 0, 'px_leaf', {
        x: { min: 0, max: w },
        y: -10,
        lifespan: 7500,
        speedX: { min: -30, max: -10 },
        speedY: { min: 22, max: 42 },
        rotate: { min: 0, max: 360 },
        tint: [this.level.ambientLeafColor, 0xffe885],
        frequency: 360,
        quantity: 1,
      }).setDepth(24);
    }
  }

  private createStaticPlatform(p: { x: number; y: number; w: number; h?: number; kind?: 'moss' | 'leaf' }): Phaser.Physics.Arcade.Image {
    const texKey = p.kind === 'leaf' ? 'leaf_platform' : 'moss_platform';
    const dispH = p.h ?? (p.kind === 'leaf' ? 46 : 56);
    const plat = this.staticPlatforms.create(p.x, p.y, texKey) as Phaser.Physics.Arcade.Image;
    plat.setDisplaySize(p.w, dispH).setDepth(5);
    if (this.level.platformTint !== 0xffffff) {
      plat.setTint(this.level.platformTint);
    }
    plat.refreshBody();
    // Align collision top cleanly with the mossy walkable surface
    const body = plat.body as Phaser.Physics.Arcade.StaticBody;
    const topInset = p.kind === 'leaf' ? 14 : 16;
    const sideInset = p.kind === 'leaf' ? 14 : 6;
    body.setSize(Math.max(24, p.w - sideInset * 2), Math.max(18, dispH - topInset));
    body.setOffset(
      plat.x - p.w / 2 + sideInset,
      plat.y - dispH / 2 + topInset
    );
    body.position.set(plat.x - p.w / 2 + sideInset, plat.y - dispH / 2 + topInset);
    body.updateCenter();
    return plat;
  }

  private buildPlatforms(): void {
    this.staticPlatforms = this.physics.add.staticGroup();
    this.secretWallGroup = this.physics.add.staticGroup();
    this.movingLeafGroup = this.physics.add.group();

    for (const p of this.level.platforms) {
      this.createStaticPlatform(p);
    }

    for (const m of this.level.movingLeaves) {
      const leaf = this.physics.add.image(m.x, m.y, 'leaf_platform');
      this.movingLeafGroup.add(leaf);
      leaf.setDisplaySize(m.w, 46).setDepth(6);
      if (this.level.platformTint !== 0xffffff) {
        leaf.setTint(this.level.platformTint);
      }
      const body = leaf.body as Phaser.Physics.Arcade.Body;
      body.setAllowGravity(false);
      body.setImmovable(true);
      // Source-pixel body sizing for 512x256 leaf_platform
      body.setSize(370, 96, false);
      body.setOffset(78, 128);
      this.movingLeaves.push({
        sprite: leaf,
        baseX: m.x,
        baseY: m.y,
        dx: m.dx,
        dy: m.dy,
        speed: m.speed,
        phase: m.phase ?? 0,
        prevX: m.x,
        prevY: m.y,
      });
    }
  }

  private buildCheckpoints(): void {
    for (const cp of this.level.checkpoints) {
      const sprite = this.add.sprite(cp.x, cp.y, 'checkpoint_lantern', 0)
        .setOrigin(0.5, 0.96)
        .setScale(0.24)
        .setDepth(7);
      this.checkpoints.push({ sprite, x: cp.x, y: cp.y, lit: false });
    }
  }

  private buildBlightNodes(): void {
    for (const n of this.level.nodes) {
      const aura = this.add.circle(n.x, n.y - 36, 42, 0x9b5de5, 0.24).setDepth(6);
      this.tweens.add({
        targets: aura,
        scale: { from: 0.9, to: 1.18 },
        alpha: { from: 0.16, to: 0.34 },
        duration: 1100,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });

      const sprite = this.add.sprite(n.x, n.y + 14, 'blight_node', 0)
        .setOrigin(0.5, 0.98)
        .setScale(0.26)
        .setDepth(8);

      this.blightNodes.push({
        sprite,
        aura,
        x: n.x,
        y: n.y,
        cleansed: false,
      });
    }
  }

  private buildPollen(): void {
    this.level.pollen.forEach((p, idx) => {
      const glow = this.add
        .image(p.x, p.y, 'px_soft_glow')
        .setTint(0xffe885)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setScale(1.35)
        .setAlpha(0.45)
        .setDepth(9);

      const sprite = this.add
        .image(p.x, p.y, 'pollen_mote')
        .setOrigin(0.5, 0.5)
        .setDisplaySize(26, 26)
        .setDepth(10);

      this.pollenItems.push({
        sprite,
        glow,
        x: p.x,
        baseY: p.y,
        phase: idx * 0.9,
        collected: false,
      });
    });
  }

  private buildSecretRooms(): void {
    const biome = getBiomeById(this.level.biomeId);

    for (const s of this.level.secrets) {
      // Safe walkable alcove floor platform
      this.createStaticPlatform(s.floorPlat);

      // Cozy recessed alcove shading (hidden until discovered so no boxy outline spoils the secret!)
      const backdrop = this.add
        .rectangle(s.x, s.y, s.w - 16, s.h - 14, biome.cardBgNum, 0.36)
        .setAlpha(0)
        .setDepth(3);

      const innerGlow = this.add
        .image(s.x, s.y, 'px_soft_glow')
        .setTint(0xffe885)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setScale(4.6, 3.0)
        .setAlpha(0.14)
        .setDepth(4);

      // Subtle twinkling hint peeking out before discovery
      const hintSparkle = this.add
        .image(s.coverX, s.coverY + 6, 'px_magic_star')
        .setTint(0xffe885)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setScale(1.3)
        .setAlpha(0.7)
        .setDepth(19);

      let coverSprite: Phaser.GameObjects.Image | null = null;
      let wallCollider: Phaser.Physics.Arcade.Image | null = null;

      if (s.kind === 'cracked_wall') {
        wallCollider = this.secretWallGroup.create(
          s.coverX,
          s.coverY,
          'cracked_rune_wall'
        ) as Phaser.Physics.Arcade.Image;
        wallCollider.setDisplaySize(s.coverW, s.coverH).setDepth(18);
        if (this.level.platformTint !== 0xffffff) {
          wallCollider.setTint(this.level.platformTint);
        }
        wallCollider.refreshBody();
        coverSprite = wallCollider;
      } else {
        // Vine/foliage curtain concealing the secret alcove (high_alcove uses slightly airier veil)
        coverSprite = this.add
          .image(s.coverX, s.coverY, 'secret_curtain')
          .setDisplaySize(s.coverW, s.coverH)
          .setAlpha(s.kind === 'high_alcove' ? 0.84 : 0.98)
          .setDepth(18);
        if (this.level.platformTint !== 0xffffff) {
          coverSprite.setTint(this.level.platformTint);
        }
      }

      // Optional rune switch for rune_switch secret rooms
      let switchSprite: Phaser.GameObjects.Image | null = null;
      let switchGlow: Phaser.GameObjects.Image | null = null;
      if (s.kind === 'rune_switch' && s.switchPos) {
        switchGlow = this.add
          .image(s.switchPos.x, s.switchPos.y - 6, 'px_soft_glow')
          .setTint(0x7bf0e3)
          .setBlendMode(Phaser.BlendModes.ADD)
          .setScale(1.3)
          .setAlpha(0.45)
          .setDepth(8);
        switchSprite = this.add
          .image(s.switchPos.x, s.switchPos.y, 'px_rune_switch')
          .setDisplaySize(26, 28)
          .setDepth(9);
      }

      // Stock the secret alcove with extra glowing pollen (softly veiled until discovered)
      s.pollen.forEach((p, pIdx) => {
        const glow = this.add
          .image(p.x, p.y, 'px_soft_glow')
          .setTint(0xffe885)
          .setBlendMode(Phaser.BlendModes.ADD)
          .setScale(1.35)
          .setAlpha(0.22)
          .setDepth(9);

        const sprite = this.add
          .image(p.x, p.y, 'pollen_mote')
          .setOrigin(0.5, 0.5)
          .setDisplaySize(26, 26)
          .setAlpha(0.38)
          .setDepth(10);

        this.pollenItems.push({
          sprite,
          glow,
          x: p.x,
          baseY: p.y,
          phase: (this.pollenItems.length + pIdx) * 0.85,
          collected: false,
          secretRoomId: s.id,
        });
      });

      // Stock the secret alcove with special glowing treasures (Sun-Dew Gems / Starlight Relics)!
      s.treasures.forEach((tr, tIdx) => {
        const glowTint = tr.kind === 'starlight_relic' ? 0x8ef7ff : 0xffe885;
        const glow = this.add
          .image(tr.x, tr.y, 'px_soft_glow')
          .setTint(glowTint)
          .setBlendMode(Phaser.BlendModes.ADD)
          .setScale(1.85)
          .setAlpha(0.24)
          .setDepth(10);

        const sprite = this.add
          .image(tr.x, tr.y, tr.kind)
          .setOrigin(0.5, 0.5)
          .setDisplaySize(34, 34)
          .setAlpha(0.32)
          .setDepth(11);

        this.secretTreasures.push({
          sprite,
          glow,
          x: tr.x,
          baseY: tr.y,
          phase: tIdx * 1.4 + 0.5,
          kind: tr.kind,
          value: tr.value,
          collected: false,
          roomId: s.id,
        });
      });

      this.secretRooms.push({
        def: s,
        discovered: false,
        backdrop,
        innerGlow,
        hintSparkle,
        coverSprite,
        wallCollider,
        switchSprite,
        switchGlow,
        switchActivated: false,
      });
    }
  }

  private buildGoal(): void {
    if (this.level.sanctuaryGate) {
      const g = this.level.sanctuaryGate;
      this.gateGlow = this.add.circle(g.x, g.y - 62, 68, 0xffe885, 0.0).setDepth(6);
      this.sanctuaryGate = this.add.sprite(g.x, g.y, 'sanctuary_gate', 0)
        .setOrigin(0.5, 0.98)
        .setScale(0.58)
        .setDepth(7);
    }

    if (this.level.greatHeart) {
      const h = this.level.greatHeart;
      this.heartGlow = this.add.circle(h.x, h.y - 72, 82, 0x9b5de5, 0.26).setDepth(6);
      this.tweens.add({
        targets: this.heartGlow,
        scale: { from: 0.92, to: 1.18 },
        duration: 1200,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
      this.greatHeart = this.add.sprite(h.x, h.y, 'great_heart', 0)
        .setOrigin(0.5, 0.96)
        .setScale(0.62)
        .setDepth(8);
    }
  }

  private buildBrambles(): void {
    this.brambles = this.physics.add.staticGroup();
    for (const b of this.level.brambles) {
      const hazard = this.brambles.create(b.x, b.y, 'bramble_hazard') as Phaser.Physics.Arcade.Image;
      hazard.setDisplaySize(b.w, 34).setDepth(9);
      hazard.refreshBody();
      const body = hazard.body as Phaser.Physics.Arcade.StaticBody;
      const insetX = 12;
      const insetY = 8;
      body.setSize(Math.max(16, b.w - insetX * 2), 18);
      body.position.set(hazard.x - b.w / 2 + insetX, hazard.y - 17 + insetY);
      body.updateCenter();
    }
  }

  private buildPlayer(): void {
    const hasIdle = this.anims.exists('fairy_idle');
    this.player = this.physics.add.sprite(
      this.checkpointPos.x,
      this.checkpointPos.y,
      hasIdle ? 'fairy_idle__f000' : 'fairy_static'
    );
    this.player.setDepth(15);
    this.player.setCollideWorldBounds(true);
    const body = this.player.body as Phaser.Physics.Arcade.Body;
    body.setMaxVelocity(MOVE_SPEED, MAX_FALL_VY);

    if (hasIdle) {
      this.playFairyAnim('fairy_idle', true);
    } else {
      this.player.setOrigin(0.5, 1);
      body.setSize(FAIRY_BODY_W, FAIRY_BODY_H, false);
      body.setOffset((this.player.width - FAIRY_BODY_W) / 2, this.player.height - FAIRY_BODY_H);
    }

    this.player.on('animationstart', (anim: Phaser.Animations.Animation) => {
      syncAnimatedSpriteBody(this, this.player, anim.key, FAIRY_BODY_W, FAIRY_BODY_H);
    });
    this.player.on('animationupdate', (anim: Phaser.Animations.Animation) => {
      syncAnimatedSpriteBody(this, this.player, anim.key, FAIRY_BODY_W, FAIRY_BODY_H);
    });
  }

  private buildFairyTrail(): void {
    const leafTint = [0x9be564, 0xc7ff9e, 0xffe885, this.level.ambientLeafColor];
    const starTint = [0xffe885, 0xffffff, 0x9effec, 0xffd1f0, this.level.fireflyColor];

    this.trailLeafEmitter = this.add.particles(0, 0, 'px_magic_leaf', {
      lifespan: { min: 650, max: 1150 },
      speedX: { min: -30, max: 30 },
      speedY: { min: -24, max: 16 },
      gravityY: 22,
      scale: { start: 1.25, end: 0.25 },
      alpha: { start: 0.92, end: 0, ease: 'Quad.easeIn' },
      rotate: { min: -160, max: 160 },
      tint: leafTint,
      emitting: false,
    }).setDepth(14);

    this.trailStarEmitter = this.add.particles(0, 0, 'px_magic_star', {
      lifespan: { min: 480, max: 920 },
      speedX: { min: -24, max: 24 },
      speedY: { min: -32, max: 10 },
      gravityY: -10,
      scale: { start: 1.3, end: 0.1 },
      alpha: { start: 0.98, end: 0, ease: 'Sine.easeIn' },
      rotate: { min: 0, max: 90 },
      tint: starTint,
      blendMode: Phaser.BlendModes.ADD,
      emitting: false,
    }).setDepth(14);
  }

  private buildCompanions(): void {
    const specs = [
      {
        tex: 'forest_sprite_gold',
        baseScale: 0.115,
        trailOffsetX: -36,
        trailOffsetY: -54,
        orbitRadiusX: 14,
        orbitRadiusY: 9,
        orbitSpeed: 1.75,
        bobSpeed: 3.1,
        bobAmp: 6,
        phase: 0.4,
        followStiffness: 6.4,
        damping: 0.84,
        glowColor: 0xffe885,
      },
      {
        tex: 'forest_sprite_cyan',
        baseScale: 0.105,
        trailOffsetX: -60,
        trailOffsetY: -36,
        orbitRadiusX: 18,
        orbitRadiusY: 11,
        orbitSpeed: -1.4,
        bobSpeed: 2.55,
        bobAmp: 7.5,
        phase: 3.5,
        followStiffness: 4.9,
        damping: 0.86,
        glowColor: 0x8ef7ff,
      },
    ];

    for (const s of specs) {
      const startX = this.player.x + s.trailOffsetX;
      const startY = this.player.y + s.trailOffsetY;

      const haloOuter = this.add.image(startX, startY, 'px_soft_glow')
        .setTint(s.glowColor)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setScale(1.45)
        .setAlpha(0.28)
        .setDepth(12);

      const haloInner = this.add.image(startX, startY, 'px_soft_glow')
        .setTint(0xffffff)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setScale(0.75)
        .setAlpha(0.36)
        .setDepth(13);

      const sprite = this.add.image(startX, startY, s.tex)
        .setOrigin(0.5, 0.5)
        .setScale(s.baseScale)
        .setDepth(14);

      this.companions.push({
        sprite,
        haloOuter,
        haloInner,
        x: startX,
        y: startY,
        vx: 0,
        vy: 0,
        baseScale: s.baseScale,
        trailOffsetX: s.trailOffsetX,
        trailOffsetY: s.trailOffsetY,
        orbitRadiusX: s.orbitRadiusX,
        orbitRadiusY: s.orbitRadiusY,
        orbitSpeed: s.orbitSpeed,
        bobSpeed: s.bobSpeed,
        bobAmp: s.bobAmp,
        phase: s.phase,
        followStiffness: s.followStiffness,
        damping: s.damping,
        glowColor: s.glowColor,
        excitedUntil: 0,
        moteTimer: 0.2 + Math.random() * 0.35,
      });
    }
  }

  private buildWisps(): void {
    for (const w of this.level.wisps) {
      this.spawnWispRuntime(w.x, w.y, w.patrolMinX, w.patrolMaxX, w.speed ?? 74, false);
    }
  }

  private spawnWispRuntime(
    x: number,
    y: number,
    minX: number,
    maxX: number,
    speed: number,
    wireCollisionsNow: boolean
  ): WispRuntime {
    const hasMove = this.anims.exists('wisp_move');
    const sprite = this.physics.add.sprite(
      x,
      y,
      hasMove ? 'wisp_move__f000' : 'wisp_static'
    );
    sprite.setDepth(12);
    const body = sprite.body as Phaser.Physics.Arcade.Body;
    body.setCollideWorldBounds(true);

    if (hasMove) {
      sprite.play('wisp_move');
      syncAnimatedSpriteBody(this, sprite, 'wisp_move', WISP_BODY_W, WISP_BODY_H);
      sprite.on('animationstart', (anim: Phaser.Animations.Animation) => {
        syncAnimatedSpriteBody(this, sprite, anim.key, WISP_BODY_W, WISP_BODY_H);
      });
      sprite.on('animationupdate', (anim: Phaser.Animations.Animation) => {
        syncAnimatedSpriteBody(this, sprite, anim.key, WISP_BODY_W, WISP_BODY_H);
      });
    } else {
      sprite.setOrigin(0.5, 1);
      body.setSize(WISP_BODY_W, WISP_BODY_H, false);
      body.setOffset((sprite.width - WISP_BODY_W) / 2, sprite.height - WISP_BODY_H);
    }

    body.setVelocityX(speed);

    const wisp: WispRuntime = {
      sprite,
      minX,
      maxX,
      speed,
      dir: 1,
      defeated: false,
    };
    this.wisps.push(wisp);

    if (wireCollisionsNow) {
      this.physics.add.collider(wisp.sprite, this.staticPlatforms);
      this.physics.add.overlap(this.player, wisp.sprite, () => {
        this.handleWispOverlap(wisp);
      });
    }
    return wisp;
  }

  private buildBoss(): void {
    if (!this.level.boss) return;
    this.boss = new BossEncounter(this, this.level.boss, {
      onDamagePlayer: () => this.damagePlayer(),
      onSummonWisp: (x, y, minX, maxX) => {
        const aliveArenaWisps = this.wisps.filter((w) => !w.defeated && w.minX >= minX - 20).length;
        if (aliveArenaWisps >= 2) return;
        this.spawnCleanseBurst(x, y - 16, 10);
        this.spawnWispRuntime(x, y, minX, maxX, 82, true);
      },
      onBossAwaken: (bossName, bossTitle) => {
        this.showToast(`BOSS: ${bossName.toUpperCase()} — ${bossTitle.toUpperCase()}!`, 2800);
        this.refreshBossHud();
      },
      onBossDefeated: (bossDef: BossDef, bx: number, by: number) => {
        this.onBossDefeated(bossDef, bx, by);
      },
      onFloatingText: (x, y, label, color) => this.spawnFloatingText(x, y, label, color),
      onSparkleBurst: (x, y, count) => this.spawnCleanseBurst(x, y, count ?? 20),
    });
  }

  private onBossDefeated(bossDef: BossDef, bx: number, by: number): void {
    groveAudio.playBiomeBgm(this.level.biomeId);
    this.score += 500;
    this.spawnFloatingText(bx, by - 54, '+500 BOSS VANQUISHED!', '#ffe885');

    // Auto-cleanse any remaining blight nodes so defeating the boss purifies the biome & unlocks the gate/heart!
    for (const node of this.blightNodes) {
      if (!node.cleansed) {
        node.cleansed = true;
        node.sprite.setFrame(1);
        node.aura.setFillStyle(0xffe885, 0.28);
        this.totalCleansed += 1;
      }
    }

    // Also clear any lingering arena wisps
    for (const w of this.wisps) {
      if (!w.defeated && w.sprite.x >= bossDef.arenaMinX - 40) {
        this.defeatWisp(w);
      }
    }

    this.onAllNodesCleansed();
    this.refreshHudText();
    this.refreshBossHud();
    this.showToast(`${bossDef.name.toUpperCase()} VANQUISHED! PURIFY THE HEART!`, 3200);
  }

  private setupCollisions(): void {
    this.physics.add.collider(this.player, this.staticPlatforms);
    this.physics.add.collider(this.player, this.movingLeafGroup);
    this.physics.add.overlap(this.player, this.brambles, () => {
      this.damagePlayer();
    });

    for (const w of this.wisps) {
      this.physics.add.collider(w.sprite, this.staticPlatforms);
      this.physics.add.overlap(this.player, w.sprite, () => {
        this.handleWispOverlap(w);
      });
    }
  }

  private setupInputs(): void {
    const kb = this.input.keyboard!;
    this.cursors = kb.createCursorKeys();
    this.keyA = kb.addKey(Phaser.Input.Keyboard.KeyCodes.A);
    this.keyD = kb.addKey(Phaser.Input.Keyboard.KeyCodes.D);
    this.keyW = kb.addKey(Phaser.Input.Keyboard.KeyCodes.W);
    this.keySpace = kb.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE);
    this.keyE = kb.addKey(Phaser.Input.Keyboard.KeyCodes.E);
    this.keyShift = kb.addKey(Phaser.Input.Keyboard.KeyCodes.SHIFT);
    this.keyX = kb.addKey(Phaser.Input.Keyboard.KeyCodes.X);
    this.keyJ = kb.addKey(Phaser.Input.Keyboard.KeyCodes.J);

    kb.on('keydown-M', () => {
      this.toggleMute();
    });
    kb.on('keydown-ESC', () => {
      if (!this.levelCleared) this.setPaused(!this.paused);
    });
    kb.on('keydown-P', () => {
      if (!this.levelCleared) this.setPaused(!this.paused);
    });
  }

  private buildHud(): void {
    this.hudContainer = this.add.container(0, 0).setDepth(100);

    // Left plate: Hearts + Level Name
    this.hudPlateLeft = this.add.rectangle(0, 0, 268, 54, 0x16291d, 0.84)
      .setStrokeStyle(2, 0x9be564);

    for (let i = 0; i < this.maxLives; i++) {
      const heart = this.add.image(26 + i * 30, 18, 'heart_icon')
        .setDisplaySize(24, 24);
      this.heartIcons.push(heart);
    }

    const shortTitle = this.level.name.length > 18
      ? `${this.level.name.slice(0, 17)}…`
      : this.level.name;
    this.levelText = this.add.text(14, 34, `LV ${this.level.id}/${LEVELS.length}: ${shortTitle.toUpperCase()}`, {
      fontFamily: '"Silkscreen", monospace',
      fontSize: '10px',
      color: '#d8f7c5',
    });

    // Right plate: Blight Cleansed + Pollen + Score
    this.hudPlateRight = this.add.rectangle(0, 0, 184, 60, 0x16291d, 0.84)
      .setStrokeStyle(2, 0xffe885);

    this.blightText = this.add.text(0, 6, '', {
      fontFamily: '"Silkscreen", monospace',
      fontSize: '10px',
      color: '#ffe885',
    }).setOrigin(1, 0);

    this.pollenText = this.add.text(0, 23, '', {
      fontFamily: '"Silkscreen", monospace',
      fontSize: '10px',
      color: '#ffd966',
    }).setOrigin(1, 0);

    this.scoreText = this.add.text(0, 40, '', {
      fontFamily: '"Silkscreen", monospace',
      fontSize: '10px',
      color: '#c9f0b8',
    }).setOrigin(1, 0);

    this.muteBtnBg = this.add.rectangle(0, 0, 52, 44, 0x223b2a, 0.92)
      .setStrokeStyle(2, 0x9be564)
      .setScrollFactor(0)
      .setInteractive({ useHandCursor: true });
    this.muteBtnText = this.add.text(0, 0, groveAudio.isMuted() ? 'MUTE' : 'SFX', {
      fontFamily: '"Silkscreen", monospace',
      fontSize: '10px',
      color: '#ffe885',
    }).setOrigin(0.5);

    this.muteBtnBg.on('pointerdown', () => {
      this.toggleMute();
    });

    this.pauseBtnBg = this.add.rectangle(0, 0, 56, 44, 0x223b2a, 0.92)
      .setStrokeStyle(2, 0xffe885)
      .setScrollFactor(0)
      .setInteractive({ useHandCursor: true });
    this.pauseBtnText = this.add.text(0, 0, 'MENU', {
      fontFamily: '"Silkscreen", monospace',
      fontSize: '10px',
      color: '#ffe885',
    }).setOrigin(0.5);

    this.pauseBtnBg.on('pointerdown', () => {
      if (!this.levelCleared) this.setPaused(!this.paused);
    });

    // Boss Health Bar (centered cleanly below top HUD bar when fighting a biome boss)
    this.bossHudContainer = this.add.container(0, 0).setVisible(false);
    this.bossHudBg = this.add.rectangle(0, 0, 340, 40, 0x1e1129, 0.9)
      .setStrokeStyle(2, 0xff99cc);
    this.bossHudName = this.add.text(-156, -13, '', {
      fontFamily: '"Silkscreen", monospace',
      fontSize: '10px',
      fontStyle: 'bold',
      color: '#ffd1f0',
    }).setOrigin(0, 0.5);
    this.bossHudHpText = this.add.text(156, -13, '', {
      fontFamily: '"Silkscreen", monospace',
      fontSize: '10px',
      color: '#ffe885',
    }).setOrigin(1, 0.5);
    this.bossHudBarBg = this.add.rectangle(0, 7, 312, 12, 0x381d4a, 1)
      .setStrokeStyle(1, 0xc792ff);
    this.bossHudBarFill = this.add.rectangle(-155, 7, 310, 10, 0xff5c9e, 1)
      .setOrigin(0, 0.5);
    this.bossHudContainer.add([
      this.bossHudBg,
      this.bossHudName,
      this.bossHudHpText,
      this.bossHudBarBg,
      this.bossHudBarFill,
    ]);

    // Toast banner (centered below HUD bar, never overlaps HUD)
    this.toastBg = this.add.rectangle(0, 0, 360, 36, 0x16291d, 0.88)
      .setStrokeStyle(2, 0xffe885)
      .setAlpha(0);
    this.toastText = this.add.text(0, 0, '', {
      fontFamily: '"Silkscreen", monospace',
      fontSize: '12px',
      color: '#ffe885',
      align: 'center',
    }).setOrigin(0.5).setAlpha(0);

    this.hudContainer.add([
      this.hudPlateLeft,
      ...this.heartIcons,
      this.levelText,
      this.hudPlateRight,
      this.blightText,
      this.pollenText,
      this.scoreText,
      this.muteBtnBg,
      this.muteBtnText,
      this.pauseBtnBg,
      this.pauseBtnText,
      this.bossHudContainer,
      this.toastBg,
      this.toastText,
    ]);
    this.hudContainer.setScrollFactor(0, 0, true);
    this.muteBtnBg.setScrollFactor(0);
    this.pauseBtnBg.setScrollFactor(0);
    this.refreshHudText();
    this.refreshBossHud();
  }

  private buildPauseOverlay(): void {
    const biome = getBiomeById(this.level.biomeId);
    this.pauseOverlay = this.add.container(0, 0).setDepth(200).setVisible(false);

    this.pauseBackdrop = this.add.rectangle(0, 0, 1600, 1200, 0x0a140f, 0.68)
      .setInteractive();

    const panel = this.add.rectangle(0, 0, 320, 312, 0x16291d, 0.96)
      .setStrokeStyle(3, biome.accentNum);

    const heading = this.add.text(0, -124, 'PAUSED', {
      fontFamily: '"Silkscreen", monospace',
      fontSize: '22px',
      fontStyle: 'bold',
      color: '#ffe885',
      stroke: '#0d1a12',
      strokeThickness: 4,
    }).setOrigin(0.5);

    const sub = this.add.text(0, -94, `LV ${this.level.id}: ${this.level.name.toUpperCase()}`, {
      fontFamily: '"Silkscreen", monospace',
      fontSize: '10px',
      color: biome.accentHex,
      align: 'center',
      wordWrap: { width: 290 },
    }).setOrigin(0.5);

    const makeBtn = (y: number, label: string, fill: number, stroke: number, onClick: () => void) => {
      const bg = this.add.rectangle(0, y, 232, 44, fill, 0.96)
        .setStrokeStyle(2, stroke)
        .setScrollFactor(0)
        .setInteractive({ useHandCursor: true });
      const txt = this.add.text(0, y, label, {
        fontFamily: '"Silkscreen", monospace',
        fontSize: '13px',
        fontStyle: 'bold',
        color: '#fff9d6',
      }).setOrigin(0.5);
      bg.on('pointerover', () => bg.setStrokeStyle(3, 0xffe885));
      bg.on('pointerout', () => bg.setStrokeStyle(2, stroke));
      bg.on('pointerdown', onClick);
      return [bg, txt];
    };

    const resumeElems = makeBtn(-42, 'RESUME', 0x3b8c4e, 0xffe885, () => this.setPaused(false));
    const restartElems = makeBtn(14, 'RESTART LEVEL', 0x264434, 0x9be564, () => {
      this.setPaused(false);
      groveAudio.playSfx('ui');
      this.scene.restart({
        levelIndex: this.levelIndex,
        score: this.levelStartScore,
        totalCleansed: this.totalCleansed,
      });
    });
    const levelsElems = makeBtn(70, 'LEVEL SELECT', 0x264434, 0x9be564, () => {
      this.paused = false;
      this.physics.world.resume();
      groveAudio.playSfx('ui');
      this.scene.start('LevelSelectScene', { biomeId: this.level.biomeId });
    });
    const titleElems = makeBtn(126, 'TITLE SCREEN', 0x2a2636, 0xb8a3d8, () => {
      this.paused = false;
      this.physics.world.resume();
      groveAudio.playSfx('ui');
      this.scene.start('TitleScene');
    });

    this.pauseOverlay.add([
      this.pauseBackdrop,
      panel,
      heading,
      sub,
      ...resumeElems,
      ...restartElems,
      ...levelsElems,
      ...titleElems,
    ]);
    this.pauseOverlay.setScrollFactor(0, 0, true);
    this.pauseBackdrop.setScrollFactor(0);
  }

  private setPaused(nextPaused: boolean): void {
    if (this.paused === nextPaused) return;
    this.paused = nextPaused;
    groveAudio.playSfx('ui', { volume: 0.65 });
    if (this.paused) {
      this.physics.world.pause();
      this.pauseOverlay.setVisible(true);
      setTouchControls(null);
    } else {
      this.physics.world.resume();
      this.pauseOverlay.setVisible(false);
      setTouchControls({
        dpad: 'arrows',
        a: { label: 'Jump', key: 'Space' },
        b: { label: 'Sparkle', key: 'KeyE' },
      });
    }
    this.syncWindowGame();
  }

  private applyLayout(w: number, h: number): void {
    // Dynamic camera zoom so the world fills desktop, editor pane, landscape & portrait phones nicely
    const isPortrait = h > w;
    const targetVisibleH = isPortrait ? 640 : 540;
    const zoom = Phaser.Math.Clamp(h / targetVisibleH, 0.72, 1.45);
    this.cameras.main.setZoom(zoom);

    // TileSprite backgrounds scale smoothly to fill viewport
    const bgScale = Math.max(w / 2048, h / 1024) / zoom;
    const viewW = w / zoom;
    const viewH = h / zoom;
    this.bgFar.setSize(viewW + 4, viewH + 4).setPosition(
      (w - viewW) / 2 - 2,
      (h - viewH) / 2 - 2
    ).setTileScale(bgScale, bgScale);
    this.bgMid.setSize(viewW + 4, viewH + 4).setPosition(
      (w - viewW) / 2 - 2,
      (h - viewH) / 2 - 2
    ).setTileScale(bgScale, bgScale);

    // Position HUD in screen-space coordinates relative to camera center/zoom
    const leftX = (w - viewW) / 2 + 12 / zoom;
    const rightX = (w + viewW) / 2 - 12 / zoom;
    const topY = (h - viewH) / 2 + 12 / zoom;
    const hudScale = (w < 540 ? 0.78 : 1.0) / zoom;
    const compact = w < 680;

    this.hudContainer.setPosition(leftX, topY).setScale(hudScale);
    const localW = (rightX - leftX) / hudScale;

    // On narrow portrait phones, push left plate slightly right of host top-left Play menu if needed
    const safeLeft = compact ? 44 : 0;
    const leftPlateW = compact ? 204 : 268;
    this.hudPlateLeft.setPosition(safeLeft + leftPlateW / 2, 29).setDisplaySize(leftPlateW, 58);
    for (let i = 0; i < this.heartIcons.length; i++) {
      this.heartIcons[i].setPosition(safeLeft + 22 + i * 28, 19);
    }
    this.levelText
      .setPosition(safeLeft + 12, 36)
      .setStyle({ fontSize: compact ? '9px' : '10px' });

    // Right buttons: MENU (far right) + SFX (left of MENU) + Blight/Pollen/Score plate
    this.pauseBtnBg.setPosition(localW - 28, 29);
    this.pauseBtnText.setPosition(localW - 28, 29);
    this.muteBtnBg.setPosition(localW - 88, 29);
    this.muteBtnText.setPosition(localW - 88, 29);

    const rightPlateW = compact ? 136 : 182;
    const rightPlateRight = localW - 122;
    this.hudPlateRight.setPosition(rightPlateRight - rightPlateW / 2, 29).setDisplaySize(rightPlateW, 58);
    this.blightText.setPosition(rightPlateRight - 10, 6);
    this.pollenText.setPosition(rightPlateRight - 10, 23);
    this.scoreText.setPosition(rightPlateRight - 10, 40);

    // Boss health bar centered below top HUD bar
    const bossBarScale = Math.min(1, (localW - 24) / 350);
    this.bossHudContainer.setPosition(localW / 2, 84).setScale(bossBarScale);

    // Toast centered cleanly below top HUD bar (and below boss bar if active)
    const toastY = this.boss?.active && !this.boss.defeated ? 128 : 84;
    this.toastBg.setPosition(localW / 2, toastY);
    this.toastText.setPosition(localW / 2, toastY);

    // Center Pause Overlay cleanly in camera viewport
    if (this.pauseOverlay) {
      const pauseScale = Math.min(1, (Math.min(w, h) - 28) / 360) / zoom;
      this.pauseOverlay.setPosition(w / 2, h / 2).setScale(pauseScale);
      this.pauseBackdrop.setSize((viewW + 40) / pauseScale, (viewH + 40) / pauseScale);
    }
  }

  private refreshHudText(): void {
    const cleansedCount = this.blightNodes.filter((n) => n.cleansed).length;
    const totalNodes = this.blightNodes.length;
    this.blightText.setText(`BLIGHT: ${cleansedCount}/${totalNodes}`);
    this.pollenText.setText(`POLLEN: ${this.pollenCollected}/${this.pollenItems.length}`);
    this.scoreText.setText(`SCORE: ${this.score}`);
    this.muteBtnText.setText(groveAudio.isMuted() ? 'MUTE' : 'SFX');

    for (let i = 0; i < this.heartIcons.length; i++) {
      const alive = i < this.lives;
      this.heartIcons[i].setAlpha(alive ? 1 : 0.25);
      if (alive) {
        this.heartIcons[i].clearTint();
      } else {
        this.heartIcons[i].setTint(0x4b4259);
      }
    }
  }

  private refreshBossHud(): void {
    if (!this.bossHudContainer) return;
    if (!this.boss || !this.boss.active || this.boss.defeated) {
      this.bossHudContainer.setVisible(false);
      return;
    }
    this.bossHudContainer.setVisible(true);
    const ratio = Phaser.Math.Clamp(this.boss.hp / Math.max(1, this.boss.maxHp), 0, 1);
    this.bossHudName.setText(this.boss.def.name.toUpperCase());
    this.bossHudHpText.setText(`${this.boss.hp}/${this.boss.maxHp}`);
    this.bossHudBarFill.width = Math.max(0, Math.round(310 * ratio));
    this.bossHudBarFill.setFillStyle(this.boss.isVulnerable ? 0xffe885 : 0xff5c9e, 1);
    // Keep toast positioned below boss bar when visible
    this.toastBg.setY(128);
    this.toastText.setY(128);
  }

  private showToast(msg: string, durationMs = 2000): void {
    if (this.toastTween) {
      this.toastTween.stop();
      this.toastTween = null;
    }
    const toastY = this.boss?.active && !this.boss.defeated ? 128 : 84;
    this.toastBg.setY(toastY);
    this.toastText.setY(toastY);
    this.toastText.setText(msg);
    const padW = Math.max(240, this.toastText.width + 32);
    this.toastBg.setSize(padW, 34);
    this.toastBg.setAlpha(0.9);
    this.toastText.setAlpha(1);
    this.toastTween = this.tweens.add({
      targets: [this.toastBg, this.toastText],
      alpha: 0,
      delay: durationMs,
      duration: 500,
    });
  }

  private toggleMute(): void {
    groveAudio.toggleMute();
    this.refreshHudText();
    this.syncWindowGame();
  }

  public update(time: number, delta: number): void {
    if (this.paused) {
      this.syncWindowGame();
      return;
    }

    const dt = Math.min(delta / 1000, 0.05);
    this.elapsed += dt;

    // Parallax scroll tied to camera
    const cam = this.cameras.main;
    this.bgFar.tilePositionX = cam.scrollX * 0.16;
    this.bgMid.tilePositionX = cam.scrollX * 0.42;

    if (this.levelCleared) {
      this.syncWindowGame();
      return;
    }

    this.updateMovingLeaves();
    this.updatePlayer(time, dt);
    this.updateCompanions(time, dt);
    this.updateWisps();
    this.updatePollen(time);
    this.updateSecrets(time);
    if (this.boss) {
      this.boss.update(time, dt, this.player);
      this.refreshBossHud();
    }
    this.checkCheckpoints();
    this.checkBlightNodes();
    this.checkGoal();

    // Pit fall respawn
    if (this.player.y > this.level.worldHeight + 48) {
      this.respawnAtCheckpoint(true);
    }

    this.syncWindowGame();
  }

  private updateMovingLeaves(): void {
    const pBody = this.player.body as Phaser.Physics.Arcade.Body;
    for (const m of this.movingLeaves) {
      m.prevX = m.sprite.x;
      m.prevY = m.sprite.y;
      const t = this.elapsed * m.speed + m.phase;
      const nx = m.baseX + Math.sin(t) * m.dx;
      const ny = m.baseY + Math.cos(t) * m.dy;
      m.sprite.setPosition(nx, ny);
      const lBody = m.sprite.body as Phaser.Physics.Arcade.Body;
      lBody.updateFromGameObject();

      // Carry the fairy gently when standing on top of this leaf
      const stepX = nx - m.prevX;
      const stepY = ny - m.prevY;
      if (
        pBody.blocked.down || pBody.touching.down
      ) {
        const horizOverlap =
          pBody.right > lBody.left + 4 && pBody.left < lBody.right - 4;
        const onTop = Math.abs(pBody.bottom - lBody.top) <= 10;
        if (horizOverlap && onTop) {
          this.player.x += stepX;
          this.player.y += stepY;
        }
      }
    }
  }

  private readGamepad(): { moveX: number; jumpJustPressed: boolean; sparkleJustPressed: boolean } {
    let moveX = 0;
    let jumpNow = false;
    let sparkleNow = false;
    const pads = navigator.getGamepads?.();
    if (pads) {
      for (const pad of pads) {
        if (!pad) continue;
        const ax = pad.axes?.[0] ?? 0;
        if (Math.abs(ax) > 0.25) moveX = ax > 0 ? 1 : -1;
        if (pad.buttons?.[14]?.pressed) moveX = -1;
        if (pad.buttons?.[15]?.pressed) moveX = 1;
        if (pad.buttons?.[0]?.pressed) jumpNow = true;
        if (pad.buttons?.[1]?.pressed || pad.buttons?.[2]?.pressed) sparkleNow = true;
      }
    }
    const jumpJustPressed = jumpNow && !this.prevGamepadJump;
    const sparkleJustPressed = sparkleNow && !this.prevGamepadSparkle;
    this.prevGamepadJump = jumpNow;
    this.prevGamepadSparkle = sparkleNow;
    return { moveX, jumpJustPressed, sparkleJustPressed };
  }

  private updatePlayer(time: number, dt: number): void {
    const body = this.player.body as Phaser.Physics.Arcade.Body;
    const gp = this.readGamepad();

    const leftDown = this.cursors.left.isDown || this.keyA.isDown || gp.moveX < 0;
    const rightDown = this.cursors.right.isDown || this.keyD.isDown || gp.moveX > 0;
    const jumpJustPressed =
      Phaser.Input.Keyboard.JustDown(this.keySpace) ||
      Phaser.Input.Keyboard.JustDown(this.cursors.up) ||
      Phaser.Input.Keyboard.JustDown(this.keyW) ||
      gp.jumpJustPressed;
    const sparkleJustPressed =
      Phaser.Input.Keyboard.JustDown(this.keyE) ||
      Phaser.Input.Keyboard.JustDown(this.keyShift) ||
      Phaser.Input.Keyboard.JustDown(this.keyX) ||
      Phaser.Input.Keyboard.JustDown(this.keyJ) ||
      gp.sparkleJustPressed;

    const onGround = body.blocked.down || body.touching.down;
    if (onGround) {
      this.coyoteUntil = time + COYOTE_MS;
      this.jumpsRemaining = 2;
      this.doubleJumpedInAir = false;
      this.airborneDebounce = 0;
    } else {
      this.airborneDebounce += dt;
    }

    if (jumpJustPressed) {
      this.jumpBufferUntil = time + JUMP_BUFFER_MS;
    }

    // Horizontal fairy movement with cozy smooth acceleration/deceleration
    const targetVx = leftDown ? -MOVE_SPEED : rightDown ? MOVE_SPEED : 0;
    const accel = onGround ? 1850 : 1250;
    if (body.velocity.x < targetVx) {
      body.setVelocityX(Math.min(targetVx, body.velocity.x + accel * dt));
    } else if (body.velocity.x > targetVx) {
      body.setVelocityX(Math.max(targetVx, body.velocity.x - accel * dt));
    }

    if (targetVx < -5) {
      this.player.setFlipX(true);
    } else if (targetVx > 5) {
      this.player.setFlipX(false);
    }

    // Jump & Double-Jump Wing Flap!
    if (time <= this.jumpBufferUntil) {
      if (time <= this.coyoteUntil && this.jumpsRemaining === 2) {
        // First jump from ground
        body.setVelocityY(JUMP_VY);
        this.jumpsRemaining = 1;
        this.coyoteUntil = 0;
        this.jumpBufferUntil = 0;
        groveAudio.playSfx('jump', { volume: 0.65 });
        this.spawnJumpDust(this.player.x, this.player.y - 4);
        this.playFairyOneShot('fairy_jump', 380);
      } else if (this.jumpsRemaining >= 1 && !onGround) {
        // Double-jump with animated wing-flap burst!
        body.setVelocityY(DOUBLE_JUMP_VY);
        this.jumpsRemaining = 0;
        this.doubleJumpedInAir = true;
        this.jumpBufferUntil = 0;
        groveAudio.playSfx('flap', { volume: 0.85 });
        this.spawnWingFlapBurst(this.player.x, this.player.y - 34);
        this.playFairyOneShot('fairy_double_jump', 480);
      }
    }

    // Gentle fairy glide when holding jump while falling
    const jumpHeld = this.keySpace.isDown || this.cursors.up.isDown || this.keyW.isDown;
    const isGliding = !onGround && body.velocity.y > 140 && jumpHeld;
    if (isGliding) {
      body.setVelocityY(Math.min(body.velocity.y, 195));
    }

    // Emit magical glowing leaf & star trail behind the fairy
    this.updateFairyTrail(time, dt, onGround, isGliding, body.velocity.x, body.velocity.y);

    // Sparkle Cleanse Pulse
    if (sparkleJustPressed && time - this.lastSparkleAt >= SPARKLE_COOLDOWN_MS) {
      this.triggerSparklePulse(time);
    }

    // Invulnerability blink
    if (time < this.invulnUntil) {
      this.player.setAlpha(Math.sin(time * 0.03) > 0 ? 0.45 : 1);
    } else {
      this.player.setAlpha(1);
    }

    // Animation state machine (respecting one-shot action locks)
    if (time >= this.actionLockUntil) {
      if (!onGround && this.airborneDebounce > 0.06) {
        if (this.currentAnim !== 'fairy_jump' && this.currentAnim !== 'fairy_double_jump') {
          this.playFairyAnim('fairy_jump');
        }
      } else if (Math.abs(body.velocity.x) > 22) {
        this.playFairyAnim('fairy_run');
        // Match gait playback speed to horizontal velocity
        const runMeta = readAnimMeta(this, 'fairy_run');
        const cycle = runMeta.cycleSeconds ?? 0.55;
        const stride = runMeta.strideHeights ?? 1.5;
        const rate = Phaser.Math.Clamp((Math.abs(body.velocity.x) * cycle) / (stride * 76), 0.75, 1.85);
        this.player.anims.timeScale = rate;
      } else {
        this.playFairyAnim('fairy_idle');
      }
    }
  }

  private updateFairyTrail(
    time: number,
    dt: number,
    onGround: boolean,
    isGliding: boolean,
    vx: number,
    vy: number
  ): void {
    if (!this.trailLeafEmitter || !this.trailStarEmitter) return;

    this.trailLeafCooldown -= dt;
    this.trailStarCooldown -= dt;

    const speed = Math.hypot(vx, vy);
    const boosted = time < this.doubleJumpBoostUntil;
    const movingOnGround = onGround && Math.abs(vx) > 45;
    const airborne = !onGround;

    if (!boosted && !isGliding && !airborne && !movingOnGround) {
      return;
    }

    // Determine cozy emission cadence based on movement state
    let leafInterval = 0.115;
    let starInterval = 0.135;
    if (boosted) {
      leafInterval = 0.042;
      starInterval = 0.032;
    } else if (isGliding) {
      leafInterval = 0.062;
      starInterval = 0.048;
    } else if (airborne) {
      leafInterval = 0.085;
      starInterval = 0.072;
    }

    const facingDir = this.player.flipX ? -1 : 1;
    const baseX = this.player.x - facingDir * 14;
    const baseY = this.player.y - (onGround ? 30 : 34);

    if (this.trailLeafCooldown <= 0) {
      this.trailLeafCooldown = leafInterval;
      const ox = Phaser.Math.Between(-6, 6);
      const oy = Phaser.Math.Between(-10, 8);
      this.trailLeafEmitter.emitParticleAt(baseX + ox, baseY + oy, 1);
    }

    if (this.trailStarCooldown <= 0 && (boosted || isGliding || airborne || speed > 75)) {
      this.trailStarCooldown = starInterval;
      const ox = Phaser.Math.Between(-9, 9);
      const oy = Phaser.Math.Between(-14, 6);
      this.trailStarEmitter.emitParticleAt(baseX + ox, baseY + oy, 1);
    }
  }

  private updateCompanions(time: number, dt: number): void {
    if (this.companions.length === 0) return;

    const facingDir = this.player.flipX ? -1 : 1;

    for (const c of this.companions) {
      const excited = time < c.excitedUntil;
      const orbitMul = excited ? 1.85 : 1;
      const t = this.elapsed * c.orbitSpeed * orbitMul + c.phase;
      const bobT = this.elapsed * c.bobSpeed + c.phase * 1.3;

      // Mirror resting anchor behind the fairy's back so they stay out of the way of platforming
      const anchorX = this.player.x + c.trailOffsetX * facingDir;
      const anchorY = this.player.y + c.trailOffsetY - (excited ? 10 : 0);

      const targetX = anchorX + Math.cos(t) * c.orbitRadiusX;
      const targetY = anchorY + Math.sin(t * 1.15) * c.orbitRadiusY + Math.sin(bobT) * c.bobAmp;

      // Smooth spring-damped follow with cozy lag
      const ax = (targetX - c.x) * c.followStiffness;
      const ay = (targetY - c.y) * c.followStiffness;
      const damp = Math.pow(c.damping, dt * 60);
      c.vx = Phaser.Math.Clamp((c.vx + ax * dt) * damp, -360, 360);
      c.vy = Phaser.Math.Clamp((c.vy + ay * dt) * damp, -320, 320);

      c.x += c.vx * dt;
      c.y += c.vy * dt;

      // Gentle wing-flutter breathing & directional tilt
      const flutter = Math.sin(this.elapsed * 14 + c.phase * 2.1);
      const scaleX = c.baseScale * (1 + flutter * 0.045);
      const scaleY = c.baseScale * (1 - flutter * 0.045);
      const tilt = Phaser.Math.Clamp(c.vx * 0.0008, -0.2, 0.2);

      c.sprite.setPosition(c.x, c.y);
      c.sprite.setScale(scaleX, scaleY);
      c.sprite.setRotation(tilt);
      if (Math.abs(c.vx) > 16) {
        c.sprite.setFlipX(c.vx < 0);
      } else {
        c.sprite.setFlipX(this.player.flipX);
      }

      // Soft pulsing glowing halo behind each companion
      const pulse = 0.5 + 0.5 * Math.sin(this.elapsed * 4.2 + c.phase);
      const excitedBoost = excited ? 0.25 : 0;
      c.haloOuter.setPosition(c.x, c.y);
      c.haloOuter.setScale(1.32 + pulse * 0.28 + excitedBoost);
      c.haloOuter.setAlpha(0.24 + pulse * 0.14 + (excited ? 0.12 : 0));

      c.haloInner.setPosition(c.x, c.y);
      c.haloInner.setScale(0.68 + pulse * 0.16 + excitedBoost * 0.5);
      c.haloInner.setAlpha(0.32 + pulse * 0.16 + (excited ? 0.14 : 0));

      // Occasional tiny fairy-dust twinkle drifting from the companions
      c.moteTimer -= dt;
      if (c.moteTimer <= 0 && this.trailStarEmitter) {
        c.moteTimer = excited ? 0.14 : 0.36 + Math.random() * 0.28;
        this.trailStarEmitter.emitParticleAt(
          c.x + Phaser.Math.Between(-5, 5),
          c.y + Phaser.Math.Between(-4, 6),
          1
        );
      }
    }
  }

  private playFairyAnim(key: string, force = false): void {
    if (!this.anims.exists(key)) return;
    if (!force && this.currentAnim === key && this.player.anims.isPlaying) return;
    this.currentAnim = key;
    this.player.anims.timeScale = 1;
    syncAnimatedSpriteBody(this, this.player, key, FAIRY_BODY_W, FAIRY_BODY_H);
    this.player.play(key, true);
  }

  private playFairyOneShot(key: string, lockMs: number): void {
    this.actionLockUntil = this.time.now + lockMs;
    this.playFairyAnim(key, true);
  }

  private spawnJumpDust(x: number, y: number): void {
    const emitter = this.add.particles(x, y, 'px_dot', {
      speedX: { min: -65, max: 65 },
      speedY: { min: -25, max: 10 },
      lifespan: 340,
      scale: { start: 1.4, end: 0 },
      tint: [0xd9f7b8, 0xffe885],
      emitting: false,
    }).setDepth(16);
    emitter.explode(8);
    this.time.delayedCall(400, () => emitter.destroy());
  }

  private spawnWingFlapBurst(x: number, y: number): void {
    // Shimmering fairy-dust ring & pastel wing sparkles + glowing leaves & stars on double-jump!
    this.doubleJumpBoostUntil = this.time.now + 460;
    for (const c of this.companions) {
      c.excitedUntil = this.time.now + 680;
    }

    const ring = this.add.circle(x, y, 10, 0xffe885, 0)
      .setStrokeStyle(3, 0xb8fff3, 0.9)
      .setDepth(14);
    this.tweens.add({
      targets: ring,
      scale: 3.4,
      alpha: 0,
      duration: 320,
      ease: 'Cubic.easeOut',
      onComplete: () => ring.destroy(),
    });

    const starBurst = this.add.particles(x, y, 'px_magic_star', {
      speed: { min: 48, max: 145 },
      angle: { min: 0, max: 360 },
      lifespan: { min: 360, max: 640 },
      scale: { start: 1.5, end: 0.1 },
      alpha: { start: 1, end: 0 },
      tint: [0xffe885, 0x9effec, 0xffd1f0, 0xffffff],
      gravityY: 45,
      blendMode: Phaser.BlendModes.ADD,
      emitting: false,
    }).setDepth(16);
    starBurst.explode(14);
    this.time.delayedCall(680, () => starBurst.destroy());

    const leafBurst = this.add.particles(x, y, 'px_magic_leaf', {
      speed: { min: 42, max: 120 },
      angle: { min: 15, max: 165 },
      lifespan: { min: 520, max: 900 },
      scale: { start: 1.35, end: 0.25 },
      alpha: { start: 0.95, end: 0 },
      rotate: { min: -180, max: 180 },
      tint: [0x9be564, 0xc7ff9e, 0xffe885, this.level.ambientLeafColor],
      gravityY: 36,
      emitting: false,
    }).setDepth(16);
    leafBurst.explode(9);
    this.time.delayedCall(940, () => leafBurst.destroy());
  }

  private triggerSparklePulse(time: number): void {
    this.lastSparkleAt = time;
    for (const c of this.companions) {
      c.excitedUntil = time + 520;
    }
    groveAudio.playSfx('sparkle', { volume: 0.8 });
    this.playFairyOneShot('fairy_cast', 320);

    const cx = this.player.x + (this.player.flipX ? -16 : 16);
    const cy = this.player.y - 34;

    const ring = this.add.circle(cx, cy, 14, 0xffe885, 0.14)
      .setStrokeStyle(4, 0xffe885, 0.95)
      .setDepth(16);
    this.tweens.add({
      targets: ring,
      radius: SPARKLE_RADIUS,
      alpha: 0,
      duration: 340,
      ease: 'Quad.easeOut',
      onComplete: () => ring.destroy(),
    });

    const emitter = this.add.particles(cx, cy, 'px_sparkle', {
      speed: { min: 65, max: 170 },
      angle: { min: 0, max: 360 },
      lifespan: 420,
      scale: { start: 1.6, end: 0 },
      tint: [0xffe885, 0xa8ff9e, 0xffffff],
      emitting: false,
    }).setDepth(17);
    emitter.explode(18);
    this.time.delayedCall(460, () => emitter.destroy());

    // Cleanse any blight nodes within pulse radius
    for (const node of this.blightNodes) {
      if (!node.cleansed && Phaser.Math.Distance.Between(cx, cy, node.x, node.y - 38) <= SPARKLE_RADIUS + 26) {
        this.cleanseNode(node);
      }
    }

    // Purify any wisps within pulse radius
    for (const w of this.wisps) {
      if (!w.defeated && Phaser.Math.Distance.Between(cx, cy, w.sprite.x, w.sprite.y - 20) <= SPARKLE_RADIUS + 18) {
        this.defeatWisp(w);
      }
    }

    // Interact with secret rune switches, cracked walls, and vine curtains!
    for (const room of this.secretRooms) {
      if (room.def.kind === 'rune_switch' && !room.switchActivated && room.def.switchPos) {
        if (Phaser.Math.Distance.Between(cx, cy, room.def.switchPos.x, room.def.switchPos.y) <= SPARKLE_RADIUS + 28) {
          this.activateSecretSwitch(room, time);
        }
      }
      if (!room.discovered) {
        const distToCover = Phaser.Math.Distance.Between(cx, cy, room.def.coverX, room.def.coverY);
        if (room.def.kind === 'cracked_wall' && distToCover <= SPARKLE_RADIUS + 42) {
          this.shatterSecretWall(room, time);
        } else if (room.def.kind !== 'cracked_wall' && distToCover <= SPARKLE_RADIUS + 48) {
          this.discoverSecretRoom(room, time);
        }
      }
    }

    // Damage biome boss if within Sparkle Pulse range!
    if (this.boss && this.boss.active && !this.boss.defeated) {
      this.boss.trySparkleDamage(time, cx, cy, SPARKLE_RADIUS);
      this.refreshBossHud();
    }

    // Purify Great Blight Heart if ready and in range
    const bossCleared = !this.boss || this.boss.defeated;
    if (this.greatHeart && !this.heartPurified && bossCleared && this.allNodesCleansed()) {
      if (Phaser.Math.Distance.Between(cx, cy, this.greatHeart.x, this.greatHeart.y - 60) <= SPARKLE_RADIUS + 52) {
        this.purifyGreatHeart();
      }
    }
  }

  private updatePollen(time: number): void {
    const px = this.player.x;
    const py = this.player.y - 30;
    for (const p of this.pollenItems) {
      if (p.collected) continue;
      const bobY = p.baseY + Math.sin(this.elapsed * 3.1 + p.phase) * 7;
      const pulse = 0.5 + 0.5 * Math.sin(this.elapsed * 4.6 + p.phase);
      p.sprite.setPosition(p.x, bobY);
      p.sprite.setAngle(Math.sin(this.elapsed * 2.2 + p.phase) * 12);
      p.glow.setPosition(p.x, bobY);
      p.glow.setScale(1.15 + pulse * 0.42);
      p.glow.setAlpha(0.32 + pulse * 0.28);

      const dist = Phaser.Math.Distance.Between(px, py, p.x, bobY);
      if (dist <= 38) {
        if (p.secretRoomId) {
          const room = this.secretRooms.find((r) => r.def.id === p.secretRoomId);
          if (room && !room.discovered && room.def.kind === 'cracked_wall') {
            continue;
          }
        }
        this.collectPollen(p, time);
      }
    }
  }

  private collectPollen(p: PollenRuntime, time: number): void {
    if (p.collected) return;
    p.collected = true;
    this.pollenCollected += 1;

    if (time - this.lastPollenAt <= 3200) {
      this.pollenCombo += 1;
    } else {
      this.pollenCombo = 0;
    }
    this.lastPollenAt = time;

    this.score += 25;
    recordLevelPollen(this.level.id, this.pollenCollected);
    groveAudio.playPollenChime(this.pollenCombo);

    for (const c of this.companions) {
      c.excitedUntil = Math.max(c.excitedUntil, time + 420);
    }

    const sx = p.sprite.x;
    const sy = p.sprite.y;
    p.sprite.destroy();
    p.glow.destroy();

    const burst = this.add.particles(sx, sy, 'px_magic_star', {
      speed: { min: 45, max: 130 },
      angle: { min: 0, max: 360 },
      lifespan: { min: 320, max: 580 },
      scale: { start: 1.4, end: 0.1 },
      alpha: { start: 1, end: 0 },
      tint: [0xffe885, 0xfff8cc, 0xffd166, 0xffffff],
      blendMode: Phaser.BlendModes.ADD,
      emitting: false,
    }).setDepth(22);
    burst.explode(12);
    this.time.delayedCall(620, () => burst.destroy());

    if (this.pollenCollected === this.pollenItems.length && this.pollenItems.length > 0) {
      this.score += 150;
      this.spawnFloatingText(sx, sy - 22, 'ALL POLLEN! +175', '#ffe885');
      this.showToast(`ALL ${this.pollenItems.length} GOLDEN POLLEN COLLECTED! +150 BONUS!`, 2400);
    } else {
      this.spawnFloatingText(sx, sy - 18, '+25', '#ffe885');
    }

    this.refreshHudText();
  }

  private updateSecrets(time: number): void {
    const px = this.player.x;
    const py = this.player.y - 30;

    for (const room of this.secretRooms) {
      // Gentle twinkling hint before discovery
      if (!room.discovered && room.hintSparkle.active) {
        const pulse = 0.5 + 0.5 * Math.sin(this.elapsed * 3.8 + room.def.x * 0.01);
        room.hintSparkle.setScale(0.95 + pulse * 0.55);
        room.hintSparkle.setAlpha(0.28 + pulse * 0.58);
      }

      // Rune switch proximity pulse & touch activation
      if (room.def.kind === 'rune_switch' && room.switchSprite && room.switchGlow && room.def.switchPos) {
        const sp = 0.5 + 0.5 * Math.sin(this.elapsed * 4.5);
        room.switchGlow.setScale(1.15 + sp * 0.35);
        room.switchGlow.setAlpha(room.switchActivated ? 0.65 : 0.35 + sp * 0.25);

        if (!room.switchActivated) {
          const dSwitch = Phaser.Math.Distance.Between(px, py, room.def.switchPos.x, room.def.switchPos.y);
          if (dSwitch <= 44) {
            this.activateSecretSwitch(room, time);
          }
        }
      }

      // Proximity discovery for vine curtains / high alcoves (or if player hops over a cracked wall into the alcove!)
      if (!room.discovered) {
        const inAlcoveBounds =
          Math.abs(px - room.def.x) <= room.def.w * 0.52 &&
          Math.abs(py - room.def.y) <= room.def.h * 0.58;
        if (room.def.kind === 'cracked_wall') {
          if (inAlcoveBounds) {
            this.shatterSecretWall(room, time);
          }
        } else {
          const nearCover =
            Phaser.Math.Distance.Between(px, py, room.def.coverX, room.def.coverY) <= 84;
          if (inAlcoveBounds || nearCover) {
            this.discoverSecretRoom(room, time);
          }
        }
      }
    }

    // Animate & collect glowing secret treasures (Sun-Dew Gems & Starlight Relics)
    for (const tr of this.secretTreasures) {
      if (tr.collected) continue;
      const bobY = tr.baseY + Math.sin(this.elapsed * 2.9 + tr.phase) * 6;
      const pulse = 0.5 + 0.5 * Math.sin(this.elapsed * 4.4 + tr.phase);
      tr.sprite.setPosition(tr.x, bobY);
      tr.sprite.setScale(
        (34 / tr.sprite.width) * (1 + pulse * 0.06),
        (34 / tr.sprite.height) * (1 + pulse * 0.06)
      );
      tr.glow.setPosition(tr.x, bobY);
      tr.glow.setScale(1.6 + pulse * 0.48);
      tr.glow.setAlpha(0.38 + pulse * 0.32);

      // Only allow collecting once the secret room is discovered (so closed cracked walls guard their loot)
      const parentRoom = this.secretRooms.find((r) => r.def.id === tr.roomId);
      if (parentRoom && !parentRoom.discovered && parentRoom.def.kind === 'cracked_wall') {
        continue;
      }

      if (Phaser.Math.Distance.Between(px, py, tr.x, bobY) <= 40) {
        this.collectSecretTreasure(tr, time);
      }
    }
  }

  private activateSecretSwitch(room: SecretRoomRuntime, time: number): void {
    if (room.switchActivated) return;
    room.switchActivated = true;
    groveAudio.playSwitchActivate();

    if (room.switchGlow) {
      room.switchGlow.setTint(0xffe885);
    }
    if (room.switchSprite) {
      room.switchSprite.setTint(0xffe885);
    }

    // Materialize the magical leaf bridge leading up to the bonus alcove!
    if (room.def.bridgePlat) {
      const bridge = this.createStaticPlatform(room.def.bridgePlat);
      bridge.setAlpha(0);
      this.tweens.add({
        targets: bridge,
        alpha: 1,
        duration: 420,
        ease: 'Quad.easeOut',
      });
      this.spawnCleanseBurst(room.def.bridgePlat.x, room.def.bridgePlat.y - 10, 18);
    }

    if (room.def.switchPos) {
      this.spawnCleanseBurst(room.def.switchPos.x, room.def.switchPos.y - 8, 16);
      this.spawnFloatingText(room.def.switchPos.x, room.def.switchPos.y - 34, 'BRIDGE AWAKENED!', '#7bf0e3');
    }

    for (const c of this.companions) {
      c.excitedUntil = Math.max(c.excitedUntil, time + 900);
    }
    this.showToast('SECRET RUNE ACTIVATED! A HIDDEN BRIDGE APPEARED!', 2200);
  }

  private shatterSecretWall(room: SecretRoomRuntime, time: number): void {
    if (room.discovered) return;
    groveAudio.playWallShatter();
    this.cameras.main.shake(120, 0.004);

    if (room.wallCollider && room.wallCollider.active) {
      const wx = room.wallCollider.x;
      const wy = room.wallCollider.y;
      room.wallCollider.destroy();
      room.wallCollider = null;
      room.coverSprite = null;

      const debris = this.add.particles(wx, wy, 'px_stone_chip', {
        speed: { min: 55, max: 185 },
        angle: { min: 0, max: 360 },
        lifespan: { min: 420, max: 760 },
        scale: { start: 1.4, end: 0.2 },
        gravityY: 320,
        emitting: false,
      }).setDepth(22);
      debris.explode(16);
      this.time.delayedCall(820, () => debris.destroy());
    }

    this.discoverSecretRoom(room, time);
  }

  private discoverSecretRoom(room: SecretRoomRuntime, time: number): void {
    if (room.discovered) return;
    room.discovered = true;
    this.secretsFound += 1;

    groveAudio.playSecretFound();
    this.score += 100;

    // Hide hint sparkle & gently illuminate the cozy alcove interior
    if (room.hintSparkle.active) {
      room.hintSparkle.destroy();
    }

    this.tweens.add({
      targets: room.backdrop,
      alpha: 0.42,
      duration: 420,
      ease: 'Sine.easeOut',
    });
    this.tweens.add({
      targets: room.innerGlow,
      alpha: 0.44,
      duration: 500,
      ease: 'Sine.easeOut',
    });

    // Part & fade vine/foliage curtain with a burst of magical leaves
    if (room.coverSprite && room.coverSprite.active) {
      const cx = room.coverSprite.x;
      const cy = room.coverSprite.y;
      const cover = room.coverSprite;
      room.coverSprite = null;

      this.tweens.add({
        targets: cover,
        alpha: 0,
        scaleX: cover.scaleX * 1.18,
        y: cy - 12,
        duration: 480,
        ease: 'Cubic.easeOut',
        onComplete: () => cover.destroy(),
      });

      const leaves = this.add.particles(cx, cy, 'px_magic_leaf', {
        speed: { min: 45, max: 135 },
        angle: { min: 0, max: 360 },
        lifespan: { min: 520, max: 900 },
        scale: { start: 1.4, end: 0.2 },
        tint: [0x9be564, 0xffe885, this.level.ambientLeafColor],
        gravityY: 60,
        emitting: false,
      }).setDepth(22);
      leaves.explode(14);
      this.time.delayedCall(940, () => leaves.destroy());
    }

    // Brighten secret pollen & glowing treasures inside this room
    for (const pm of this.pollenItems) {
      if (pm.secretRoomId === room.def.id && !pm.collected) {
        pm.sprite.setAlpha(1);
        pm.glow.setAlpha(0.55);
      }
    }
    for (const tr of this.secretTreasures) {
      if (tr.roomId === room.def.id && !tr.collected) {
        this.tweens.add({
          targets: tr.sprite,
          alpha: 1,
          duration: 320,
          ease: 'Sine.easeOut',
        });
      }
    }

    for (const c of this.companions) {
      c.excitedUntil = Math.max(c.excitedUntil, time + 1200);
    }

    this.spawnCleanseBurst(room.def.x, room.def.y - 8, 22);
    this.spawnFloatingText(room.def.x, room.def.y - 46, 'SECRET FOUND! +100', '#ffe885');
    this.showToast(`SECRET FOUND! ${room.def.name.toUpperCase()}`, 2600);
    this.refreshHudText();
  }

  private collectSecretTreasure(tr: SecretTreasureRuntime, time: number): void {
    if (tr.collected) return;
    tr.collected = true;
    this.treasuresCollected += 1;
    this.score += tr.value;

    const isRelic = tr.kind === 'starlight_relic';
    groveAudio.playTreasurePickup(isRelic);

    for (const c of this.companions) {
      c.excitedUntil = Math.max(c.excitedUntil, time + 950);
    }

    const tx = tr.sprite.x;
    const ty = tr.sprite.y;
    tr.sprite.destroy();
    tr.glow.destroy();

    const burst = this.add.particles(tx, ty, 'px_magic_star', {
      speed: { min: 55, max: 175 },
      angle: { min: 0, max: 360 },
      lifespan: { min: 420, max: 760 },
      scale: { start: 1.75, end: 0.1 },
      alpha: { start: 1, end: 0 },
      tint: isRelic
        ? [0x8ef7ff, 0xd5a6ff, 0xffe885, 0xffffff]
        : [0xffe885, 0xffb35c, 0xfff8cc, 0xffffff],
      blendMode: Phaser.BlendModes.ADD,
      emitting: false,
    }).setDepth(24);
    burst.explode(22);
    this.time.delayedCall(820, () => burst.destroy());

    const label = isRelic
      ? `+${tr.value} STARLIGHT RELIC!`
      : `+${tr.value} SUN-DEW GEM!`;
    this.spawnFloatingText(tx, ty - 24, label, isRelic ? '#8ef7ff' : '#ffe885');
    this.refreshHudText();
  }

  private updateWisps(): void {
    for (const w of this.wisps) {
      if (w.defeated) continue;
      const body = w.sprite.body as Phaser.Physics.Arcade.Body;
      if (w.sprite.x <= w.minX) {
        w.dir = 1;
      } else if (w.sprite.x >= w.maxX) {
        w.dir = -1;
      }
      body.setVelocityX(w.dir * w.speed);
      w.sprite.setFlipX(w.dir < 0);
    }
  }

  private handleWispOverlap(w: WispRuntime): void {
    if (w.defeated || this.levelCleared) return;
    const pBody = this.player.body as Phaser.Physics.Arcade.Body;
    const wBody = w.sprite.body as Phaser.Physics.Arcade.Body;

    // Stomp check: fairy descending onto top half of wisp
    const stomping = pBody.velocity.y > 40 && pBody.bottom <= wBody.center.y + 12;
    if (stomping) {
      pBody.setVelocityY(-340);
      this.jumpsRemaining = 1; // Give a wing-flap back after a stomp!
      this.defeatWisp(w);
    } else {
      this.damagePlayer();
    }
  }

  private defeatWisp(w: WispRuntime): void {
    if (w.defeated) return;
    w.defeated = true;
    const body = w.sprite.body as Phaser.Physics.Arcade.Body;
    body.setVelocity(0, 0);
    body.setEnable(false);

    this.score += 50;
    groveAudio.playSfx('cleanse', { volume: 0.72, rate: 1.15 });
    this.spawnCleanseBurst(w.sprite.x, w.sprite.y - 20);
    this.spawnFloatingText(w.sprite.x, w.sprite.y - 42, '+50', '#c7ff9e');
    this.refreshHudText();

    if (this.anims.exists('wisp_pop')) {
      syncAnimatedSpriteBody(this, w.sprite, 'wisp_pop', WISP_BODY_W, WISP_BODY_H);
      w.sprite.play('wisp_pop');
      this.time.delayedCall(460, () => {
        if (w.sprite.active) w.sprite.destroy();
      });
    } else {
      w.sprite.destroy();
    }
  }

  private checkCheckpoints(): void {
    for (const cp of this.checkpoints) {
      if (cp.lit) continue;
      const dist = Phaser.Math.Distance.Between(this.player.x, this.player.y - 28, cp.x, cp.y - 36);
      if (dist <= 56) {
        cp.lit = true;
        cp.sprite.setFrame(1);
        this.checkpointPos = { x: cp.x, y: cp.y - 16 };
        if (this.lives < this.maxLives) {
          this.lives = Math.min(this.maxLives, this.lives + 1);
        }
        groveAudio.playSfx('checkpoint', { volume: 0.85 });
        this.spawnCleanseBurst(cp.x, cp.y - 46);
        this.spawnFloatingText(cp.x, cp.y - 76, 'CHECKPOINT!', '#ffe885');
        this.refreshHudText();
      }
    }
  }

  private checkBlightNodes(): void {
    for (const node of this.blightNodes) {
      if (node.cleansed) continue;
      const dist = Phaser.Math.Distance.Between(
        this.player.x,
        this.player.y - 32,
        node.x,
        node.y - 38
      );
      if (dist <= 52) {
        this.cleanseNode(node);
      }
    }
  }

  private cleanseNode(node: BlightNodeRuntime): void {
    if (node.cleansed) return;
    node.cleansed = true;
    node.sprite.setFrame(1);
    node.aura.setFillStyle(0xffe885, 0.28);

    this.score += 100;
    this.totalCleansed += 1;
    groveAudio.playSfx('cleanse', { volume: 0.88 });
    this.spawnCleanseBurst(node.x, node.y - 42);
    this.spawnFloatingText(node.x, node.y - 78, 'CLEANSED! +100', '#ffe885');
    this.refreshHudText();

    if (this.allNodesCleansed() && (!this.boss || this.boss.defeated)) {
      this.onAllNodesCleansed();
    }
  }

  private allNodesCleansed(): boolean {
    return this.blightNodes.every((n) => n.cleansed);
  }

  private onAllNodesCleansed(): void {
    this.gateOpen = true;
    if (this.sanctuaryGate) {
      this.sanctuaryGate.setFrame(1);
      if (this.gateGlow) {
        this.gateGlow.setAlpha(0.32);
        this.tweens.add({
          targets: this.gateGlow,
          scale: { from: 0.92, to: 1.18 },
          duration: 1000,
          yoyo: true,
          repeat: -1,
        });
      }
      this.showToast('SANCTUARY GATE AWAKENED! ENTER THE PORTAL', 2800);
    } else if (this.greatHeart) {
      if (this.heartGlow) {
        this.heartGlow.setFillStyle(0xffe885, 0.32);
      }
      this.showToast('THE GREAT BLIGHT HEART IS VULNERABLE! PURIFY IT!', 3000);
    }
  }

  private checkGoal(): void {
    if (this.sanctuaryGate && this.gateOpen) {
      const dist = Phaser.Math.Distance.Between(
        this.player.x,
        this.player.y - 32,
        this.sanctuaryGate.x,
        this.sanctuaryGate.y - 54
      );
      if (dist <= 58) {
        this.completeLevel();
      }
    }

    if (this.greatHeart && !this.heartPurified) {
      const dist = Phaser.Math.Distance.Between(
        this.player.x,
        this.player.y - 32,
        this.greatHeart.x,
        this.greatHeart.y - 58
      );
      if (dist <= 78) {
        if (this.boss && !this.boss.defeated) {
          this.showToast(`DEFEAT ${this.boss.def.name.toUpperCase()} FIRST!`, 1800);
        } else if (this.allNodesCleansed()) {
          this.purifyGreatHeart();
        } else {
          this.showToast('CLEANSE ALL BLIGHT NODES FIRST!', 1600);
        }
      }
    }
  }

  private purifyGreatHeart(): void {
    if (this.heartPurified || !this.greatHeart) return;
    this.heartPurified = true;
    this.levelCleared = true;
    this.greatHeart.setFrame(1);
    this.score += 500;
    this.totalCleansed += 1;
    const levelEarned = Math.max(0, this.score - this.levelStartScore);
    recordLevelCompletion(this.level.id, levelEarned, this.score, this.pollenCollected);
    this.refreshHudText();

    const body = this.player.body as Phaser.Physics.Arcade.Body;
    body.setVelocity(0, 0);
    groveAudio.playSfx('level_clear', { volume: 0.95 });

    // Radiant forest bloom wave!
    const bloomRing = this.add.circle(this.greatHeart.x, this.greatHeart.y - 60, 20, 0xffe885, 0.35)
      .setStrokeStyle(8, 0xa8ff9e, 1)
      .setDepth(40);
    this.tweens.add({
      targets: bloomRing,
      radius: 900,
      alpha: 0,
      duration: 1400,
      ease: 'Cubic.easeOut',
    });

    this.spawnCleanseBurst(this.greatHeart.x, this.greatHeart.y - 65, 34);
    if (this.level.bgFarKey === 'bg_blight_far') {
      this.bgFar.setTexture('bg_glade_far');
      this.bgMid.setTint(0xffffff);
    }

    const hasNext = this.levelIndex + 1 < LEVELS.length;
    const nextBiome = hasNext ? getBiomeById(LEVELS[this.levelIndex + 1].biomeId) : null;
    const toastMsg = hasNext && nextBiome && nextBiome.id !== this.level.biomeId
      ? `REALM RESTORED! NEXT: ${nextBiome.name.toUpperCase()}`
      : hasNext
        ? 'GREAT HEART PURIFIED! ONWARD!'
        : 'THE ANCIENT HEARTWOOD BLOOMS ANEW!';
    this.showToast(toastMsg, 2000);

    this.time.delayedCall(1850, () => {
      if (!this.scene.isActive()) return;
      if (hasNext) {
        this.scene.start('GameScene', {
          levelIndex: this.levelIndex + 1,
          score: this.score,
          totalCleansed: this.totalCleansed,
        });
      } else {
        this.scene.start('VictoryScene', {
          score: this.score,
          totalCleansed: this.totalCleansed,
        });
      }
    });
  }

  private completeLevel(): void {
    if (this.levelCleared) return;
    this.levelCleared = true;
    this.score += 200;
    const levelEarned = Math.max(0, this.score - this.levelStartScore);
    recordLevelCompletion(this.level.id, levelEarned, this.score, this.pollenCollected);
    this.refreshHudText();

    const body = this.player.body as Phaser.Physics.Arcade.Body;
    body.setVelocity(0, 0);
    groveAudio.playSfx('level_clear', { volume: 0.9 });
    if (this.sanctuaryGate) {
      this.spawnCleanseBurst(this.sanctuaryGate.x, this.sanctuaryGate.y - 54, 26);
    }
    this.showToast(`${this.level.name.toUpperCase()} RESTORED!`, 1500);

    this.time.delayedCall(1450, () => {
      if (!this.scene.isActive()) return;
      if (this.levelIndex + 1 < LEVELS.length) {
        this.scene.start('GameScene', {
          levelIndex: this.levelIndex + 1,
          score: this.score,
          totalCleansed: this.totalCleansed,
        });
      } else {
        this.scene.start('VictoryScene', {
          score: this.score,
          totalCleansed: this.totalCleansed,
        });
      }
    });
  }

  private damagePlayer(): void {
    const now = this.time.now;
    if (now < this.invulnUntil || this.levelCleared) return;

    this.lives -= 1;
    this.invulnUntil = now + 1250;
    groveAudio.playSfx('hurt', { volume: 0.8 });
    this.refreshHudText();
    this.cameras.main.shake(160, 0.006);

    // Phaser 4 fill tint flash
    this.player.setTint(0xff99bb).setTintMode(Phaser.TintModes.FILL);
    this.time.delayedCall(140, () => {
      if (this.player.active) {
        this.player.clearTint().setTintMode(Phaser.TintModes.MULTIPLY);
      }
    });

    if (this.lives <= 0) {
      this.respawnAtCheckpoint(false);
    } else {
      const body = this.player.body as Phaser.Physics.Arcade.Body;
      body.setVelocity(this.player.flipX ? 160 : -160, -240);
      this.playFairyOneShot('fairy_hurt', 360);
    }
  }

  private respawnAtCheckpoint(fromPit: boolean): void {
    if (fromPit) {
      groveAudio.playSfx('hurt', { volume: 0.7 });
    }
    this.lives = this.maxLives;
    this.invulnUntil = this.time.now + 1100;
    this.boss?.clearProjectiles();
    this.player.setPosition(this.checkpointPos.x, this.checkpointPos.y);
    const body = this.player.body as Phaser.Physics.Arcade.Body;
    body.setVelocity(0, 0);
    this.jumpsRemaining = 2;
    for (const c of this.companions) {
      c.x = this.checkpointPos.x + c.trailOffsetX;
      c.y = this.checkpointPos.y + c.trailOffsetY;
      c.vx = 0;
      c.vy = 0;
      c.sprite.setPosition(c.x, c.y);
      c.haloOuter.setPosition(c.x, c.y);
      c.haloInner.setPosition(c.x, c.y);
    }
    this.spawnCleanseBurst(this.checkpointPos.x, this.checkpointPos.y - 32, 14);
    this.refreshHudText();
    this.showToast('RETURNED TO FAIRY LANTERN', 1300);
  }

  private spawnCleanseBurst(x: number, y: number, count = 20): void {
    const emitter = this.add.particles(x, y, 'px_sparkle', {
      speed: { min: 40, max: 165 },
      angle: { min: 0, max: 360 },
      lifespan: { min: 450, max: 850 },
      scale: { start: 1.8, end: 0 },
      tint: [0xffe885, 0xa8ff9e, 0xffffff, 0xffd1f0],
      gravityY: 50,
      emitting: false,
    }).setDepth(22);
    emitter.explode(count);
    this.time.delayedCall(900, () => emitter.destroy());
  }

  private spawnFloatingText(x: number, y: number, label: string, color: string): void {
    const t = this.add.text(x, y, label, {
      fontFamily: '"Silkscreen", monospace',
      fontSize: '12px',
      fontStyle: 'bold',
      color,
      stroke: '#16281c',
      strokeThickness: 4,
    }).setOrigin(0.5).setDepth(30);
    this.tweens.add({
      targets: t,
      y: y - 34,
      alpha: 0,
      duration: 950,
      ease: 'Cubic.easeOut',
      onComplete: () => t.destroy(),
    });
  }

  private syncWindowGame(): void {
    if (!window.game) return;
    const body = this.player?.body as Phaser.Physics.Arcade.Body | null;
    const biome = getBiomeById(this.level.biomeId);
    const progress = getProgress();
    window.game.state = {
      screen: 'playing',
      level: this.level.id,
      totalLevels: LEVELS.length,
      biomeId: biome.id,
      biomeName: biome.name,
      levelName: this.level.name,
      score: this.score,
      lives: this.lives,
      maxLives: this.maxLives,
      blightCleansed: this.blightNodes.filter((n) => n.cleansed).length,
      blightTotal: this.blightNodes.length,
      pollenCollected: this.pollenCollected,
      pollenTotal: this.pollenItems.length,
      secretsFound: this.secretsFound,
      secretsTotal: this.secretRooms.length,
      treasuresCollected: this.treasuresCollected,
      treasuresTotal: this.secretTreasures.length,
      activeMusicBiome: groveAudio.getActiveMusicBiome(),
      bossActive: Boolean(this.boss?.active),
      bossHp: this.boss?.hp ?? 0,
      bossMaxHp: this.boss?.maxHp ?? 0,
      bossDefeated: Boolean(this.boss?.defeated),
      bossName: this.boss?.def.name ?? '',
      gateOpen: this.gateOpen,
      paused: this.paused,
      muted: groveAudio.isMuted(),
      highestUnlocked: progress.highestUnlocked,
      completedCount: progress.completedLevels.length,
      player: {
        x: Math.round(this.player?.x ?? 0),
        y: Math.round(this.player?.y ?? 0),
        vx: Math.round(body?.velocity.x ?? 0),
        vy: Math.round(body?.velocity.y ?? 0),
        onGround: Boolean(body && (body.blocked.down || body.touching.down)),
        jumpsRemaining: this.jumpsRemaining,
        doubleJumped: this.doubleJumpedInAir,
      },
    };
  }
}
