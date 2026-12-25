import type { CodecSupportItem } from './types';

interface FormatSpec {
  format: string;
  label: string;
  category: string;
  mimeTypes: string[];
  note: string;
}

const FORMAT_SPECS: FormatSpec[] = [
  {
    format: 'MP3',
    label: 'MPEG Audio Layer III',
    category: 'С потерями',
    mimeTypes: ['audio/mpeg', 'audio/mp3'],
    note: 'Универсальное аппаратное декодирование.',
  },
  {
    format: 'FLAC',
    label: 'Free Lossless Audio Codec',
    category: 'Без потерь',
    mimeTypes: ['audio/flac', 'audio/x-flac'],
    note: 'Высокобитный стереопоток без сжатия качества.',
  },
  {
    format: 'WAV',
    label: 'Waveform PCM Audio',
    category: 'Без потерь',
    mimeTypes: ['audio/wav', 'audio/wave', 'audio/x-wav'],
    note: 'Несжатый PCM, мгновенный поиск по времени.',
  },
  {
    format: 'OGG',
    label: 'Ogg Vorbis',
    category: 'С потерями',
    mimeTypes: ['audio/ogg; codecs="vorbis"', 'audio/ogg'],
    note: 'Поддерживается большинством современных декодеров.',
  },
  {
    format: 'OPUS',
    label: 'Opus Interactive Audio',
    category: 'С потерями',
    mimeTypes: ['audio/ogg; codecs="opus"', 'audio/webm; codecs="opus"', 'audio/opus'],
    note: 'Максимальная эффективность при низком битрейте.',
  },
  {
    format: 'AAC',
    label: 'Advanced Audio Coding',
    category: 'С потерями',
    mimeTypes: ['audio/aac', 'audio/mp4; codecs="mp4a.40.2"'],
    note: 'Стандарт для потокового аудио и M4A.',
  },
  {
    format: 'ALAC',
    label: 'Apple Lossless',
    category: 'Без потерь',
    mimeTypes: ['audio/mp4; codecs="alac"', 'audio/x-alac'],
    note: 'Требуется проверка реальным файлом на устройстве.',
  },
  {
    format: 'M4A',
    label: 'MPEG-4 Audio Container',
    category: 'Контейнер',
    mimeTypes: ['audio/mp4', 'audio/x-m4a'],
    note: 'Обычно содержит AAC или ALAC поток.',
  },
  {
    format: 'WMA',
    label: 'Windows Media Audio',
    category: 'С потерями',
    mimeTypes: ['audio/x-ms-wma', 'audio/wma'],
    note: 'На Android и в браузерах часто нужен внешний декодер.',
  },
  {
    format: 'APE',
    label: "Monkey's Audio",
    category: 'Без потерь',
    mimeTypes: ['audio/x-ape', 'audio/ape'],
    note: 'Не входит в базовый Media3, требует FFmpeg.',
  },
  {
    format: 'MIDI',
    label: 'Musical Instrument Digital Interface',
    category: 'Секвенция',
    mimeTypes: ['audio/midi', 'audio/x-midi'],
    note: 'Требуется программный синтезатор и SoundFont.',
  },
];

export function detectCodecSupport(): CodecSupportItem[] {
  const canCreateAudio = typeof document !== 'undefined' && typeof document.createElement === 'function';
  const probe = canCreateAudio ? document.createElement('audio') : null;

  return FORMAT_SPECS.map((spec) => {
    let best: 'probably' | 'maybe' | 'unsupported' = 'unsupported';
    if (probe && typeof probe.canPlayType === 'function') {
      for (const mime of spec.mimeTypes) {
        const res = probe.canPlayType(mime);
        if (res === 'probably') {
          best = 'probably';
          break;
        }
        if (res === 'maybe' && best === 'unsupported') {
          best = 'maybe';
        }
      }
    }
    return {
      format: spec.format,
      label: spec.label,
      category: spec.category,
      mimeTypes: spec.mimeTypes,
      status: best,
      note: spec.note,
    };
  });
}

export function extractFormatFromFileName(fileName: string): string {
  const parts = fileName.split('.');
  if (parts.length < 2) return 'AUDIO';
  return parts[parts.length - 1].toUpperCase();
}
