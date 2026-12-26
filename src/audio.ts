import { createAudio, type AudioManager } from '@pillowfort/web-kit/audio';

export type SfxKey =
  | 'jump'
  | 'flap'
  | 'sparkle'
  | 'cleanse'
  | 'checkpoint'
  | 'hurt'
  | 'level_clear'
  | 'ui';

const TRACKS: Record<string, string> = {
  bgm_boss: 'assets/audio/bgm_boss.mp3',
  jump: 'assets/audio/sfx_jump.wav',
  flap: 'assets/audio/sfx_flap.wav',
  sparkle: 'assets/audio/sfx_sparkle.wav',
  cleanse: 'assets/audio/sfx_cleanse.wav',
  checkpoint: 'assets/audio/sfx_checkpoint.wav',
  hurt: 'assets/audio/sfx_hurt.wav',
  level_clear: 'assets/audio/sfx_level_clear.wav',
  ui: 'assets/audio/sfx_ui.wav',
};

const POLLEN_SCALE_HZ = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51];

// MIDI note number -> Hz helper
function midiHz(note: number): number {
  return 440 * Math.pow(2, (note - 69) / 12);
}

interface BiomeMusicProfile {
  biomeId: number;
  bpm: number;
  // 16-step melody (MIDI note or 0 for rest)
  melodyA: number[];
  melodyB: number[];
  // 8-step arpeggio / accompaniment
  arp: number[];
  // 4-chord progression (each chord = [bass, mid1, mid2] in MIDI)
  chords: [number, number, number][];
  leadType: 'marimba' | 'tongue_drum' | 'glass_harp' | 'woodwind' | 'frost_celesta' | 'heart_chime';
  padCutoff: number;
  padGain: number;
  leadGain: number;
  arpGain: number;
  bassGain: number;
}

