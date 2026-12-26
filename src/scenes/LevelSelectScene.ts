import Phaser from 'phaser';
import { setTouchControls } from '@pillowfort/web-kit/platform';
import { BIOMES, getBiomeById } from '../biomes';
import { getLevelsByBiome, getTotalPollenCount, LEVELS } from '../levels';
import {
  getLevelBestPollen,
  getLevelBestScore,
  getProgress,
  getTotalPollenCollected,
  isLevelCompleted,
  isLevelUnlocked,
} from '../storage';
import { groveAudio } from '../audio';

interface LevelSelectData {
  biomeId?: number;
}

export class LevelSelectScene extends Phaser.Scene {
  private selectedBiomeId = 1;
  private bgFar!: Phaser.GameObjects.TileSprite;
  private bgMid!: Phaser.GameObjects.TileSprite;
  private wash!: Phaser.GameObjects.Rectangle;
  private uiRoot!: Phaser.GameObjects.Container;
  private toastText!: Phaser.GameObjects.Text;
  private toastBg!: Phaser.GameObjects.Rectangle;
  private toastTween: Phaser.Tweens.Tween | null = null;
  private launching = false;
  private onResizeBound?: () => void;

  constructor() {
    super({ key: 'LevelSelectScene' });
  }

  public init(data?: LevelSelectData): void {
    this.launching = false;
    const progress = getProgress();
    const defaultBiome = Math.ceil(progress.lastPlayedLevel / 6);
    this.selectedBiomeId = Math.max(1, Math.min(6, data?.biomeId ?? defaultBiome));
  }

  public create(): void {
    setTouchControls(null);
    groveAudio.stopAmbient();
    const biome = getBiomeById(this.selectedBiomeId);
    this.cameras.main.setBackgroundColor(biome.cameraBg);

    const { width, height } = this.scale;
    this.bgFar = this.add.tileSprite(0, 0, width, height, biome.bgFarKey).setOrigin(0, 0);
    this.bgMid = this.add.tileSprite(0, 0, width, height, biome.bgMidKey)
      .setOrigin(0, 0)
      .setTint(biome.bgMidTint);
    this.wash = this.add.rectangle(width / 2, height / 2, width, height, 0x0e1814, 0.56);

    this.uiRoot = this.add.container(0, 0).setDepth(10);

    // Toast feedback for locked level taps
    this.toastBg = this.add.rectangle(width / 2, height - 34, 340, 32, 0x16291d, 0.92)
      .setStrokeStyle(2, 0xffe885)
      .setAlpha(0)
      .setDepth(30);
    this.toastText = this.add.text(width / 2, height - 34, '', {
      fontFamily: '"Silkscreen", monospace',
      fontSize: '12px',
      color: '#ffe885',
      align: 'center',
    }).setOrigin(0.5).setAlpha(0).setDepth(31);

    this.input.keyboard?.on('keydown-ESC', () => this.goBack());

    this.rebuildUi();
    this.syncWindowGame();

    this.onResizeBound = () => {
      if (!this.scene.isActive()) return;
      this.rebuildUi();
    };
    this.scale.on('resize', this.onResizeBound);
    this.events.once('shutdown', () => {
      if (this.onResizeBound) this.scale.off('resize', this.onResizeBound);
    });
  }

  public update(_time: number, delta: number): void {
    const dt = delta / 1000;
    this.bgFar.tilePositionX += 12 * dt;
    this.bgMid.tilePositionX += 26 * dt;
  }

  private selectBiome(biomeId: number): void {
    if (this.selectedBiomeId === biomeId) return;
    this.selectedBiomeId = biomeId;
    groveAudio.playSfx('ui', { volume: 0.7 });

    const biome = getBiomeById(biomeId);
    this.cameras.main.setBackgroundColor(biome.cameraBg);
    this.bgFar.setTexture(biome.bgFarKey);
    this.bgMid.setTexture(biome.bgMidKey).setTint(biome.bgMidTint);
    this.rebuildUi();
    this.syncWindowGame();
  }

