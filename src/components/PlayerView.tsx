import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlignLeft,
  ArrowDown,
  ArrowUp,
  Heart,
  ListMusic,
  Loader2,
  Moon,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { fetchLyricsFromLrclib, type LrcLookupResult } from '../core/lrcApi';
import {
  computeReplayGainDb,
  findActiveLrcIndex,
  formatTime,
  formatTotalDuration,
  parseLrc,
} from '../core/parsers';
import type { RepeatMode, ReplayGainMode, Track } from '../core/types';
import { CoverArt } from './CoverArt';
import { MarqueeText } from './MarqueeText';
import { SpectrumCanvas } from './SpectrumCanvas';

interface PlayerViewProps {
  currentTrack: Track | null;
  queueTracks: Track[];
  isPlaying: boolean;
  isBuffering: boolean;
  currentTimeSec: number;
  durationSec: number;
  shuffle: boolean;
  repeatMode: RepeatMode;
  volume: number;
  muted: boolean;
  replayGainMode: ReplayGainMode;
  showSpectrum: boolean;
  gesturesEnabled: boolean;
  isFavorite: boolean;
  dominantColor: string;
  adaptiveBackdrop: boolean;
  sleepLabel: string | null;
  playbackError: string | null;
  getAnalyser: () => AnalyserNode | null;
  onTogglePlay: () => void;
  onPrev: () => void;
  onNext: () => void;
  onSeek: (sec: number) => void;
  onToggleShuffle: () => void;
  onCycleRepeat: () => void;
  onVolumeChange: (val: number) => void;
  onToggleMute: () => void;
  onToggleFavorite: (trackId: string) => void;
  onSelectTrack: (trackId: string) => void;
  onMoveQueueItem: (fromIndex: number, toIndex: number) => void;
  onRemoveFromQueue: (trackId: string) => void;
  onSetSleepTimer: (minutes: number | 'track' | null) => void;
  onOpenLibrary: () => void;
  onDismissError: () => void;
}

const RING_RADIUS = 114;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

