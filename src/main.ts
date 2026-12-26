import Phaser from 'phaser';
import { BootScene } from './scenes/BootScene';
import { TitleScene } from './scenes/TitleScene';
import { LevelSelectScene } from './scenes/LevelSelectScene';
import { GameScene } from './scenes/GameScene';
import { VictoryScene } from './scenes/VictoryScene';
import { groveAudio } from './audio';
import { LEVELS } from './levels';
import type { GameHandle } from './types';

function bootGame(): void {
  const config: Phaser.Types.Core.GameConfig = {
    type: Phaser.AUTO,
    parent: 'game-container',
    width: window.innerWidth || 1280,
    height: window.innerHeight || 720,
    backgroundColor: '#17271c',
    pixelArt: true,
    antialias: false,
    roundPixels: true,
    scale: {
      mode: Phaser.Scale.RESIZE,
      autoCenter: Phaser.Scale.NO_CENTER,
    },
    physics: {
      default: 'arcade',
      arcade: {
        gravity: { x: 0, y: 740 },
        debug: false,
      },
    },
    scene: [BootScene, TitleScene, LevelSelectScene, GameScene, VictoryScene],
  };

  const game = new Phaser.Game(config);

  const handle: GameHandle = {
    state: {
      screen: 'title',
      level: 1,
      totalLevels: LEVELS.length,
      biomeId: 1,
      biomeName: 'Sunlit Canopy',
      levelName: 'Sunlit Glade',
      score: 0,
      lives: 3,
      maxLives: 3,
      blightCleansed: 0,
      blightTotal: 2,
      pollenCollected: 0,
      pollenTotal: LEVELS[0]?.pollen.length ?? 8,
      secretsFound: 0,
      secretsTotal: LEVELS[0]?.secrets.length ?? 0,
      treasuresCollected: 0,
      treasuresTotal: (LEVELS[0]?.secrets ?? []).reduce((acc, s) => acc + s.treasures.length, 0),
      activeMusicBiome: null,
      bossActive: false,
      bossHp: 0,
      bossMaxHp: 0,
      bossDefeated: false,
      bossName: '',
      gateOpen: false,
      paused: false,
      muted: groveAudio.isMuted(),
      highestUnlocked: 1,
      completedCount: 0,
      player: {
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        onGround: true,
        jumpsRemaining: 2,
        doubleJumped: false,
      },
    },
    sim(seconds: number): void {
      const steps = Math.max(1, Math.round(seconds * 60));
      const dtMs = (seconds * 1000) / steps;
      for (let i = 0; i < steps; i++) {
        game.step(performance.now() + i * dtMs, dtMs);
      }
    },
    pause(): void {
      game.scene.scenes.forEach((s) => {
        if (s.scene.isActive()) s.scene.pause();
      });
    },
    resume(): void {
      game.scene.scenes.forEach((s) => {
        if (s.scene.isPaused()) s.scene.resume();
      });
    },
    startLevel(levelIndex: number): void {
      const clamped = Math.max(0, Math.min(LEVELS.length - 1, levelIndex));
      game.scene.stop('TitleScene');
      game.scene.stop('LevelSelectScene');
      game.scene.stop('VictoryScene');
      game.scene.start('GameScene', { levelIndex: clamped, score: handle.state.score });
    },
    openLevelSelect(): void {
      game.scene.stop('TitleScene');
      game.scene.stop('GameScene');
      game.scene.stop('VictoryScene');
      game.scene.start('LevelSelectScene');
    },
    toggleMute(): void {
      handle.state.muted = groveAudio.toggleMute();
    },
  };

  window.game = handle;

  // Handle WebGL context loss gracefully
  game.events.once('ready', () => {
    const canvas = game.canvas;
    if (canvas) {
      canvas.addEventListener('webglcontextlost', (e) => {
        e.preventDefault();
      });
    }
  });
}

// Wait briefly for offline @font-face Silkscreen to be ready before drawing canvas text
const fontReady = document.fonts?.ready ?? Promise.resolve();
Promise.race([
  fontReady,
  new Promise((resolve) => setTimeout(resolve, 600)),
]).then(bootGame);