// 6 Distinct, Cozy, Memorable Biome Musical Profiles
const BIOME_PROFILES: Record<number, BiomeMusicProfile> = {
  // 1. Sunlit Canopy — F Major / Lydian, warm marimba & pastoral sunlit breeze
  1: {
    biomeId: 1,
    bpm: 98,
    melodyA: [65, 0, 69, 72, 74, 0, 72, 69, 67, 0, 69, 72, 69, 0, 65, 0],
    melodyB: [72, 0, 74, 77, 76, 0, 74, 72, 69, 0, 72, 74, 72, 0, 0, 0],
    arp: [53, 57, 60, 65, 55, 57, 60, 64],
    chords: [
      [41, 53, 57], // Fmaj
      [43, 55, 59], // G (Lydian lift)
      [45, 57, 60], // Am
      [48, 55, 60], // C
    ],
    leadType: 'marimba',
    padCutoff: 780,
    padGain: 0.042,
    leadGain: 0.095,
    arpGain: 0.04,
    bassGain: 0.065,
  },
  // 2. Twilight Mushroom Hollow — D Dorian, echoing hollow tongue-drum & twilight spores
  2: {
    biomeId: 2,
    bpm: 84,
    melodyA: [62, 0, 65, 0, 69, 71, 69, 0, 67, 0, 65, 64, 62, 0, 0, 0],
    melodyB: [69, 0, 71, 74, 72, 0, 69, 0, 67, 69, 65, 0, 64, 0, 62, 0],
    arp: [50, 57, 62, 65, 52, 57, 62, 64],
    chords: [
      [38, 50, 53], // Dm
      [43, 55, 59], // G (Dorian color)
      [41, 53, 57], // F
      [45, 52, 57], // A5
    ],
    leadType: 'tongue_drum',
    padCutoff: 560,
    padGain: 0.052,
    leadGain: 0.088,
    arpGain: 0.036,
    bassGain: 0.072,
  },
  // 3. Crystal Brook Cavern — Eb Major Pentatonic, sparkling glass-harp & cascading droplets
  3: {
    biomeId: 3,
    bpm: 88,
    melodyA: [75, 79, 82, 0, 79, 77, 75, 0, 72, 75, 79, 0, 77, 0, 75, 0],
    melodyB: [82, 79, 77, 75, 79, 0, 77, 75, 72, 75, 77, 79, 75, 0, 0, 0],
    arp: [63, 67, 70, 75, 65, 67, 70, 72],
    chords: [
      [39, 51, 55], // Eb
      [44, 56, 60], // Ab
      [48, 55, 60], // Cm
      [46, 53, 58], // Bb
    ],
    leadType: 'glass_harp',
    padCutoff: 950,
    padGain: 0.04,
    leadGain: 0.078,
    arpGain: 0.044,
    bassGain: 0.058,
  },
  // 4. Autumn Emberwood — A Natural Minor, warm mellow woodwind & plucked autumn lute
  4: {
    biomeId: 4,
    bpm: 80,
    melodyA: [69, 0, 72, 76, 74, 0, 72, 71, 69, 0, 67, 64, 67, 0, 69, 0],
    melodyB: [76, 0, 74, 72, 71, 0, 69, 67, 69, 71, 72, 0, 69, 0, 0, 0],
    arp: [57, 60, 64, 67, 55, 59, 62, 64],
    chords: [
      [45, 52, 57], // Am
      [41, 53, 57], // F
      [48, 55, 60], // C
      [43, 55, 59], // G
    ],
    leadType: 'woodwind',
    padCutoff: 640,
    padGain: 0.048,
    leadGain: 0.082,
    arpGain: 0.042,
    bassGain: 0.068,
  },
  // 5. Starlight Frostglade — B Lydian, twinkling icy celesta & aurora harmonics
  5: {
    biomeId: 5,
    bpm: 74,
    melodyA: [71, 0, 75, 78, 82, 0, 80, 78, 75, 0, 78, 80, 78, 0, 0, 0],
    melodyB: [83, 0, 82, 78, 80, 0, 75, 78, 73, 0, 75, 78, 71, 0, 0, 0],
    arp: [59, 66, 71, 75, 61, 66, 70, 73],
    chords: [
      [47, 54, 59], // B
      [44, 56, 59], // G#m
      [40, 52, 56], // E
      [42, 54, 58], // F#
    ],
    leadType: 'frost_celesta',
    padCutoff: 1120,
    padGain: 0.038,
    leadGain: 0.072,
    arpGain: 0.036,
    bassGain: 0.052,
  },
  // 6. Ancient Heartwood Sanctuary — C Lydian, deep mystical resonance & noble golden chimes
  6: {
    biomeId: 6,
    bpm: 70,
    melodyA: [60, 0, 67, 0, 66, 67, 69, 0, 71, 0, 67, 64, 62, 0, 60, 0],
    melodyB: [72, 0, 71, 69, 67, 0, 66, 67, 69, 0, 67, 64, 60, 0, 0, 0],
    arp: [48, 55, 60, 64, 50, 54, 57, 62],
    chords: [
      [36, 48, 55], // C5 deep
      [38, 50, 54], // D/C Lydian
      [45, 52, 57], // Am
      [43, 55, 59], // G
    ],
    leadType: 'heart_chime',
    padCutoff: 620,
    padGain: 0.058,
    leadGain: 0.088,
    arpGain: 0.04,
    bassGain: 0.085,
  },
};

class GroveAudio {
  private manager: AudioManager;
  private loaded = false;
  private loadingPromise: Promise<void> | null = null;
  private desiredMode: 'none' | 'biome' | 'boss' = 'none';
  private activeBiomeMusicId: number | null = null;
  private bossBgmPlaying = false;

  // Procedural Biome Music Sequencer (routed through manager.bgmGain)
  private musicTimer: number | null = null;
  private musicStep = 0;

  // Rich Biome Ambient Soundscape Scheduler (routed through manager.bgmGain)
  private ambientBiomeId: number | null = null;
  private ambientTimer: number | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  constructor() {
    this.manager = createAudio({
      bgmVolume: 0.42,
      sfxVolume: 0.72,
      muteStorageKey: 'glimmerwing_grove_muted',
      defaultSfxMinGapMs: 45,
    });
  }

