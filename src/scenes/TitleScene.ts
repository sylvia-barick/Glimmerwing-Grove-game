import Phaser from 'phaser';
import { setTouchControls } from '@pillowfort/web-kit/platform';
import { groveAudio } from '../audio';
import { readAnimMeta } from '../animMeta';
import { getProgress, hydrateProgress } from '../storage';
import { LEVELS } from '../levels';

export class TitleScene extends Phaser.Scene {
  private bgFar!: Phaser.GameObjects.TileSprite;
  private bgMid!: Phaser.GameObjects.TileSprite;
  private fairy!: Phaser.GameObjects.Sprite;
  private mossPerch!: Phaser.GameObjects.Image;
  private titleGroup!: Phaser.GameObjects.Container;
  private playBtn!: Phaser.GameObjects.Container;
  private playBtnBg!: Phaser.GameObjects.Rectangle;
  private playText!: Phaser.GameObjects.Text;
  private levelsBtn!: Phaser.GameObjects.Container;
  private levelsBtnBg!: Phaser.GameObjects.Rectangle;
  private progressBadge!: Phaser.GameObjects.Text;
  private muteBtn!: Phaser.GameObjects.Container;
  private muteLabel!: Phaser.GameObjects.Text;
  private controlHint!: Phaser.GameObjects.Text;
  private starting = false;
  private flapTimer = 0;
  private onResizeBound?: () => void;

  constructor() {
    super({ key: 'TitleScene' });
  }

  public init(): void {
    this.starting = false;
    this.flapTimer = 0;
  }