  private rebuildUi(): void {
    const w = this.scale.width;
    const h = this.scale.height;
    const bgScale = Math.max(w / 2048, h / 1024);
    this.bgFar.setSize(w, h).setTileScale(bgScale, bgScale);
    this.bgMid.setSize(w, h).setTileScale(bgScale, bgScale);
    this.wash.setPosition(w / 2, h / 2).setSize(w, h);
    this.toastBg.setPosition(w / 2, h - 28);
    this.toastText.setPosition(w / 2, h - 28);

    this.uiRoot.removeAll(true);

    const progress = getProgress();
    const biome = getBiomeById(this.selectedBiomeId);
    const isPortrait = h > w || w < 640;
    const isShort = h < 450;

    // -----------------------------------------------------------------------
    // 1. TOP HEADER BAR
    // -----------------------------------------------------------------------
    const headerY = isShort ? 26 : 36;
    const safeLeft = isPortrait ? 52 : 16;

    // Back button
    const backW = 86;
    const backH = isShort ? 38 : 44;
    const backBg = this.add.rectangle(safeLeft + backW / 2, headerY, backW, backH, 0x1a2e22, 0.9)
      .setStrokeStyle(2, 0x9be564)
      .setInteractive({ useHandCursor: true });
    const backTxt = this.add.text(safeLeft + backW / 2, headerY, 'BACK', {
      fontFamily: '"Silkscreen", monospace',
      fontSize: '12px',
      color: '#ffe885',
    }).setOrigin(0.5);
    backBg.on('pointerdown', () => this.goBack());
    this.uiRoot.add([backBg, backTxt]);

    // Continue / Play Next button (top-right)
    const nextLv = Math.max(1, Math.min(LEVELS.length, progress.highestUnlocked));
    const contW = isPortrait ? 116 : 156;
    const contX = w - 16 - contW / 2;
    const contBg = this.add.rectangle(contX, headerY, contW, backH, 0x3b8c4e, 0.95)
      .setStrokeStyle(2, 0xffe885)
      .setInteractive({ useHandCursor: true });
    const contTxt = this.add.text(contX, headerY, isPortrait ? `PLAY LV ${nextLv}` : `CONTINUE LV ${nextLv}`, {
      fontFamily: '"Silkscreen", monospace',
      fontSize: isPortrait ? '11px' : '12px',
      fontStyle: 'bold',
      color: '#fff9d6',
    }).setOrigin(0.5);
    contBg.on('pointerdown', () => this.startLevel(nextLv - 1));
    this.uiRoot.add([contBg, contTxt]);

    // Center Title (only when enough width, otherwise below header)
    const headerCenterX = (safeLeft + backW + (contX - contW / 2)) / 2;
    const totalPollen = getTotalPollenCount();
    const collectedPollen = getTotalPollenCollected();
    const titleLabel = isPortrait
      ? `${progress.completedLevels.length}/36 • ✦${collectedPollen}`
      : `LEVEL SELECT  •  ${progress.completedLevels.length}/36  •  ✦ ${collectedPollen}/${totalPollen}`;
    const headerTitle = this.add.text(headerCenterX, headerY, titleLabel, {
      fontFamily: '"Silkscreen", monospace',
      fontSize: isPortrait ? '12px' : isShort ? '13px' : '16px',
      fontStyle: 'bold',
      color: '#ffe885',
      stroke: '#122017',
      strokeThickness: 4,
    }).setOrigin(0.5);
    this.uiRoot.add(headerTitle);

    // -----------------------------------------------------------------------
    // 2. BIOME TABS (6 biomes)
    // -----------------------------------------------------------------------
    const tabCols = isPortrait ? 3 : 6;
    const tabRows = Math.ceil(BIOMES.length / tabCols);
    const padX = Math.min(24, Math.max(12, Math.floor(w * 0.03)));
    const availW = w - padX * 2;
    const tabGap = isPortrait ? 6 : 8;
    const tabW = Math.floor((availW - tabGap * (tabCols - 1)) / tabCols);
    const tabH = isShort ? 38 : isPortrait ? 44 : 48;
    const tabsTopY = headerY + backH / 2 + (isShort ? 8 : 14);

    BIOMES.forEach((b, idx) => {
      const col = idx % tabCols;
      const row = Math.floor(idx / tabCols);
      const cx = padX + col * (tabW + tabGap) + tabW / 2;
      const cy = tabsTopY + row * (tabH + 6) + tabH / 2;
      const active = b.id === this.selectedBiomeId;
      const biomeLevels = getLevelsByBiome(b.id);
      const clearedInBiome = biomeLevels.filter((l) => isLevelCompleted(l.id)).length;
      const unlockedInBiome = biomeLevels.some((l) => isLevelUnlocked(l.id));

      const bg = this.add.rectangle(
        cx,
        cy,
        tabW,
        tabH,
        active ? b.cardBgNum : 0x121d18,
        active ? 0.96 : 0.78
      )
        .setStrokeStyle(active ? 3 : 1.5, active ? b.accentNum : unlockedInBiome ? 0x5c7a66 : 0x36473d)
        .setInteractive({ useHandCursor: true });

      const nameTxt = this.add.text(cx, cy - 7, `${b.id}. ${b.shortName.toUpperCase()}`, {
        fontFamily: '"Silkscreen", monospace',
        fontSize: isPortrait ? '10px' : '11px',
        fontStyle: active ? 'bold' : 'normal',
        color: active ? b.accentHex : unlockedInBiome ? '#e2f5e7' : '#859c8e',
      }).setOrigin(0.5);

      const progTxt = this.add.text(cx, cy + 9, `${clearedInBiome}/6`, {
        fontFamily: '"Silkscreen", monospace',
        fontSize: '10px',
        color: clearedInBiome === 6 ? '#ffe885' : '#b7d4c0',
      }).setOrigin(0.5);

      bg.on('pointerdown', () => this.selectBiome(b.id));
      this.uiRoot.add([bg, nameTxt, progTxt]);
    });

    // -----------------------------------------------------------------------
    // 3. BIOME BANNER
    // -----------------------------------------------------------------------
    const bannerY = tabsTopY + tabRows * (tabH + 6) + (isShort ? 12 : 18);
    const biomeTitle = this.add.text(w / 2, bannerY, `REALM ${biome.id}: ${biome.name.toUpperCase()}`, {
      fontFamily: '"Silkscreen", monospace',
      fontSize: isPortrait ? '14px' : isShort ? '14px' : '18px',
      fontStyle: 'bold',
      color: biome.accentHex,
      stroke: '#0d1612',
      strokeThickness: 4,
    }).setOrigin(0.5);
    this.uiRoot.add(biomeTitle);

    let gridTopY = bannerY + (isShort ? 18 : 26);
    if (!isShort) {
      const biomeDesc = this.add.text(w / 2, bannerY + 21, biome.description, {
        fontFamily: '"Silkscreen", monospace',
        fontSize: isPortrait ? '10px' : '11px',
        color: '#e5f5ea',
        align: 'center',
        wordWrap: { width: Math.max(260, w - 40) },
      }).setOrigin(0.5);
      this.uiRoot.add(biomeDesc);
      gridTopY = bannerY + 42;
    }

    // -----------------------------------------------------------------------
    // 4. LEVEL CARDS GRID (6 levels in current biome)
    // -----------------------------------------------------------------------
    const biomeLevels = getLevelsByBiome(this.selectedBiomeId);
    const cardCols = isPortrait ? 2 : 3;
    const cardRows = Math.ceil(biomeLevels.length / cardCols);
    const gridGapX = isPortrait ? 10 : 14;
    const gridGapY = isShort ? 8 : 14;
    const maxGridW = Math.min(availW, isPortrait ? 460 : 880);
    const gridLeftX = Math.floor((w - maxGridW) / 2);
    const cardW = Math.floor((maxGridW - gridGapX * (cardCols - 1)) / cardCols);
    const availH = Math.max(150, h - gridTopY - (isShort ? 14 : 36));
    const cardH = Math.min(
      isPortrait ? 132 : 144,
      Math.max(78, Math.floor((availH - gridGapY * (cardRows - 1)) / cardRows))
    );

    biomeLevels.forEach((lvl, idx) => {
      const col = idx % cardCols;
      const row = Math.floor(idx / cardCols);
      const cx = gridLeftX + col * (cardW + gridGapX) + cardW / 2;
      const cy = gridTopY + row * (cardH + gridGapY) + cardH / 2;

      const unlocked = isLevelUnlocked(lvl.id);
      const completed = isLevelCompleted(lvl.id);
      const best = getLevelBestScore(lvl.id);
      const bestPollen = getLevelBestPollen(lvl.id);
      const totalLvlPollen = lvl.pollen.length;
      const hasBoss = Boolean(lvl.boss);
      const isHeart = Boolean(lvl.greatHeart);

      const borderColor = completed
        ? 0xffe885
        : unlocked
          ? biome.accentNum
          : 0x3b4942;

      const cardBg = this.add.rectangle(
        cx,
        cy,
        cardW,
        cardH,
        unlocked ? biome.cardBgNum : 0x131917,
        unlocked ? 0.9 : 0.72
      )
        .setStrokeStyle(completed ? 3 : 2, borderColor)
        .setInteractive({ useHandCursor: unlocked });

      // Top-left level badge
      const lvBadge = this.add.text(cx - cardW / 2 + 10, cy - cardH / 2 + 9, `LV ${lvl.id}`, {
        fontFamily: '"Silkscreen", monospace',
        fontSize: isShort ? '11px' : '12px',
        fontStyle: 'bold',
        color: unlocked ? biome.accentHex : '#718278',
      }).setOrigin(0, 0);

      // Top-right badge: BOSS or HEART
      if (hasBoss || isHeart) {
        const tagLabel = hasBoss ? 'BOSS ★' : 'HEART';
        const tagColor = hasBoss ? (unlocked ? '#ff99cc' : '#7a5c6c') : (unlocked ? '#ffb3f0' : '#716178');
        const heartTag = this.add.text(cx + cardW / 2 - 10, cy - cardH / 2 + 9, tagLabel, {
          fontFamily: '"Silkscreen", monospace',
          fontSize: '10px',
          fontStyle: 'bold',
          color: tagColor,
        }).setOrigin(1, 0);
        this.uiRoot.add(heartTag);
      }

      // Level name centered
      const nameText = this.add.text(cx, cy - (isShort ? 4 : 8), lvl.name.toUpperCase(), {
        fontFamily: '"Silkscreen", monospace',
        fontSize: isShort ? '10px' : isPortrait ? '11px' : '12px',
        fontStyle: 'bold',
        color: unlocked ? '#ffffff' : '#85948c',
        align: 'center',
        wordWrap: { width: cardW - 18 },
      }).setOrigin(0.5);

      // Bottom status line (with pollen tracker)
      let statusLabel = 'LOCKED';
      let statusColor = '#7d8c84';
      if (completed) {
        statusLabel = best > 0
          ? `★ ${best}  ✦${bestPollen}/${totalLvlPollen}`
          : `CLEARED ★  ✦${bestPollen}/${totalLvlPollen}`;
        statusColor = '#ffe885';
      } else if (unlocked) {
        statusLabel = bestPollen > 0 ? `PLAY ▶  ✦${bestPollen}/${totalLvlPollen}` : `PLAY ▶  ✦0/${totalLvlPollen}`;
        statusColor = '#a8ff9e';
      }

      const statusText = this.add.text(cx, cy + cardH / 2 - (isShort ? 13 : 16), statusLabel, {
        fontFamily: '"Silkscreen", monospace',
        fontSize: isShort ? '9px' : '10px',
        color: statusColor,
      }).setOrigin(0.5);

      if (unlocked) {
        cardBg.on('pointerover', () => {
          cardBg.setStrokeStyle(3, 0xffe885);
        });
        cardBg.on('pointerout', () => {
          cardBg.setStrokeStyle(completed ? 3 : 2, borderColor);
        });
        cardBg.on('pointerdown', () => {
          this.startLevel(lvl.id - 1);
        });
      } else {
        cardBg.on('pointerdown', () => {
          groveAudio.playSfx('ui', { volume: 0.4, rate: 0.7 });
          this.showToast(`CLEAR LEVEL ${lvl.id - 1} TO UNLOCK`, 1600);
        });
      }

      this.uiRoot.add([cardBg, lvBadge, nameText, statusText]);
    });
  }

