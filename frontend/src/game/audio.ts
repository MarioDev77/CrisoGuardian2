import { getSettings, subscribeSettings } from '../app/settings';

/** Efeitos curtos via Web Audio e trilha instrumental em arquivo. */
export type Sfx = 'jump' | 'shoot' | 'coin' | 'waste' | 'hurt' | 'hit' | 'enemyDie' | 'special' | 'bin' | 'power' | 'win' | 'lose' | 'bossHit' | 'bossRoar' | 'slam' | 'land' | 'click' | 'achievement';
export type Track = 'menu' | 'boss' | number;

type Ctx = AudioContext;
class AudioManager {
  private ctx: Ctx | null = null;
  private master!: GainNode; private musicBus!: GainNode; private sfxBus!: GainNode; private noiseBuf: AudioBuffer | null = null;
  private track: Track | null = null;
  private music: HTMLAudioElement | null = null; private unlocked = false;
  private musicSrc = '';
  private ducked = false; private lastSfx: Partial<Record<Sfx, number>> = {};

  constructor() {
    if (typeof Audio !== 'undefined') { this.music = new Audio(); this.music.loop = true; this.music.preload = 'auto'; }
    subscribeSettings(() => this.applyVolumes());
  }

  private get supported(): boolean { return typeof window !== 'undefined' && (typeof AudioContext !== 'undefined' || 'webkitAudioContext' in window); }