  public create(): void {
    setTouchControls(null);
    groveAudio.stopAmbient();
    this.cameras.main.setBackgroundColor('#1e3a29');

    const { width, height } = this.scale;

    // Live animated sunlit forest backdrop
    this.bgFar = this.add.tileSprite(0, 0, width, height, 'bg_glade_far').setOrigin(0, 0);
    this.bgMid = this.add.tileSprite(0, 0, width, height, 'bg_forest_mid').setOrigin(0, 0);

    // Soft golden sunbeam vignette overlay for crisp title legibility
    const vignette = this.add.rectangle(width / 2, height / 2, width, height, 0x0f1f16, 0.28)
      .setName('vignette');

    // Cozy ambient floating leaves & fireflies
    this.add.particles(0, 0, 'px_dot', {
      x: { min: 0, max: Math.max(1280, width) },
      y: { min: 0, max: Math.max(720, height) },
      lifespan: { min: 3500, max: 6500 },
      speedX: { min: -18, max: 18 },
      speedY: { min: -22, max: -6 },
      scale: { start: 1.4, end: 0.4 },
      alpha: { start: 0, end: 0.9, ease: 'Sine.easeInOut' },
      tint: [0xffe885, 0xc7ff9e, 0xffffff],
      frequency: 180,
      quantity: 1,
    });

    this.add.particles(0, 0, 'px_leaf', {
      x: { min: 0, max: Math.max(1280, width) },
      y: -12,
      lifespan: 7000,
      speedX: { min: -35, max: -12 },
      speedY: { min: 22, max: 45 },
      rotate: { min: 0, max: 360 },
      tint: [0x8ee068, 0xb8f078, 0xffe07d],
      frequency: 420,
      quantity: 1,
    });

    // Mossy perch + live animated fairy preview
    this.mossPerch = this.add.image(width / 2, height * 0.64, 'moss_platform')
      .setDisplaySize(176, 56);

    const hasIdleAnim = this.anims.exists('fairy_idle');
    const idleMeta = readAnimMeta(this, 'fairy_idle');
    this.fairy = this.add.sprite(
      width / 2,
      height * 0.64 - 20,
      hasIdleAnim ? 'fairy_idle__f000' : 'fairy_static'
    ).setOrigin(idleMeta.origin[0], idleMeta.origin[1]);
    if (hasIdleAnim) {
      this.fairy.play('fairy_idle');
    }

    // Title plaque container
    this.titleGroup = this.add.container(width / 2, height * 0.25);

    const plaque = this.add.rectangle(0, 4, 510, 132, 0x182b1f, 0.86)
      .setStrokeStyle(4, 0x9be564);
    const innerBorder = this.add.rectangle(0, 4, 496, 118, 0x000000, 0)
      .setStrokeStyle(2, 0xffe885, 0.7);

    const titleText = this.add.text(0, -18, 'GLIMMERWING GROVE', {
      fontFamily: '"Silkscreen", monospace',
      fontSize: '30px',
      fontStyle: 'bold',
      color: '#ffe885',
      stroke: '#16281c',
      strokeThickness: 6,
      align: 'center',
    }).setOrigin(0.5);

    const subtitleText = this.add.text(0, 26, 'Cleanse the blight across 36 enchanted levels', {
      fontFamily: '"Silkscreen", monospace',
      fontSize: '12px',
      color: '#d8f7c5',
      align: 'center',
      wordWrap: { width: 460 },
    }).setOrigin(0.5);

    this.titleGroup.add([plaque, innerBorder, titleText, subtitleText]);

    // Progress badge (shows saved progress across 6 realms)
    this.progressBadge = this.add.text(width / 2, height * 0.44, '', {
      fontFamily: '"Silkscreen", monospace',
      fontSize: '11px',
      color: '#ffe885',
      backgroundColor: 'rgba(20, 38, 26, 0.8)',
      padding: { x: 10, y: 4 },
    }).setOrigin(0.5).setAlpha(0);

    // Tactile PLAY / CONTINUE button
    this.playBtn = this.add.container(width / 2 - 102, height * 0.78);
    this.playBtnBg = this.add.rectangle(0, 0, 188, 54, 0x3b8c4e)
      .setStrokeStyle(4, 0xffe885)
      .setInteractive({ useHandCursor: true });
    this.playText = this.add.text(0, -1, 'PLAY', {
      fontFamily: '"Silkscreen", monospace',
      fontSize: '20px',
      fontStyle: 'bold',
      color: '#fff9d6',
      stroke: '#17331e',
      strokeThickness: 5,
    }).setOrigin(0.5);
    this.playBtn.add([this.playBtnBg, this.playText]);

    this.playBtnBg.on('pointerover', () => {
      this.playBtnBg.setFillStyle(0x4ca860);
      this.playBtn.setScale(1.04);
    });
    this.playBtnBg.on('pointerout', () => {
      this.playBtnBg.setFillStyle(0x3b8c4e);
      this.playBtn.setScale(1);
    });
    this.playBtnBg.on('pointerdown', () => {
      this.startGame();
    });

    // Tactile LEVELS button (opens 6-biome / 36-level selector)
    this.levelsBtn = this.add.container(width / 2 + 102, height * 0.78);
    this.levelsBtnBg = this.add.rectangle(0, 0, 188, 54, 0x224034)
      .setStrokeStyle(3, 0x9be564)
      .setInteractive({ useHandCursor: true });
    const levelsText = this.add.text(0, -1, 'LEVELS', {
      fontFamily: '"Silkscreen", monospace',
      fontSize: '18px',
      fontStyle: 'bold',
      color: '#d8f7c5',
      stroke: '#14261c',
      strokeThickness: 4,
    }).setOrigin(0.5);
    this.levelsBtn.add([this.levelsBtnBg, levelsText]);

    this.levelsBtnBg.on('pointerover', () => {
      this.levelsBtnBg.setFillStyle(0x2e5746);
      this.levelsBtn.setScale(1.04);
    });
    this.levelsBtnBg.on('pointerout', () => {
      this.levelsBtnBg.setFillStyle(0x224034);
      this.levelsBtn.setScale(1);
    });
    this.levelsBtnBg.on('pointerdown', () => {
      this.openLevelSelect();
    });

    // Device-aware control prompt
    const isCoarse = window.matchMedia?.('(pointer: coarse)').matches;
    const hintCopy = isCoarse
      ? 'D-Pad: Move  •  Jump x2: Wing Flap  •  Sparkle: Cleanse'
      : 'Move: A/D or Arrows  •  Jump / Wing-Flap: Space or W/Up  •  Sparkle: E or Shift';
    this.controlHint = this.add.text(width / 2, height * 0.91, hintCopy, {
      fontFamily: '"Silkscreen", monospace',
      fontSize: '12px',
      color: '#eefce3',
      backgroundColor: 'rgba(20, 38, 26, 0.78)',
      padding: { x: 12, y: 6 },
      align: 'center',
      wordWrap: { width: Math.max(280, width - 32) },
    }).setOrigin(0.5);

    // Mute toggle button (top-right, 44x44+ tap target)
    this.muteBtn = this.add.container(width - 56, 40);
    const muteBg = this.add.rectangle(0, 0, 84, 44, 0x1b3022, 0.85)
      .setStrokeStyle(2, 0x9be564)
      .setInteractive({ useHandCursor: true });
    this.muteLabel = this.add.text(0, 0, groveAudio.isMuted() ? 'MUTE' : 'SFX ON', {
      fontFamily: '"Silkscreen", monospace',
      fontSize: '12px',
      color: '#ffe885',
    }).setOrigin(0.5);
    this.muteBtn.add([muteBg, this.muteLabel]);
    muteBg.on('pointerdown', () => {
      const muted = groveAudio.toggleMute();
      this.muteLabel.setText(muted ? 'MUTE' : 'SFX ON');
    });

    // Keyboard shortcuts to start
    this.input.keyboard?.on('keydown-ENTER', () => this.startGame());
    this.input.keyboard?.on('keydown-SPACE', () => this.startGame());
    this.input.keyboard?.on('keydown-L', () => this.openLevelSelect());

    this.refreshProgressUi();
    void hydrateProgress().then(() => {
      if (this.scene.isActive()) {
        this.refreshProgressUi();
        this.syncWindowGame();
      }
    });

    // Update window.game state snapshot
    this.syncWindowGame();

    // Responsive layout
    this.layout(width, height, vignette);
    this.onResizeBound = () => {
      if (!this.scene.isActive()) return;
      this.layout(this.scale.width, this.scale.height, vignette);
    };
    this.scale.on('resize', this.onResizeBound);
    this.events.once('shutdown', () => {
      if (this.onResizeBound) {
        this.scale.off('resize', this.onResizeBound);
      }
    });
  }