  private showToast(msg: string, durationMs = 1600): void {
    if (this.toastTween) {
      this.toastTween.stop();
      this.toastTween = null;
    }
    this.toastText.setText(msg);
    const padW = Math.max(220, this.toastText.width + 28);
    this.toastBg.setSize(padW, 30).setAlpha(0.92);
    this.toastText.setAlpha(1);
    this.toastTween = this.tweens.add({
      targets: [this.toastBg, this.toastText],
      alpha: 0,
      delay: durationMs,
      duration: 400,
    });
  }

  private startLevel(levelIndex: number): void {
    if (this.launching) return;
    this.launching = true;
    groveAudio.startBgm();
    groveAudio.playSfx('ui');
    this.scene.start('GameScene', { levelIndex, score: 0, totalCleansed: 0 });
  }

  private goBack(): void {
    if (this.launching) return;
    this.launching = true;
    groveAudio.playSfx('ui');
    this.scene.start('TitleScene');
  }

  private syncWindowGame(): void {
    if (!window.game) return;
    const progress = getProgress();
    const biome = getBiomeById(this.selectedBiomeId);
    window.game.state = {
      ...window.game.state,
      screen: 'level_select',
      biomeId: biome.id,
      biomeName: biome.name,
      totalLevels: LEVELS.length,
      paused: false,
      highestUnlocked: progress.highestUnlocked,
      completedCount: progress.completedLevels.length,
    };
  }
}
