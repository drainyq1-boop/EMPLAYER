import React, { useMemo, useRef, useState } from 'react';
import {
  FileSpreadsheet,
  FolderPlus,
  Heart,
  ListPlus,
  Play,
  Plus,
  Trash2,
  Upload,
} from 'lucide-react';
import { formatTime, formatTotalDuration } from '../core/parsers';
import { smartFilterAndSortTracks } from '../core/smartSearch';
import type { Playlist, SortDirection, SortField, Track } from '../core/types';
import { useDebouncedValue } from '../hooks/useDebouncedValue';
import { CoverArt } from './CoverArt';

interface LibraryViewProps {
  tracks: Track[];
  playlists: Playlist[];
  favoriteIds: string[];
  currentTrackId: string | null;
  isPlaying: boolean;
  onPlayTrack: (trackId: string, contextTrackIds?: string[]) => void;
  onAddToQueue: (trackId: string) => void;
  onToggleFavorite: (trackId: string) => void;
  onImportFiles: (files: FileList) => void;
  onOpenCueModal: () => void;
  onCreatePlaylist: (name: string, description: string) => void;
  onDeletePlaylist: (playlistId: string) => void;
  onAddTrackToPlaylist: (playlistId: string, trackId: string) => void;
  onRemoveTrackFromPlaylist: (playlistId: string, trackId: string) => void;
}

const FORMAT_TABS = ['ALL', 'FLAC', 'WAV', 'OPUS', 'ALAC', 'MP3'] as const;

