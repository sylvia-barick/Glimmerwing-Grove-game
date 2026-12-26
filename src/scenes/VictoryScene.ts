import Phaser from 'phaser';
import { setTouchControls } from '@pillowfort/web-kit/platform';
import { groveAudio } from '../audio';
import { readAnimMeta } from '../animMeta';
import { getProgress, getTotalPollenCollected } from '../storage';
import { getTotalPollenCount, LEVELS } from '../levels';

interface VictoryData {
  score?: number;
  totalCleansed?: number;
}

export class VictoryScene extends Phaser.Scene {
  private bgFar!: Phaser.GameObjects.TileSprite;
  private bgMid!: Phaser.GameObjects.TileSprite;
  private card!: Phaser.GameObjects.Container;
  private playAgainBtn!: Phaser.GameObjects.Container;
  private levelsBtn!: Phaser.GameObjects.Container;
  private fairy!: Phaser.GameObjects.Sprite;
  private heartSprite!: Phaser.GameObjects.Sprite;
  private score = 0;
  private totalCleansed = 0;
  private restarting = false;
  private onResizeBound?: () => void;

  constructor() {
    super({ key: 'VictoryScene' });
  }

  public init(data?: VictoryData): void {
    this.score = data?.score ?? 0;
    this.totalCleansed = data?.totalCleansed ?? 8;
    this.restarting = false;
  }

