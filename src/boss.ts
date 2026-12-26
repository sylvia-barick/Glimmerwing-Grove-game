import Phaser from 'phaser';
import { groveAudio } from './audio';
import type { BossDef } from './types';

type BossPhase = 'dormant' | 'idle' | 'telegraph' | 'attack' | 'vulnerable' | 'defeated';

interface BossProjectile {
  sprite: Phaser.GameObjects.Image;
  glow: Phaser.GameObjects.Arc;
  vx: number;
  vy: number;
  gravity: number;
  radius: number;
  life: number;
  groundHug?: boolean;
  groundY?: number;
}

export interface BossCallbacks {
  onDamagePlayer: () => void;
  onSummonWisp: (x: number, y: number, minX: number, maxX: number) => void;
  onBossAwaken: (bossName: string, bossTitle: string) => void;
  onBossDefeated: (boss: BossDef, x: number, y: number) => void;
  onFloatingText: (x: number, y: number, label: string, color: string) => void;
  onSparkleBurst: (x: number, y: number, count?: number) => void;
}

export class BossEncounter {
  public readonly def: BossDef;
  public hp: number;
  public readonly maxHp: number;
  public active = false;
  public defeated = false;

  private scene: Phaser.Scene;
  private callbacks: BossCallbacks;
  private sprite: Phaser.GameObjects.Image;
  private aura: Phaser.GameObjects.Arc;
  private vulnerableRing: Phaser.GameObjects.Arc;
  private telegraphText: Phaser.GameObjects.Text;

  private phase: BossPhase = 'dormant';
  private phaseTimer = 0;
  private attackIndex = 0;
  private hitInvulnUntil = 0;
  private baseScale = 0.5;
  private facingLeft = true;
  private bobTime = 0;

  // Motion targets for dash/slam attacks
  private dashVx = 0;
  private jumpVy = 0;
  private slamDropped = false;

  private projectiles: BossProjectile[] = [];

  constructor(scene: Phaser.Scene, def: BossDef, callbacks: BossCallbacks) {
    this.scene = scene;
    this.def = def;
    this.hp = def.maxHp;
    this.maxHp = def.maxHp;
    this.callbacks = callbacks;
    this.baseScale = def.id === 'heartwood' ? 0.56 : 0.5;

    const startY = def.flying ? def.groundY - 125 : def.groundY;

    this.aura = scene.add
      .circle(def.x, def.flying ? startY : startY - 62, 66, def.accentColor, 0.2)
      .setDepth(10);

    this.vulnerableRing = scene.add
      .circle(def.x, def.flying ? startY : startY - 62, 74, 0xffe885, 0)
      .setStrokeStyle(4, 0xffe885, 0.95)
      .setDepth(11)
      .setVisible(false);

    this.sprite = scene.add
      .image(def.x, startY, def.textureKey)
      .setOrigin(0.5, def.flying ? 0.5 : 0.96)
      .setScale(this.baseScale)
      .setDepth(13);

    this.telegraphText = scene.add
      .text(def.x, startY - 138, '!', {
        fontFamily: '"Silkscreen", monospace',
        fontSize: '20px',
        fontStyle: 'bold',
        color: '#ff6b9d',
        stroke: '#1a0c24',
        strokeThickness: 5,
      })
      .setOrigin(0.5)
      .setDepth(24)
      .setVisible(false);
  }

  public get x(): number {
    return this.sprite.x;
  }

  public get centerY(): number {
    return this.def.flying ? this.sprite.y : this.sprite.y - 62;
  }

  public get isVulnerable(): boolean {
    return this.phase === 'vulnerable';
  }

