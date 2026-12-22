/**
 * Browser-native audio manager:
 * - Optional local MP3/WAV/M4A track (stays 100% client-side)
 * - Optional subtle synthesized aviation cues via Web Audio API
 * - Seamless muxing into MediaRecorder export stream
 */
export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.audioEl = null;
    this.trackUrl = null;
    this.trackName = '';
    this.mediaSource = null;
    this.exportDest = null;
    this.gainNode = null;
    this.sfxEnabled = true;
    this.volume = 0.65;
  }

  ensureContext() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
      this.gainNode = this.ctx.createGain();
      this.gainNode.gain.value = this.volume;
      this.gainNode.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  loadFile(file) {
    this.clearTrack();
    this.trackUrl = URL.createObjectURL(file);
    this.trackName = file.name;
    this.audioEl = new Audio(this.trackUrl);
    this.audioEl.loop = true;
    this.audioEl.crossOrigin = 'anonymous';
    this.audioEl.volume = this.volume;
    this.mediaSource = null;
    return this.trackName;
  }

  clearTrack() {
    if (this.audioEl) {
      this.audioEl.pause();
      this.audioEl.src = '';
      this.audioEl = null;
    }
    if (this.trackUrl) {
      URL.revokeObjectURL(this.trackUrl);
      this.trackUrl = null;
    }
    this.trackName = '';
    this.mediaSource = null;
  }

  setVolume(val) {
    this.volume = Math.max(0, Math.min(1, val));
    if (this.audioEl) this.audioEl.volume = this.volume;
    if (this.gainNode) this.gainNode.gain.value = this.volume;
  }

  syncStart(currentTime = 0) {
    if (!this.audioEl) return;
    try {
      const dur = Number.isFinite(this.audioEl.duration) && this.audioEl.duration > 0
        ? this.audioEl.duration
        : Infinity;
      this.audioEl.currentTime = dur === Infinity ? 0 : currentTime % dur;
      this.audioEl.play().catch(() => {});
    } catch {
      // Autoplay policies may block until user gesture
    }
  }

  syncPause() {
    if (!this.audioEl) return;
    this.audioEl.pause();
  }

  /**
   * Prepare an audio MediaStreamTrack for muxing into video export.
   */
  connectForExport() {
    if (!this.audioEl && !this.sfxEnabled) return null;
    const ctx = this.ensureContext();
    if (!ctx) return null;
    this.exportDest = ctx.createMediaStreamDestination();
    if (this.audioEl) {
      if (!this.mediaSource) {
        this.mediaSource = ctx.createMediaElementSource(this.audioEl);
        this.mediaSource.connect(this.gainNode);
      }
      this.gainNode.connect(this.exportDest);
    }
    return this.exportDest.stream.getAudioTracks()[0] || null;
  }

  disconnectExport() {
    if (this.exportDest && this.gainNode) {
      try {
        this.gainNode.disconnect(this.exportDest);
      } catch {
        // Already disconnected
      }
    }
    this.exportDest = null;
  }

  /**
   * Subtle crisp takeoff whoosh / tick cue (no external files required).
   */
  playLegCue(type = 'takeoff') {
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type === 'finale' ? 'triangle' : 'sine';

    if (type === 'takeoff') {
      osc.frequency.setValueAtTime(280, now);
      osc.frequency.exponentialRampToValueAtTime(520, now + 0.14);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.045, now + 0.03);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      osc.connect(g);
      g.connect(ctx.destination);
      if (this.exportDest) g.connect(this.exportDest);
      osc.start(now);
      osc.stop(now + 0.24);
    } else if (type === 'finale') {
      const notes = [523.25, 659.25, 783.99];
      notes.forEach((freq, i) => {
        const o = ctx.createOscillator();
        const ng = ctx.createGain();
        o.type = 'sine';
        o.frequency.setValueAtTime(freq, now + i * 0.06);
        ng.gain.setValueAtTime(0.001, now + i * 0.06);
        ng.gain.linearRampToValueAtTime(0.04, now + i * 0.06 + 0.04);
        ng.gain.exponentialRampToValueAtTime(0.001, now + i * 0.06 + 0.65);
        o.connect(ng);
        ng.connect(ctx.destination);
        if (this.exportDest) ng.connect(this.exportDest);
        o.start(now + i * 0.06);
        o.stop(now + i * 0.06 + 0.68);
      });
    } else if (type === 'beat') {
      osc.frequency.setValueAtTime(140, now);
      osc.frequency.exponentialRampToValueAtTime(48, now + 0.08);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.075, now + 0.006);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
      osc.connect(g);
      g.connect(ctx.destination);
      if (this.exportDest) g.connect(this.exportDest);
      osc.start(now);
      osc.stop(now + 0.11);
    }
  }
}