export const LibraryView: React.FC<LibraryViewProps> = React.memo(({
  tracks,
  playlists,
  favoriteIds,
  currentTrackId,
  isPlaying,
  onPlayTrack,
  onAddToQueue,
  onToggleFavorite,
  onImportFiles,
  onOpenCueModal,
  onCreatePlaylist,
  onDeletePlaylist,
  onAddTrackToPlaylist,
  onRemoveTrackFromPlaylist,
}) => {
  const [selectedPlaylistId, setSelectedPlaylistId] = useState<string>('all');
  const [formatFilter, setFormatFilter] = useState<string>('ALL');
  const [sortField, setSortField] = useState<SortField>('title');
  const [sortDirection, setSortDirection] = useState<SortDirection>('asc');
  const [filterText, setFilterText] = useState('');
  const [isCreatingPlaylist, setIsCreatingPlaylist] = useState(false);
  const [newPlaylistName, setNewPlaylistName] = useState('');
  const [newPlaylistDesc, setNewPlaylistDesc] = useState('');
  const [playlistMenuTrackId, setPlaylistMenuTrackId] = useState<string | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const activePlaylist = playlists.find((p) => p.id === selectedPlaylistId) ?? null;

  const baseTracks = useMemo(() => {
    if (selectedPlaylistId === 'favorites') {
      return tracks.filter((t) => favoriteIds.includes(t.id));
    }
    if (activePlaylist) {
      return activePlaylist.trackIds
        .map((id) => tracks.find((t) => t.id === id))
        .filter((t): t is Track => Boolean(t));
    }
    return tracks;
  }, [selectedPlaylistId, activePlaylist, tracks, favoriteIds]);

  const debouncedFilter = useDebouncedValue(filterText, 300);

  const smartResult = useMemo(
    () => smartFilterAndSortTracks(baseTracks, debouncedFilter, formatFilter, sortField, sortDirection),
    [baseTracks, debouncedFilter, formatFilter, sortField, sortDirection]
  );

  const visibleTracks = smartResult.tracks;
  const resolvedLayoutHint = smartResult.resolvedHint;

  const totalDuration = useMemo(
    () => visibleTracks.reduce((sum, t) => sum + t.durationSec, 0),
    [visibleTracks]
  );

  const handlePlaylistSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newPlaylistName.trim();
    if (!trimmed) return;
    onCreatePlaylist(trimmed, newPlaylistDesc.trim());
    setNewPlaylistName('');
    setNewPlaylistDesc('');
    setIsCreatingPlaylist(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      onImportFiles(e.dataTransfer.files);
    }
  };

  return (
    <div
      className="flex flex-col gap-6"
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragOver(true);
      }}
      onDragLeave={() => setIsDragOver(false)}
      onDrop={handleDrop}
    >
      {/* Header + Import actions */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-semibold text-[#F1FAF6] tracking-tight">
            {selectedPlaylistId === 'favorites'
              ? 'Избранные треки'
              : activePlaylist
                ? activePlaylist.name
                : 'Фонотека'}
          </h1>
          <p className="text-sm text-[#9CB8AD] mt-1 tabular-nums">
            {visibleTracks.length} {visibleTracks.length === 1 ? 'трек' : 'треков'}
            <span className="mx-2" aria-hidden="true">·</span>
            {formatTotalDuration(totalDuration)}
            {activePlaylist?.description && (
              <>
                <span className="mx-2" aria-hidden="true">·</span>
                <span>{activePlaylist.description}</span>
              </>
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <input
            ref={fileInputRef}
            type="file"
            accept="audio/*,.mp3,.flac,.wav,.ogg,.opus,.m4a,.aac,.alac,.wma,.ape,.mid,.midi"
            multiple
            tabIndex={-1}
            aria-hidden="true"
            className="hidden"
            onChange={(e) => {
              if (e.target.files && e.target.files.length > 0) {
                onImportFiles(e.target.files);
                e.target.value = '';
              }
            }}
          />
          <button
            type="button"
            onClick={onOpenCueModal}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-medium bg-white/7 hover:bg-white/12 text-[#E9F5F0] transition-colors cursor-pointer whitespace-nowrap"
          >
            <FileSpreadsheet size={15} />
            Разделить CUE
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold bg-[#20B982] hover:bg-[#31CD94] text-[#05120D] transition-colors cursor-pointer whitespace-nowrap"
          >
            <Upload size={15} />
            Добавить аудио
          </button>
        </div>
      </div>

      {isDragOver && (
        <div className="rounded-2xl border-2 border-dashed border-[#9AF5D0] bg-[#20B982]/14 p-6 text-center text-sm font-medium text-[#9AF5D0]">
          Отпустите аудиофайлы, чтобы добавить их в фонотеку Emerald Player
        </div>
      )}

      {/* Playlists selector strip */}
      <div className="glass-panel rounded-3xl p-4 sm:p-5 flex flex-col gap-4">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => setSelectedPlaylistId('all')}
              className={`px-3.5 py-2 rounded-xl text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                selectedPlaylistId === 'all'
                  ? 'bg-[#20B982]/22 text-[#9AF5D0]'
                  : 'text-[#9CB8AD] hover:text-[#E9F5F0] hover:bg-white/6'
              }`}
            >
              Все треки ({tracks.length})
            </button>
            <button
              type="button"
              onClick={() => setSelectedPlaylistId('favorites')}
              className={`px-3.5 py-2 rounded-xl text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                selectedPlaylistId === 'favorites'
                  ? 'bg-[#20B982]/22 text-[#9AF5D0]'
                  : 'text-[#9CB8AD] hover:text-[#E9F5F0] hover:bg-white/6'
              }`}
            >
              Избранное ({favoriteIds.length})
            </button>
            {playlists.map((pl) => (
              <button
                key={pl.id}
                type="button"
                onClick={() => setSelectedPlaylistId(pl.id)}
                className={`px-3.5 py-2 rounded-xl text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  selectedPlaylistId === pl.id
                    ? 'bg-[#20B982]/22 text-[#9AF5D0]'
                    : 'text-[#9CB8AD] hover:text-[#E9F5F0] hover:bg-white/6'
                }`}
              >
                {pl.name} ({pl.trackIds.length})
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {activePlaylist && (
              <button
                type="button"
                onClick={() => {
                  onDeletePlaylist(activePlaylist.id);
                  setSelectedPlaylistId('all');
                }}
                aria-label={`Удалить плейлист «${activePlaylist.name}»`}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium text-rose-300/90 hover:bg-rose-500/12 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Trash2 size={14} />
                Удалить
              </button>
            )}
            <button
              type="button"
              onClick={() => setIsCreatingPlaylist((prev) => !prev)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium bg-white/6 hover:bg-white/12 text-[#E9F5F0] transition-colors cursor-pointer whitespace-nowrap"
            >
              <FolderPlus size={14} />
              Новый плейлист
            </button>
          </div>
        </div>

        {isCreatingPlaylist && (
          <form
            onSubmit={handlePlaylistSubmit}
            className="flex flex-col sm:flex-row gap-2.5 pt-3 border-t border-[#9AF5D0]/10"
          >
            <input
              type="text"
              value={newPlaylistName}
              onChange={(e) => setNewPlaylistName(e.target.value)}
              placeholder="Название плейлиста"
              aria-label="Название плейлиста"
              required
              className="flex-1 rounded-xl bg-[#071510]/80 border border-[#9AF5D0]/18 px-3.5 py-2 text-sm text-[#E9F5F0] placeholder:text-[#6E8F82]"
            />
            <input
              type="text"
              value={newPlaylistDesc}
              onChange={(e) => setNewPlaylistDesc(e.target.value)}
              placeholder="Короткое описание (необязательно)"
              aria-label="Описание плейлиста"
              className="flex-1 rounded-xl bg-[#071510]/80 border border-[#9AF5D0]/18 px-3.5 py-2 text-sm text-[#E9F5F0] placeholder:text-[#6E8F82]"
            />
            <button
              type="submit"
              className="px-4 py-2 rounded-xl text-xs font-semibold bg-[#20B982] text-[#05120D] hover:bg-[#31CD94] transition-colors cursor-pointer whitespace-nowrap"
            >
              Создать
            </button>
            <button
              type="button"
              onClick={() => setIsCreatingPlaylist(false)}
              className="px-3 py-2 rounded-xl text-xs text-[#9CB8AD] hover:text-[#E9F5F0] cursor-pointer whitespace-nowrap"
            >
              Отмена
            </button>
          </form>
        )}

        {/* Filter & Sort controls */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pt-3 border-t border-[#9AF5D0]/10">
          <div className="flex items-center gap-1 p-1 rounded-xl bg-[#071510]/65 border border-[#9AF5D0]/10 overflow-x-auto w-fit max-w-full">
            {FORMAT_TABS.map((fmt) => (
              <button
                key={fmt}
                type="button"
                onClick={() => setFormatFilter(fmt)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  formatFilter === fmt
                    ? 'bg-[#20B982]/22 text-[#9AF5D0]'
                    : 'text-[#84A497] hover:text-[#E9F5F0]'
                }`}
              >
                {fmt === 'ALL' ? 'Все' : fmt}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            <input
              type="search"
              value={filterText}
              onChange={(e) => setFilterText(e.target.value)}
              placeholder="Фильтр по фонотеке"
              aria-label="Фильтр библиотеки"
              className="w-full sm:w-60 rounded-xl bg-[#071510]/70 border border-[#9AF5D0]/14 px-3 py-2 text-xs text-[#E9F5F0] placeholder:text-[#6E8F82]"
            />
            <select
              value={sortField}
              onChange={(e) => setSortField(e.target.value as SortField)}
              aria-label="Сортировка"
              className="rounded-xl bg-[#071510]/70 border border-[#9AF5D0]/14 px-3 py-2 text-xs text-[#E9F5F0]"
            >
              <option value="title">По названию</option>
              <option value="artist">По исполнителю</option>
              <option value="album">По альбому</option>
              <option value="duration">По длительности</option>
            </select>
            <button
              type="button"
              onClick={() => setSortDirection((prev) => (prev === 'asc' ? 'desc' : 'asc'))}
              className="px-3 py-2 rounded-xl bg-[#071510]/70 border border-[#9AF5D0]/14 text-xs text-[#9AF5D0] hover:bg-white/6 transition-colors cursor-pointer whitespace-nowrap"
            >
              {sortDirection === 'asc' ? 'А–Я' : 'Я–А'}
            </button>
          </div>
        </div>
        {resolvedLayoutHint && (
          <p className="text-xs text-[#9AF5D0]/80">
            Умный поиск: найдено по раскладке <span className="font-medium">«{resolvedLayoutHint}»</span>
          </p>
        )}
      </div>

      {/* Track List */}
      <div className="glass-panel rounded-3xl overflow-hidden">
        {visibleTracks.length === 0 ? (
          <div className="p-12 text-center flex flex-col items-center gap-2 text-sm text-[#84A497]">
            <p className="text-[#E9F5F0] font-medium">Треки не найдены</p>
            <p>Измените фильтр или добавьте локальные аудиофайлы с устройства.</p>
          </div>
        ) : (
          <div className="divide-y divide-[#9AF5D0]/8">
            {visibleTracks.map((track, idx) => {
              const active = track.id === currentTrackId;
              const isFav = favoriteIds.includes(track.id);
              const menuOpen = playlistMenuTrackId === track.id;

              return (
                <div
                  key={track.id}
                  className={`flex items-center gap-3 sm:gap-4 px-4 sm:px-6 py-3.5 transition-colors relative ${
                    active ? 'bg-[#20B982]/10' : 'hover:bg-white/4'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() =>
                      onPlayTrack(
                        track.id,
                        visibleTracks.map((t) => t.id)
                      )
                    }
                    className="flex items-center gap-3 sm:gap-4 flex-1 min-w-0 text-left cursor-pointer"
                    aria-label={`Воспроизвести «${track.title}» — ${track.artist}`}
                  >
                    <span className="hidden sm:inline-flex w-6 font-mono text-xs text-[#739487] tabular-nums justify-center shrink-0">
                      {active && isPlaying ? (
                        <Play size={13} fill="#9AF5D0" className="text-[#9AF5D0]" />
                      ) : (
                        idx + 1
                      )}
                    </span>
                    <CoverArt
                      src={track.coverUrl}
                      alt={track.title}
                      accentColor={track.accentColor}
                      accentSecondary={track.accentSecondary}
                      className="w-11 h-11 rounded-xl shrink-0"
                      iconSize={18}
                    />
                    <div className="min-w-0 flex-1">
                      <div
                        className={`text-sm font-medium truncate ${
                          active ? 'text-[#9AF5D0]' : 'text-[#F1FAF6]'
                        }`}
                      >
                        {track.title}
                      </div>
                      <div className="text-xs text-[#84A497] truncate mt-0.5">
                        {track.artist}
                        <span className="mx-1.5" aria-hidden="true">·</span>
                        {track.album}
                      </div>
                    </div>
                  </button>

                  {/* Unboxed technical format metadata */}
                  <div className="hidden md:flex items-center gap-2 text-xs font-mono text-[#7C9D90] tabular-nums shrink-0">
                    <span>{track.format}</span>
                    {track.bitrateKbps && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{track.bitrateKbps}k</span>
                      </>
                    )}
                  </div>

                  <span className="text-xs font-mono text-[#9CB8AD] tabular-nums w-11 text-right shrink-0">
                    {formatTime(track.durationSec)}
                  </span>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => onToggleFavorite(track.id)}
                      aria-label={isFav ? `Убрать «${track.title}» из избранного` : `Добавить «${track.title}» в избранное`}
                      className={`w-9 h-9 rounded-lg flex items-center justify-center transition-colors cursor-pointer ${
                        isFav ? 'text-[#9AF5D0]' : 'text-[#7C9D90] hover:text-[#E9F5F0]'
                      }`}
                    >
                      <Heart size={15} fill={isFav ? 'currentColor' : 'none'} />
                    </button>
                    <button
                      type="button"
                      onClick={() => onAddToQueue(track.id)}
                      aria-label={`Добавить «${track.title}» в очередь`}
                      className="w-9 h-9 rounded-lg flex items-center justify-center text-[#7C9D90] hover:text-[#E9F5F0] hover:bg-white/6 transition-colors cursor-pointer"
                    >
                      <ListPlus size={16} />
                    </button>

                    {activePlaylist ? (
                      <button
                        type="button"
                        onClick={() => onRemoveTrackFromPlaylist(activePlaylist.id, track.id)}
                        aria-label={`Удалить «${track.title}» из плейлиста`}
                        className="w-9 h-9 rounded-lg flex items-center justify-center text-[#7C9D90] hover:text-rose-300 hover:bg-rose-500/10 transition-colors cursor-pointer"
                      >
                        <Trash2 size={15} />
                      </button>
                    ) : (
                      <div className="relative">
                        <button
                          type="button"
                          onClick={() => setPlaylistMenuTrackId(menuOpen ? null : track.id)}
                          aria-label={`Добавить «${track.title}» в плейлист`}
                          aria-expanded={menuOpen}
                          className="w-9 h-9 rounded-lg flex items-center justify-center text-[#7C9D90] hover:text-[#E9F5F0] hover:bg-white/6 transition-colors cursor-pointer"
                        >
                          <Plus size={16} />
                        </button>
                        {menuOpen && (
                          <div className="absolute right-0 top-10 z-30 min-w-[180px] rounded-2xl bg-[#081210] border border-white/14 shadow-2xl p-1.5 flex flex-col gap-0.5">
                            {playlists.length === 0 ? (
                              <span className="px-3 py-2 text-xs text-[#7C978C]">Нет плейлистов</span>
                            ) : (
                              playlists.map((pl) => (
                                <button
                                  key={pl.id}
                                  type="button"
                                  onClick={() => {
                                    onAddTrackToPlaylist(pl.id, track.id);
                                    setPlaylistMenuTrackId(null);
                                  }}
                                  className="text-left px-3 py-2 rounded-xl text-xs text-[#EDF5F2] hover:bg-white/10 transition-colors cursor-pointer truncate"
                                >
                                  {pl.name}
                                </button>
                              ))
                            )}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
});
LibraryView.displayName = 'LibraryView';
