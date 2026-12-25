import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Disc3,
  Download,
  Library,
  Pause,
  Play,
  Settings,
  Sliders,
  SkipBack,
  SkipForward,
} from 'lucide-react';
import { CoverArt } from './components/CoverArt';
import { CueModal } from './components/CueModal';
import { DiscoverView } from './components/DiscoverView';
import { EqualizerView } from './components/EqualizerView';
import { LibraryView } from './components/LibraryView';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PlayerView } from './components/PlayerView';
import { PWAInstallButton } from './components/PWAInstallButton';
import { SettingsView } from './components/SettingsView';
import { extractFormatFromFileName } from './core/codecCheck';
import { extractDominantColor } from './core/dominantColor';
import {
  computeNextIndex,
  computePrevIndex,
  formatTime,
  moveQueueItem,
} from './core/parsers';
import { EQ_PRESETS, INITIAL_TRACKS } from './core/seedData';
import { loadStoredState, saveStoredState } from './core/storage';
import type {
  EqState,
  NavRoute,
  PlayerSettings,
  Playlist,
  RepeatMode,
  ReplayGainMode,
  Track,
} from './core/types';
import { EmeraldAudioEngine } from './playback/audioEngine';

const NAV_ITEMS: Array<{ id: NavRoute; label: string; icon: React.FC<{ size?: number }> }> = [
  { id: 'player', label: 'Плеер', icon: Disc3 },
  { id: 'library', label: 'Фонотека', icon: Library },
  { id: 'discover', label: 'Скачать', icon: Download },
  { id: 'equalizer', label: 'Эквалайзер', icon: Sliders },
];

