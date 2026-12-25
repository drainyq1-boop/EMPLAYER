import test from 'node:test';
import assert from 'node:assert/strict';
import {
  convertLayoutEnToRu,
  convertLayoutRuToEn,
  levenshteinDistance,
  resolveRemoteCatalogQuery,
  scoreTrackSmartMatch,
  smartFilterAndSortTracks,
  transliterateEnToRu,
  transliterateRuToEn,
} from './smartSearch';
import type { Track } from './types';

const SAMPLE_TRACKS: Track[] = [
  {
    id: '1',
    title: 'Тихая гавань',
    artist: 'Северный Свет',
    album: 'Изумрудные сумерки',
    durationSec: 214,
    format: 'FLAC',
    accentColor: '#20B982',
    accentSecondary: '#0E4D39',
    source: 'synth',
    replayGainTrackDb: 0,
    replayGainAlbumDb: 0,
    addedAt: 1,
  },
  {
    id: '2',
    title: 'Стеклянный горизонт',
    artist: 'Акватория',
    album: 'Жидкая форма',
    durationSec: 198,
    format: 'OPUS',
    accentColor: '#3CD1A3',
    accentSecondary: '#0C3D34',
    source: 'synth',
    replayGainTrackDb: 0,
    replayGainAlbumDb: 0,
    addedAt: 2,
  },
  {
    id: '3',
    title: 'Midnight Ambient',
    artist: 'Billie Eilish',
    album: 'Night Glass',
    durationSec: 185,
    format: 'MP3',
    accentColor: '#20B982',
    accentSecondary: '#0B1A16',
    source: 'synth',
    replayGainTrackDb: 0,
    replayGainAlbumDb: 0,
    addedAt: 3,
  },
];

test('convertLayoutEnToRu converts wrong keyboard layout accurately', () => {
  assert.equal(convertLayoutEnToRu('nb[fz ufdfym'), 'тихая гавань');
  assert.equal(convertLayoutRuToEn('еуые'), 'test');
});

test('transliterateRuToEn handles music keywords and general Cyrillic', () => {
  assert.equal(transliterateRuToEn('моцарт'), 'mozart');
  assert.equal(transliterateRuToEn('эмбиент'), 'ambient');
  assert.equal(transliterateRuToEn('билли айлиш'), 'billie eilish');
  assert.equal(transliterateEnToRu('ambient'), 'эмбиент');
});

test('resolveRemoteCatalogQuery maps Cyrillic music terms to Latin for Internet Archive', () => {
  assert.equal(resolveRemoteCatalogQuery('моцарт'), 'mozart');
  assert.equal(resolveRemoteCatalogQuery('билли айлиш'), 'billie eilish');
  assert.equal(resolveRemoteCatalogQuery('эмбиент'), 'ambient');
  assert.equal(resolveRemoteCatalogQuery('lofi'), 'lofi');
});

test('levenshteinDistance handles edits and adjacent letter swaps', () => {
  assert.equal(levenshteinDistance('гавань', 'гавань'), 0);
  assert.equal(levenshteinDistance('гавань', 'гавнь'), 1);
  assert.equal(levenshteinDistance('ambient', 'abmient'), 1);
});

test('smartFilterAndSortTracks finds tracks via layout switch, translit, and typos', () => {
  const byLayout = smartFilterAndSortTracks(SAMPLE_TRACKS, 'nb[fz ufdfym', 'ALL', 'title', 'asc');
  assert.equal(byLayout.tracks.length, 1);
  assert.equal(byLayout.tracks[0].id, '1');
  assert.equal(byLayout.resolvedHint, 'тихая гавань');

  const byTranslit = smartFilterAndSortTracks(SAMPLE_TRACKS, 'билли айлиш', 'ALL', 'title', 'asc');
  assert.equal(byTranslit.tracks.length, 1);
  assert.equal(byTranslit.tracks[0].id, '3');

  const byTypo = smartFilterAndSortTracks(SAMPLE_TRACKS, 'стекляный гаризонт', 'ALL', 'title', 'asc');
  assert.equal(byTypo.tracks.length, 1);
  assert.equal(byTypo.tracks[0].id, '2');

  assert.ok(scoreTrackSmartMatch(SAMPLE_TRACKS[0], 'севернй') > 0);
});
