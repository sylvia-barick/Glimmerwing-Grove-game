import Phaser from 'phaser';
import { ANIM_KEYS } from '../animMeta';
import { hydrateProgress } from '../storage';

export class BootScene extends Phaser.Scene {
  constructor() {
    super({ key: 'BootScene' });
  }

  public preload(): void {
    const { width, height } = this.scale;
    this.cameras.main.setBackgroundColor('#17271c');

    const title = this.add.text(width / 2, height / 2 - 42, 'GLIMMERWING GROVE', {
      fontFamily: '"Silkscreen", monospace',
      fontSize: '24px',
      color: '#ffe885',
      stroke: '#1b2b1f',
      strokeThickness: 6,
    }).setOrigin(0.5);

    const barBg = this.add.rectangle(width / 2, height / 2 + 10, 280, 18, 0x263d2c)
      .setStrokeStyle(3, 0x7bc96f);
    const barFill = this.add.rectangle(width / 2 - 134, height / 2 + 10, 4, 12, 0xffe885)
      .setOrigin(0, 0.5);

    const status = this.add.text(width / 2, height / 2 + 40, 'Gathering fairy dust...', {
      fontFamily: '"Silkscreen", monospace',
      fontSize: '13px',
      color: '#c9f0b8',
    }).setOrigin(0.5);

    this.load.on('progress', (p: number) => {
      barFill.width = Math.max(4, Math.round(268 * p));
    });
    this.load.on('complete', () => {
      title.destroy();
      barBg.destroy();
      barFill.destroy();
      status.destroy();
    });

    // Backgrounds (6 biomes + blight variant + 3 parallax midgrounds)
    this.load.image('bg_glade_far', 'assets/backgrounds/bg_glade_far.png');
    this.load.image('bg_forest_mid', 'assets/backgrounds/bg_forest_mid.png');
    this.load.image('bg_blight_far', 'assets/backgrounds/bg_blight_far.png');
    this.load.image('bg_mushroom_far', 'assets/backgrounds/bg_mushroom_far.png');
    this.load.image('bg_mushroom_mid', 'assets/backgrounds/bg_mushroom_mid.png');
    this.load.image('bg_crystal_far', 'assets/backgrounds/bg_crystal_far.png');
    this.load.image('bg_crystal_mid', 'assets/backgrounds/bg_crystal_mid.png');
    this.load.image('bg_autumn_far', 'assets/backgrounds/bg_autumn_far.png');
    this.load.image('bg_frost_far', 'assets/backgrounds/bg_frost_far.png');
    this.load.image('bg_heartwood_far', 'assets/backgrounds/bg_heartwood_far.png');

    // Static sprites
    this.load.image('moss_platform', 'assets/sprites/moss_platform.png');
    this.load.image('leaf_platform', 'assets/sprites/leaf_platform.png');
    this.load.image('bramble_hazard', 'assets/sprites/bramble_hazard.png');
    this.load.image('heart_icon', 'assets/sprites/heart_icon.png');
    this.load.image('fairy_static', 'assets/fairy_idle.png');
    this.load.image('wisp_static', 'assets/wisp_idle.png');
    this.load.image('forest_sprite_gold', 'assets/sprites/forest_sprite_gold.png');
    this.load.image('forest_sprite_cyan', 'assets/sprites/forest_sprite_cyan.png');
    this.load.image('pollen_mote', 'assets/sprites/pollen_mote.png');
    this.load.image('sun_dew_gem', 'assets/sprites/sun_dew_gem.png');
    this.load.image('starlight_relic', 'assets/sprites/starlight_relic.png');
    this.load.image('secret_curtain', 'assets/sprites/secret_curtain.png');
    this.load.image('cracked_rune_wall', 'assets/sprites/cracked_rune_wall.png');

    // Epic Biome Boss sprites (Levels 6, 12, 18, 24, 30, 36)
    this.load.image('boss_canopy', 'assets/sprites/boss_canopy.png');
    this.load.image('boss_mushroom', 'assets/sprites/boss_mushroom.png');
    this.load.image('boss_crystal', 'assets/sprites/boss_crystal.png');
    this.load.image('boss_autumn', 'assets/sprites/boss_autumn.png');
    this.load.image('boss_frost', 'assets/sprites/boss_frost.png');
    this.load.image('boss_heartwood', 'assets/sprites/boss_heartwood.png');

    // 2-state prop sheets (dimensions from asset_add_asset metadata)
    this.load.spritesheet('blight_node', 'assets/sprites/blight_node_sheet_2x1.png', {
      frameWidth: 512,
      frameHeight: 512,
    });
    this.load.spritesheet('sanctuary_gate', 'assets/sprites/sanctuary_gate_sheet_2x1.png', {
      frameWidth: 256,
      frameHeight: 256,
    });
    this.load.spritesheet('great_heart', 'assets/sprites/great_heart_sheet_2x1.png', {
      frameWidth: 256,
      frameHeight: 256,
    });
    this.load.spritesheet('checkpoint_lantern', 'assets/sprites/checkpoint_lantern_sheet_2x1.png', {
      frameWidth: 512,
      frameHeight: 512,
    });

    // Animated character packs (each pack.json loads frames + animation.json)
    for (const animKey of ANIM_KEYS) {
      this.load.pack(`${animKey}_pack`, `assets/${animKey}/pack.json`);
    }
  }

  public create(): void {
    ensureParticleTextures(this);
    void hydrateProgress().finally(() => {
      if (this.scene.isActive()) {
        this.scene.start('TitleScene');
      }
    });
  }
}