export function App() {
  const initialStored = useMemo(() => loadStoredState(), []);

  const [route, setRoute] = useState<NavRoute>('player');
  const [tracks, setTracks] = useState<Track[]>(INITIAL_TRACKS);
  const [playlists, setPlaylists] = useState<Playlist[]>(initialStored.playlists);
  const [favoriteIds, setFavoriteIds] = useState<string[]>(initialStored.favoriteIds);
  const [queueIds, setQueueIds] = useState<string[]>(initialStored.queueIds);
  const [currentTrackId, setCurrentTrackId] = useState<string | null>(initialStored.currentTrackId);

  const [eq, setEq] = useState<EqState>(initialStored.eq);
  const [settings, setSettings] = useState<PlayerSettings>(initialStored.settings);

  const [isPlaying, setIsPlaying] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [currentTimeSec, setCurrentTimeSec] = useState(0);
  const [durationSec, setDurationSec] = useState(INITIAL_TRACKS[0].durationSec);
  const [shuffle, setShuffle] = useState(false);
  const [repeatMode, setRepeatMode] = useState<RepeatMode>('all');
  const [playbackError, setPlaybackError] = useState<string | null>(null);
  const [cueModalOpen, setCueModalOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const [sleepRemainingSec, setSleepRemainingSec] = useState<number | null>(null);
  const [sleepEndOfTrack, setSleepEndOfTrack] = useState(false);
  const [dominantColor, setDominantColor] = useState('#20B982');

  const engineRef = useRef<EmeraldAudioEngine | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const stateRef = useRef({
    queueIds,
    currentTrackId,
    repeatMode,
    shuffle,
    tracks,
    sleepEndOfTrack,
  });

  stateRef.current = {
    queueIds,
    currentTrackId,
    repeatMode,
    shuffle,
    tracks,
    sleepEndOfTrack,
  };

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2400);
  }, []);

  const currentTrack = useMemo(
    () => tracks.find((t) => t.id === currentTrackId) ?? tracks[0] ?? null,
    [tracks, currentTrackId]
  );

  useEffect(() => {
    const fallback = currentTrack?.accentColor ?? '#20B982';
    if (!settings.adaptiveBackdrop || !currentTrack?.coverUrl) {
      setDominantColor(fallback);
      return;
    }
    let cancelled = false;
    void extractDominantColor(currentTrack.coverUrl, fallback).then((hex) => {
      if (!cancelled) setDominantColor(hex);
    });
    return () => {
      cancelled = true;
    };
  }, [currentTrack?.coverUrl, currentTrack?.accentColor, settings.adaptiveBackdrop]);

  const queueTracks = useMemo(
    () =>
      queueIds
        .map((id) => tracks.find((t) => t.id === id))
        .filter((t): t is Track => Boolean(t)),
    [queueIds, tracks]
  );

  useEffect(() => {
    saveStoredState({
      playlists,
      favoriteIds,
      eq,
      settings,
      queueIds: queueIds.filter((id) => INITIAL_TRACKS.some((t) => t.id === id)),
      currentTrackId: INITIAL_TRACKS.some((t) => t.id === currentTrackId)
        ? currentTrackId
        : INITIAL_TRACKS[0].id,
    });
  }, [playlists, favoriteIds, eq, settings, queueIds, currentTrackId]);

  const advanceQueueTrack = useCallback(
    (allowCrossfade: boolean): boolean => {
      const snap = stateRef.current;
      const currentIdx = snap.queueIds.indexOf(snap.currentTrackId ?? '');
      const nextIdx = computeNextIndex(
        currentIdx,
        snap.queueIds.length,
        snap.repeatMode,
        snap.shuffle,
        Math.random()
      );
      if (nextIdx >= 0) {
        const nextId = snap.queueIds[nextIdx];
        const nextTrack = snap.tracks.find((t) => t.id === nextId);
        if (nextTrack && engineRef.current) {
          setCurrentTrackId(nextId);
          setCurrentTimeSec(0);
          setDurationSec(nextTrack.durationSec);
          setPlaybackError(null);
          engineRef.current.loadTrack(nextTrack, true, allowCrossfade);
          setIsPlaying(true);
          return true;
        }
      }
      return false;
    },
    []
  );

  const handleTrackEnded = useCallback(() => {
    const snap = stateRef.current;
    if (snap.sleepEndOfTrack) {
      setSleepEndOfTrack(false);
      engineRef.current?.setSleepFadeFactor(1);
      setIsPlaying(false);
      showToast('Таймер сна: воспроизведение остановлено');
      return;
    }

    if (!advanceQueueTrack(false)) {
      setIsPlaying(false);
    }
  }, [advanceQueueTrack, showToast]);

  const handleCrossfadeNext = useCallback(() => {
    // When "stop at end of track" is armed, let current track fade out and finish cleanly
    if (stateRef.current.sleepEndOfTrack) return;
    advanceQueueTrack(true);
  }, [advanceQueueTrack]);

  useEffect(() => {
    const engine = new EmeraldAudioEngine(eq, {
      onTimeUpdate: (pos, dur) => {
        setCurrentTimeSec(pos);
        if (dur > 0) setDurationSec(dur);
      },
      onEnded: handleTrackEnded,
      onCrossfadeNext: handleCrossfadeNext,
      onError: (msg) => {
        setIsPlaying(false);
        setIsBuffering(false);
        setPlaybackError(msg);
      },
      onReady: (dur) => {
        if (dur > 0) setDurationSec(dur);
      },
      onBuffering: (flag) => setIsBuffering(flag),
    });

    engine.setVolume(settings.volume, settings.muted);
    engine.setReplayGainMode(settings.replayGainMode);
    engine.setCrossfade(settings.crossfadeSec, settings.gapless);
    engineRef.current = engine;

    const initialTrack =
      INITIAL_TRACKS.find((t) => t.id === initialStored.currentTrackId) ?? INITIAL_TRACKS[0];
    if (initialTrack) {
      engine.loadTrack(initialTrack, false, false);
      setDurationSec(initialTrack.durationSec);
    }

    return () => {
      engine.dispose();
      engineRef.current = null;
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    engineRef.current?.updateCallbacks({
      onTimeUpdate: (pos, dur) => {
        setCurrentTimeSec(pos);
        if (dur > 0) setDurationSec(dur);
      },
      onEnded: handleTrackEnded,
      onCrossfadeNext: handleCrossfadeNext,
      onError: (msg) => {
        setIsPlaying(false);
        setIsBuffering(false);
        setPlaybackError(msg);
      },
      onReady: (dur) => {
        if (dur > 0) setDurationSec(dur);
      },
      onBuffering: (flag) => setIsBuffering(flag),
    });
  }, [handleTrackEnded, handleCrossfadeNext]);

  useEffect(() => {
    engineRef.current?.setEqState(eq);
  }, [eq]);

  useEffect(() => {
    engineRef.current?.setVolume(settings.volume, settings.muted);
  }, [settings.volume, settings.muted]);

  useEffect(() => {
    engineRef.current?.setReplayGainMode(settings.replayGainMode);
  }, [settings.replayGainMode]);

  useEffect(() => {
    engineRef.current?.setCrossfade(settings.crossfadeSec, settings.gapless);
  }, [settings.crossfadeSec, settings.gapless]);

  useEffect(() => {
    if (sleepRemainingSec === null) return;
    if (sleepRemainingSec <= 0) {
      setSleepRemainingSec(null);
      engineRef.current?.pause();
      engineRef.current?.setSleepFadeFactor(1);
      setIsPlaying(false);
      showToast('Таймер сна: воспроизведение остановлено');
      return;
    }
    const timer = window.setInterval(() => {
      setSleepRemainingSec((prev) => (prev !== null ? Math.max(0, prev - 1) : null));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [sleepRemainingSec, showToast]);

  // Smooth volume attenuation during the final 10s of sleep countdown or "end of track"
  useEffect(() => {
    if (sleepRemainingSec !== null) {
      const factor = sleepRemainingSec <= 10 ? Math.max(0, sleepRemainingSec / 10) : 1;
      engineRef.current?.setSleepFadeFactor(factor);
      return;
    }
    if (sleepEndOfTrack && isPlaying && durationSec > 0) {
      const remaining = Math.max(0, durationSec - currentTimeSec);
      const factor = remaining <= 10 ? remaining / 10 : 1;
      engineRef.current?.setSleepFadeFactor(factor);
      return;
    }
    engineRef.current?.setSleepFadeFactor(1);
  }, [sleepRemainingSec, sleepEndOfTrack, isPlaying, currentTimeSec, durationSec]);

  const getAnalyser = useCallback(() => engineRef.current?.getAnalyser() ?? null, []);

  const playTrackById = useCallback(
    (trackId: string, contextTrackIds?: string[], forceAutoplay?: boolean) => {
      const target = stateRef.current.tracks.find((t) => t.id === trackId);
      if (!target || !engineRef.current) return;
      if (contextTrackIds && contextTrackIds.length > 0) {
        setQueueIds(contextTrackIds);
      } else {
        setQueueIds((prev) => (prev.includes(trackId) ? prev : [...prev, trackId]));
      }
      const shouldPlay = forceAutoplay ?? settings.autoplayOnSelect;
      setCurrentTrackId(trackId);
      setCurrentTimeSec(target.cueStartSec ?? 0);
      setDurationSec(target.durationSec);
      setPlaybackError(null);
      engineRef.current.loadTrack(target, shouldPlay);
      setIsPlaying(shouldPlay);
    },
    [settings.autoplayOnSelect]
  );

  const handleAddRemoteTrack = useCallback(
    (track: Track, autoplay: boolean) => {
      setTracks((prev) => (prev.some((t) => t.id === track.id) ? prev : [track, ...prev]));
      setQueueIds((prev) => (prev.includes(track.id) ? prev : [track.id, ...prev]));
      if (autoplay && engineRef.current) {
        setCurrentTrackId(track.id);
        setCurrentTimeSec(0);
        setDurationSec(track.durationSec);
        setPlaybackError(null);
        engineRef.current.loadTrack(track, true);
        setIsPlaying(true);
        setRoute('player');
      } else {
        showToast(`«${track.title}» добавлен в фонотеку`);
      }
    },
    [showToast]
  );

  const handleTogglePlay = useCallback(() => {
    if (!engineRef.current || !currentTrack) return;
    if (isPlaying) {
      engineRef.current.pause();
      setIsPlaying(false);
    } else {
      setPlaybackError(null);
      engineRef.current.play();
      setIsPlaying(true);
    }
  }, [isPlaying, currentTrack]);

  const handleNext = useCallback(() => {
    const snap = stateRef.current;
    const currentIdx = snap.queueIds.indexOf(snap.currentTrackId ?? '');
    const nextIdx = computeNextIndex(
      currentIdx,
      snap.queueIds.length,
      snap.repeatMode === 'one' ? 'all' : snap.repeatMode,
      snap.shuffle,
      Math.random()
    );
    if (nextIdx >= 0 && snap.queueIds[nextIdx]) {
      playTrackById(snap.queueIds[nextIdx], undefined, true);
    }
  }, [playTrackById]);

  const handlePrev = useCallback(() => {
    if (currentTimeSec > 4) {
      engineRef.current?.seek(0);
      return;
    }
    const snap = stateRef.current;
    const currentIdx = snap.queueIds.indexOf(snap.currentTrackId ?? '');
    const prevIdx = computePrevIndex(currentIdx, snap.queueIds.length, snap.repeatMode);
    if (prevIdx >= 0 && snap.queueIds[prevIdx]) {
      playTrackById(snap.queueIds[prevIdx], undefined, true);
    }
  }, [currentTimeSec, playTrackById]);

  useEffect(() => {
    engineRef.current?.setMediaActionHandlers({
      onPlay: () => {
        setPlaybackError(null);
        engineRef.current?.play();
        setIsPlaying(true);
      },
      onPause: () => {
        engineRef.current?.pause();
        setIsPlaying(false);
      },
      onStop: () => {
        engineRef.current?.pause();
        engineRef.current?.seek(0);
        setIsPlaying(false);
      },
      onPrev: handlePrev,
      onNext: handleNext,
      onSeekTo: (sec) => engineRef.current?.seek(sec),
    });
  }, [handlePrev, handleNext]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || target?.isContentEditable) {
        return;
      }

      if (e.code === 'Space') {
        e.preventDefault();
        handleTogglePlay();
      } else if (e.code === 'ArrowRight') {
        engineRef.current?.seek(currentTimeSec + 5);
      } else if (e.code === 'ArrowLeft') {
        engineRef.current?.seek(Math.max(0, currentTimeSec - 5));
      } else if (e.key.toLowerCase() === 'm') {
        setSettings((prev) => ({ ...prev, muted: !prev.muted }));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleTogglePlay, currentTimeSec]);

  const handleImportFiles = useCallback(
    (files: FileList) => {
      const imported: Track[] = [];
      const now = Date.now();
      Array.from(files).forEach((file, idx) => {
        const format = extractFormatFromFileName(file.name);
        const cleanTitle = file.name.replace(/\.[^/.]+$/, '');
        const objectUrl = URL.createObjectURL(file);
        imported.push({
          id: `local-${now}-${idx}`,
          title: cleanTitle,
          artist: 'Локальный файл',
          album: 'Импортировано с устройства',
          durationSec: 180,
          format,
          accentColor: '#20B982',
          accentSecondary: '#0A1A16',
          source: 'local',
          objectUrl,
          replayGainTrackDb: 0,
          replayGainAlbumDb: 0,
          addedAt: now + idx,
        });
      });

      if (imported.length > 0) {
        setTracks((prev) => [...imported, ...prev]);
        setQueueIds((prev) => [...imported.map((t) => t.id), ...prev]);
        showToast(`Добавлено файлов: ${imported.length}`);
      }
    },
    [showToast]
  );

  const handleImportCueTracks = useCallback(
    (newTracks: Track[]) => {
      setTracks((prev) => [...newTracks, ...prev]);
      setQueueIds((prev) => [...newTracks.map((t) => t.id), ...prev]);
      showToast(`CUE разделён на ${newTracks.length} треков`);
    },
    [showToast]
  );

  const handleToggleFavorite = useCallback((trackId: string) => {
    setFavoriteIds((prev) =>
      prev.includes(trackId) ? prev.filter((id) => id !== trackId) : [...prev, trackId]
    );
  }, []);

  const handleAddToQueue = useCallback(
    (trackId: string) => {
      setQueueIds((prev) => (prev.includes(trackId) ? prev : [...prev, trackId]));
      showToast('Трек добавлен в очередь');
    },
    [showToast]
  );

  const handleMoveQueue = useCallback((fromIdx: number, toIdx: number) => {
    setQueueIds((prev) => moveQueueItem(prev, fromIdx, toIdx));
  }, []);

  const handleRemoveFromQueue = useCallback((trackId: string) => {
    setQueueIds((prev) => prev.filter((id) => id !== trackId));
  }, []);

  const handleCreatePlaylist = useCallback(
    (name: string, description: string) => {
      const now = Date.now();
      setPlaylists((prev) => [
        {
          id: `pl-${now}`,
          name,
          description,
          trackIds: [],
          createdAt: now,
          updatedAt: now,
        },
        ...prev,
      ]);
      showToast(`Плейлист «${name}» создан`);
    },
    [showToast]
  );

  const handleDeletePlaylist = useCallback(
    (playlistId: string) => {
      setPlaylists((prev) => prev.filter((p) => p.id !== playlistId));
      showToast('Плейлист удалён');
    },
    [showToast]
  );

  const handleAddTrackToPlaylist = useCallback(
    (playlistId: string, trackId: string) => {
      setPlaylists((prev) =>
        prev.map((pl) =>
          pl.id === playlistId && !pl.trackIds.includes(trackId)
            ? { ...pl, trackIds: [...pl.trackIds, trackId], updatedAt: Date.now() }
            : pl
        )
      );
      showToast('Добавлено в плейлист');
    },
    [showToast]
  );

  const handleRemoveTrackFromPlaylist = useCallback((playlistId: string, trackId: string) => {
    setPlaylists((prev) =>
      prev.map((pl) =>
        pl.id === playlistId
          ? {
              ...pl,
              trackIds: pl.trackIds.filter((id) => id !== trackId),
              updatedAt: Date.now(),
            }
          : pl
      )
    );
  }, []);

  const handleSelectEqPreset = useCallback((presetId: string) => {
    const found = EQ_PRESETS.find((p) => p.id === presetId);
    if (!found) return;
    setEq((prev) => ({
      ...prev,
      presetId: found.id,
      preampDb: found.preampDb,
      bands: [...found.bands],
    }));
  }, []);

  const handleSetSleepTimer = useCallback(
    (minutes: number | 'track' | null) => {
      engineRef.current?.setSleepFadeFactor(1);
      if (minutes === null) {
        setSleepRemainingSec(null);
        setSleepEndOfTrack(false);
        showToast('Таймер сна выключен');
      } else if (minutes === 'track') {
        setSleepRemainingSec(null);
        setSleepEndOfTrack(true);
        showToast('Остановка в конце текущего трека');
      } else {
        setSleepEndOfTrack(false);
        setSleepRemainingSec(minutes * 60);
        showToast(`Таймер сна установлен на ${minutes} мин`);
      }
    },
    [showToast]
  );

  const handleUpdateSettings = useCallback((partial: Partial<PlayerSettings>) => {
    setSettings((prev) => ({ ...prev, ...partial }));
  }, []);

  const handleSetReplayGainMode = useCallback((mode: ReplayGainMode) => {
    setSettings((prev) => ({ ...prev, replayGainMode: mode }));
  }, []);

  const blurClass = `glass-blur-${settings.blurQuality}`;
  const sleepLabel = sleepEndOfTrack
    ? 'До конца трека'
    : sleepRemainingSec !== null
      ? `${Math.ceil(sleepRemainingSec / 60)} мин`
      : null;

  const miniProgressPct = currentTrack
    ? Math.min(100, (currentTimeSec / Math.max(durationSec || currentTrack.durationSec, 1)) * 100)
    : 0;

  return (
    <div
      className={`min-h-screen w-full relative flex flex-col bg-[#020504] text-[#EDF5F2] ${blurClass}`}
    >
      {/* Ultra-lightweight obsidian radial sheen driven by 1x1 dominant cover color */}
      {settings.adaptiveBackdrop && (
        <div
          aria-hidden="true"
          className="fixed inset-0 pointer-events-none z-0 transition-colors duration-700"
          style={{
            background: `radial-gradient(65vmax circle at 18% 12%, ${dominantColor}1f 0%, transparent 72%), radial-gradient(70vmax circle at 84% 88%, ${currentTrack?.accentSecondary ?? '#0D211B'}44 0%, transparent 74%)`,
          }}
        />
      )}

      {/* Clean 3-zone Top Header (no heavy backdrop blur for buttery scroll) */}
      <header className="sticky top-0 z-30 border-b border-white/10 bg-[#020504]/92">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-12 md:h-15 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => setRoute('player')}
            className="text-base sm:text-lg font-semibold tracking-tight text-[#F4FAF8] whitespace-nowrap shrink-0 cursor-pointer"
          >
            Emerald Player
          </button>

          <nav
            className="hidden md:flex items-center gap-6 text-sm font-medium"
            aria-label="Основная навигация"
          >
            {NAV_ITEMS.map((item) => {
              const active = route === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setRoute(item.id)}
                  className={`py-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer border-b-2 ${
                    active
                      ? 'text-[#9AF5D0] border-[#9AF5D0]'
                      : 'text-[#84A095] border-transparent hover:text-[#F4FAF8]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <PWAInstallButton compact />
            <button
              type="button"
              onClick={() => setRoute('settings')}
              aria-label="Настройки"
              className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                route === 'settings'
                  ? 'bg-white/14 text-[#9AF5D0]'
                  : 'bg-white/6 text-[#D8E7E1] hover:bg-white/12'
              }`}
            >
              <Settings size={14} />
              <span>Настройки</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="relative z-10 flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-20 md:pb-12 flex flex-col gap-6">
        {/* Sleek pill-shaped mini-player inspired by Reference 2 */}
        {route !== 'player' && currentTrack && (
          <div className="glass-panel-flat rounded-full px-3.5 py-2 flex items-center justify-between gap-4 relative overflow-hidden">
            <button
              type="button"
              onClick={() => setRoute('player')}
              className="flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer"
            >
              <div
                className="w-10 h-10 rounded-full shrink-0 border border-white/14 overflow-hidden vinyl-spin"
                style={{ animationPlayState: isPlaying ? 'running' : 'paused' }}
              >
                <CoverArt
                  src={currentTrack.coverUrl}
                  alt={currentTrack.title}
                  accentColor={currentTrack.accentColor}
                  accentSecondary={currentTrack.accentSecondary}
                  className="w-full h-full rounded-full"
                  iconSize={16}
                />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-sm font-medium text-[#F4FAF8] truncate">
                  {currentTrack.title}
                </div>
                <div className="text-[11px] text-[#7C978C] truncate font-mono tabular-nums">
                  {currentTrack.artist} · {formatTime(currentTimeSec)} / {formatTime(durationSec)}
                </div>
                <div className="h-[2px] w-full max-w-[200px] bg-white/12 rounded-full mt-1 overflow-hidden">
                  <div
                    className="h-full bg-[#9AF5D0]"
                    style={{ width: `${miniProgressPct}%` }}
                  />
                </div>
              </div>
            </button>

            <div className="flex items-center gap-1.5 shrink-0 pr-1">
              <button
                type="button"
                onClick={handlePrev}
                aria-label="Предыдущий трек"
                className="hidden sm:flex w-9 h-9 rounded-full text-[#9AB3A9] hover:text-[#F4FAF8] hover:bg-white/8 items-center justify-center transition-all active:scale-95 cursor-pointer"
              >
                <SkipBack size={15} />
              </button>
              <button
                type="button"
                onClick={handleTogglePlay}
                aria-label={isPlaying ? 'Пауза' : 'Воспроизвести'}
                className="glass-circle-btn active:scale-95 w-10 h-10 rounded-full text-[#F4FAF8] flex items-center justify-center cursor-pointer"
              >
                {isPlaying ? (
                  <Pause size={15} />
                ) : (
                  <Play size={15} className="translate-x-0.5" />
                )}
              </button>
              <button
                type="button"
                onClick={handleNext}
                aria-label="Следующий трек"
                className="w-9 h-9 rounded-full text-[#9AB3A9] hover:text-[#F4FAF8] hover:bg-white/8 flex items-center justify-center transition-all active:scale-95 cursor-pointer"
              >
                <SkipForward size={15} />
              </button>
            </div>
          </div>
        )}

        {route === 'player' && (
          <PlayerView
            currentTrack={currentTrack}
            queueTracks={queueTracks}
            isPlaying={isPlaying}
            isBuffering={isBuffering}
            currentTimeSec={currentTimeSec}
            durationSec={durationSec}
            shuffle={shuffle}
            repeatMode={repeatMode}
            volume={settings.volume}
            muted={settings.muted}
            replayGainMode={settings.replayGainMode}
            showSpectrum={settings.showSpectrum}
            gesturesEnabled={settings.gesturesEnabled}
            isFavorite={currentTrack ? favoriteIds.includes(currentTrack.id) : false}
            dominantColor={dominantColor}
            adaptiveBackdrop={settings.adaptiveBackdrop}
            sleepLabel={sleepLabel}
            playbackError={playbackError}
            getAnalyser={getAnalyser}
            onTogglePlay={handleTogglePlay}
            onPrev={handlePrev}
            onNext={handleNext}
            onSeek={(sec) => engineRef.current?.seek(sec)}
            onToggleShuffle={() => setShuffle((prev) => !prev)}
            onCycleRepeat={() =>
              setRepeatMode((prev) => (prev === 'off' ? 'all' : prev === 'all' ? 'one' : 'off'))
            }
            onVolumeChange={(val) =>
              setSettings((prev) => ({ ...prev, volume: val, muted: val === 0 }))
            }
            onToggleMute={() => setSettings((prev) => ({ ...prev, muted: !prev.muted }))}
            onToggleFavorite={handleToggleFavorite}
            onSelectTrack={(id) => playTrackById(id, undefined, true)}
            onMoveQueueItem={handleMoveQueue}
            onRemoveFromQueue={handleRemoveFromQueue}
            onSetSleepTimer={handleSetSleepTimer}
            onOpenLibrary={() => setRoute('library')}
            onDismissError={() => setPlaybackError(null)}
          />
        )}

        {route === 'library' && (
          <LibraryView
            tracks={tracks}
            playlists={playlists}
            favoriteIds={favoriteIds}
            currentTrackId={currentTrack?.id ?? null}
            isPlaying={isPlaying}
            onPlayTrack={(id, ctx) => playTrackById(id, ctx)}
            onAddToQueue={handleAddToQueue}
            onToggleFavorite={handleToggleFavorite}
            onImportFiles={handleImportFiles}
            onOpenCueModal={() => setCueModalOpen(true)}
            onCreatePlaylist={handleCreatePlaylist}
            onDeletePlaylist={handleDeletePlaylist}
            onAddTrackToPlaylist={handleAddTrackToPlaylist}
            onRemoveTrackFromPlaylist={handleRemoveTrackFromPlaylist}
          />
        )}

        {route === 'discover' && (
          <DiscoverView
            localTracks={tracks}
            onPlayLocalTrack={(id) => {
              playTrackById(id, undefined, true);
              setRoute('player');
            }}
            onAddRemoteTrack={handleAddRemoteTrack}
          />
        )}

        {route === 'equalizer' && (
          <EqualizerView
            eq={eq}
            replayGainMode={settings.replayGainMode}
            currentTrack={currentTrack}
            onUpdateEq={setEq}
            onSelectPreset={handleSelectEqPreset}
            onSetReplayGainMode={handleSetReplayGainMode}
          />
        )}

        {route === 'settings' && (
          <SettingsView
            settings={settings}
            sleepRemainingSec={sleepRemainingSec}
            sleepEndOfTrack={sleepEndOfTrack}
            onUpdateSettings={handleUpdateSettings}
            onSetSleepTimer={handleSetSleepTimer}
          />
        )}
      </main>

      {/* Mobile Bottom Tab Bar (56px + 48px header = 104px = 12.3% of 844px, strictly under 15% cap) */}
      <nav
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-14 bg-[#020504]/95 border-t border-white/10 grid grid-cols-4 items-center"
        aria-label="Мобильная навигация"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = route === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setRoute(item.id)}
              aria-current={active ? 'page' : undefined}
              className={`h-full flex flex-col items-center justify-center gap-0.5 transition-colors cursor-pointer ${
                active ? 'text-[#9AF5D0]' : 'text-[#6F8B80]'
              }`}
            >
              <Icon size={19} />
              <span className="text-[10px] font-medium leading-none">{item.label}</span>
            </button>
          );
        })}
      </nav>

      <CueModal
        isOpen={cueModalOpen}
        onClose={() => setCueModalOpen(false)}
        onImportTracks={handleImportCueTracks}
      />

      <OfflineIndicator />

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-16 md:bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-xl bg-[#0D1A16] border border-white/16 text-xs font-medium text-[#EDF5F2] shadow-2xl whitespace-nowrap"
        >
          {toast}
        </div>
      )}
    </div>
  );
}

export default App;
