import type { EqPreset, EqState, PlayerSettings, Playlist, Track } from './types';

export const COVER_NOCTURNE = '/src/assets/images/album_nocturne_emerald_1798231341953.jpg';
export const COVER_LIQUID = '/src/assets/images/album_liquid_horizon_1798231343583.jpg';
export const COVER_RAIN = '/src/assets/images/album_velvet_rain_1798231343195.jpg';
export const COVER_SOLAR = '/src/assets/images/album_solar_drift_1798231344867.jpg';
export const COVER_ANALOG = '/src/assets/images/album_analog_pulse_1798231344314.jpg';

export const INITIAL_TRACKS: Track[] = [
  {
    id: 'trk-nocturne-01',
    title: 'Тихая гавань',
    artist: 'Северный Свет',
    album: 'Изумрудные сумерки',
    year: 2026,
    durationSec: 214,
    format: 'FLAC',
    bitrateKbps: 1120,
    sampleRateHz: 96000,
    coverUrl: COVER_NOCTURNE,
    accentColor: '#20B982',
    accentSecondary: '#0E4D39',
    source: 'synth',
    replayGainTrackDb: -3.2,
    replayGainAlbumDb: -2.8,
    addedAt: 1766000000000,
    synthProfile: {
      bpm: 78,
      rootMidi: 52, // E3
      scaleIntervals: [0, 2, 3, 7, 10, 12, 14, 15],
      chordProgressions: [
        [0, 3, 7, 10],
        [-4, 0, 3, 7],
        [-2, 2, 5, 10],
        [-5, -1, 2, 7],
      ],
      waveform: 'triangle',
      padDetune: 9,
      filterCutoff: 950,
      bassLevel: 0.24,
      arpDensity: 0.65,
      ambientTone: 'soft-pad',
    },
    lrcRaw: `[00:00.00]Туман ложится на сосновый берег
[00:08.50]И тишина звенит сквозь тёмное стекло
[00:17.20]Вода хранит зелёный отблеск неба
[00:26.00]Где время замедляет свой полёт
[00:36.40]Вдохни прохладу северного леса
[00:45.10]Забудь огни и шум дневных дорог
[00:54.30]Пусть каждый звук звучит прозрачно и весомо
[01:03.80]Как эхо над ночною глубиной
[01:14.00]Здесь нет спешки, нет пустых тревог
[01:23.50]Лишь мягкий пульс далеких созвездий
[01:33.20]Сквозь тонкий лёд мерцает изумруд
[01:43.00]И берег спит под шёпот тихих волн
[01:56.00]Останься в этой светлой тишине
[02:06.40]Пока рассвет не тронет горизонт
[02:18.00]Мы сохраним дыхание ночи в памяти
[02:32.00]В прозрачном свете новой глубины`,
  },
  {
    id: 'trk-liquid-02',
    title: 'Стеклянный горизонт',
    artist: 'Акватория',
    album: 'Жидкая форма',
    year: 2026,
    durationSec: 198,
    format: 'OPUS',
    bitrateKbps: 256,
    sampleRateHz: 48000,
    coverUrl: COVER_LIQUID,
    accentColor: '#3CD1A3',
    accentSecondary: '#0C3D34',
    source: 'synth',
    replayGainTrackDb: -1.6,
    replayGainAlbumDb: -1.9,
    addedAt: 1766000010000,
    synthProfile: {
      bpm: 94,
      rootMidi: 55, // G3
      scaleIntervals: [0, 2, 4, 7, 9, 12, 14, 16],
      chordProgressions: [
        [0, 4, 7, 11],
        [-3, 0, 4, 7],
        [5, 9, 12, 16],
        [2, 5, 9, 12],
      ],
      waveform: 'sine',
      padDetune: 12,
      filterCutoff: 1350,
      bassLevel: 0.2,
      arpDensity: 0.85,
      ambientTone: 'liquid-pluck',
    },
    lrcRaw: `[00:00.00]Гладкий свет скользит по кромке волны
[00:09.00]Отражения множатся в тёмной глубине
[00:18.20]Линия прибоя растворяет контур
[00:27.50]И горизонт становится прозрачным
[00:38.00]Шаг за шагом тает шум мегаполиса
[00:47.40]В чистом ритме дышит прохладный воздух
[00:57.00]Мы касаемся звука как тонкого стекла
[01:06.80]Оно поёт на самой тихой ноте
[01:19.00]Плавный дрейф вдоль линии воды
[01:29.50]Бирюзовый отблеск на ладонях
[01:40.00]Ничего лишнего в этом просторе
[01:52.00]Только мягкий отклик глубины`,
  },
  {
    id: 'trk-rain-03',
    title: 'Ночной дождь в метро',
    artist: 'Кафе «Нева»',
    album: 'После полуночи',
    year: 2025,
    durationSec: 232,
    format: 'ALAC',
    bitrateKbps: 980,
    sampleRateHz: 44100,
    coverUrl: COVER_RAIN,
    accentColor: '#3BA384',
    accentSecondary: '#3E3320',
    source: 'synth',
    replayGainTrackDb: -4.1,
    replayGainAlbumDb: -3.5,
    addedAt: 1766000020000,
    synthProfile: {
      bpm: 82,
      rootMidi: 50, // D3
      scaleIntervals: [0, 2, 3, 5, 7, 9, 10, 12],
      chordProgressions: [
        [0, 3, 7, 10],
        [5, 8, 12, 15],
        [-2, 2, 5, 9],
        [-5, -2, 2, 5],
      ],
      waveform: 'triangle',
      padDetune: 7,
      filterCutoff: 780,
      bassLevel: 0.28,
      arpDensity: 0.45,
      ambientTone: 'warm-rhodes',
    },
    lrcRaw: `[00:00.00]Капли пишут строчки на холодном окне
[00:10.00]За размытым светом прячется трамвай
[00:19.50]Остывает кофе на краю стола
[00:28.80]И пластинка кружит старый тёплый джаз
[00:39.20]Где-то за мостом зажигают фонари
[00:48.60]Жёлтый и зелёный смешались в дожде
[00:59.00]Город наконец-то говорит вполголоса
[01:08.50]Отпуская длинный суетливый день
[01:21.00]Пусть идёт этот мягкий ночной дождь
[01:32.00]Смывает пыль с уставших проспектов
[01:44.00]Мы дождёмся последнего поезда
[01:56.00]Под спокойный шёпот винила`,
  },
  {
    id: 'trk-solar-04',
    title: 'Дрейф созвездий',
    artist: 'Кварц',
    album: 'Тихая орбита',
    year: 2026,
    durationSec: 256,
    format: 'WAV',
    bitrateKbps: 1411,
    sampleRateHz: 44100,
    coverUrl: COVER_SOLAR,
    accentColor: '#58CFA7',
    accentSecondary: '#113A32',
    source: 'synth',
    replayGainTrackDb: -2.4,
    replayGainAlbumDb: -2.4,
    addedAt: 1766000030000,
    synthProfile: {
      bpm: 66,
      rootMidi: 48, // C3
      scaleIntervals: [0, 2, 4, 7, 9, 11, 12, 14],
      chordProgressions: [
        [0, 4, 7, 11],
        [4, 7, 11, 14],
        [5, 9, 12, 16],
        [7, 11, 14, 17],
      ],
      waveform: 'sine',
      padDetune: 15,
      filterCutoff: 1120,
      bassLevel: 0.18,
      arpDensity: 0.55,
      ambientTone: 'quartz-halo',
    },
    lrcRaw: `[00:00.00]Диск из матового кварца в невесомости
[00:11.50]Ловит тонкий луч далёкого заката
[00:23.00]Тишина космоса звучит как дыхание
[00:34.50]Каждая волна длится целую вечность
[00:48.00]Свет проходит сквозь холодный минерал
[01:00.00]И раскладывается на тихие аккорды
[01:13.00]Мы плывём по кругу без якорей и карт
[01:26.50]В чистом поле мягкого притяжения
[01:42.00]Ни один звук не обрывается резко
[01:55.00]Всё перетекает в прозрачную тень`,
  },
  {
    id: 'trk-analog-05',
    title: 'Аналоговый импульс',
    artist: 'Модуляр-7',
    album: 'Тёплая катушка',
    year: 2025,
    durationSec: 205,
    format: 'MP3',
    bitrateKbps: 320,
    sampleRateHz: 48000,
    coverUrl: COVER_ANALOG,
    accentColor: '#19A874',
    accentSecondary: '#162C24',
    source: 'synth',
    replayGainTrackDb: -5.3,
    replayGainAlbumDb: -4.8,
    addedAt: 1766000040000,
    synthProfile: {
      bpm: 108,
      rootMidi: 45, // A2
      scaleIntervals: [0, 3, 5, 7, 10, 12, 15, 17],
      chordProgressions: [
        [0, 3, 7, 10],
        [-2, 2, 5, 9],
        [-4, 0, 3, 7],
        [-5, -1, 2, 7],
      ],
      waveform: 'sawtooth',
      padDetune: 6,
      filterCutoff: 880,
      bassLevel: 0.3,
      arpDensity: 0.9,
      ambientTone: 'analog-dub',
    },
    lrcRaw: `[00:00.00]Игла касается чёрного диска
[00:07.80]И стрелка прибора слегка дрожит
[00:16.40]Тёплая лампа рисует пространство
[00:25.00]Бас поднимается снизу, не спеша
[00:34.20]Ритм идёт ровно, как стук сердца
[00:43.00]Сквозь алюминий и тонкий винил
[00:52.10]Мы слышим дыхание каждой детали
[01:01.00]Чистый сигнал без лишней спешки
[01:12.00]Лента крутится, свет приглушён
[01:22.40]В комнате пахнет озоном и ночью
[01:34.00]Ещё один круг до рассвета`,
  },
];