  public unlockAndLoad(): void {
    this.manager.unlock();
    if (!this.loadingPromise) {
      this.loadingPromise = this.manager
        .load(TRACKS)
        .then(() => {
          this.loaded = true;
          if (this.desiredMode === 'boss') {
            this.startBossBgmInternal();
          }
        })
        .catch(() => {
          // Silently tolerate audio decode errors in headless environments
        });
    }
    // If biome procedural music was requested before user gesture unlocked AudioContext, ensure loop is alive
    if (this.desiredMode === 'biome' && this.activeBiomeMusicId !== null && this.musicTimer === null) {
      this.startBiomeSequencer(this.activeBiomeMusicId);
    }
  }

  private startBossBgmInternal(): void {
    if (!this.loaded || this.bossBgmPlaying) return;
    this.bossBgmPlaying = true;
    this.manager.playBgm('bgm_boss', { loop: true, volume: 0.42, fadeMs: 400 });
  }

  private stopBossBgmInternal(): void {
    if (!this.bossBgmPlaying) return;
    this.bossBgmPlaying = false;
    this.manager.stopBgm(350);
  }

  public startBgm(biomeOrKey: number | string = 1): void {
    if (biomeOrKey === 'bgm_boss') {
      this.playBossBgm();
      return;
    }
    const biomeId = typeof biomeOrKey === 'number' ? biomeOrKey : 1;
    this.playBiomeBgm(biomeId);
  }

  public playBiomeBgm(biomeId: number): void {
    const clamped = Math.max(1, Math.min(6, Math.floor(biomeId)));
    this.desiredMode = 'biome';
    this.unlockAndLoad();
    this.stopBossBgmInternal();

    if (this.activeBiomeMusicId === clamped && this.musicTimer !== null) return;
    this.stopBiomeSequencer();
    this.activeBiomeMusicId = clamped;
    this.musicStep = 0;
    this.startBiomeSequencer(clamped);
  }

  public playBossBgm(): void {
    this.desiredMode = 'boss';
    this.unlockAndLoad();
    this.stopBiomeSequencer();
    if (this.loaded) {
      this.startBossBgmInternal();
    }
  }

  public getActiveMusicBiome(): number | null {
    return this.desiredMode === 'biome' ? this.activeBiomeMusicId : null;
  }

  private startBiomeSequencer(biomeId: number): void {
    const profile = BIOME_PROFILES[biomeId] ?? BIOME_PROFILES[1];
    // Eighth-note step interval in ms
    const stepMs = Math.round((60 / profile.bpm / 2) * 1000);

    const tick = () => {
      if (this.desiredMode !== 'biome' || this.activeBiomeMusicId !== biomeId) return;
      this.playMusicStep(profile, this.musicStep);
      this.musicStep = (this.musicStep + 1) % 32;
      this.musicTimer = window.setTimeout(tick, stepMs);
    };

    // Slight initial delay so transitions feel smooth and unhurried
    this.musicTimer = window.setTimeout(tick, 180);
  }

  private stopBiomeSequencer(): void {
    if (this.musicTimer !== null) {
      window.clearTimeout(this.musicTimer);
      this.musicTimer = null;
    }
    this.activeBiomeMusicId = null;
  }

