import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Download, ExternalLink, Loader2, Play, Plus, Search } from 'lucide-react';
import { fetchReleaseAudioFiles, formatFileSize, searchFreeMusic } from '../core/freeMusicApi';
import { formatTime } from '../core/parsers';
import { resolveRemoteCatalogQuery, smartFilterAndSortTracks } from '../core/smartSearch';
import type { FreeMusicFile, FreeMusicRelease, Track } from '../core/types';
import { useDebouncedValue } from '../hooks/useDebouncedValue';
import { CoverArt } from './CoverArt';

interface DiscoverViewProps {
  localTracks: Track[];
  onPlayLocalTrack: (trackId: string) => void;
  onAddRemoteTrack: (track: Track, autoplay: boolean) => void;
}

const GENRE_CHIPS = [
  { label: 'Эмбиент', query: 'ambient' },
  { label: 'Ло-фай', query: 'lofi' },
  { label: 'Джаз', query: 'jazz' },
  { label: 'Фортепиано', query: 'piano' },
  { label: 'Синтвейв', query: 'synthwave' },
  { label: 'Классика', query: 'classical' },
  { label: 'Рок', query: 'rock' },
];

const FORMAT_FILTERS = ['ALL', 'MP3', 'FLAC', 'OGG'] as const;

export const DiscoverView: React.FC<DiscoverViewProps> = React.memo(
  ({ localTracks, onPlayLocalTrack, onAddRemoteTrack }) => {
    const [query, setQuery] = useState('ambient');
    const [activeQuery, setActiveQuery] = useState('ambient');
    const [formatFilter, setFormatFilter] = useState<string>('ALL');
    const [releases, setReleases] = useState<FreeMusicRelease[]>([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const [selectedRelease, setSelectedRelease] = useState<FreeMusicRelease | null>(null);
    const [releaseFiles, setReleaseFiles] = useState<FreeMusicFile[]>([]);
    const [filesLoading, setFilesLoading] = useState(false);
    const [filesError, setFilesError] = useState<string | null>(null);

    const searchAbortRef = useRef<AbortController | null>(null);
    const filesAbortRef = useRef<AbortController | null>(null);

    const debouncedQuery = useDebouncedValue(query, 300);
    const resolvedRemoteTerm = useMemo(
      () => resolveRemoteCatalogQuery(debouncedQuery),
      [debouncedQuery]
    );
    const lastExecutedTermRef = useRef<string>('');

    const runSearch = useCallback(async (rawTerm: string) => {
      const catalogTerm = resolveRemoteCatalogQuery(rawTerm);
      if (lastExecutedTermRef.current === catalogTerm) return;
      lastExecutedTermRef.current = catalogTerm;

      searchAbortRef.current?.abort();
      const ctrl = new AbortController();
      searchAbortRef.current = ctrl;

      setLoading(true);
      setError(null);
      setActiveQuery(rawTerm.trim().toLowerCase() || 'ambient');
      try {
        const docs = await searchFreeMusic(catalogTerm, ctrl.signal);
        setReleases(docs);
        if (docs.length === 0) {
          setSelectedRelease(null);
          setReleaseFiles([]);
        }
      } catch (err) {
        if ((err as { name?: string })?.name !== 'AbortError') {
          setError(
            err instanceof Error
              ? err.message
              : 'Ошибка при поиске музыки. Проверьте подключение к сети.'
          );
        }
      } finally {
        setLoading(false);
      }
    }, []);

    useEffect(() => {
      void runSearch(debouncedQuery || 'ambient');
    }, [debouncedQuery, runSearch]);

    useEffect(() => {
      return () => {
        searchAbortRef.current?.abort();
        filesAbortRef.current?.abort();
      };
    }, []);

    const openRelease = useCallback(
      async (release: FreeMusicRelease, fmt: string) => {
        filesAbortRef.current?.abort();
        const ctrl = new AbortController();
        filesAbortRef.current = ctrl;

        setSelectedRelease(release);
        setFilesLoading(true);
        setFilesError(null);
        setReleaseFiles([]);
        try {
          const files = await fetchReleaseAudioFiles(release.identifier, fmt, ctrl.signal);
          setReleaseFiles(files);
        } catch (err) {
          if ((err as { name?: string })?.name !== 'AbortError') {
            setFilesError(
              err instanceof Error ? err.message : 'Не удалось получить файлы для скачивания.'
            );
          }
        } finally {
          setFilesLoading(false);
        }
      },
      []
    );

    const localSearchResult = useMemo(() => {
      if (!debouncedQuery.trim()) return { tracks: [] as Track[], resolvedHint: null as string | null };
      return smartFilterAndSortTracks(localTracks, debouncedQuery, 'ALL', 'title', 'asc');
    }, [localTracks, debouncedQuery]);

    const matchingLocalTracks = localSearchResult.tracks;

    const buildRemoteTrack = (release: FreeMusicRelease, file: FreeMusicFile): Track => ({
      id: `ia-${release.identifier}-${file.name}`,
      title: file.title,
      artist: release.creator,
      album: release.title,
      year: release.year ? parseInt(release.year, 10) || undefined : undefined,
      durationSec: file.durationSec || 180,
      format: file.format,
      coverUrl: release.coverUrl,
      accentColor: '#20B982',
      accentSecondary: '#0B1B17',
      source: 'remote',
      streamUrl: file.downloadUrl,
      downloadUrl: file.downloadUrl,
      licenseLabel: 'Creative Commons',
      replayGainTrackDb: 0,
      replayGainAlbumDb: 0,
      addedAt: Date.now(),
    });

    const handleFormSubmit = (e: React.FormEvent) => {
      e.preventDefault();
      void runSearch(query.trim() || 'ambient');
    };

    return (
      <div className="flex flex-col gap-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-semibold text-[#F4FAF8] tracking-tight">
            Поиск и загрузка
          </h1>
          <p className="text-sm text-[#8AA399] mt-1">
            Поиск по фонотеке и открытым бесплатным каталогам Creative Commons (Internet Archive) с прямым скачиванием MP3, FLAC и OGG.
          </p>
        </div>

        {/* Search toolbar */}
        <div className="glass-panel rounded-[28px] p-4 sm:p-5 flex flex-col gap-3.5">
          <form onSubmit={handleFormSubmit} className="flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1">
              <Search
                size={17}
                className="absolute left-4 top-1/2 -translate-y-1/2 text-[#7C978C] pointer-events-none"
              />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Исполнитель, жанр или название трека..."
                aria-label="Поиск музыки для прослушивания и скачивания"
                className="w-full rounded-2xl bg-black/50 border border-white/12 pl-11 pr-4 py-3 text-sm text-[#F4FAF8] placeholder:text-[#667F75]"
              />
            </div>
            <button
              type="submit"
              className="px-6 py-3 rounded-2xl text-sm font-semibold bg-[#20B982] hover:bg-[#31CD94] text-[#030A07] transition-colors cursor-pointer whitespace-nowrap"
            >
              Найти
            </button>
          </form>

          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {GENRE_CHIPS.map((chip) => (
                <button
                  key={chip.query}
                  type="button"
                  onClick={() => {
                    setQuery(chip.query);
                    void runSearch(chip.query);
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    activeQuery.toLowerCase() === chip.query
                      ? 'bg-white/14 text-[#9AF5D0]'
                      : 'bg-white/4 text-[#8AA399] hover:text-[#EDF5F2] hover:bg-white/8'
                  }`}
                >
                  {chip.label}
                </button>
              ))}
            </div>

            <div className="inline-flex p-1 rounded-xl bg-black/45 border border-white/10 w-fit">
              {FORMAT_FILTERS.map((fmt) => (
                <button
                  key={fmt}
                  type="button"
                  onClick={() => {
                    setFormatFilter(fmt);
                    if (selectedRelease) {
                      void openRelease(selectedRelease, fmt);
                    }
                  }}
                  className={`px-3 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                    formatFilter === fmt
                      ? 'bg-white/14 text-[#F4FAF8]'
                      : 'text-[#7C978C] hover:text-[#EDF5F2]'
                  }`}
                >
                  {fmt === 'ALL' ? 'Все' : fmt}
                </button>
              ))}
            </div>
          </div>

          {debouncedQuery.trim() &&
            resolvedRemoteTerm !== debouncedQuery.trim().toLowerCase() && (
              <p className="text-xs text-[#9AF5D0]/80">
                Транслитерация / раскладка для каталога:{' '}
                <span className="font-mono font-medium">«{resolvedRemoteTerm}»</span>
              </p>
            )}
        </div>

        {/* Local quick matches */}
        {matchingLocalTracks.length > 0 && (
          <section className="glass-panel-flat rounded-[24px] p-4">
            <h2 className="text-xs font-medium text-[#9AF5D0] mb-2">
              В вашей фонотеке ({matchingLocalTracks.length})
            </h2>
            <div className="flex flex-wrap gap-2">
              {matchingLocalTracks.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => onPlayLocalTrack(t.id)}
                  className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-white/6 hover:bg-white/12 text-xs text-[#EDF5F2] cursor-pointer"
                >
                  <Play size={12} fill="currentColor" className="text-[#9AF5D0]" />
                  <span>{t.title}</span>
                  <span className="text-[#7C978C]">· {t.artist}</span>
                </button>
              ))}
            </div>
          </section>
        )}

        {/* Two-column split: Releases list & Track download drawer */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          <section className="xl:col-span-6 glass-panel rounded-[28px] overflow-hidden">
            <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-[#F4FAF8]">
                Свободные релизы ({releases.length})
              </h2>
              <span className="text-xs text-[#6F8B80]">Creative Commons</span>
            </div>

            {loading ? (
              <div className="p-10 flex items-center justify-center gap-2.5 text-sm text-[#8AA399]">
                <Loader2 size={16} className="animate-spin text-[#9AF5D0]" />
                Поиск по открытому каталогу...
              </div>
            ) : error ? (
              <div className="p-8 text-center text-sm text-amber-200">{error}</div>
            ) : releases.length === 0 ? (
              <div className="p-8 text-center text-sm text-[#7C978C]">
                Ничего не найдено. Попробуйте другой жанр или латинский запрос.
              </div>
            ) : (
              <div className="divide-y divide-white/8 max-h-[520px] overflow-y-auto glass-scroll">
                {releases.map((rel) => {
                  const active = selectedRelease?.identifier === rel.identifier;
                  return (
                    <button
                      key={rel.identifier}
                      type="button"
                      onClick={() => void openRelease(rel, formatFilter)}
                      className={`track-row-opt w-full flex items-center gap-3.5 px-5 py-3.5 text-left transition-colors cursor-pointer ${
                        active ? 'bg-white/10' : 'hover:bg-white/5'
                      }`}
                    >
                      <CoverArt
                        src={rel.coverUrl}
                        alt={rel.title}
                        className="w-12 h-12 rounded-xl shrink-0"
                        iconSize={18}
                      />
                      <div className="min-w-0 flex-1">
                        <div
                          className={`text-sm font-medium truncate ${
                            active ? 'text-[#9AF5D0]' : 'text-[#EDF5F2]'
                          }`}
                        >
                          {rel.title}
                        </div>
                        <div className="text-xs text-[#7C978C] truncate mt-0.5">
                          {rel.creator}
                          {rel.year ? ` · ${rel.year}` : ''}
                          {rel.downloads > 0 ? ` · ${rel.downloads.toLocaleString('ru-RU')} ск.` : ''}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          <section className="xl:col-span-6 glass-panel rounded-[28px] overflow-hidden">
            <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <h2 className="text-sm font-semibold text-[#F4FAF8] truncate">
                  {selectedRelease ? selectedRelease.title : 'Файлы для скачивания'}
                </h2>
                <p className="text-xs text-[#7C978C] truncate">
                  {selectedRelease
                    ? `${selectedRelease.creator} · Прямые ссылки`
                    : 'Выберите релиз слева, чтобы открыть треки'}
                </p>
              </div>
              {selectedRelease && (
                <a
                  href={selectedRelease.pageUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs text-[#9AF5D0] hover:underline shrink-0"
                >
                  <ExternalLink size={13} />
                  Источник
                </a>
              )}
            </div>

            {!selectedRelease ? (
              <div className="p-12 text-center text-sm text-[#7C978C]">
                Нажмите на любой альбом слева — загрузятся доступные MP3, FLAC и OGG файлы.
              </div>
            ) : filesLoading ? (
              <div className="p-10 flex items-center justify-center gap-2.5 text-sm text-[#8AA399]">
                <Loader2 size={16} className="animate-spin text-[#9AF5D0]" />
                Загрузка списка файлов...
              </div>
            ) : filesError ? (
              <div className="p-8 text-center text-sm text-amber-200">{filesError}</div>
            ) : releaseFiles.length === 0 ? (
              <div className="p-8 text-center text-sm text-[#7C978C]">
                В этом релизе нет файлов в выбранном формате ({formatFilter}).
              </div>
            ) : (
              <div className="divide-y divide-white/8 max-h-[520px] overflow-y-auto glass-scroll">
                {releaseFiles.map((file) => (
                  <div
                    key={file.name}
                    className="track-row-opt flex items-center justify-between gap-3 px-5 py-3 hover:bg-white/4"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-medium text-[#EDF5F2] truncate">{file.title}</div>
                      <div className="text-xs font-mono text-[#7C978C] tabular-nums mt-0.5">
                        {file.format}
                        {file.durationSec > 0 ? ` · ${formatTime(file.durationSec)}` : ''}
                        {' · '}
                        {formatFileSize(file.sizeBytes)}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => onAddRemoteTrack(buildRemoteTrack(selectedRelease, file), true)}
                        aria-label={`Слушать «${file.title}»`}
                        className="w-9 h-9 rounded-xl bg-white/6 hover:bg-white/14 text-[#EDF5F2] flex items-center justify-center cursor-pointer"
                      >
                        <Play size={14} fill="currentColor" className="translate-x-0.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onAddRemoteTrack(buildRemoteTrack(selectedRelease, file), false)
                        }
                        aria-label={`Добавить «${file.title}» в фонотеку`}
                        className="w-9 h-9 rounded-xl bg-white/6 hover:bg-white/14 text-[#9AF5D0] flex items-center justify-center cursor-pointer"
                      >
                        <Plus size={15} />
                      </button>
                      <a
                        href={file.downloadUrl}
                        download={file.name}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`Скачать «${file.title}» (${file.format})`}
                        className="inline-flex items-center gap-1.5 px-3 h-9 rounded-xl bg-[#20B982]/20 hover:bg-[#20B982] text-[#9AF5D0] hover:text-[#030A07] text-xs font-medium transition-colors"
                      >
                        <Download size={14} />
                        <span className="hidden sm:inline">Скачать</span>
                      </a>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    );
  }
);
DiscoverView.displayName = 'DiscoverView';