  private refreshProgressUi(): void {
    const progress = getProgress();
    if (progress.completedLevels.length > 0 || progress.highestUnlocked > 1) {
      this.playText.setText('CONTINUE');
      this.playText.setFontSize(17);
      this.progressBadge
        .setText(`REALMS PROGRESS: ${progress.completedLevels.length}/36 CLEANSED  •  NEXT: LV ${progress.lastPlayedLevel}`)
        .setAlpha(1);
    } else {
      this.playText.setText('PLAY');
      this.playText.setFontSize(20);
      this.progressBadge.setAlpha(0);
    }
  }

  private layout(w: number, h: number, vignette: Phaser.GameObjects.Rectangle): void {
    const bgScale = Math.max(w / 2048, h / 1024);
    this.bgFar.setSize(w, h).setTileScale(bgScale, bgScale);
    this.bgMid.setSize(w, h).setTileScale(bgScale, bgScale);
    vignette.setPosition(w / 2, h / 2).setSize(w, h);

    const compact = w < 540;
    const isShort = h < 450;
    const baseTitleScale = compact ? Math.min(0.72, (w - 32) / 510) : Math.min(1, (w - 48) / 540);
    const titleScale = isShort ? Math.min(0.72, baseTitleScale) : baseTitleScale;
    const titleY = isShort ? Math.max(58, h * 0.17) : Math.max(92, h * 0.23);
    this.titleGroup.setPosition(w / 2, titleY).setScale(titleScale);

    this.progressBadge.setPosition(w / 2, titleY + (isShort ? 48 : 78));

    const perchY = isShort ? Math.min(h * 0.64, h - 134) : Math.min(h * 0.60, h - 185);
    this.mossPerch.setPosition(w / 2, perchY);
    this.fairy.setPosition(w / 2, perchY - 18);

    const btnY = Math.min(h * 0.79, h - (isShort ? 74 : 102));
    const btnScale = compact || isShort ? 0.84 : 1;
    const btnOffset = compact ? 86 : isShort ? 92 : 104;
    this.playBtn.setPosition(w / 2 - btnOffset, btnY).setScale(btnScale);
    this.levelsBtn.setPosition(w / 2 + btnOffset, btnY).setScale(btnScale);

    this.controlHint
      .setPosition(w / 2, h - 30)
      .setStyle({ fontSize: compact ? '10px' : '12px' })
      .setWordWrapWidth(Math.max(260, w - 32));

    this.muteBtn.setPosition(w - 58, 36);
  }