  private playMusicStep(profile: BiomeMusicProfile, step: number): void {
    const ctx = this.manager.context;
    const dest = this.manager.bgmGain;
    if (!ctx || !dest || ctx.state !== 'running' || this.manager.isMuted()) return;

    const now = ctx.currentTime;
    const beatSec = 60 / profile.bpm;
    const stepSec = beatSec / 2;

    // 1. Warm harmonic pad + cozy bass on every 8th step (new bar / chord)
    if (step % 8 === 0) {
      const chordIdx = Math.floor(step / 8) % profile.chords.length;
      const chord = profile.chords[chordIdx];
      this.playWarmPadChord(ctx, dest, chord, stepSec * 7.8, profile.padCutoff, profile.padGain);
      this.playCozyBass(ctx, dest, chord[0], stepSec * 3.8, profile.bassGain);
    } else if (step % 8 === 4) {
      // Gentle bass pulse on beat 3
      const chordIdx = Math.floor(step / 8) % profile.chords.length;
      const chord = profile.chords[chordIdx];
      this.playCozyBass(ctx, dest, chord[0] + 7, stepSec * 3.2, profile.bassGain * 0.72);
    }

    // 2. Gentle arpeggio pluck on every 2nd step (quarter-note sway)
    if (step % 2 === 0) {
      const arpNote = profile.arp[Math.floor(step / 2) % profile.arp.length];
      if (arpNote > 0) {
        this.playArpNote(ctx, dest, midiHz(arpNote), stepSec * 1.9, profile.arpGain, profile.biomeId);
      }
    }

    // 3. Distinctive biome melody (16 steps A, 16 steps B)
    const melodyArr = step < 16 ? profile.melodyA : profile.melodyB;
    const melNote = melodyArr[step % 16];
    if (melNote > 0) {
      this.playLeadNote(ctx, dest, midiHz(melNote), stepSec * 1.85, profile.leadGain, profile.leadType);
    }
  }

  private playWarmPadChord(
    ctx: AudioContext,
    dest: AudioNode,
    chord: [number, number, number],
    dur: number,
    cutoff: number,
    peakGain: number
  ): void {
    const now = ctx.currentTime;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(cutoff, now);
    filter.Q.setValueAtTime(0.8, now);

    const bus = ctx.createGain();
    bus.gain.setValueAtTime(0.0001, now);
    bus.gain.linearRampToValueAtTime(peakGain, now + Math.min(0.65, dur * 0.25));
    bus.gain.setValueAtTime(peakGain * 0.85, now + dur * 0.7);
    bus.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    filter.connect(bus);
    bus.connect(dest);

    chord.slice(1).forEach((note, idx) => {
      const osc = ctx.createOscillator();
      osc.type = idx === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(midiHz(note), now);
      osc.detune.setValueAtTime(idx === 0 ? -4 : 4, now);
      osc.connect(filter);
      osc.start(now);
      osc.stop(now + dur + 0.05);
    });
  }