function makePixelTexture(
  scene: Phaser.Scene,
  key: string,
  w: number,
  h: number,
  draw: (ctx: CanvasRenderingContext2D) => void
): void {
  if (scene.textures.exists(key)) return;
  const canvasTex = scene.textures.createCanvas(key, w, h);
  if (!canvasTex) return;
  const ctx = canvasTex.getContext();
  ctx.clearRect(0, 0, w, h);
  ctx.imageSmoothingEnabled = false;
  draw(ctx);
  canvasTex.refresh();
}

export function ensureParticleTextures(scene: Phaser.Scene): void {
  makePixelTexture(scene, 'px_sparkle', 8, 8, (ctx) => {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(3, 0, 2, 8);
    ctx.fillRect(0, 3, 8, 2);
    ctx.fillStyle = '#fff6b8';
    ctx.fillRect(2, 2, 4, 4);
  });

  makePixelTexture(scene, 'px_leaf', 9, 8, (ctx) => {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(2, 1, 5, 4);
    ctx.fillRect(1, 2, 7, 2);
    ctx.fillRect(4, 5, 2, 2);
  });

  makePixelTexture(scene, 'px_magic_leaf', 10, 10, (ctx) => {
    // Cozy 16-bit pixel art glowing leaf with luminous vein & stem
    ctx.fillStyle = 'rgba(216, 255, 208, 0.5)';
    ctx.fillRect(2, 1, 6, 7);
    ctx.fillRect(1, 2, 8, 5);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(3, 1, 5, 2);
    ctx.fillRect(2, 2, 6, 4);
    ctx.fillRect(1, 4, 5, 3);
    ctx.fillRect(0, 7, 2, 2);
    // Bright pixel center vein
    ctx.fillStyle = '#fffbe0';
    ctx.fillRect(5, 2, 2, 1);
    ctx.fillRect(3, 4, 2, 1);
    ctx.fillRect(2, 5, 1, 1);
  });

  makePixelTexture(scene, 'px_magic_star', 10, 10, (ctx) => {
    // Cozy 16-bit twinkling 4-point pixel star
    ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.fillRect(4, 0, 2, 10);
    ctx.fillRect(0, 4, 10, 2);
    ctx.fillRect(2, 2, 6, 6);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(4, 1, 2, 8);
    ctx.fillRect(1, 4, 8, 2);
    ctx.fillRect(3, 3, 4, 4);
  });

  makePixelTexture(scene, 'px_soft_glow', 32, 32, (ctx) => {
    // Soft glowing circular halo for forest sprite companions & pollen
    const grad = ctx.createRadialGradient(16, 16, 2, 16, 16, 16);
    grad.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
    grad.addColorStop(0.35, 'rgba(255, 255, 255, 0.5)');
    grad.addColorStop(0.7, 'rgba(255, 255, 255, 0.18)');
    grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 32, 32);
  });

  makePixelTexture(scene, 'px_dot', 4, 4, (ctx) => {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(1, 0, 2, 4);
    ctx.fillRect(0, 1, 4, 2);
  });

  makePixelTexture(scene, 'px_snow', 6, 6, (ctx) => {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(2, 0, 2, 6);
    ctx.fillRect(0, 2, 6, 2);
    ctx.fillStyle = 'rgba(216, 244, 255, 0.9)';
    ctx.fillRect(1, 1, 4, 4);
  });

  makePixelTexture(scene, 'px_boss_orb', 14, 14, (ctx) => {
    ctx.fillStyle = '#1b0c29';
    ctx.fillRect(4, 0, 6, 14);
    ctx.fillRect(0, 4, 14, 6);
    ctx.fillRect(2, 2, 10, 10);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(4, 2, 6, 10);
    ctx.fillRect(2, 4, 10, 6);
    ctx.fillStyle = '#ffe8ff';
    ctx.fillRect(5, 4, 4, 4);
  });

  makePixelTexture(scene, 'px_shockwave', 16, 12, (ctx) => {
    ctx.fillStyle = '#1b0c29';
    ctx.fillRect(2, 3, 12, 9);
    ctx.fillRect(5, 0, 6, 12);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(3, 4, 10, 7);
    ctx.fillRect(6, 1, 4, 10);
    ctx.fillStyle = '#fff5ff';
    ctx.fillRect(6, 4, 4, 4);
  });

  makePixelTexture(scene, 'px_rune_switch', 22, 24, (ctx) => {
    // Cozy 16-bit glowing fairy rune crystal pedestal switch
    ctx.fillStyle = '#1c2b22';
    ctx.fillRect(4, 16, 14, 8);
    ctx.fillRect(6, 4, 10, 14);
    ctx.fillRect(8, 1, 6, 4);
    // Mossy stone base
    ctx.fillStyle = '#5c7361';
    ctx.fillRect(5, 17, 12, 6);
    ctx.fillStyle = '#8ad66b';
    ctx.fillRect(5, 16, 12, 2);
    // Glowing rune crystal
    ctx.fillStyle = '#7bf0e3';
    ctx.fillRect(7, 5, 8, 11);
    ctx.fillRect(9, 2, 4, 3);
    ctx.fillStyle = '#fff8c4';
    ctx.fillRect(9, 6, 4, 7);
  });

  makePixelTexture(scene, 'px_stone_chip', 8, 8, (ctx) => {
    ctx.fillStyle = '#2d332c';
    ctx.fillRect(1, 1, 6, 6);
    ctx.fillStyle = '#7a8072';
    ctx.fillRect(2, 2, 4, 4);
    ctx.fillStyle = '#ffe885';
    ctx.fillRect(3, 3, 2, 2);
  });
}
