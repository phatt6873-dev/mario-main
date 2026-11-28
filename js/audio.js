/**
 * Synthesized retro Web Audio API engine for chiptune music & SFX.
 * Respects browser autoplay rules and user settings.
 */

const NOTE_FREQ = {
  C3: 130.81, D3: 146.83, E3: 164.81, F3: 174.61, G3: 196.0, A3: 220.0, B3: 246.94,
  C4: 261.63, D4: 293.66, Eb4: 311.13, E4: 329.63, F4: 349.23, Fs4: 369.99, G4: 392.0, Ab4: 415.3, A4: 440.0, Bb4: 466.16, B4: 493.88,
  C5: 523.25, D5: 587.33, Eb5: 622.25, E5: 659.25, F5: 698.46, Fs5: 739.99, G5: 783.99, A5: 880.0, B5: 987.77, C6: 1046.5, E6: 1318.51,
};

const TRACKS = {
  menu: {
    tempoMs: 185,
    lead: ['E5', null, 'G5', 'A5', 'G5', null, 'E5', 'D5', 'C5', 'D5', 'E5', null, 'G5', null, 'D5', null],
    bass: ['C3', 'G3', 'C3', 'G3', 'F3', 'C3', 'G3', 'D3', 'C3', 'G3', 'A3', 'E3', 'G3', 'D3', 'G3', null],
  },
  overworld: {
    tempoMs: 155,
    lead: [
      'E5', 'E5', null, 'E5', null, 'C5', 'E5', null,
      'G5', null, null, null, 'G4', null, null, null,
      'C5', null, null, 'G4', null, null, 'E4', null,
      null, 'A4', null, 'B4', null, 'Bb4', 'A4', null,
    ],
    bass: [
      'C3', null, 'G3', null, 'C3', null, 'G3', null,
      'G3', null, 'D3', null, 'G3', null, 'B3', null,
      'C3', null, 'E3', null, 'G3', null, 'C3', null,
      'F3', null, 'G3', null, 'A3', null, 'G3', null,
    ],
  },
  cave: {
    tempoMs: 170,
    lead: [
      'C4', 'C5', 'A3', 'A4', 'Bb3', 'Bb4', null, null,
      'C4', 'C5', 'A3', 'A4', 'Bb3', 'Bb4', null, null,
      'F3', 'F4', 'D3', 'D4', 'Eb3', 'Eb4', null, null,
      'Eb4', 'D4', 'C4', null, 'G3', null, null, null,
    ],
    bass: [
      'C3', null, 'C3', null, 'Eb3', null, 'G3', null,
      'C3', null, 'C3', null, 'Bb3', null, 'G3', null,
      'F3', null, 'F3', null, 'Eb3', null, 'D3', null,
      'C3', null, 'G3', null, 'C3', null, null, null,
    ],
  },
  castle: {
    tempoMs: 140,
    lead: [
      'D4', 'F4', 'A4', 'D5', 'C5', 'A4', 'Bb4', 'G4',
      'D4', 'F4', 'A4', 'E5', 'D5', 'C5', 'A4', null,
      'G4', 'Bb4', 'D5', 'C5', 'A4', 'F4', 'G4', 'E4',
      'D4', 'E4', 'F4', 'G4', 'A4', null, 'A3', null,
    ],
    bass: [
      'D3', 'D3', 'A3', 'D3', 'Bb3', 'F3', 'G3', 'D3',
      'D3', 'D3', 'A3', 'D3', 'C3', 'G3', 'A3', null,
      'G3', 'G3', 'D3', 'G3', 'F3', 'C3', 'E3', 'A3',
      'D3', 'D3', 'A3', 'D3', 'D3', null, 'A3', null,
    ],
  },
};

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.musicGain = null;
    this.sfxGain = null;
    this.musicOn = true;
    this.sfxOn = true;
    this.musicVolume = 0.65;
    this.sfxVolume = 0.8;
    this.currentTrack = null;
    this._step = 0;
    this._timerId = null;
    this._paused = false;
  }

  unlock(fromGesture = true) {
    if (typeof window === 'undefined') return;
    if (!fromGesture && !this.ctx) return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
      this.musicGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();
      this.musicGain.connect(this.ctx.destination);
      this.sfxGain.connect(this.ctx.destination);
      this._syncGains();
    }
    if (fromGesture && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (this.currentTrack && !this._timerId && !this._paused && this.ctx.state === 'running') {
      this._startSequencer();
    }
  }

  applySettings(settings) {
    this.musicOn = Boolean(settings.musicOn);
    this.sfxOn = Boolean(settings.sfxOn);
    this.musicVolume = Number(settings.musicVolume ?? 0.65);
    this.sfxVolume = Number(settings.sfxVolume ?? 0.8);
    this._syncGains();
  }

  _syncGains() {
    if (!this.ctx || !this.musicGain || !this.sfxGain) return;
    const t = this.ctx.currentTime;
    this.musicGain.gain.setTargetAtTime(this.musicOn && !this._paused ? this.musicVolume * 0.22 : 0, t, 0.02);
    this.sfxGain.gain.setTargetAtTime(this.sfxOn ? this.sfxVolume * 0.35 : 0, t, 0.01);
  }

  playMusic(trackName) {
    if (this.currentTrack === trackName && this._timerId) return;
    this.currentTrack = trackName;
    this._step = 0;
    this._paused = false;
    this._syncGains();
    this._stopSequencer();
    if (this.ctx && this.ctx.state === 'running') {
      this._startSequencer();
    }
  }

  pauseMusic(paused) {
    this._paused = paused;
    this._syncGains();
  }

  stopMusic() {
    this.currentTrack = null;
    this._stopSequencer();
  }

  _stopSequencer() {
    if (this._timerId) {
      clearInterval(this._timerId);
      this._timerId = null;
    }
  }

  _startSequencer() {
    this._stopSequencer();
    const track = TRACKS[this.currentTrack];
    if (!track) return;
    this._timerId = setInterval(() => {
      if (!this.ctx || this.ctx.state !== 'running' || !this.musicOn || this._paused) return;
      const idx = this._step % track.lead.length;
      const leadNote = track.lead[idx];
      const bassNote = track.bass[idx];
      if (leadNote && NOTE_FREQ[leadNote]) {
        this._tone(NOTE_FREQ[leadNote], 0.11, 'square', this.musicGain, 0.55);
      }
      if (bassNote && NOTE_FREQ[bassNote]) {
        this._tone(NOTE_FREQ[bassNote], 0.12, 'triangle', this.musicGain, 0.75);
      }
      this._step++;
    }, track.tempoMs);
  }

  _tone(freq, duration, type, dest, gainMul = 1, slideTo = null) {
    if (!this.ctx || !dest) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, slideTo), now + duration);
    }
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.28 * gainMul, now + 0.01);
    g.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(g);
    g.connect(dest);
    osc.start(now);
    osc.stop(now + duration + 0.015);
  }

  playSfx(name) {
    if (!this.sfxOn || !this.ctx || this.ctx.state !== 'running') return;
    const jitter = 0.94 + Math.random() * 0.12;
    switch (name) {
      case 'jump':
        this._tone(240 * jitter, 0.15, 'square', this.sfxGain, 0.85, 580 * jitter);
        break;
      case 'coin':
        this._tone(987.77, 0.06, 'square', this.sfxGain, 0.8);
        setTimeout(() => this._tone(1318.51, 0.18, 'square', this.sfxGain, 0.8), 55);
        break;
      case 'bump':
        this._tone(150, 0.09, 'triangle', this.sfxGain, 1.0, 85);
        break;
      case 'break':
        this._tone(180, 0.08, 'sawtooth', this.sfxGain, 0.9, 65);
        setTimeout(() => this._tone(120, 0.09, 'square', this.sfxGain, 0.8, 45), 40);
        break;
      case 'powerup_spawn':
        this._tone(330, 0.12, 'triangle', this.sfxGain, 0.8, 660);
        break;
      case 'powerup':
        [440, 554, 659, 880, 1108].forEach((f, i) => {
          setTimeout(() => this._tone(f, 0.08, 'square', this.sfxGain, 0.75), i * 48);
        });
        break;
      case 'fireball':
        this._tone(680 * jitter, 0.1, 'sawtooth', this.sfxGain, 0.75, 220);
        break;
      case 'stomp':
        this._tone(360 * jitter, 0.09, 'square', this.sfxGain, 0.9, 130);
        break;
      case 'kick':
        this._tone(260, 0.1, 'sawtooth', this.sfxGain, 0.85, 520);
        break;
      case 'hurt':
        this._tone(280, 0.16, 'sawtooth', this.sfxGain, 0.95, 95);
        setTimeout(() => this._tone(180, 0.2, 'square', this.sfxGain, 0.85, 70), 90);
        break;
      case 'boss_hit':
        this._tone(200, 0.14, 'sawtooth', this.sfxGain, 1.0, 90);
        break;
      case 'win':
        [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5].forEach((f, i) => {
          setTimeout(() => this._tone(f, i === 5 ? 0.36 : 0.11, 'square', this.sfxGain, 0.9), i * 110);
        });
        break;
      case 'gameover':
        [392, 349.23, 329.63, 261.63].forEach((f, i) => {
          setTimeout(() => this._tone(f, i === 3 ? 0.45 : 0.16, 'sawtooth', this.sfxGain, 0.85), i * 170);
        });
        break;
      case 'click':
        this._tone(620, 0.04, 'square', this.sfxGain, 0.55);
        break;
      default:
        break;
    }
  }
}
