import { computeReplayGainDb, dbToLinearGain } from '../core/parsers';
import { EQ_FREQUENCIES, type EqState, type ReplayGainMode, type SynthProfile, type Track } from '../core/types';

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

export interface EngineCallbacks {
  onTimeUpdate: (currentSec: number, durationSec: number) => void;
  onEnded: () => void;
  onCrossfadeNext: () => void;
  onError: (message: string) => void;
  onReady: (durationSec: number) => void;
  onBuffering: (isBuffering: boolean) => void;
}

export interface MediaActionHandlers {
  onPlay: () => void;
  onPause: () => void;
  onPrev: () => void;
  onNext: () => void;
  onSeekTo: (seconds: number) => void;
  onStop: () => void;
}

interface Deck {
  gain: GainNode | null;
  mediaEl: HTMLAudioElement | null;
  mediaSource: MediaElementAudioSourceNode | null;
  mode: 'synth' | 'element';
  synthStepTimer: number | null;
  synthStep: number;
  profile: SynthProfile | null;
  fadeTimeout: number | null;
}

/**
 * Decoupled dual-deck Web Audio API engine.
 * - True overlapping Crossfade (0–10s) for both synthesized and file/remote decks.
 * - 10-band EQ, Preamp, ReplayGain, Bass Boost, Clarity, Balance, AnalyserNode.
 * - Smooth Sleep Timer attenuation factor (preserves user volume setting).
 * - Complete Media Session API lock-screen & headset integration.
 */
export class EmeraldAudioEngine {
  private ctx: AudioContext | null = null;
  private inputBus: GainNode | null = null;
  private preampNode: GainNode | null = null;
  private replayGainNode: GainNode | null = null;
  private bassBoostNode: BiquadFilterNode | null = null;
  private clarityNode: BiquadFilterNode | null = null;
  private eqNodes: BiquadFilterNode[] = [];
  private panNode: StereoPannerNode | null = null;
  private sleepFadeNode: GainNode | null = null;
  private masterGain: GainNode | null = null;
  private limiterNode: DynamicsCompressorNode | null = null;
  private analyser: AnalyserNode | null = null;

  private decks: [Deck, Deck] = [
    { gain: null, mediaEl: null, mediaSource: null, mode: 'synth', synthStepTimer: null, synthStep: 0, profile: null, fadeTimeout: null },
    { gain: null, mediaEl: null, mediaSource: null, mode: 'synth', synthStepTimer: null, synthStep: 0, profile: null, fadeTimeout: null },
  ];
  private activeDeckIdx: 0 | 1 = 0;

  private activeTrack: Track | null = null;
  private isPlaying = false;
  private positionSec = 0;
  private durationSec = 0;
  private lastTickMs = 0;
  private tickTimer: number | null = null;
  private pauseStopTimeout: number | null = null;
  private seekFadeTimeout: number | null = null;
  private crossfadeTriggeredForTrack = false;
  private lastMediaPosUpdateMs = 0;
  private lastUiTimeUpdateMs = 0;

  private eqState: EqState;
  private replayGainMode: ReplayGainMode = 'track';
  private volume = 0.78;
  private muted = false;
  private sleepFadeFactor = 1;
  private crossfadeSec = 2;
  private gapless = true;
  private callbacks: EngineCallbacks;

  constructor(initialEq: EqState, callbacks: EngineCallbacks) {
    this.eqState = initialEq;
    this.callbacks = callbacks;
  }

  public updateCallbacks(callbacks: EngineCallbacks): void {
    this.callbacks = callbacks;
  }