  public update(time: number, dt: number, player: Phaser.Physics.Arcade.Sprite): void {
    if (this.defeated) return;
    this.bobTime += dt;

    // Awaken when fairy enters the boss arena
    if (this.phase === 'dormant') {
      const pulse = 0.5 + 0.5 * Math.sin(this.bobTime * 3);
      this.aura.setScale(0.95 + pulse * 0.14);
      if (player.x >= this.def.arenaMinX - 45) {
        this.awaken();
      }
      return;
    }

    // Face the player smoothly
    this.facingLeft = player.x <= this.sprite.x;
    this.sprite.setFlipX(!this.facingLeft);

    // Subtle breathing / floating animation
    const enraged = this.hp <= Math.ceil(this.maxHp / 2);
    const speedMul = enraged ? 1.25 : 1.0;

    this.phaseTimer -= dt * speedMul;

    if (this.phase === 'idle') {
      this.updateIdleMovement(dt, player, enraged);
      if (this.phaseTimer <= 0) {
        this.beginTelegraph();
      }
    } else if (this.phase === 'telegraph') {
      // Shaking charge-up before firing attack
      const shakeX = Math.sin(this.bobTime * 48) * 3;
      this.sprite.setScale(
        this.baseScale * (1.06 + Math.sin(this.bobTime * 28) * 0.04),
        this.baseScale * (0.94 - Math.sin(this.bobTime * 28) * 0.04)
      );
      this.telegraphText.setPosition(this.sprite.x + shakeX, this.centerY - 78);
      this.aura.setScale(1.18 + Math.sin(this.bobTime * 24) * 0.14).setAlpha(0.38);

      if (this.phaseTimer <= 0) {
        this.executeAttack(player, enraged);
      }
    } else if (this.phase === 'attack') {
      this.updateActiveAttack(dt, player);
      if (this.phaseTimer <= 0) {
        this.beginVulnerable();
      }
    } else if (this.phase === 'vulnerable') {
      // Brief glowing vulnerable recovery window!
      const vPulse = 0.5 + 0.5 * Math.sin(this.bobTime * 12);
      this.vulnerableRing
        .setVisible(true)
        .setPosition(this.sprite.x, this.centerY)
        .setScale(0.92 + vPulse * 0.14)
        .setAlpha(0.6 + vPulse * 0.35);
      this.sprite.setScale(this.baseScale * 0.98, this.baseScale * 0.96);

      if (this.phaseTimer <= 0) {
        this.vulnerableRing.setVisible(false);
        this.phase = 'idle';
        this.phaseTimer = enraged ? 1.1 : 1.45;
      }
    }

    // Sync aura position
    this.aura.setPosition(this.sprite.x, this.centerY);

    // Hit flash blink
    if (time < this.hitInvulnUntil) {
      this.sprite.setAlpha(Math.sin(time * 0.045) > 0 ? 0.55 : 1);
    } else {
      this.sprite.setAlpha(1);
    }

    // Update projectiles & check collision with player
    this.updateProjectiles(dt, player);

    // Check direct body overlap with player (stomp vs hurt)
    this.checkPlayerOverlap(time, player);
  }

  private awaken(): void {
    this.active = true;
    this.phase = 'idle';
    this.phaseTimer = 1.15;
    groveAudio.playBossBgm();
    groveAudio.playBossTelegraph();
    this.scene.cameras.main.shake(220, 0.005);
    this.callbacks.onBossAwaken(this.def.name, this.def.title);
  }

  private updateIdleMovement(dt: number, player: Phaser.Physics.Arcade.Sprite, enraged: boolean): void {
    const moveSpd = (enraged ? 88 : 66);
    const desiredX = Phaser.Math.Clamp(
      player.x + (this.sprite.x >= player.x ? 165 : -165),
      this.def.arenaMinX + 85,
      this.def.arenaMaxX - 65
    );
    const dx = desiredX - this.sprite.x;
    if (Math.abs(dx) > 12) {
      this.sprite.x += Math.sign(dx) * Math.min(Math.abs(dx), moveSpd * dt);
    }

    if (this.def.flying) {
      const targetY = this.def.groundY - 125 + Math.sin(this.bobTime * 2.4) * 32;
      this.sprite.y = Phaser.Math.Linear(this.sprite.y, targetY, Math.min(1, dt * 4));
    } else {
      this.sprite.y = this.def.groundY;
    }

    const breath = Math.sin(this.bobTime * 4) * 0.03;
    this.sprite.setScale(this.baseScale * (1 + breath), this.baseScale * (1 - breath));
    this.aura.setScale(0.95 + Math.sin(this.bobTime * 3.5) * 0.1).setAlpha(0.22);
  }

  private beginTelegraph(): void {
    this.phase = 'telegraph';
    this.phaseTimer = 0.68;
    this.telegraphText.setVisible(true).setPosition(this.sprite.x, this.centerY - 78);
    groveAudio.playBossTelegraph();
  }