  private playCozyBass(
    ctx: AudioContext,
    dest: AudioNode,
    midiNote: number,
    dur: number,
    peakGain: number
  ): void {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(midiHz(midiNote), now);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(340, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(peakGain, now + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(dest);
    osc.start(now);
    osc.stop(now + dur + 0.04);
  }

  private playArpNote(
    ctx: AudioContext,
    dest: AudioNode,
    hz: number,
    dur: number,
    peakGain: number,
    biomeId: number
  ): void {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = biomeId === 3 || biomeId === 5 ? 'sine' : 'triangle';
    osc.frequency.setValueAtTime(hz, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(peakGain, now + 0.018);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    osc.connect(gain);
    gain.connect(dest);
    osc.start(now);
    osc.stop(now + dur + 0.04);
  }

  private playLeadNote(
    ctx: AudioContext,
    dest: AudioNode,
    hz: number,
    dur: number,
    peakGain: number,
    leadType: BiomeMusicProfile['leadType']
  ): void {
    const now = ctx.currentTime;

    if (leadType === 'marimba') {
      // Woody warm marimba pluck (fundamental + quick 4x wooden overtone)
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(hz, now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(peakGain, now + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + Math.min(dur, 0.42));
      osc.connect(gain);
      gain.connect(dest);
      osc.start(now);
      osc.stop(now + 0.46);

      const tap = ctx.createOscillator();
      const tapGain = ctx.createGain();
      tap.type = 'sine';
      tap.frequency.setValueAtTime(hz * 4, now);
      tapGain.gain.setValueAtTime(peakGain * 0.22, now);
      tapGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.045);
      tap.connect(tapGain);
      tapGain.connect(dest);
      tap.start(now);
      tap.stop(now + 0.06);
    } else if (leadType === 'tongue_drum') {
      // Hollow bioluminescent mushroom drum with soft echo tap
      [0, 0.26].forEach((delay, idx) => {
        const t = now + delay;
        const vol = idx === 0 ? peakGain : peakGain * 0.34;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(hz * (idx === 0 ? 0.992 : 1.0), t);
        osc.frequency.exponentialRampToValueAtTime(hz, t + 0.04);
        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.linearRampToValueAtTime(vol, t + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.52);
        osc.connect(gain);
        gain.connect(dest);
        osc.start(t);
        osc.stop(t + 0.56);
      });
    } else if (leadType === 'glass_harp') {
      // Crystalline shimmering glass-harp (pure sine + delicate 2x & 3x overtones)
      const partials = [
        { mul: 1, g: peakGain, d: 0.72 },
        { mul: 2, g: peakGain * 0.35, d: 0.42 },
        { mul: 3, g: peakGain * 0.14, d: 0.24 },
      ];
      partials.forEach((p) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(hz * p.mul, now);
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(p.g, now + 0.016);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + p.d);
        osc.connect(gain);
        gain.connect(dest);
        osc.start(now);
        osc.stop(now + p.d + 0.04);
      });
    } else if (leadType === 'woodwind') {
      // Mellow breathy autumn ocarina / woodwind with gentle vibrato
      const osc = ctx.createOscillator();
      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(hz, now);
      lfo.type = 'sine';
      lfo.frequency.setValueAtTime(4.8, now);
      lfoGain.gain.setValueAtTime(3.2, now);
      lfo.connect(lfoGain);
      lfoGain.connect(osc.frequency);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1150, now);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(peakGain, now + 0.08);
      gain.gain.setValueAtTime(peakGain * 0.8, now + dur * 0.65);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(dest);
      osc.start(now);
      lfo.start(now);
      osc.stop(now + dur + 0.05);
      lfo.stop(now + dur + 0.05);
    } else if (leadType === 'frost_celesta') {
      // Crisp icy bell harmonics (sine + 2.756x metallic bell overtone)
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(hz, now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(peakGain, now + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.95);
      osc.connect(gain);
      gain.connect(dest);
      osc.start(now);
      osc.stop(now + 1.0);

      const bell = ctx.createOscillator();
      const bellGain = ctx.createGain();
      bell.type = 'sine';
      bell.frequency.setValueAtTime(hz * 2.756, now);
      bellGain.gain.setValueAtTime(0.0001, now);
      bellGain.gain.linearRampToValueAtTime(peakGain * 0.24, now + 0.008);
      bellGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.32);
      bell.connect(bellGain);
      bellGain.connect(dest);
      bell.start(now);
      bell.stop(now + 0.36);
    } else {
      // Ancient Heartwood: resonant golden sanctuary chime-horn
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();

      osc1.type = 'triangle';
      osc2.type = 'sine';
      osc1.frequency.setValueAtTime(hz, now);
      osc2.frequency.setValueAtTime(hz * 2, now);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1400, now);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(peakGain, now + 0.05);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + Math.max(0.9, dur));

      osc1.connect(filter);
      osc2.connect(filter);
      filter.connect(gain);
      gain.connect(dest);

