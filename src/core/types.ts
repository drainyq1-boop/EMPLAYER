export type NavRoute =
  | 'player'
  | 'library'
  | 'discover'
  | 'equalizer'
  | 'settings';

export type RepeatMode = 'off' | 'all' | 'one';

export type ReplayGainMode = 'off' | 'track' | 'album';

export type BlurQuality = 'off' | 'eco' | 'standard';

export type SortField = 'title' | 'artist' | 'album' | 'duration';

export type SortDirection = 'asc' | 'desc';

export type TrackSource = 'synth' | 'local' | 'cue' | 'remote';

export interface LrcLine {
  timeSec: number;
  text: string;
}

export interface SynthProfile {
  bpm: number;
  rootMidi: number;
  scaleIntervals: number[];
  chordProgressions: number[][];
  waveform: OscillatorType;
  padDetune: number;
  filterCutoff: number;
  bassLevel: number;
  arpDensity: number;
  ambientTone: string;
}

export interface Track {
  id: string;
  title: string;
  artist: string;
  album: string;
  year?: number;
  durationSec: number;
  format: string;
  bitrateKbps?: number;
  sampleRateHz?: number;
  coverUrl?: string;
  accentColor: string;
  accentSecondary: string;
  source: TrackSource;
  objectUrl?: string;
  streamUrl?: string;
  downloadUrl?: string;
  licenseLabel?: string;
  replayGainTrackDb: number;
  replayGainAlbumDb: number;
  lrcRaw?: string;
  cueParentFile?: string;
  cueStartSec?: number;
  synthProfile?: SynthProfile;
  isFavorite?: boolean;
  addedAt: number;
}

export interface Playlist {
  id: string;
  name: string;
  description: string;
  trackIds: string[];
  createdAt: number;
  updatedAt: number;
}

export interface EqPreset {
  id: string;
  name: string;
  bands: number[];
  preampDb: number;
}

export interface EqState {
  enabled: boolean;
  presetId: string;
  preampDb: number;
  bands: number[];
  balance: number;
  bassBoostDb: number;
  clarityDb: number;
}

export interface PlayerSettings {
  blurQuality: BlurQuality;
  adaptiveBackdrop: boolean;
  replayGainMode: ReplayGainMode;
  crossfadeSec: number;
  gapless: boolean;
  showSpectrum: boolean;
  autoplayOnSelect: boolean;
  gesturesEnabled: boolean;
  volume: number;
  muted: boolean;
}

export interface CueParseResult {
  albumTitle: string;
  albumPerformer: string;
  fileName: string;
  tracks: Array<{
    index: number;
    title: string;
    performer: string;
    startSec: number;
    endSec: number;
  }>;
  errors: string[];
}

export interface CodecSupportItem {
  format: string;
  label: string;
  category: string;
  mimeTypes: string[];
  status: 'probably' | 'maybe' | 'unsupported';
  note: string;
}

export interface FreeMusicRelease {
  identifier: string;
  title: string;
  creator: string;
  year?: string;
  downloads: number;
  licenseUrl?: string;
  coverUrl: string;
  pageUrl: string;
}

export interface FreeMusicFile {
  name: string;
  title: string;
  format: string;
  sizeBytes: number;
  durationSec: number;
  downloadUrl: string;
}

export interface StoredState {
  playlists: Playlist[];
  favoriteIds: string[];
  eq: EqState;
  settings: PlayerSettings;
  queueIds: string[];
  currentTrackId: string | null;
}

export const EQ_FREQUENCIES = [31, 62, 125, 250, 500, 1000, 2000, 4000, 8000, 16000] as const;

export const EQ_LABELS = ['31', '62', '125', '250', '500', '1k', '2k', '4k', '8k', '16k'] as const;