  private executeAttack(player: Phaser.Physics.Arcade.Sprite, enraged: boolean): void {
    this.phase = 'attack';
    this.telegraphText.setVisible(false);
    this.sprite.setScale(this.baseScale);
    this.dashVx = 0;
    this.jumpVy = 0;
    this.slamDropped = false;

    const pattern = this.attackIndex % 2;
    this.attackIndex += 1;

    switch (this.def.id) {
      case 'canopy': {
        if (pattern === 0) {
          // Twin bramble shockwaves rolling along the arena floor
          this.phaseTimer = 0.75;
          this.scene.cameras.main.shake(150, 0.005);
          this.spawnProjectile(this.sprite.x - 24, this.def.groundY - 14, -220, 0, 0, 14, true);
          this.spawnProjectile(this.sprite.x + 24, this.def.groundY - 14, 220, 0, 0, 14, true);
        } else {
          // 3-orb fanned blight acorn volley toward player
          this.phaseTimer = 0.65;
          this.fireAimedFan(player, enraged ? 4 : 3, 210, 0.24);
        }
        break;
      }
      case 'mushroom': {
        if (pattern === 0) {
          // Bioluminescent spore ring burst
          this.phaseTimer = 0.75;
          const count = enraged ? 7 : 5;
          for (let i = 0; i < count; i++) {
            const ang = (Math.PI * 2 * i) / count + this.bobTime;
            this.spawnProjectile(
              this.sprite.x,
              this.centerY,
              Math.cos(ang) * 145,
              Math.sin(ang) * 145,
              0,
              12
            );
          }
        } else {
          // Summon a patrolling blight wisp + 2 aimed spores
          this.phaseTimer = 0.65;
          this.callbacks.onSummonWisp(
            this.sprite.x + (this.facingLeft ? -40 : 40),
            this.def.groundY - 40,
            this.def.arenaMinX + 35,
            this.def.arenaMaxX - 35
          );
          this.fireAimedFan(player, 2, 180, 0.26);
        }
        break;
      }
      case 'crystal': {
        if (pattern === 0) {
          // Crystal Ground Slam leap!
          this.phaseTimer = 1.05;
          this.jumpVy = -410;
          this.dashVx = (player.x < this.sprite.x ? -1 : 1) * 140;
        } else {
          // 3-beam aimed prism burst
          this.phaseTimer = 0.7;
          this.fireAimedFan(player, enraged ? 5 : 3, 240, 0.2);
        }
        break;
      }
      case 'autumn': {
        if (pattern === 0) {
          // Ember Dash Sweep across arena!
          this.phaseTimer = 0.95;
          this.dashVx = (player.x < this.sprite.x ? -1 : 1) * (enraged ? 300 : 250);
          // Drop trailing embers
          this.spawnProjectile(this.sprite.x, this.centerY, 0, -110, 260, 12);
        } else {
          // Aimed flaming ember arcs
          this.phaseTimer = 0.7;
          this.fireAimedFan(player, enraged ? 4 : 3, 225, 0.22);
        }
        break;
      }
      case 'frost': {
        if (pattern === 0) {
          // 5-way downward frost star barrage from above
          this.phaseTimer = 0.75;
          const count = enraged ? 6 : 5;
          for (let i = 0; i < count; i++) {
            const frac = i / (count - 1) - 0.5;
            const ang = Math.PI * 0.5 + frac * 1.35;
            this.spawnProjectile(
              this.sprite.x,
              this.centerY + 12,
              Math.cos(ang) * 215,
              Math.sin(ang) * 215,
              0,
              12
            );
          }
        } else {
          // Expanding blizzard ring
          this.phaseTimer = 0.8;
          const count = enraged ? 8 : 6;
          for (let i = 0; i < count; i++) {
            const ang = (Math.PI * 2 * i) / count;
            this.spawnProjectile(
              this.sprite.x,
              this.centerY,
              Math.cos(ang) * 175,
              Math.sin(ang) * 175,
              0,
              12
            );
          }
        }
        break;
      }
      case 'heartwood': {
        // Grand Finale cycles radial rune burst, twin shockwaves + aimed fan, and wisp summon!
        const grandMode = this.attackIndex % 3;
        if (grandMode === 0) {
          this.phaseTimer = 0.8;
          const count = enraged ? 9 : 7;
          for (let i = 0; i < count; i++) {
            const ang = (Math.PI * 2 * i) / count + this.bobTime * 0.7;
            this.spawnProjectile(
              this.sprite.x,
              this.centerY,
              Math.cos(ang) * 185,
              Math.sin(ang) * 185,
              0,
              13
            );
          }
        } else if (grandMode === 1) {
          this.phaseTimer = 0.8;
          this.scene.cameras.main.shake(170, 0.006);
          this.spawnProjectile(this.sprite.x - 20, this.def.groundY - 14, -245, 0, 0, 14, true);
          this.spawnProjectile(this.sprite.x + 20, this.def.groundY - 14, 245, 0, 0, 14, true);
          this.fireAimedFan(player, 3, 225, 0.25);
        } else {
          this.phaseTimer = 0.75;
          this.callbacks.onSummonWisp(
            this.sprite.x - 40,
            this.def.groundY - 40,
            this.def.arenaMinX + 40,
            this.def.arenaMaxX - 40
          );
          this.fireAimedFan(player, enraged ? 4 : 3, 235, 0.22);
        }
        break;
      }
    }
  }