  public setMediaActionHandlers(handlers: MediaActionHandlers): void {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    const ms = navigator.mediaSession;
    try {
      ms.setActionHandler('play', handlers.onPlay);
      ms.setActionHandler('pause', handlers.onPause);
      ms.setActionHandler('previoustrack', handlers.onPrev);
      ms.setActionHandler('nexttrack', handlers.onNext);
      ms.setActionHandler('stop', handlers.onStop);
      ms.setActionHandler('seekto', (details) => {
        if (typeof details.seekTime === 'number' && Number.isFinite(details.seekTime)) {
          handlers.onSeekTo(details.seekTime);
        }
      });
      ms.setActionHandler('seekbackward', (details) => {
        const offset = details.seekOffset ?? 10;
        handlers.onSeekTo(Math.max(0, this.positionSec - offset));
      });
      ms.setActionHandler('seekforward', (details) => {
        const offset = details.seekOffset ?? 10;
        handlers.onSeekTo(Math.min(this.durationSec || offset, this.positionSec + offset));
      });
    } catch {
      // Some browsers omit specific optional MediaSession actions
    }
  }

  public clearMediaActionHandlers(): void {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    const actions: MediaSessionAction[] = [
      'play',
      'pause',
      'previoustrack',
      'nexttrack',
      'stop',
      'seekto',
      'seekbackward',
      'seekforward',
    ];
    for (const action of actions) {
      try {
        navigator.mediaSession.setActionHandler(action, null);
      } catch {
        // Ignore unsupported action
      }
    }
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      let ctx: AudioContext;
      try {
        ctx = new AudioCtx({ latencyHint: 'playback' });
      } catch {
        ctx = new AudioCtx();
      }
      this.ctx = ctx;

      this.inputBus = ctx.createGain();
      this.preampNode = ctx.createGain();
      this.replayGainNode = ctx.createGain();

      this.bassBoostNode = ctx.createBiquadFilter();
      this.bassBoostNode.type = 'lowshelf';
      this.bassBoostNode.frequency.value = 95;

      this.clarityNode = ctx.createBiquadFilter();
      this.clarityNode.type = 'highshelf';
      this.clarityNode.frequency.value = 5200;

      this.eqNodes = EQ_FREQUENCIES.map((freq, idx) => {
        const filter = ctx.createBiquadFilter();
        filter.type =
          idx === 0 ? 'lowshelf' : idx === EQ_FREQUENCIES.length - 1 ? 'highshelf' : 'peaking';
        filter.frequency.value = freq;
        filter.Q.value = idx === 0 || idx === EQ_FREQUENCIES.length - 1 ? 0.7 : 1.35;
        filter.gain.value = 0;
        return filter;
      });

      this.panNode = typeof ctx.createStereoPanner === 'function' ? ctx.createStereoPanner() : null;
      this.sleepFadeNode = ctx.createGain();
      this.sleepFadeNode.gain.value = this.sleepFadeFactor;
      this.masterGain = ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : this.volume;

      // Brick-wall limiter before destination prevents EQ/bass clipping and crackle
      this.limiterNode = ctx.createDynamicsCompressor();
      this.limiterNode.threshold.value = -1.0;
      this.limiterNode.knee.value = 0.0;
      this.limiterNode.ratio.value = 20.0;
      this.limiterNode.attack.value = 0.001;
      this.limiterNode.release.value = 0.1;

      this.analyser = ctx.createAnalyser();
      this.analyser.fftSize = 128;
      this.analyser.smoothingTimeConstant = 0.82;

      // Wire dual deck gains -> inputBus
      this.decks.forEach((deck, idx) => {
        const g = ctx.createGain();
        g.gain.value = idx === this.activeDeckIdx ? 1 : 0;
        g.connect(this.inputBus!);
        deck.gain = g;
      });

      // Wire shared DSP chain: ... -> masterGain -> analyser -> limiter -> destination
      this.inputBus.connect(this.replayGainNode);
      this.replayGainNode.connect(this.preampNode);
      this.preampNode.connect(this.bassBoostNode);
      this.bassBoostNode.connect(this.clarityNode);

      let prev: AudioNode = this.clarityNode;
      for (const node of this.eqNodes) {
        prev.connect(node);
        prev = node;
      }

      if (this.panNode) {
        prev.connect(this.panNode);
        this.panNode.connect(this.sleepFadeNode);
      } else {
        prev.connect(this.sleepFadeNode);
      }

      this.sleepFadeNode.connect(this.masterGain);
      this.masterGain.connect(this.analyser);
      this.analyser.connect(this.limiterNode);
      this.limiterNode.connect(ctx.destination);

      this.applyEqToNodes();
      this.applyMasterVolume();
      this.applyReplayGain();
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private ensureDeckMediaElement(deckIdx: 0 | 1): HTMLAudioElement | null {
    if (typeof Audio === 'undefined') return null;
    const deck = this.decks[deckIdx];

    if (!deck.mediaEl) {
      const el = new Audio();
      el.crossOrigin = 'anonymous';
      el.preload = 'metadata';

      el.addEventListener('timeupdate', () => {
        if (this.activeDeckIdx === deckIdx && deck.mode === 'element' && this.activeTrack) {
          this.positionSec = el.currentTime;
          if (Number.isFinite(el.duration) && el.duration > 0) {
            this.durationSec = el.duration;
          }
          this.checkAutoCrossfade();
          this.emitThrottledTimeUpdate();
          this.syncMediaPositionState();
        }
      });

      el.addEventListener('loadedmetadata', () => {
        if (this.activeDeckIdx === deckIdx && deck.mode === 'element' && Number.isFinite(el.duration) && el.duration > 0) {
          this.durationSec = el.duration;
          this.callbacks.onReady(el.duration);
          this.syncMediaPositionState();
        }
      });

      el.addEventListener('ended', () => {
        if (this.activeDeckIdx === deckIdx && deck.mode === 'element' && !this.crossfadeTriggeredForTrack) {
          this.isPlaying = false;
          this.updatePlaybackState('paused');
          this.callbacks.onEnded();
        }
      });

      el.addEventListener('waiting', () => {
        if (this.activeDeckIdx === deckIdx && deck.mode === 'element') {
          this.callbacks.onBuffering(true);
        }
      });

      el.addEventListener('playing', () => {
        if (this.activeDeckIdx === deckIdx && deck.mode === 'element') {
          this.callbacks.onBuffering(false);
        }
      });

      el.addEventListener('error', () => {
        if (this.activeDeckIdx === deckIdx && deck.mode === 'element' && this.activeTrack) {
          this.isPlaying = false;
          this.callbacks.onBuffering(false);
          this.updatePlaybackState('paused');
          const message =
            this.activeTrack.source === 'remote'
              ? 'Не удалось воспроизвести удалённый файл. Попробуйте скачать его или выбрать другой трек.'
              : `Браузер не смог декодировать файл (${this.activeTrack.format}). Проверьте поддержку формата в настройках.`;
          this.callbacks.onError(message);
        }
      });

      deck.mediaEl = el;
    }

    const ctx = this.ensureContext();
    if (ctx && deck.gain && !deck.mediaSource) {
      try {
        deck.mediaSource = ctx.createMediaElementSource(deck.mediaEl);
        deck.mediaSource.connect(deck.gain);
      } catch {
        // Fallback: direct element output without EQ graph
      }
    }

    return deck.mediaEl;
  }

  public getAnalyser(): AnalyserNode | null {
    return this.analyser;
  }

  public setEqState(eq: EqState): void {
    this.eqState = eq;
    this.applyEqToNodes();
  }

  public setReplayGainMode(mode: ReplayGainMode): void {
    this.replayGainMode = mode;
    this.applyReplayGain();
  }

  public setCrossfade(seconds: number, gapless: boolean): void {
    this.crossfadeSec = Math.max(0, Math.min(10, seconds));
    this.gapless = gapless;
  }

  public setSleepFadeFactor(factor: number): void {
    this.sleepFadeFactor = Math.max(0, Math.min(1, factor));
    if (this.sleepFadeNode && this.ctx) {
      this.sleepFadeNode.gain.setTargetAtTime(this.sleepFadeFactor, this.ctx.currentTime, 0.08);
    }
    this.applyMasterVolume();
  }

  public setVolume(volume: number, muted: boolean): void {
    this.volume = Math.max(0, Math.min(1, volume));
    this.muted = muted;
    this.applyMasterVolume();
  }

  private applyMasterVolume(): void {
    const level = this.muted ? 0 : this.volume;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(level, this.ctx.currentTime, 0.03);
    }
    const elementLevel = level * this.sleepFadeFactor;
    for (const deck of this.decks) {
      if (deck.mediaEl && !deck.mediaSource) {
        deck.mediaEl.volume = elementLevel;
        deck.mediaEl.muted = this.muted;
      }
    }
  }