  public update(_time: number, delta: number): void {
    const dt = delta / 1000;
    this.bgFar.tilePositionX += 14 * dt;
    this.bgMid.tilePositionX += 34 * dt;

    // Periodic playful fairy wing-flap preview on the title screen!
    this.flapTimer += dt;
    if (this.flapTimer > 3.2 && this.anims.exists('fairy_double_jump')) {
      this.flapTimer = 0;
      const meta = readAnimMeta(this, 'fairy_double_jump');
      this.fairy.setOrigin(meta.origin[0], meta.origin[1]);
      this.fairy.play('fairy_double_jump');
      this.tweens.add({
        targets: this.fairy,
        y: this.mossPerch.y - 44,
        duration: 240,
        yoyo: true,
        ease: 'Sine.easeOut',
        onComplete: () => {
          if (!this.scene.isActive() || !this.fairy.active) return;
          const idleMeta = readAnimMeta(this, 'fairy_idle');
          this.fairy.setOrigin(idleMeta.origin[0], idleMeta.origin[1]);
          if (this.anims.exists('fairy_idle')) {
            this.fairy.play('fairy_idle');
          }
        },
      });
    }
  }

  private startGame(): void {
    if (this.starting) return;
    this.starting = true;
    groveAudio.startBgm();
    groveAudio.playSfx('ui');
    const progress = getProgress();
    const startIdx = Math.max(0, Math.min(LEVELS.length - 1, progress.lastPlayedLevel - 1));
    this.scene.start('GameScene', { levelIndex: startIdx, score: 0 });
  }

  private openLevelSelect(): void {
    if (this.starting) return;
    this.starting = true;
    groveAudio.startBgm();
    groveAudio.playSfx('ui');
    this.scene.start('LevelSelectScene');
  }

  private syncWindowGame(): void {
    if (!window.game) return;
    const progress = getProgress();
    window.game.state = {
      screen: 'title',
      level: progress.lastPlayedLevel,
      totalLevels: LEVELS.length,
      biomeId: Math.ceil(progress.lastPlayedLevel / 6),
      biomeName: 'Sunlit Canopy',
      levelName: LEVELS[progress.lastPlayedLevel - 1]?.name ?? 'Sunlit Glade',
      score: 0,
      lives: 3,
      maxLives: 3,
      blightCleansed: 0,
      blightTotal: 2,
      pollenCollected: 0,
      pollenTotal: LEVELS[progress.lastPlayedLevel - 1]?.pollen.length ?? 8,
      secretsFound: 0,
      secretsTotal: LEVELS[progress.lastPlayedLevel - 1]?.secrets.length ?? 0,
      treasuresCollected: 0,
      treasuresTotal: (LEVELS[progress.lastPlayedLevel - 1]?.secrets ?? []).reduce(
        (acc, s) => acc + s.treasures.length,
        0
      ),
      activeMusicBiome: groveAudio.getActiveMusicBiome(),
      bossActive: false,
      bossHp: 0,
      bossMaxHp: 0,
      bossDefeated: false,
      bossName: '',
      gateOpen: false,
      paused: false,
      muted: groveAudio.isMuted(),
      highestUnlocked: progress.highestUnlocked,
      completedCount: progress.completedLevels.length,
      player: {
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        onGround: true,
        jumpsRemaining: 2,
        doubleJumped: false,
      },
    };
  }
}