  private updateActiveAttack(dt: number, _player: Phaser.Physics.Arcade.Sprite): void {
    if (this.dashVx !== 0) {
      this.sprite.x = Phaser.Math.Clamp(
        this.sprite.x + this.dashVx * dt,
        this.def.arenaMinX + 60,
        this.def.arenaMaxX - 60
      );
      if (this.def.id === 'autumn' && Math.random() < dt * 7) {
        this.spawnProjectile(this.sprite.x, this.centerY + 12, 0, 40, 120, 10);
      }
    }

    if (this.def.id === 'crystal' && (this.jumpVy !== 0 || this.sprite.y < this.def.groundY)) {
      this.jumpVy += 980 * dt;
      this.sprite.y += this.jumpVy * dt;
      if (this.sprite.y >= this.def.groundY) {
        this.sprite.y = this.def.groundY;
        this.jumpVy = 0;
        this.dashVx = 0;
        if (!this.slamDropped) {
          this.slamDropped = true;
          this.scene.cameras.main.shake(200, 0.007);
          groveAudio.playBossHit(false);
          this.spawnProjectile(this.sprite.x - 24, this.def.groundY - 14, -250, 0, 0, 14, true);
          this.spawnProjectile(this.sprite.x + 24, this.def.groundY - 14, 250, 0, 0, 14, true);
        }
      }
    }
  }

  private beginVulnerable(): void {
    this.phase = 'vulnerable';
    this.phaseTimer = 1.45;
    this.dashVx = 0;
    this.jumpVy = 0;
    if (!this.def.flying) {
      this.sprite.y = this.def.groundY;
    }
  }

  private fireAimedFan(
    player: Phaser.Physics.Arcade.Sprite,
    count: number,
    speed: number,
    spreadRad: number
  ): void {
    const baseAngle = Phaser.Math.Angle.Between(
      this.sprite.x,
      this.centerY,
      player.x,
      player.y - 30
    );
    for (let i = 0; i < count; i++) {
      const offset = count === 1 ? 0 : (i - (count - 1) / 2) * spreadRad;
      const ang = baseAngle + offset;
      this.spawnProjectile(
        this.sprite.x,
        this.centerY,
        Math.cos(ang) * speed,
        Math.sin(ang) * speed,
        0,
        12
      );
    }
  }

  private spawnProjectile(
    x: number,
    y: number,
    vx: number,
    vy: number,
    gravity: number,
    radius: number,
    groundHug = false
  ): void {
    const glow = this.scene.add
      .circle(x, y, radius + 5, this.def.projectileColor, 0.34)
      .setDepth(17);
    const sprite = this.scene.add
      .image(x, y, groundHug ? 'px_shockwave' : 'px_boss_orb')
      .setTint(this.def.projectileColor)
      .setScale(groundHug ? 1.5 : 1.35)
      .setDepth(18);

    this.projectiles.push({
      sprite,
      glow,
      vx,
      vy,
      gravity,
      radius,
      life: 3.4,
      groundHug,
      groundY: this.def.groundY - 12,
    });
  }