  private applyReplayGain(): void {
    if (!this.replayGainNode || !this.ctx) return;
    const db = this.activeTrack
      ? computeReplayGainDb(
          this.replayGainMode,
          this.activeTrack.replayGainTrackDb,
          this.activeTrack.replayGainAlbumDb
        )
      : 0;
    this.replayGainNode.gain.setTargetAtTime(dbToLinearGain(db), this.ctx.currentTime, 0.05);
  }

  private applyEqToNodes(): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const enabled = this.eqState.enabled;

    if (this.preampNode) {
      const pre = enabled ? dbToLinearGain(this.eqState.preampDb) : 1;
      this.preampNode.gain.setTargetAtTime(pre, now, 0.03);
    }
    if (this.bassBoostNode) {
      this.bassBoostNode.gain.setTargetAtTime(enabled ? this.eqState.bassBoostDb : 0, now, 0.03);
    }
    if (this.clarityNode) {
      this.clarityNode.gain.setTargetAtTime(enabled ? this.eqState.clarityDb : 0, now, 0.03);
    }
    this.eqNodes.forEach((node, idx) => {
      const gainVal = enabled ? (this.eqState.bands[idx] ?? 0) : 0;
      node.gain.setTargetAtTime(gainVal, now, 0.03);
    });
    if (this.panNode) {
      this.panNode.pan.setTargetAtTime(this.eqState.balance, now, 0.03);
    }
  }

  private stopDeckImmediate(deck: Deck): void {
    if (deck.fadeTimeout !== null) {
      window.clearTimeout(deck.fadeTimeout);
      deck.fadeTimeout = null;
    }
    if (deck.synthStepTimer !== null) {
      window.clearInterval(deck.synthStepTimer);
      deck.synthStepTimer = null;
    }
    if (deck.mediaEl) {
      deck.mediaEl.pause();
    }
  }

  private emitThrottledTimeUpdate(force = false): void {
    const now = performance.now();
    // Cap UI progress updates to ~4.5 Hz (220ms) to keep scroll & animations silky
    if (!force && now - this.lastUiTimeUpdateMs < 220) return;
    this.lastUiTimeUpdateMs = now;
    this.callbacks.onTimeUpdate(this.positionSec, this.durationSec);
  }

  private cancelPendingPauseStop(): void {
    if (this.pauseStopTimeout !== null) {
      window.clearTimeout(this.pauseStopTimeout);
      this.pauseStopTimeout = null;
    }
  }

  private fadeOutDeck(deck: Deck, fadeSec: number): void {
    if (deck.fadeTimeout !== null) {
      window.clearTimeout(deck.fadeTimeout);
      deck.fadeTimeout = null;
    }
    const ctx = this.ctx;
    if (fadeSec <= 0.05 || !ctx || !deck.gain) {
      this.stopDeckImmediate(deck);
      return;
    }
    const now = ctx.currentTime;
    try {
      const tc = Math.max(0.015, fadeSec / 4);
      deck.gain.gain.cancelScheduledValues(now);
      deck.gain.gain.setTargetAtTime(0, now, tc);
    } catch {
      // Ignore audio automation edge case
    }
    deck.fadeTimeout = window.setTimeout(() => {
      this.stopDeckImmediate(deck);
      if (deck.gain && this.ctx) {
        deck.gain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.01);
      }
    }, Math.round(fadeSec * 1000) + 80);
  }

  private fadeInDeck(deck: Deck, fadeSec: number): void {
    if (deck.fadeTimeout !== null) {
      window.clearTimeout(deck.fadeTimeout);
      deck.fadeTimeout = null;
    }
    const ctx = this.ctx;
    if (!ctx || !deck.gain) return;
    const now = ctx.currentTime;
    deck.gain.gain.cancelScheduledValues(now);
    if (fadeSec <= 0.05) {
      deck.gain.gain.setTargetAtTime(1, now, 0.018);
    } else {
      const tc = Math.max(0.02, fadeSec / 3.5);
      deck.gain.gain.setTargetAtTime(0.0001, now, 0.008);
      deck.gain.gain.setTargetAtTime(1, now + 0.012, tc);
    }
  }

  public loadTrack(track: Track, autoplay: boolean, allowCrossfade = true): void {
    this.cancelPendingPauseStop();
    const outgoingIdx = this.activeDeckIdx;
    const outgoingDeck = this.decks[outgoingIdx];
    const shouldCrossfade =
      allowCrossfade && this.isPlaying && autoplay && this.crossfadeSec > 0 && this.activeTrack !== null;

    if (shouldCrossfade) {
      this.activeDeckIdx = outgoingIdx === 0 ? 1 : 0;
      this.fadeOutDeck(outgoingDeck, this.crossfadeSec);
    } else {
      this.stopSynthClock();
      const wasLive = this.isPlaying && this.ctx && outgoingDeck.gain;
      if (wasLive) {
        // Gentle 60ms tail eliminates audible pop when switching tracks manually
        this.fadeOutDeck(outgoingDeck, 0.07);
        this.activeDeckIdx = outgoingIdx === 0 ? 1 : 0;
      } else {
        this.stopDeckImmediate(outgoingDeck);
        if (this.decks[0].gain && this.ctx) {
          this.decks[0].gain.gain.setTargetAtTime(1, this.ctx.currentTime, 0.015);
        }
        if (this.decks[1].gain && this.ctx) {
          this.decks[1].gain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.015);
        }
        this.activeDeckIdx = 0;
      }
    }

    const incomingDeck = this.decks[this.activeDeckIdx];
    this.stopDeckImmediate(incomingDeck);

    this.activeTrack = track;
    this.positionSec = track.cueStartSec ?? 0;
    this.durationSec = track.durationSec;
    this.crossfadeTriggeredForTrack = false;
    incomingDeck.synthStep = 0;
    incomingDeck.profile = track.synthProfile ?? null;

    const fadeInDur = shouldCrossfade ? this.crossfadeSec : 0;

    if ((track.source === 'local' && track.objectUrl) || (track.source === 'remote' && track.streamUrl)) {
      incomingDeck.mode = 'element';
      const el = this.ensureDeckMediaElement(this.activeDeckIdx);
      if (!el) {
        this.callbacks.onError('Аудиоподсистема недоступна в этом браузере.');
        return;
      }
      el.src = track.source === 'remote' ? track.streamUrl! : track.objectUrl!;
      el.currentTime = track.source === 'remote' ? 0 : this.positionSec;
      this.applyReplayGain();
      this.fadeInDeck(incomingDeck, fadeInDur);

      if (autoplay) {
        this.stopSynthClock();
        this.play();
      } else {
        this.isPlaying = false;
        this.updatePlaybackState('paused');
        this.callbacks.onTimeUpdate(this.positionSec, this.durationSec);
      }
    } else {
      incomingDeck.mode = 'synth';
      this.callbacks.onBuffering(false);
      this.applyReplayGain();
      this.fadeInDeck(incomingDeck, fadeInDur);

      if (autoplay) {
        this.play();
      } else {
        this.isPlaying = false;
        this.updatePlaybackState('paused');
        this.callbacks.onTimeUpdate(this.positionSec, this.durationSec);
      }
    }

    this.updateMediaSession(track);
    this.syncMediaPositionState();
  }

  public play(): void {
    if (!this.activeTrack) return;
    this.cancelPendingPauseStop();
    this.ensureContext();
    const deck = this.decks[this.activeDeckIdx];
    this.isPlaying = true;
    this.updatePlaybackState('playing');

    if (deck.gain && this.ctx && deck.fadeTimeout === null) {
      deck.gain.gain.cancelScheduledValues(this.ctx.currentTime);
      deck.gain.gain.setTargetAtTime(1, this.ctx.currentTime, 0.018);
    }

    if (deck.mode === 'element') {
      const el = this.ensureDeckMediaElement(this.activeDeckIdx);
      if (!el) return;
      this.callbacks.onBuffering(this.activeTrack.source === 'remote');
      void el
        .play()
        .then(() => {
          this.callbacks.onBuffering(false);
          this.syncMediaPositionState();
        })
        .catch(() => {
          this.isPlaying = false;
          this.updatePlaybackState('paused');
          this.callbacks.onBuffering(false);
          this.callbacks.onError(
            this.activeTrack?.source === 'remote'
              ? 'Не удалось воспроизвести удалённый файл. Попробуйте скачать его.'
              : 'Нажмите «Воспроизвести» ещё раз, чтобы разрешить запуск звука.'
          );
        });
    } else {
      this.startSynthClock();
      this.startDeckSynthLoop(deck);
    }
  }

  public pause(): void {
    this.isPlaying = false;
    this.updatePlaybackState('paused');
    this.stopSynthClock();
    this.cancelPendingPauseStop();

    if (this.ctx) {
      const now = this.ctx.currentTime;
      for (const deck of this.decks) {
        if (deck.gain) {
          deck.gain.gain.cancelScheduledValues(now);
          deck.gain.gain.setTargetAtTime(0, now, 0.015);
        }
      }
      // Wait briefly for the smooth fade-out tail before pausing elements/oscillators
      this.pauseStopTimeout = window.setTimeout(() => {
        this.pauseStopTimeout = null;
        if (this.isPlaying) return;
        for (const deck of this.decks) {
          this.stopDeckImmediate(deck);
        }
      }, 80);
    } else {
      for (const deck of this.decks) {
        this.stopDeckImmediate(deck);
      }
    }
  }

  public seek(seconds: number): void {
    if (!this.activeTrack) return;
    const clamped = Math.max(0, Math.min(this.durationSec || this.activeTrack.durationSec, seconds));
    this.positionSec = clamped;
    this.crossfadeTriggeredForTrack = false;
    const deck = this.decks[this.activeDeckIdx];
    const applySeek = () => {
      if (deck.mode === 'element' && deck.mediaEl) {
        try {
          deck.mediaEl.currentTime = clamped;
        } catch {
          // Seek not ready yet
        }
      }
    };

    if (this.seekFadeTimeout !== null) {
      window.clearTimeout(this.seekFadeTimeout);
      this.seekFadeTimeout = null;
    }

    if (this.isPlaying && this.ctx && deck.gain) {
      const now = this.ctx.currentTime;
      deck.gain.gain.cancelScheduledValues(now);
      deck.gain.gain.setTargetAtTime(0, now, 0.01);
      this.seekFadeTimeout = window.setTimeout(() => {
        this.seekFadeTimeout = null;
        applySeek();
        if (this.isPlaying && this.ctx && deck.gain) {
          deck.gain.gain.setTargetAtTime(1, this.ctx.currentTime, 0.016);
        }
      }, 28);
    } else {
      applySeek();
    }

    this.emitThrottledTimeUpdate(true);
    this.syncMediaPositionState();
  }

  private checkAutoCrossfade(): void {
    if (
      this.crossfadeTriggeredForTrack ||
      !this.isPlaying ||
      this.durationSec <= 0
    ) {
      return;
    }
    const lead = this.crossfadeSec > 0 ? this.crossfadeSec : this.gapless ? 0.35 : 0;
    if (lead > 0 && this.durationSec > lead + 2 && this.durationSec - this.positionSec <= lead) {
      this.crossfadeTriggeredForTrack = true;
      this.callbacks.onCrossfadeNext();
    }
  }

  private startSynthClock(): void {
    this.stopSynthClock();
    this.lastTickMs = performance.now();
    this.tickTimer = window.setInterval(() => {
      const deck = this.decks[this.activeDeckIdx];
      if (!this.isPlaying || !this.activeTrack || deck.mode !== 'synth') return;
      const nowMs = performance.now();
      const deltaSec = (nowMs - this.lastTickMs) / 1000;
      this.lastTickMs = nowMs;
      this.positionSec += deltaSec;

      this.checkAutoCrossfade();
      if (this.crossfadeTriggeredForTrack) return;

      if (this.positionSec >= this.durationSec) {
        this.positionSec = this.durationSec;
        this.emitThrottledTimeUpdate(true);
        this.isPlaying = false;
        this.updatePlaybackState('paused');
        this.stopSynthClock();
        this.stopDeckImmediate(deck);
        this.callbacks.onEnded();
        return;
      }
      this.emitThrottledTimeUpdate();
      this.syncMediaPositionState();
    }, 250);
  }

  private stopSynthClock(): void {
    if (this.tickTimer !== null) {
      window.clearInterval(this.tickTimer);
      this.tickTimer = null;
    }
  }

  private startDeckSynthLoop(deck: Deck): void {
    if (deck.synthStepTimer !== null) {
      window.clearInterval(deck.synthStepTimer);
      deck.synthStepTimer = null;
    }
    const profile = deck.profile;
    if (!profile) return;

    const stepMs = Math.max(220, Math.round((60 / profile.bpm / 2) * 1000));
    this.triggerSynthStep(deck, profile);
    deck.synthStepTimer = window.setInterval(() => {
      if (!this.isPlaying || deck.mode !== 'synth' || !deck.gain) return;
      this.triggerSynthStep(deck, profile);
    }, stepMs);
  }

  private triggerSynthStep(deck: Deck, profile: SynthProfile): void {
    const ctx = this.ctx;
    const dest = deck.gain;
    if (!ctx || !dest || ctx.state !== 'running') return;

    const step = deck.synthStep;
    deck.synthStep += 1;
    const now = ctx.currentTime;
    const beatSec = 60 / profile.bpm;
    const barIndex = Math.floor(step / 8) % profile.chordProgressions.length;
    const chord = profile.chordProgressions[barIndex];
    const sub = step % 8;

    if (sub === 0) {
      const padDuration = beatSec * 4.4;
      chord.forEach((semi, voiceIdx) => {
        const osc = ctx.createOscillator();
        const filter = ctx.createBiquadFilter();
        const gain = ctx.createGain();

        osc.type = profile.waveform;
        osc.frequency.value = midiToFreq(profile.rootMidi + semi + (voiceIdx === 3 ? 12 : 0));
        osc.detune.value = (voiceIdx % 2 === 0 ? 1 : -1) * profile.padDetune;

        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(profile.filterCutoff * 0.65, now);
        filter.frequency.exponentialRampToValueAtTime(profile.filterCutoff, now + padDuration * 0.45);
        filter.frequency.exponentialRampToValueAtTime(profile.filterCutoff * 0.5, now + padDuration);

        const peak = profile.waveform === 'sawtooth' ? 0.032 : 0.055;
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(peak, now + 0.55);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + padDuration);

        osc.connect(filter);
        filter.connect(gain);
        gain.connect(dest);

        osc.start(now);
        osc.stop(now + padDuration + 0.08);
      });
    }

    if (sub === 0 || sub === 4) {
      const bassOsc = ctx.createOscillator();
      const bassGain = ctx.createGain();
      bassOsc.type = 'sine';
      bassOsc.frequency.value = midiToFreq(profile.rootMidi + chord[0] - 12);
      const dur = beatSec * (sub === 0 ? 1.85 : 1.4);
      bassGain.gain.setValueAtTime(0.0001, now);
      bassGain.gain.linearRampToValueAtTime(profile.bassLevel * 0.55, now + 0.05);
      bassGain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

      bassOsc.connect(bassGain);
      bassGain.connect(dest);
      bassOsc.start(now);
      bassOsc.stop(now + dur + 0.05);
    }

    const playNote = sub % 2 === 0 || (profile.arpDensity > 0.7 && sub % 3 === 1);
    if (playNote) {
      const scaleIdx = (step + barIndex * 2) % profile.scaleIntervals.length;
      const semi = profile.scaleIntervals[scaleIdx];
      const arpOsc = ctx.createOscillator();
      const arpGain = ctx.createGain();
      const arpFilter = ctx.createBiquadFilter();

      arpOsc.type = 'sine';
      arpOsc.frequency.value = midiToFreq(profile.rootMidi + 12 + semi);

      arpFilter.type = 'lowpass';
      arpFilter.frequency.value = profile.filterCutoff * 1.9;

      const noteDur = beatSec * 0.9;
      arpGain.gain.setValueAtTime(0.0001, now);
      arpGain.gain.linearRampToValueAtTime(0.042, now + 0.018);
      arpGain.gain.exponentialRampToValueAtTime(0.0001, now + noteDur);

      arpOsc.connect(arpFilter);
      arpFilter.connect(arpGain);
      arpGain.connect(dest);

      arpOsc.start(now);
      arpOsc.stop(now + noteDur + 0.05);
    }
  }

  private updateMediaSession(track: Track): void {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    try {
      const mimeType = track.coverUrl?.endsWith('.png') ? 'image/png' : 'image/jpeg';
      navigator.mediaSession.metadata = new MediaMetadata({
        title: track.title,
        artist: track.artist,
        album: track.album,
        artwork: track.coverUrl
          ? [
              { src: track.coverUrl, sizes: '256x256', type: mimeType },
              { src: track.coverUrl, sizes: '512x512', type: mimeType },
            ]
          : [],
      });
    } catch {
      // Ignore unsupported MediaMetadata configurations
    }
  }

  private updatePlaybackState(state: MediaSessionPlaybackState): void {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    try {
      navigator.mediaSession.playbackState = state;
    } catch {
      // Ignore unsupported playbackState
    }
  }

  private syncMediaPositionState(): void {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    if (typeof navigator.mediaSession.setPositionState !== 'function') return;
    const now = performance.now();
    if (now - this.lastMediaPosUpdateMs < 950) return;
    this.lastMediaPosUpdateMs = now;

    if (!Number.isFinite(this.durationSec) || this.durationSec <= 0) return;
    try {
      navigator.mediaSession.setPositionState({
        duration: this.durationSec,
        playbackRate: 1,
        position: Math.max(0, Math.min(this.durationSec, this.positionSec)),
      });
    } catch {
      // Ignore out-of-range position state
    }
  }

  public dispose(): void {
    this.cancelPendingPauseStop();
    if (this.seekFadeTimeout !== null) {
      window.clearTimeout(this.seekFadeTimeout);
      this.seekFadeTimeout = null;
    }
    this.clearMediaActionHandlers();
    this.stopSynthClock();
    for (const deck of this.decks) {
      this.stopDeckImmediate(deck);
      if (deck.mediaEl) deck.mediaEl.src = '';
    }
    if (this.ctx) {
      void this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