  public create(): void {
    setTouchControls(null);
    groveAudio.stopAmbient();
    groveAudio.playBiomeBgm(6);
    this.cameras.main.setBackgroundColor('#24472f');

    const { width, height } = this.scale;
    this.bgFar = this.add.tileSprite(0, 0, width, height, 'bg_heartwood_far').setOrigin(0, 0);
    this.bgMid = this.add.tileSprite(0, 0, width, height, 'bg_forest_mid')
      .setOrigin(0, 0)
      .setTint(0xe8f5be);

    const wash = this.add.rectangle(width / 2, height / 2, width, height, 0x163020, 0.34);

    // Radiant celebration fireflies & golden petals
    this.add.particles(0, 0, 'px_sparkle', {
      x: { min: 0, max: Math.max(1280, width) },
      y: { min: 0, max: Math.max(720, height) },
      lifespan: { min: 2400, max: 4500 },
      speedY: { min: -42, max: -14 },
      speedX: { min: -16, max: 16 },
      scale: { start: 1.5, end: 0.2 },
      tint: [0xffe885, 0xa8ff9e, 0xffb3d9, 0xffffff],
      frequency: 110,
      quantity: 1,
    });

    // Purified Forest Heart & celebratory fluttering fairy
    this.heartSprite = this.add.sprite(width / 2 - 74, height * 0.56, 'great_heart', 1)
      .setScale(0.48);
    this.tweens.add({
      targets: this.heartSprite,
      y: this.heartSprite.y - 8,
      duration: 1600,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    const hasFlap = this.anims.exists('fairy_double_jump');
    const meta = readAnimMeta(this, hasFlap ? 'fairy_double_jump' : 'fairy_idle');
    this.fairy = this.add.sprite(
      width / 2 + 72,
      height * 0.59,
      hasFlap ? 'fairy_double_jump__f000' : 'fairy_static'
    ).setOrigin(meta.origin[0], meta.origin[1]).setFlipX(true);
    if (this.anims.exists('fairy_idle')) {
      this.fairy.play('fairy_idle');
    }
    this.tweens.add({
      targets: this.fairy,
      y: this.fairy.y - 12,
      duration: 1200,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    const progress = getProgress();
    const collectedPollen = getTotalPollenCollected();
    const totalPollen = getTotalPollenCount();

    // Cozy Victory Plaque
    this.card = this.add.container(width / 2, height * 0.26);
    const bg = this.add.rectangle(0, 0, 520, 158, 0x172b1e, 0.88)
      .setStrokeStyle(4, 0xffe885);
    const heading = this.add.text(0, -44, 'ALL 6 REALMS BLOOM AGAIN!', {
      fontFamily: '"Silkscreen", monospace',
      fontSize: '21px',
      fontStyle: 'bold',
      color: '#ffe885',
      stroke: '#16281c',
      strokeThickness: 5,
      align: 'center',
    }).setOrigin(0.5);

    const body = this.add.text(
      0,
      6,
      'You purified the Ancient Heartwood Core and\nrestored peace across all 36 enchanted levels.',
      {
        fontFamily: '"Silkscreen", monospace',
        fontSize: '12px',
        color: '#dcfad0',
        align: 'center',
        lineSpacing: 5,
      }
    ).setOrigin(0.5);

    const stats = this.add.text(
      0,
      52,
      `SCORE: ${this.score}  •  POLLEN: ${collectedPollen}/${totalPollen}  •  ${progress.completedLevels.length}/${LEVELS.length}`,
      {
        fontFamily: '"Silkscreen", monospace',
        fontSize: '11px',
        color: '#a8ff9e',
      }
    ).setOrigin(0.5);

    this.card.add([bg, heading, body, stats]);

    // Play Again CTA
    this.playAgainBtn = this.add.container(width / 2 - 112, height * 0.80);
    const btnBg = this.add.rectangle(0, 0, 206, 54, 0x3b8c4e)
      .setStrokeStyle(4, 0xffe885)
      .setInteractive({ useHandCursor: true });
    const btnText = this.add.text(0, -1, 'PLAY AGAIN', {
      fontFamily: '"Silkscreen", monospace',
      fontSize: '17px',
      fontStyle: 'bold',
      color: '#fff9d6',
      stroke: '#17331e',
      strokeThickness: 5,
    }).setOrigin(0.5);
    this.playAgainBtn.add([btnBg, btnText]);

    btnBg.on('pointerover', () => {
      btnBg.setFillStyle(0x4ca860);
      this.playAgainBtn.setScale(1.04);
    });
    btnBg.on('pointerout', () => {
      btnBg.setFillStyle(0x3b8c4e);
      this.playAgainBtn.setScale(1);
    });
    btnBg.on('pointerdown', () => this.restartGame());

    // Level Select CTA
    this.levelsBtn = this.add.container(width / 2 + 112, height * 0.80);
    const lvBg = this.add.rectangle(0, 0, 206, 54, 0x224034)
      .setStrokeStyle(3, 0x9be564)
      .setInteractive({ useHandCursor: true });
    const lvText = this.add.text(0, -1, 'LEVEL SELECT', {
      fontFamily: '"Silkscreen", monospace',
      fontSize: '16px',
      fontStyle: 'bold',
      color: '#d8f7c5',
      stroke: '#14261c',
      strokeThickness: 4,
    }).setOrigin(0.5);
    this.levelsBtn.add([lvBg, lvText]);

    lvBg.on('pointerover', () => {
      lvBg.setFillStyle(0x2e5746);
      this.levelsBtn.setScale(1.04);
    });
    lvBg.on('pointerout', () => {
      lvBg.setFillStyle(0x224034);
      this.levelsBtn.setScale(1);
    });
    lvBg.on('pointerdown', () => this.openLevelSelect());

    this.input.keyboard?.on('keydown-ENTER', () => this.restartGame());
    this.input.keyboard?.on('keydown-SPACE', () => this.restartGame());

    if (window.game) {
      window.game.state = {
        ...window.game.state,
        screen: 'victory',
        score: this.score,
        gateOpen: true,
        paused: false,
        highestUnlocked: progress.highestUnlocked,
        completedCount: progress.completedLevels.length,
      };
    }

    this.layout(width, height, wash);
    this.onResizeBound = () => {
      if (!this.scene.isActive()) return;
      this.layout(this.scale.width, this.scale.height, wash);
    };
    this.scale.on('resize', this.onResizeBound);
    this.events.once('shutdown', () => {
      if (this.onResizeBound) this.scale.off('resize', this.onResizeBound);
    });
  }

  private layout(w: number, h: number, wash: Phaser.GameObjects.Rectangle): void {
    const bgScale = Math.max(w / 2048, h / 1024);
    this.bgFar.setSize(w, h).setTileScale(bgScale, bgScale);
    this.bgMid.setSize(w, h).setTileScale(bgScale, bgScale);
    wash.setPosition(w / 2, h / 2).setSize(w, h);

    const compact = w < 520;
    const cardScale = Math.min(1, (w - 32) / 536);
    this.card.setPosition(w / 2, Math.max(105, h * 0.25)).setScale(cardScale);
    this.heartSprite.setPosition(w / 2 - 68, Math.min(h * 0.56, h - 175));
    this.fairy.setPosition(w / 2 + 68, Math.min(h * 0.60, h - 155));

    const btnY = Math.min(h * 0.82, h - 68);
    const btnScale = compact ? 0.82 : 1;
    const offset = compact ? 90 : 114;
    this.playAgainBtn.setPosition(w / 2 - offset, btnY).setScale(btnScale);
    this.levelsBtn.setPosition(w / 2 + offset, btnY).setScale(btnScale);
  }

  public update(_time: number, delta: number): void {
    const dt = delta / 1000;
    this.bgFar.tilePositionX += 16 * dt;
    this.bgMid.tilePositionX += 38 * dt;
  }

  private restartGame(): void {
    if (this.restarting) return;
    this.restarting = true;
    groveAudio.playSfx('ui');
    this.scene.start('GameScene', { levelIndex: 0, score: 0, totalCleansed: 0 });
  }

  private openLevelSelect(): void {
    if (this.restarting) return;
    this.restarting = true;
    groveAudio.playSfx('ui');
    this.scene.start('LevelSelectScene');
  }
}