  private updateProjectiles(dt: number, player: Phaser.Physics.Arcade.Sprite): void {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.life -= dt;
      p.vy += p.gravity * dt;
      p.sprite.x += p.vx * dt;
      p.sprite.y += p.vy * dt;
      if (p.groundHug && p.groundY !== undefined) {
        p.sprite.y = p.groundY;
      }
      p.sprite.rotation += dt * 5;
      p.glow.setPosition(p.sprite.x, p.sprite.y);

      const outOfArena =
        p.life <= 0 ||
        p.sprite.x < this.def.arenaMinX - 180 ||
        p.sprite.x > this.def.arenaMaxX + 180 ||
        p.sprite.y > this.def.groundY + 140;

      if (outOfArena) {
        p.sprite.destroy();
        p.glow.destroy();
        this.projectiles.splice(i, 1);
        continue;
      }

      const dist = Phaser.Math.Distance.Between(p.sprite.x, p.sprite.y, player.x, player.y - 30);
      if (dist <= p.radius + 14) {
        p.sprite.destroy();
        p.glow.destroy();
        this.projectiles.splice(i, 1);
        this.callbacks.onDamagePlayer();
      }
    }
  }

  private checkPlayerOverlap(time: number, player: Phaser.Physics.Arcade.Sprite): void {
    const pBody = player.body as Phaser.Physics.Arcade.Body;
    const dx = Math.abs(player.x - this.sprite.x);
    const dy = player.y - 28 - this.centerY;

    if (dx <= 44 && Math.abs(dy) <= 56) {
      // Stomp check: fairy descending onto upper portion of the boss
      const stomping = pBody.velocity.y > 20 && player.y - 8 <= this.centerY + 12;
      if (stomping) {
        pBody.setVelocityY(-385);
        this.damage(time, this.isVulnerable ? 2 : 1, true);
      } else {
        this.callbacks.onDamagePlayer();
      }
    }
  }

  public trySparkleDamage(time: number, cx: number, cy: number, radius: number): boolean {
    if (!this.active || this.defeated) return false;
    const dist = Phaser.Math.Distance.Between(cx, cy, this.sprite.x, this.centerY);
    if (dist <= radius + 62) {
      return this.damage(time, this.isVulnerable ? 2 : 1, false);
    }
    return false;
  }

  public damage(time: number, amount: number, fromStomp: boolean): boolean {
    if (!this.active || this.defeated) return false;
    if (time < this.hitInvulnUntil) return false;

    this.hitInvulnUntil = time + 520;
    this.hp = Math.max(0, this.hp - amount);

    const isCrit = amount >= 2;
    groveAudio.playBossHit(isCrit);
    this.scene.cameras.main.shake(isCrit ? 190 : 130, isCrit ? 0.007 : 0.0045);

    // Phaser 4 fill tint hit flash
    this.sprite.setTint(isCrit ? 0xffe885 : 0xffffff).setTintMode(Phaser.TintModes.FILL);
    this.scene.time.delayedCall(120, () => {
      if (this.sprite.active && !this.defeated) {
        this.sprite.clearTint().setTintMode(Phaser.TintModes.MULTIPLY);
      }
    });

    this.callbacks.onSparkleBurst(this.sprite.x, this.centerY, isCrit ? 22 : 14);
    const label = isCrit ? `CRIT! -${amount}` : fromStomp ? `BOUNCE! -${amount}` : `-${amount}`;
    this.callbacks.onFloatingText(this.sprite.x, this.centerY - 64, label, isCrit ? '#ffe885' : '#a8ff9e');

    if (this.hp <= 0) {
      this.triggerDefeat();
    }
    return true;
  }

  private triggerDefeat(): void {
    this.defeated = true;
    this.active = false;
    this.phase = 'defeated';
    this.clearProjectiles();
    this.telegraphText.setVisible(false);
    this.vulnerableRing.setVisible(false);

    groveAudio.playBossDefeat();
    this.scene.cameras.main.shake(320, 0.009);

    const bx = this.sprite.x;
    const by = this.centerY;

    // Multi-wave golden purification bursts!
    this.callbacks.onSparkleBurst(bx, by, 34);
    this.scene.time.delayedCall(260, () => {
      if (this.scene.scene.isActive()) this.callbacks.onSparkleBurst(bx - 28, by - 18, 22);
    });
    this.scene.time.delayedCall(520, () => {
      if (this.scene.scene.isActive()) this.callbacks.onSparkleBurst(bx + 28, by + 10, 26);
    });

    const ring = this.scene.add
      .circle(bx, by, 18, 0xffe885, 0.35)
      .setStrokeStyle(6, 0xa8ff9e, 1)
      .setDepth(35);
    this.scene.tweens.add({
      targets: ring,
      radius: 420,
      alpha: 0,
      duration: 950,
      ease: 'Cubic.easeOut',
      onComplete: () => ring.destroy(),
    });

    this.sprite.setTint(0xffe885).setTintMode(Phaser.TintModes.FILL);
    this.scene.tweens.add({
      targets: [this.sprite, this.aura],
      alpha: 0,
      scaleX: this.baseScale * 1.35,
      scaleY: this.baseScale * 1.35,
      duration: 720,
      ease: 'Cubic.easeOut',
      onComplete: () => {
        if (this.sprite.active) this.sprite.destroy();
        if (this.aura.active) this.aura.destroy();
        if (this.vulnerableRing.active) this.vulnerableRing.destroy();
        if (this.telegraphText.active) this.telegraphText.destroy();
      },
    });

    this.callbacks.onBossDefeated(this.def, bx, by);
  }

  public clearProjectiles(): void {
    for (const p of this.projectiles) {
      if (p.sprite.active) p.sprite.destroy();
      if (p.glow.active) p.glow.destroy();
    }
    this.projectiles = [];
  }

  public destroy(): void {
    this.clearProjectiles();
    if (this.sprite.active) this.sprite.destroy();
    if (this.aura.active) this.aura.destroy();
    if (this.vulnerableRing.active) this.vulnerableRing.destroy();
    if (this.telegraphText.active) this.telegraphText.destroy();
  }
}