  /** Navegadores só liberam áudio depois de um toque/tecla do jogador: chamar em qualquer gesto. */
  unlock(): void {
    this.unlocked = true;
    if (!this.supported) { this.syncMusic(); return; }
    if (!this.ctx) {
      try {
        const AC = (window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext);
        this.ctx = new AC();
        this.master = this.ctx.createGain(); this.musicBus = this.ctx.createGain(); this.sfxBus = this.ctx.createGain();
        const comp = this.ctx.createDynamicsCompressor(); this.musicBus.connect(this.master); this.sfxBus.connect(this.master); this.master.connect(comp); comp.connect(this.ctx.destination);
        this.applyVolumes();
      } catch { this.ctx = null; return; }
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
    this.syncMusic();
  }

  private applyVolumes(): void {
    const s = getSettings();
    if (this.music) { const m = s.muted ? 0 : s.master; this.music.volume = Math.max(0, Math.min(1, m * m * s.music * s.music * 0.55 * (this.ducked ? 0.3 : 1))); }
    if (!this.ctx) return; const t = this.ctx.currentTime;
    const m = s.muted ? 0 : s.master; const duck = this.ducked ? 0.3 : 1;
    this.master.gain.setTargetAtTime(m * m, t, 0.03);          // curva quadrática: o controle soa mais natural
    this.musicBus.gain.setTargetAtTime(s.music * s.music * 0.5 * duck, t, 0.05);
    this.sfxBus.gain.setTargetAtTime(s.sfx * s.sfx, t, 0.03);
  }

  /** Abaixa a música (menu de pausa, fim de fase). */
  duck(on: boolean): void { this.ducked = on; this.applyVolumes(); }

  // ------------------------------------------------------------ efeitos
  private noise(): AudioBuffer {
    if (this.noiseBuf) return this.noiseBuf; const c = this.ctx!; const b = c.createBuffer(1, c.sampleRate, c.sampleRate); const d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return (this.noiseBuf = b);
  }
  private tone(type: OscillatorType, f0: number, f1: number, dur: number, vol: number, at = 0, bus: GainNode = this.sfxBus): void {
    const c = this.ctx!; const t = c.currentTime + at; const o = c.createOscillator(); const g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(bus); o.start(t); o.stop(t + dur + 0.02);
  }
  private hiss(dur: number, vol: number, f: number, at = 0, q = 1): void {
    const c = this.ctx!; const t = c.currentTime + at; const s = c.createBufferSource(); s.buffer = this.noise(); const flt = c.createBiquadFilter(); const g = c.createGain();
    flt.type = 'bandpass'; flt.frequency.value = f; flt.Q.value = q; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(flt); flt.connect(g); g.connect(this.sfxBus); s.start(t); s.stop(t + dur + 0.02);
  }

  sfx(name: Sfx): void {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const s = getSettings(); if (s.muted || s.master <= 0 || s.sfx <= 0) return;
    // evita empilhar o mesmo som em rajada (ex.: tiro automático, várias moedas no mesmo quadro)
    const now = this.ctx.currentTime; const gap = name === 'shoot' ? 0.08 : name === 'coin' ? 0.04 : 0.02;
    if (now - (this.lastSfx[name] ?? -1) < gap) return; this.lastSfx[name] = now;
    switch (name) {
      case 'jump': this.tone('square', 260, 560, 0.16, 0.16); break;
      case 'land': this.hiss(0.07, 0.25, 300, 0, 0.8); break;
      case 'shoot': this.tone('sawtooth', 900, 260, 0.11, 0.13); this.hiss(0.06, 0.12, 2500); break;
      case 'coin': this.tone('square', 988, 988, 0.06, 0.11); this.tone('square', 1319, 1319, 0.14, 0.11, 0.06); break;
      case 'waste': this.tone('triangle', 523, 523, 0.07, 0.2); this.tone('triangle', 659, 659, 0.07, 0.2, 0.06); this.tone('triangle', 784, 784, 0.16, 0.2, 0.12); break;
      case 'hurt': this.tone('sawtooth', 320, 90, 0.32, 0.22); this.hiss(0.18, 0.2, 700); break;
      case 'hit': this.tone('square', 220, 120, 0.08, 0.14); this.hiss(0.05, 0.15, 1800); break;
      case 'enemyDie': this.tone('square', 480, 90, 0.26, 0.17); this.hiss(0.14, 0.14, 1200); break;
      case 'special': this.tone('sawtooth', 120, 880, 0.5, 0.16); this.tone('triangle', 240, 1760, 0.5, 0.12); this.hiss(0.45, 0.2, 900, 0.05, 0.5); break;
      case 'bin': [523, 659, 784, 1047].forEach((f, i) => this.tone('triangle', f, f, 0.14, 0.2, i * 0.07)); break;
      case 'power': [392, 523, 659, 784, 1047].forEach((f, i) => this.tone('square', f, f, 0.1, 0.12, i * 0.05)); break;
      case 'win': [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => this.tone('triangle', f, f, i === 6 ? 0.55 : 0.14, 0.22, i * 0.11)); break;
      case 'lose': [392, 349, 311, 262].forEach((f, i) => this.tone('sawtooth', f, f * 0.97, 0.32, 0.16, i * 0.2)); break;
      case 'bossHit': this.tone('sawtooth', 160, 70, 0.14, 0.2); this.hiss(0.08, 0.22, 600); break;
      case 'bossRoar': this.tone('sawtooth', 90, 45, 0.9, 0.28); this.tone('square', 130, 60, 0.8, 0.12); this.hiss(0.7, 0.2, 300, 0, 0.6); break;
      case 'slam': this.tone('sine', 110, 38, 0.4, 0.4); this.hiss(0.3, 0.3, 200, 0, 0.5); break;
      case 'click': this.tone('square', 700, 700, 0.04, 0.09); break;
      case 'achievement': [659, 784, 988, 1319].forEach((f, i) => this.tone('triangle', f, f, i === 3 ? 0.5 : 0.12, 0.22, i * 0.1)); this.tone('sine', 1976, 1976, 0.6, 0.08, 0.4); break;
    }
  }

  // ------------------------------------------------------------ música
  /** Reproduz uma trilha instrumental real em loop, com volume e pausa respeitando as configurações. */
  setTrack(t: Track | null): void {
    const src = t === null ? '' : t === 'menu' ? '/assets/audio/crisoman-adventure.mp3'
      : t === 'boss' ? '/assets/audio/crisoman-boss-adventure.mp3'
        : (Number.isFinite(t) && Number(t) % 2 === 0 ? '/assets/audio/crisoman-adventure.mp3' : '/assets/audio/crisoman-exploration.mp3');
    const changed = this.musicSrc !== src;
    this.track = t;
    if (changed && this.music) {
      this.musicSrc = src;
      // jsdom provides Audio but has no media playback implementation.
      if (this.music.canPlayType('audio/mpeg')) { this.music.pause(); this.music.currentTime = 0; this.music.src = src; this.music.load(); }
    }
    this.syncMusic();
  }

  private syncMusic(): void {
    if (!this.music) return;
    if (this.track === null) { this.stopMusic(); return; }
    this.applyVolumes();
    if (this.unlocked && this.music.paused) {
      try { const started = this.music.play(); if (started && typeof started.catch === 'function') void started.catch(() => undefined); } catch { /* desbloqueio de áudio recusado pelo navegador */ }
    }
  }

  private stopMusic(): void {
    if (this.music && !this.music.paused) this.music.pause();
  }
}

export const audio = new AudioManager();