export const PlayerView: React.FC<PlayerViewProps> = React.memo(({
  currentTrack,
  queueTracks,
  isPlaying,
  isBuffering,
  currentTimeSec,
  durationSec,
  shuffle,
  repeatMode,
  volume,
  muted,
  replayGainMode,
  showSpectrum,
  gesturesEnabled,
  isFavorite,
  dominantColor,
  adaptiveBackdrop,
  sleepLabel,
  playbackError,
  getAnalyser,
  onTogglePlay,
  onPrev,
  onNext,
  onSeek,
  onToggleShuffle,
  onCycleRepeat,
  onVolumeChange,
  onToggleMute,
  onToggleFavorite,
  onSelectTrack,
  onMoveQueueItem,
  onRemoveFromQueue,
  onSetSleepTimer,
  onOpenLibrary,
  onDismissError,
}) => {
  const [rightTab, setRightTab] = useState<'queue' | 'lyrics'>('queue');
  const [sleepMenuOpen, setSleepMenuOpen] = useState(false);
  const [remoteLyrics, setRemoteLyrics] = useState<LrcLookupResult | null>(null);
  const [lyricsLoading, setLyricsLoading] = useState(false);
  const [lyricsNotFound, setLyricsNotFound] = useState(false);
  const [dragOffsetX, setDragOffsetX] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [swipeAnimDir, setSwipeAnimDir] = useState<-1 | 0 | 1>(0);
  const touchStartX = useRef<number | null>(null);
  const touchStartY = useRef<number | null>(null);
  const isHorizontalSwipe = useRef<boolean | null>(null);
  const swipeTimerRef = useRef<number | null>(null);
  const lyricsScrollRef = useRef<HTMLDivElement | null>(null);
  const sleepMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    return () => {
      if (swipeTimerRef.current !== null) window.clearTimeout(swipeTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!sleepMenuOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (sleepMenuRef.current && !sleepMenuRef.current.contains(e.target as Node)) {
        setSleepMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSleepMenuOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [sleepMenuOpen]);

  const localLrcLines = useMemo(() => parseLrc(currentTrack?.lrcRaw), [currentTrack?.lrcRaw]);
  const remoteLrcLines = useMemo(
    () => parseLrc(remoteLyrics?.syncedLyrics ?? undefined),
    [remoteLyrics?.syncedLyrics]
  );
  const lrcLines = localLrcLines.length > 0 ? localLrcLines : remoteLrcLines;

  const activeLrcIndex = useMemo(
    () => findActiveLrcIndex(lrcLines, currentTimeSec),
    [lrcLines, currentTimeSec]
  );

  // Reset fetched lyrics when switching tracks
  useEffect(() => {
    setRemoteLyrics(null);
    setLyricsNotFound(false);
  }, [currentTrack?.id]);

  // Automatic LRCLIB lookup when opening the lyrics tab on tracks without local .lrc
  useEffect(() => {
    if (rightTab !== 'lyrics' || !currentTrack || localLrcLines.length > 0 || remoteLyrics) {
      return;
    }
    const ctrl = new AbortController();
    setLyricsLoading(true);
    setLyricsNotFound(false);

    fetchLyricsFromLrclib(
      currentTrack.title,
      currentTrack.artist,
      currentTrack.durationSec,
      ctrl.signal
    )
      .then((res) => {
        if (res) setRemoteLyrics(res);
        else setLyricsNotFound(true);
      })
      .catch(() => {
        // Aborted or network issue handled silently
      })
      .finally(() => {
        if (!ctrl.signal.aborted) setLyricsLoading(false);
      });

    return () => ctrl.abort();
  }, [rightTab, currentTrack, localLrcLines.length, remoteLyrics]);

  const handleManualLyricsSearch = () => {
    if (!currentTrack) return;
    setLyricsLoading(true);
    setLyricsNotFound(false);
    fetchLyricsFromLrclib(currentTrack.title, currentTrack.artist, currentTrack.durationSec)
      .then((res) => {
        if (res) setRemoteLyrics(res);
        else setLyricsNotFound(true);
      })
      .finally(() => setLyricsLoading(false));
  };

  // Smooth inner scroll inside lyrics container (never moves the outer page)
  useEffect(() => {
    if (rightTab !== 'lyrics' || activeLrcIndex < 0) return;
    const container = lyricsScrollRef.current;
    if (!container) return;
    const activeEl = container.querySelector<HTMLElement>(`[data-lrc-idx="${activeLrcIndex}"]`);
    if (activeEl) {
      const targetTop = activeEl.offsetTop - container.clientHeight / 2 + activeEl.clientHeight / 2;
      container.scrollTo({ top: Math.max(0, targetTop), behavior: 'smooth' });
    }
  }, [activeLrcIndex, rightTab]);

  const totalQueueSec = useMemo(
    () => queueTracks.reduce((sum, t) => sum + t.durationSec, 0),
    [queueTracks]
  );

  if (!currentTrack) {
    return (
      <div className="glass-panel rounded-3xl p-10 text-center flex flex-col items-center justify-center gap-4 min-h-[420px]">
        <h2 className="text-xl font-semibold text-[#EDF5F2]">Очередь воспроизведения пуста</h2>
        <p className="text-sm text-[#8AA399] max-w-md">
          Выберите композицию в фонотеке или найдите бесплатную музыку для скачивания.
        </p>
        <button
          type="button"
          onClick={onOpenLibrary}
          className="px-5 py-2.5 rounded-xl text-sm font-semibold bg-[#20B982] text-[#030A07] hover:bg-[#31CD94] transition-colors cursor-pointer"
        >
          Открыть фонотеку
        </button>
      </div>
    );
  }

  const effectiveDuration = Math.max(durationSec || currentTrack.durationSec, 1);
  const progress = Math.max(0, Math.min(1, currentTimeSec / effectiveDuration));
  const strokeOffset = RING_CIRCUMFERENCE * (1 - progress);
  const thumbAngleRad = progress * 2 * Math.PI - Math.PI / 2;
  const thumbX = 128 + RING_RADIUS * Math.cos(thumbAngleRad);
  const thumbY = 128 + RING_RADIUS * Math.sin(thumbAngleRad);

  const activeGainDb = computeReplayGainDb(
    replayGainMode,
    currentTrack.replayGainTrackDb,
    currentTrack.replayGainAlbumDb
  );

  const triggerSwipeTrack = (direction: 'next' | 'prev') => {
    if (swipeTimerRef.current !== null) window.clearTimeout(swipeTimerRef.current);
    setSwipeAnimDir(direction === 'next' ? -1 : 1);
    setDragOffsetX(0);
    setIsDragging(false);
    swipeTimerRef.current = window.setTimeout(() => {
      if (direction === 'next') onNext();
      else onPrev();
      setSwipeAnimDir(0);
    }, 150);
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    if (!gesturesEnabled) return;
    const touch = e.touches[0];
    if (!touch) return;
    touchStartX.current = touch.clientX;
    touchStartY.current = touch.clientY;
    isHorizontalSwipe.current = null;
    setIsDragging(true);
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (!gesturesEnabled || touchStartX.current === null || touchStartY.current === null) return;
    const touch = e.touches[0];
    if (!touch) return;
    const dx = touch.clientX - touchStartX.current;
    const dy = touch.clientY - touchStartY.current;
    if (isHorizontalSwipe.current === null && (Math.abs(dx) > 6 || Math.abs(dy) > 6)) {
      isHorizontalSwipe.current = Math.abs(dx) > Math.abs(dy);
    }
    if (isHorizontalSwipe.current) {
      setDragOffsetX(Math.max(-96, Math.min(96, dx * 0.72)));
    }
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (!gesturesEnabled || touchStartX.current === null) {
      setIsDragging(false);
      setDragOffsetX(0);
      return;
    }
    const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
    const delta = endX - touchStartX.current;
    const wasHorizontal = isHorizontalSwipe.current !== false;
    touchStartX.current = null;
    touchStartY.current = null;
    isHorizontalSwipe.current = null;
    setIsDragging(false);
    if (wasHorizontal && Math.abs(delta) > 56) {
      triggerSwipeTrack(delta < 0 ? 'next' : 'prev');
    } else {
      setDragOffsetX(0);
    }
  };

  const discTranslateX = swipeAnimDir !== 0 ? swipeAnimDir * 44 : dragOffsetX;
  const discOpacity =
    swipeAnimDir !== 0 ? 0.35 : Math.max(0.55, 1 - Math.abs(dragOffsetX) / 220);

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
      {/* Left Focal Surface: Circular Artwork + Progress Arc + Outline Glass Transport (Reference 1) */}
      <section
        className="xl:col-span-6 glass-panel rounded-[32px] p-6 sm:p-8 flex flex-col items-center justify-between gap-5 relative overflow-hidden"
        aria-label="Текущий трек"
      >
        {playbackError && (
          <div
            role="alert"
            className="w-full flex items-center justify-between gap-3 px-4 py-2.5 rounded-2xl bg-amber-500/10 border border-amber-400/25 text-xs text-amber-200"
          >
            <span>{playbackError}</span>
            <button
              type="button"
              onClick={onDismissError}
              className="text-amber-200 hover:text-white font-medium shrink-0 cursor-pointer"
            >
              Скрыть
            </button>
          </div>
        )}

        {/* Quiet album line + quick Sleep Timer control */}
        <div className="w-full flex items-center justify-between gap-2 text-xs text-[#84A095] relative">
          <div className="flex items-center gap-2 min-w-0">
            <span className="truncate max-w-[210px]">{currentTrack.album}</span>
            {currentTrack.year && (
              <>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">{currentTrack.year}</span>
              </>
            )}
          </div>

          <div ref={sleepMenuRef} className="relative shrink-0">
            <button
              type="button"
              onClick={() => setSleepMenuOpen((prev) => !prev)}
              aria-label="Таймер сна"
              aria-expanded={sleepMenuOpen}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs transition-all active:scale-95 cursor-pointer ${
                sleepLabel
                  ? 'bg-white/12 text-[#9AF5D0]'
                  : 'text-[#7C978C] hover:text-[#EDF5F2] hover:bg-white/6'
              }`}
            >
              <Moon size={13} />
              <span>{sleepLabel ?? 'Таймер'}</span>
            </button>
            {sleepMenuOpen && (
              <div className="absolute right-0 top-8 z-30 min-w-[168px] rounded-2xl bg-[#081310] border border-white/16 shadow-2xl p-1.5 flex flex-col gap-0.5">
                {[
                  { label: 'Выключить', val: null },
                  { label: '15 минут', val: 15 },
                  { label: '30 минут', val: 30 },
                  { label: '45 минут', val: 45 },
                  { label: '60 минут', val: 60 },
                  { label: 'До конца трека', val: 'track' as const },
                ].map((opt) => (
                  <button
                    key={opt.label}
                    type="button"
                    onClick={() => {
                      onSetSleepTimer(opt.val);
                      setSleepMenuOpen(false);
                    }}
                    className="text-left px-3 py-2 rounded-xl text-xs text-[#EDF5F2] hover:bg-white/10 transition-colors cursor-pointer"
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Circular vinyl/CD album cover surrounded by glowing SVG progress ring + 10x10 dominant color radial halo */}
        <div
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
          onTouchCancel={handleTouchEnd}
          title={gesturesEnabled ? 'Свайп влево/вправо переключает трек' : undefined}
          className="relative w-[240px] h-[240px] sm:w-[256px] sm:h-[256px] flex items-center justify-center select-none touch-pan-y"
        >
          {adaptiveBackdrop && (
            <div
              aria-hidden="true"
              className="absolute -inset-12 rounded-full pointer-events-none transition-colors duration-700"
              style={{
                background: `radial-gradient(circle, ${dominantColor}3a 0%, ${dominantColor}14 42%, transparent 72%)`,
              }}
            />
          )}

          <svg
            viewBox="0 0 256 256"
            className="absolute inset-0 w-full h-full pointer-events-none"
            aria-hidden="true"
          >
            <circle
              cx="128"
              cy="128"
              r={RING_RADIUS}
              fill="none"
              stroke="rgba(255,255,255,0.12)"
              strokeWidth="2"
            />
            <circle
              cx="128"
              cy="128"
              r={RING_RADIUS}
              fill="none"
              stroke={adaptiveBackdrop ? dominantColor : '#9AF5D0'}
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeDasharray={RING_CIRCUMFERENCE}
              strokeDashoffset={strokeOffset}
              transform="rotate(-90 128 128)"
            />
            <circle cx={thumbX} cy={thumbY} r="5" fill="#E9FFF6" />
          </svg>

          <div
            className={`relative w-[196px] h-[196px] sm:w-[208px] sm:h-[208px] rounded-full ${
              isDragging ? '' : 'transition-all duration-300 ease-out'
            }`}
            style={{
              transform: `translate3d(${discTranslateX}px, 0, 0)`,
              opacity: discOpacity,
            }}
          >
            {/* Spinning vinyl/CD artwork */}
            <div
              className="relative w-full h-full rounded-full overflow-hidden border border-white/18 vinyl-disc-rim vinyl-spin"
              style={{ animationPlayState: isPlaying ? 'running' : 'paused' }}
            >
              <CoverArt
                src={currentTrack.coverUrl}
                alt={`Обложка альбома ${currentTrack.album}`}
                accentColor={dominantColor}
                accentSecondary={currentTrack.accentSecondary}
                className="w-full h-full rounded-full"
                iconSize={48}
              />
            </div>

            {/* Static groove sheen & specular rim glint */}
            <div
              aria-hidden="true"
              className="absolute inset-0 rounded-full pointer-events-none vinyl-disc-sheen"
            />

            {/* Subtle CD/vinyl center spindle ring */}
            <div
              aria-hidden="true"
              className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-7 h-7 rounded-full bg-[#040908]/80 border border-white/25 shadow-inner flex items-center justify-center pointer-events-none"
            >
              <div className="w-2.5 h-2.5 rounded-full bg-[#020504] border border-white/18" />
            </div>
          </div>
        </div>

        {/* Centered track info with overflow-aware marquee + capsule spec badges */}
        <div className="text-center flex flex-col items-center gap-1.5 max-w-md w-full px-1">
          <MarqueeText
            as="h1"
            text={currentTrack.title}
            className="text-2xl sm:text-[26px] font-semibold text-[#F4FAF8] tracking-tight leading-tight"
          />
          <MarqueeText
            as="p"
            text={currentTrack.artist}
            className="text-sm text-[#95B0A5] font-medium"
            durationSec={16}
          />
          <div className="flex flex-wrap items-center justify-center gap-1.5 text-[11px] font-mono tabular-nums pt-1">
            <span className="px-2.5 py-0.5 rounded-full bg-white/[0.06] border border-white/[0.11] text-[#D8E7E1]">
              {currentTrack.format}
            </span>
            {currentTrack.bitrateKbps && (
              <span className="px-2.5 py-0.5 rounded-full bg-white/[0.06] border border-white/[0.11] text-[#8AA399]">
                {currentTrack.bitrateKbps} kbps
              </span>
            )}
            {replayGainMode !== 'off' && (
              <span className="px-2.5 py-0.5 rounded-full bg-[#20B982]/12 border border-[#9AF5D0]/22 text-[#9AF5D0]">
                RG {activeGainDb > 0 ? `+${activeGainDb.toFixed(1)}` : activeGainDb.toFixed(1)} dB
              </span>
            )}
          </div>
        </div>

        {showSpectrum && (
          <div className="w-full max-w-sm">
            <SpectrumCanvas
              getAnalyser={getAnalyser}
              isPlaying={isPlaying}
              accentColor={currentTrack.accentColor}
              className="h-10"
            />
          </div>
        )}

        {/* Outline Glass Transport Circles with tactile press feedback */}
        <div className="flex items-center justify-center gap-6 py-1">
          <button
            type="button"
            onClick={onPrev}
            aria-label="Предыдущий трек"
            className="glass-circle-btn active:scale-95 w-12 h-12 rounded-full flex items-center justify-center text-[#EDF5F2] cursor-pointer"
          >
            <SkipBack size={18} strokeWidth={1.8} />
          </button>

          <button
            type="button"
            onClick={onTogglePlay}
            aria-label={isPlaying ? 'Пауза' : 'Воспроизвести'}
            className="glass-circle-btn active:scale-95 w-[72px] h-[72px] rounded-full flex items-center justify-center text-[#F4FAF8] cursor-pointer"
          >
            {isBuffering ? (
              <Loader2 size={26} className="animate-spin text-[#9AF5D0]" />
            ) : isPlaying ? (
              <Pause size={26} strokeWidth={1.7} />
            ) : (
              <Play size={26} strokeWidth={1.7} className="translate-x-0.5" />
            )}
          </button>

          <button
            type="button"
            onClick={onNext}
            aria-label="Следующий трек"
            className="glass-circle-btn active:scale-95 w-12 h-12 rounded-full flex items-center justify-center text-[#EDF5F2] cursor-pointer"
          >
            <SkipForward size={18} strokeWidth={1.8} />
          </button>
        </div>

        {/* Crisp Linear Seekbar */}
        <div className="w-full flex flex-col gap-1.5">
          <div className="relative flex items-center">
            <div className="absolute inset-x-0 h-[3px] rounded-full bg-white/12 overflow-hidden pointer-events-none">
              <div
                className="h-full bg-gradient-to-r from-[#20B982] to-[#E9FFF6]"
                style={{ width: `${progress * 100}%` }}
              />
            </div>
            <input
              type="range"
              min={0}
              max={effectiveDuration}
              step={1}
              value={Math.min(currentTimeSec, effectiveDuration)}
              onChange={(e) => onSeek(Number(e.target.value))}
              aria-label="Позиция воспроизведения"
              className="emerald-slider relative z-10 w-full"
            />
          </div>
          <div className="flex items-center justify-between text-[11px] font-mono text-[#7C978C] tabular-nums">
            <span>{formatTime(currentTimeSec)}</span>
            <span>{formatTime(effectiveDuration)}</span>
          </div>
        </div>

        {/* Bottom icon utility row: Shuffle — Heart — Repeat — Volume */}
        <div className="w-full flex items-center justify-between gap-3 pt-1">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={onToggleShuffle}
              aria-label="Перемешивание"
              aria-pressed={shuffle}
              className={`min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center transition-all active:scale-95 cursor-pointer ${
                shuffle ? 'text-[#9AF5D0]' : 'text-[#7C978C] hover:text-[#EDF5F2]'
              }`}
            >
              <Shuffle size={17} />
            </button>

            <button
              type="button"
              onClick={() => onToggleFavorite(currentTrack.id)}
              aria-label={isFavorite ? 'Убрать из избранного' : 'Добавить в избранное'}
              aria-pressed={isFavorite}
              className={`min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center transition-all active:scale-95 cursor-pointer ${
                isFavorite ? 'text-[#9AF5D0]' : 'text-[#7C978C] hover:text-[#EDF5F2]'
              }`}
            >
              <Heart size={18} fill={isFavorite ? 'currentColor' : 'none'} />
            </button>

            <button
              type="button"
              onClick={onCycleRepeat}
              aria-label={
                repeatMode === 'off'
                  ? 'Повтор выключен'
                  : repeatMode === 'all'
                    ? 'Повторять все'
                    : 'Повторять текущий трек'
              }
              className={`min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center transition-all active:scale-95 cursor-pointer ${
                repeatMode !== 'off' ? 'text-[#9AF5D0]' : 'text-[#7C978C] hover:text-[#EDF5F2]'
              }`}
            >
              {repeatMode === 'one' ? <Repeat1 size={17} /> : <Repeat size={17} />}
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onToggleMute}
              aria-label={muted || volume === 0 ? 'Включить звук' : 'Выключить звук'}
              className="min-w-[34px] min-h-[34px] rounded-lg flex items-center justify-center text-[#7C978C] hover:text-[#EDF5F2] transition-all active:scale-95 cursor-pointer"
            >
              {muted || volume === 0 ? <VolumeX size={16} /> : <Volume2 size={16} />}
            </button>
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={muted ? 0 : volume}
              onChange={(e) => onVolumeChange(Number(e.target.value))}
              aria-label="Громкость"
              className="emerald-slider w-24 sm:w-28"
            />
          </div>
        </div>
      </section>

      {/* Right Glass Panel: "Далее в очереди" / "Текст LRC" (Reference 2 layout) */}
      <aside
        className="xl:col-span-6 glass-panel rounded-[32px] p-5 sm:p-6 flex flex-col min-h-[380px] max-h-[580px]"
        aria-label="Очередь воспроизведения и тексты"
      >
        <div className="flex items-center justify-between gap-3 mb-4">
          <div className="inline-flex items-center p-1 rounded-xl bg-black/45 border border-white/10">
            <button
              type="button"
              onClick={() => setRightTab('queue')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-medium transition-all active:scale-95 cursor-pointer whitespace-nowrap ${
                rightTab === 'queue'
                  ? 'bg-white/12 text-[#F4FAF8]'
                  : 'text-[#84A095] hover:text-[#EDF5F2]'
              }`}
            >
              <ListMusic size={14} />
              Далее
            </button>
            <button
              type="button"
              onClick={() => setRightTab('lyrics')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-medium transition-all active:scale-95 cursor-pointer whitespace-nowrap ${
                rightTab === 'lyrics'
                  ? 'bg-white/12 text-[#F4FAF8]'
                  : 'text-[#84A095] hover:text-[#EDF5F2]'
              }`}
            >
              <AlignLeft size={14} />
              Текст LRC
            </button>
          </div>

          <span className="text-xs text-[#7C978C] tabular-nums whitespace-nowrap">
            {queueTracks.length} треков · {formatTotalDuration(totalQueueSec)}
          </span>
        </div>

        {rightTab === 'queue' ? (
          <div className="flex-1 overflow-y-auto glass-scroll pr-1 flex flex-col gap-1.5">
            {queueTracks.length === 0 ? (
              <div className="py-12 text-center text-sm text-[#7C978C]">Очередь пуста.</div>
            ) : (
              queueTracks.map((track, idx) => {
                const active = track.id === currentTrack.id;
                return (
                  <div
                    key={`${track.id}-${idx}`}
                    className={`track-row-opt flex items-center gap-3 p-2.5 rounded-2xl transition-colors ${
                      active
                        ? 'bg-white/10 border border-white/14'
                        : 'border border-transparent hover:bg-white/5'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onSelectTrack(track.id)}
                      className="flex items-center gap-3.5 flex-1 min-w-0 text-left cursor-pointer"
                    >
                      <CoverArt
                        src={track.coverUrl}
                        alt={track.title}
                        accentColor={track.accentColor}
                        accentSecondary={track.accentSecondary}
                        className="w-12 h-12 rounded-xl shrink-0"
                        iconSize={18}
                      />
                      <div className="min-w-0 flex-1">
                        <div
                          className={`text-sm font-medium truncate ${
                            active ? 'text-[#9AF5D0]' : 'text-[#EDF5F2]'
                          }`}
                        >
                          {track.title}
                        </div>
                        <div className="text-xs text-[#7C978C] truncate mt-0.5">
                          {track.artist}
                        </div>
                      </div>
                    </button>

                    <span className="text-xs font-mono text-[#7C978C] tabular-nums shrink-0 mr-1">
                      {formatTime(track.durationSec)}
                    </span>

                    <div className="flex items-center gap-0.5 shrink-0">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => onMoveQueueItem(idx, idx - 1)}
                        aria-label={`Поднять «${track.title}» выше`}
                        className="w-7 h-7 rounded-lg flex items-center justify-center text-[#7C978C] hover:text-[#EDF5F2] hover:bg-white/8 disabled:opacity-25 cursor-pointer"
                      >
                        <ArrowUp size={13} />
                      </button>
                      <button
                        type="button"
                        disabled={idx === queueTracks.length - 1}
                        onClick={() => onMoveQueueItem(idx, idx + 1)}
                        aria-label={`Опустить «${track.title}» ниже`}
                        className="w-7 h-7 rounded-lg flex items-center justify-center text-[#7C978C] hover:text-[#EDF5F2] hover:bg-white/8 disabled:opacity-25 cursor-pointer"
                      >
                        <ArrowDown size={13} />
                      </button>
                      <button
                        type="button"
                        onClick={() => onRemoveFromQueue(track.id)}
                        aria-label={`Убрать «${track.title}» из очереди`}
                        className="w-7 h-7 rounded-lg flex items-center justify-center text-[#7C978C] hover:text-rose-300 hover:bg-rose-500/10 cursor-pointer"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        ) : (
          <div
            ref={lyricsScrollRef}
            className="flex-1 overflow-y-auto glass-scroll lyrics-fade pr-2 pb-8 flex flex-col gap-2.5"
          >
            {lyricsLoading ? (
              <div className="flex-1 flex items-center justify-center gap-2 py-12 text-sm text-[#8AA399]">
                <Loader2 size={16} className="animate-spin text-[#9AF5D0]" />
                <span>Поиск синхронного текста в LRCLIB...</span>
              </div>
            ) : lrcLines.length > 0 ? (
              <>
                {remoteLyrics && localLrcLines.length === 0 && (
                  <p className="text-[11px] text-[#6F8B80] px-2.5">
                    Найдено в LRCLIB · {remoteLyrics.artistName} — {remoteLyrics.trackName}
                  </p>
                )}
                {lrcLines.map((line, idx) => {
                  const isActive = idx === activeLrcIndex;
                  const isPast = activeLrcIndex >= 0 && idx < activeLrcIndex;
                  return (
                    <button
                      key={`${line.timeSec}-${idx}`}
                      data-lrc-idx={idx}
                      type="button"
                      onClick={() => onSeek(line.timeSec)}
                      className={`w-full text-left flex items-baseline gap-3 px-2.5 py-1.5 rounded-xl transition-colors cursor-pointer ${
                        isActive
                          ? 'text-[#F4FAF8] font-semibold text-base bg-white/8'
                          : isPast
                            ? 'text-[#607A70] text-sm hover:text-[#B9D1C7]'
                            : 'text-[#88A398] text-sm hover:text-[#EDF5F2]'
                      }`}
                    >
                      <span className="font-mono text-[11px] tabular-nums opacity-60 shrink-0 w-10">
                        {formatTime(line.timeSec)}
                      </span>
                      <span className="leading-snug">{line.text}</span>
                    </button>
                  );
                })}
              </>
            ) : remoteLyrics?.plainLyrics ? (
              <div className="flex flex-col gap-2 px-2">
                <p className="text-[11px] text-[#6F8B80]">
                  Обычный текст из LRCLIB (без таймкодов)
                </p>
                <pre className="whitespace-pre-wrap font-sans text-sm text-[#C7DDD4] leading-relaxed">
                  {remoteLyrics.plainLyrics}
                </pre>
              </div>
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center text-center py-12 gap-3 text-sm text-[#7C978C]">
                <p>
                  {lyricsNotFound
                    ? 'Для этого трека текст не найден в базе LRCLIB.'
                    : 'Для этой записи нет локального файла .lrc.'}
                </p>
                <button
                  type="button"
                  onClick={handleManualLyricsSearch}
                  className="px-4 py-2 rounded-xl text-xs font-medium bg-white/8 hover:bg-white/14 text-[#9AF5D0] transition-colors cursor-pointer"
                >
                  Найти текст в LRCLIB
                </button>
              </div>
            )}
          </div>
        )}
      </aside>
    </div>
  );
});

PlayerView.displayName = 'PlayerView';
