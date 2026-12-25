import React, { useMemo, useRef, useState } from 'react';
import { FileAudio, Upload, X } from 'lucide-react';
import { formatTime, parseCueSheet } from '../core/parsers';
import { COVER_NOCTURNE, SAMPLE_CUE_SHEET } from '../core/seedData';
import type { Track } from '../core/types';

interface CueModalProps {
  isOpen: boolean;
  onClose: () => void;
  onImportTracks: (tracks: Track[]) => void;
}

export const CueModal: React.FC<CueModalProps> = ({ isOpen, onClose, onImportTracks }) => {
  const [rawCue, setRawCue] = useState(SAMPLE_CUE_SHEET);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const parsed = useMemo(() => parseCueSheet(rawCue, 1080), [rawCue]);

  if (!isOpen) return null;

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setRawCue(reader.result);
      }
    };
    reader.readAsText(file, 'utf-8');
    e.target.value = '';
  };

  const handleConfirm = () => {
    if (parsed.tracks.length === 0) return;
    const now = Date.now();
    const newTracks: Track[] = parsed.tracks.map((item) => ({
      id: `cue-${now}-${item.index}`,
      title: item.title,
      artist: item.performer,
      album: parsed.albumTitle,
      durationSec: Math.max(30, Math.round(item.endSec - item.startSec)),
      format: 'FLAC',
      bitrateKbps: 1024,
      sampleRateHz: 44100,
      coverUrl: COVER_NOCTURNE,
      accentColor: '#20B982',
      accentSecondary: '#0E4D39',
      source: 'cue',
      cueParentFile: parsed.fileName || 'album.flac',
      cueStartSec: item.startSec,
      replayGainTrackDb: -2.0,
      replayGainAlbumDb: -2.0,
      addedAt: now + item.index,
      synthProfile: {
        bpm: 76 + item.index * 5,
        rootMidi: 48 + (item.index % 5) * 2,
        scaleIntervals: [0, 2, 3, 7, 10, 12, 14],
        chordProgressions: [
          [0, 3, 7, 10],
          [5, 8, 12, 15],
          [-2, 2, 5, 10],
        ],
        waveform: 'triangle',
        padDetune: 8,
        filterCutoff: 960,
        bassLevel: 0.22,
        arpDensity: 0.6,
        ambientTone: 'cue-track',
      },
    }));
    onImportTracks(newTracks);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="cue-modal-title"
    >
      <div className="glass-panel w-full max-w-2xl rounded-3xl p-6 max-h-[88vh] flex flex-col gap-5">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 id="cue-modal-title" className="text-lg font-semibold text-[#E9F5F0]">
              Разделение альбома по CUE
            </h2>
            <p className="text-sm text-[#9CB8AD] mt-0.5">
              Загрузите файл разметки .cue или вставьте текст для разбивки на отдельные треки.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть окно CUE"
            className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center text-[#9CB8AD] hover:text-[#E9F5F0] hover:bg-white/5 transition-colors cursor-pointer"
          >
            <X size={20} />
          </button>
        </div>

        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="text-xs text-[#9CB8AD]">
            Альбом: <span className="text-[#E9F5F0] font-medium">{parsed.albumTitle}</span>
            <span className="mx-2" aria-hidden="true">·</span>
            Файл: <span className="font-mono text-[#9AF5D0]">{parsed.fileName || 'не указан'}</span>
          </div>
          <div>
            <input
              ref={fileRef}
              type="file"
              accept=".cue,text/plain"
              className="sr-only"
              onChange={handleFileUpload}
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-medium bg-white/8 hover:bg-white/14 text-[#E9F5F0] transition-colors cursor-pointer whitespace-nowrap"
            >
              <Upload size={14} />
              Выбрать .cue файл
            </button>
          </div>
        </div>

        <textarea
          value={rawCue}
          onChange={(e) => setRawCue(e.target.value)}
          aria-label="Содержимое файла CUE"
          rows={6}
          className="w-full rounded-2xl bg-[#071510]/85 border border-[#9AF5D0]/15 px-4 py-3 text-xs font-mono text-[#D5EBE2] leading-relaxed resize-none glass-scroll"
        />

        <div className="flex-1 min-h-0 overflow-y-auto glass-scroll">
          {parsed.errors.length > 0 ? (
            <p className="text-sm text-amber-300 py-3">{parsed.errors[0]}</p>
          ) : (
            <div className="divide-y divide-[#9AF5D0]/10">
              {parsed.tracks.map((t) => (
                <div key={t.index} className="flex items-center justify-between py-2.5 text-sm">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="font-mono text-xs text-[#9CB8AD] tabular-nums w-6">
                      {t.index.toString().padStart(2, '0')}
                    </span>
                    <FileAudio size={15} className="text-[#20B982] shrink-0" />
                    <div className="min-w-0">
                      <div className="text-[#E9F5F0] font-medium truncate">{t.title}</div>
                      <div className="text-xs text-[#9CB8AD] truncate">{t.performer}</div>
                    </div>
                  </div>
                  <div className="font-mono text-xs text-[#9AF5D0] tabular-nums shrink-0 ml-3">
                    {formatTime(t.startSec)} — {formatTime(t.endSec)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-3 pt-2 border-t border-[#9AF5D0]/10">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 rounded-xl text-sm font-medium text-[#9CB8AD] hover:text-[#E9F5F0] hover:bg-white/5 transition-colors cursor-pointer"
          >
            Отмена
          </button>
          <button
            type="button"
            disabled={parsed.tracks.length === 0}
            onClick={handleConfirm}
            className="px-5 py-2.5 rounded-xl text-sm font-semibold bg-[#20B982] text-[#05120D] hover:bg-[#31CD94] disabled:opacity-40 transition-colors cursor-pointer"
          >
            Добавить треки ({parsed.tracks.length})
          </button>
        </div>
      </div>
    </div>
  );
};