      osc1.start(now);
      osc2.start(now);
      osc1.stop(now + Math.max(0.95, dur + 0.05));
      osc2.stop(now + Math.max(0.95, dur + 0.05));
    }
  }

  public playSfx(key: SfxKey, opts?: { volume?: number; rate?: number; jitter?: number }): void {
    this.unlockAndLoad();
    if (!this.loaded) return;
    this.manager.playSfx(key, {
      volume: opts?.volume ?? 0.75,
      rate: opts?.rate ?? 1,
      jitter: opts?.jitter ?? 0.04,
    });
  }

  // -------------------------------------------------------------------------
  // Procedural Musical, Secret & Boss SFX (connected to manager.sfxGain)
  // -------------------------------------------------------------------------
  public playPollenChime(comboIndex = 0): void {
    this.unlockAndLoad();
    const ctx = this.manager.context;
    const dest = this.manager.sfxGain;
    if (!ctx || !dest || ctx.state !== 'running') return;

    const now = ctx.currentTime;
    const baseHz = POLLEN_SCALE_HZ[comboIndex % POLLEN_SCALE_HZ.length];

    const freqs = [baseHz, baseHz * 1.5, baseHz * 2];
    const gains = [0.22, 0.1, 0.06];
    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = idx === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(f, now + idx * 0.025);
      gain.gain.setValueAtTime(0.0001, now + idx * 0.025);
      gain.gain.linearRampToValueAtTime(gains[idx], now + idx * 0.025 + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.34 + idx * 0.06);
      osc.connect(gain);
      gain.connect(dest);
      osc.start(now + idx * 0.025);
      osc.stop(now + 0.45);
    });
  }

  public playSecretFound(): void {
    this.unlockAndLoad();
    const ctx = this.manager.context;
    const dest = this.manager.sfxGain;
    if (!ctx || !dest || ctx.state !== 'running') return;

    const now = ctx.currentTime;
    // Magical ascending fairy harp + celesta fanfare (C5 E5 G5 B5 D6 G6)
    const notes = [523.25, 659.25, 783.99, 987.77, 1174.66, 1567.98];
    notes.forEach((hz, idx) => {
      const t = now + idx * 0.065;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = idx % 2 === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(hz, t);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(0.2, t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.55);
      osc.connect(gain);
      gain.connect(dest);
      osc.start(t);
      osc.stop(t + 0.6);
    });
  }

  public playTreasurePickup(isRelic = false): void {
    this.unlockAndLoad();
    const ctx = this.manager.context;
    const dest = this.manager.sfxGain;
    if (!ctx || !dest || ctx.state !== 'running') return;

    const now = ctx.currentTime;
    const notes = isRelic
      ? [659.25, 880.0, 1046.5, 1318.51, 1760.0]
      : [587.33, 739.99, 880.0, 1174.66];
    notes.forEach((hz, idx) => {
      const t = now + idx * 0.055;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(hz, t);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(0.22, t + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.48);
      osc.connect(gain);
      gain.connect(dest);
      osc.start(t);
      osc.stop(t + 0.52);
    });
  }

  public playWallShatter(): void {
    this.unlockAndLoad();
    const ctx = this.manager.context;
    const dest = this.manager.sfxGain;
    if (!ctx || !dest || ctx.state !== 'running') return;

    const now = ctx.currentTime;
    // Soft stone crumble noise + magical rune release chime
    this.playFilteredNoise(ctx, dest, 380, 1.4, 0.28, 0.22);
    this.playFilteredNoise(ctx, dest, 1200, 2.5, 0.18, 0.12);

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(86, now + 0.18);
    gain.gain.setValueAtTime(0.24, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);
    osc.connect(gain);
    gain.connect(dest);
    osc.start(now);
    osc.stop(now + 0.24);
  }

  public playSwitchActivate(): void {
    this.unlockAndLoad();
    const ctx = this.manager.context;
    const dest = this.manager.sfxGain;
    if (!ctx || !dest || ctx.state !== 'running') return;

    const now = ctx.currentTime;
    [440, 659.25, 880, 1108.73].forEach((hz, i) => {
      const t = now + i * 0.05;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(hz, t);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(0.18, t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.45);
      osc.connect(gain);
      gain.connect(dest);
      osc.start(t);
      osc.stop(t + 0.48);
    });
  }

  public playBossTelegraph(): void {
    this.unlockAndLoad();
    const ctx = this.manager.context;
    const dest = this.manager.sfxGain;
    if (!ctx || !dest || ctx.state !== 'running') return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(190, now);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.32);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(900, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.14, now + 0.06);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.36);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(dest);
    osc.start(now);
    osc.stop(now + 0.38);
  }

  public playBossHit(isCrit = false): void {
    this.unlockAndLoad();
    const ctx = this.manager.context;
    const dest = this.manager.sfxGain;
    if (!ctx || !dest || ctx.state !== 'running') return;

    const now = ctx.currentTime;
    const thud = ctx.createOscillator();
    const thudGain = ctx.createGain();
    thud.type = 'triangle';
    thud.frequency.setValueAtTime(isCrit ? 190 : 150, now);
    thud.frequency.exponentialRampToValueAtTime(48, now + 0.16);
    thudGain.gain.setValueAtTime(0.32, now);
    thudGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
    thud.connect(thudGain);
    thudGain.connect(dest);
    thud.start(now);
    thud.stop(now + 0.2);

    const chime = ctx.createOscillator();
    const chimeGain = ctx.createGain();
    chime.type = 'sine';
    chime.frequency.setValueAtTime(isCrit ? 987.77 : 783.99, now);
    chime.frequency.exponentialRampToValueAtTime(isCrit ? 1318.51 : 1046.5, now + 0.14);
    chimeGain.gain.setValueAtTime(0.18, now);
    chimeGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);
    chime.connect(chimeGain);
    chimeGain.connect(dest);
    chime.start(now);
    chime.stop(now + 0.24);
  }

  public playBossDefeat(): void {
    this.unlockAndLoad();
    const ctx = this.manager.context;
    const dest = this.manager.sfxGain;
    if (!ctx || !dest || ctx.state !== 'running') return;

    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98];
    notes.forEach((hz, i) => {
      const t = now + i * 0.085;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(hz, t);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(0.22, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.55);
      osc.connect(gain);
      gain.connect(dest);
      osc.start(t);
      osc.stop(t + 0.58);
    });
  }

  // -------------------------------------------------------------------------
  // Rich Biome-Specific Ambient Soundscapes (routed to manager.bgmGain)
  // -------------------------------------------------------------------------
  public startBiomeAmbient(biomeId: number): void {
    if (this.ambientBiomeId === biomeId && this.ambientTimer !== null) return;
    this.stopAmbient();
    this.ambientBiomeId = biomeId;

    const scheduleNext = () => {
      if (this.ambientBiomeId !== biomeId) return;
      this.playBiomeAmbientAccent(biomeId);
      const nextMs = 1900 + Math.random() * 2400;
      this.ambientTimer = window.setTimeout(scheduleNext, nextMs);
    };

    this.ambientTimer = window.setTimeout(scheduleNext, 1100);
  }

  public stopAmbient(): void {
    this.ambientBiomeId = null;
    if (this.ambientTimer !== null) {
      window.clearTimeout(this.ambientTimer);
      this.ambientTimer = null;
    }
  }

  private getNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.noiseBuffer && this.noiseBuffer.sampleRate === ctx.sampleRate) {
      return this.noiseBuffer;
    }
    const length = Math.floor(ctx.sampleRate * 1.6);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;
    return buffer;
  }

  private playFilteredNoise(
    ctx: AudioContext,
    dest: AudioNode,
    freq: number,
    q: number,
    duration: number,
    peakGain: number
  ): void {
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.getNoiseBuffer(ctx);
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(freq, now);
    filter.Q.setValueAtTime(q, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(peakGain, now + duration * 0.35);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(dest);
    src.start(now);
    src.stop(now + duration + 0.05);
  }

  private playBiomeAmbientAccent(biomeId: number): void {
    const ctx = this.manager.context;
    const dest = this.manager.bgmGain;
    if (!ctx || !dest || ctx.state !== 'running' || this.manager.isMuted()) return;

    const now = ctx.currentTime;

    if (biomeId === 1) {
      // Sunlit Canopy: melodic woodland birdsong phrases + soft sunlit breeze
      if (Math.random() < 0.6) {
        const base = 1580 + Math.random() * 480;
        const chirps = Math.random() < 0.5 ? 2 : 3;
        for (let i = 0; i < chirps; i++) {
          const t = now + i * 0.13;
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sine';
          const f0 = base * (i === 1 ? 1.18 : 1.0);
          osc.frequency.setValueAtTime(f0, t);
          osc.frequency.exponentialRampToValueAtTime(f0 * 1.26, t + 0.075);
          gain.gain.setValueAtTime(0.0001, t);
          gain.gain.linearRampToValueAtTime(0.055, t + 0.018);
          gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.11);
          osc.connect(gain);
          gain.connect(dest);
          osc.start(t);
          osc.stop(t + 0.13);
        }
      } else {
        this.playFilteredNoise(ctx, dest, 540 + Math.random() * 260, 1.7, 1.4, 0.048);
      }
    } else if (biomeId === 2) {
      // Twilight Mushroom Hollow: echoing bioluminescent spore chimes
      const f = [392.0, 440.0, 523.25, 587.33, 659.25][Math.floor(Math.random() * 5)];
      [0, 0.28, 0.56].forEach((delay, idx) => {
        const t = now + delay;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f * (idx === 0 ? 0.88 : 1.0), t);
        osc.frequency.exponentialRampToValueAtTime(f, t + 0.09);
        const peak = 0.068 * Math.pow(0.45, idx);
        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.linearRampToValueAtTime(peak, t + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.42);
        osc.connect(gain);
        gain.connect(dest);
        osc.start(t);
        osc.stop(t + 0.46);
      });
    } else if (biomeId === 3) {
      // Crystal Brook Cavern: echoing water droplets & crystalline quartz chimes
      if (Math.random() < 0.58) {
        const f = 820 + Math.random() * 340;
        [0, 0.24].forEach((delay, idx) => {
          const t = now + delay;
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(f, t);
          osc.frequency.exponentialRampToValueAtTime(f * 1.62, t + 0.065);
          gain.gain.setValueAtTime(0.0001, t);
          gain.gain.linearRampToValueAtTime(idx === 0 ? 0.068 : 0.025, t + 0.008);
          gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
          osc.connect(gain);
          gain.connect(dest);
          osc.start(t);
          osc.stop(t + 0.18);
        });
      } else {
        this.playFilteredNoise(ctx, dest, 1450 + Math.random() * 450, 2.8, 1.1, 0.032);
      }
    } else if (biomeId === 4) {
      // Autumn Emberwood: warm rustling leaves & distant woodwind sigh
      this.playFilteredNoise(ctx, dest, 640 + Math.random() * 380, 2.0, 1.25, 0.052);
      if (Math.random() < 0.55) {
        this.playFilteredNoise(ctx, dest, 2300 + Math.random() * 800, 5.2, 0.16, 0.034);
      }
    } else if (biomeId === 5) {
      // Starlight Frostglade: twinkling icy bell harmonics & crisp aurora breeze
      if (Math.random() < 0.65) {
        const notes = [1174.66, 1396.91, 1567.98, 1975.53, 2349.32];
        const f = notes[Math.floor(Math.random() * notes.length)];
        [1, 2.756].forEach((mul, idx) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(f * mul, now);
          gain.gain.setValueAtTime(0.0001, now);
          gain.gain.linearRampToValueAtTime(idx === 0 ? 0.052 : 0.015, now + 0.012);
          gain.gain.exponentialRampToValueAtTime(0.0001, now + (idx === 0 ? 0.85 : 0.35));
          osc.connect(gain);
          gain.connect(dest);
          osc.start(now);
          osc.stop(now + 0.9);
        });
      } else {
        this.playFilteredNoise(ctx, dest, 1320 + Math.random() * 420, 3.4, 1.4, 0.035);
      }
    } else {
      // Ancient Heartwood Sanctuary: deep mystical resonance & golden harmonic swell
      const roots = [261.63, 329.63, 392.0, 440.0];
      const f = roots[Math.floor(Math.random() * roots.length)];
      [1, 1.5].forEach((mul, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = idx === 0 ? 'triangle' : 'sine';
        osc.frequency.setValueAtTime(f * mul, now);
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(idx === 0 ? 0.055 : 0.03, now + 0.25);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.4);
        osc.connect(gain);
        gain.connect(dest);
        osc.start(now);
        osc.stop(now + 1.45);
      });
    }
  }

  public toggleMute(): boolean {
    this.unlockAndLoad();
    this.manager.toggleMute();
    return this.manager.isMuted();
  }

  public isMuted(): boolean {
    return this.manager.isMuted();
  }
}

export const groveAudio = new GroveAudio();