export const INITIAL_PLAYLISTS: Playlist[] = [
  {
    id: 'pl-evening',
    name: 'Вечернее стекло',
    description: 'Спокойные композиции для концентрации и отдыха после заката.',
    trackIds: ['trk-nocturne-01', 'trk-liquid-02', 'trk-solar-04'],
    createdAt: 1766000100000,
    updatedAt: 1766000100000,
  },
  {
    id: 'pl-hifi',
    name: 'Эталонный тракт',
    description: 'Подборка для настройки эквалайзера и проверки баса.',
    trackIds: ['trk-rain-03', 'trk-analog-05', 'trk-nocturne-01'],
    createdAt: 1766000200000,
    updatedAt: 1766000200000,
  },
];

export const EQ_PRESETS: EqPreset[] = [
  { id: 'flat', name: 'Плоский', preampDb: 0, bands: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
  { id: 'emerald', name: 'Emerald Warm', preampDb: -1, bands: [2.5, 2, 1, 0, -0.5, 0.5, 1.5, 2.5, 2, 1] },
  { id: 'bass', name: 'Глубокий бас', preampDb: -3, bands: [6, 5, 3.5, 1.5, 0, -0.5, 0, 0.5, 1, 1] },
  { id: 'vocal', name: 'Вокал', preampDb: -1, bands: [-2, -1.5, 0, 1.5, 3.5, 4, 3, 1.5, 0, -1] },
  { id: 'jazz', name: 'Джаз', preampDb: -1, bands: [3, 2, 0.5, 1.5, -1, 1, 2, 2.5, 2, 1.5] },
  { id: 'electronic', name: 'Электроника', preampDb: -2, bands: [4.5, 3.5, 1, -1, -1.5, 0.5, 2, 3.5, 4, 3] },
  { id: 'rock', name: 'Рок', preampDb: -2, bands: [4, 3, 1.5, -1.5, -1, 1.5, 3, 3.5, 3, 2.5] },
];

export const DEFAULT_EQ_STATE: EqState = {
  enabled: true,
  presetId: 'emerald',
  preampDb: -1,
  bands: [2.5, 2, 1, 0, -0.5, 0.5, 1.5, 2.5, 2, 1],
  balance: 0,
  bassBoostDb: 1.5,
  clarityDb: 1,
};

export const DEFAULT_SETTINGS: PlayerSettings = {
  blurQuality: 'off',
  adaptiveBackdrop: true,
  replayGainMode: 'track',
  crossfadeSec: 2,
  gapless: true,
  showSpectrum: false,
  autoplayOnSelect: true,
  gesturesEnabled: true,
  volume: 0.78,
  muted: false,
};

export const SAMPLE_CUE_SHEET = `PERFORMER "Северный Свет"
TITLE "Изумрудные сумерки (Live Session)"
FILE "emerald_twilight_live.flac" WAVE
  TRACK 01 AUDIO
    TITLE "Интро: Берег"
    PERFORMER "Северный Свет"
    INDEX 01 00:00:00
  TRACK 02 AUDIO
    TITLE "Стеклянный прибой"
    PERFORMER "Северный Свет"
    INDEX 01 03:42:15
  TRACK 03 AUDIO
    TITLE "Эхо сосен"
    PERFORMER "Северный Свет"
    INDEX 01 08:15:40
  TRACK 04 AUDIO
    TITLE "Ночной горизонт"
    PERFORMER "Северный Свет"
    INDEX 01 13:04:00`;
