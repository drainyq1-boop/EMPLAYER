import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeNextIndex,
  computePrevIndex,
  computeReplayGainDb,
  dbToLinearGain,
  filterAndSortTracks,
  findActiveLrcIndex,
  formatTime,
  moveQueueItem,
  parseCueSheet,
  parseLrc,
} from './parsers';
import type { Track } from './types';

test('formatTime handles edge cases and normal durations', () => {
  assert.equal(formatTime(0), '0:00');
  assert.equal(formatTime(65), '1:05');
  assert.equal(formatTime(214.9), '3:34');
  assert.equal(formatTime(-10), '0:00');
  assert.equal(formatTime(Number.NaN), '0:00');
});

test('parseLrc parses synced timestamps and sorts lines', () => {
  const raw = `[00:12.50]Вторая строка\n[00:02.00]Первая строка\n[01:05.250]Третья строка`;
  const parsed = parseLrc(raw);
  assert.equal(parsed.length, 3);
  assert.equal(parsed[0].text, 'Первая строка');
  assert.equal(parsed[0].timeSec, 2);
  assert.equal(parsed[1].timeSec, 12.5);
  assert.equal(parsed[2].timeSec, 65.25);
});

test('findActiveLrcIndex locates current line accurately', () => {
  const lines = parseLrc(`[00:05.00]A\n[00:10.00]B\n[00:20.00]C`);
  assert.equal(findActiveLrcIndex(lines, 1), -1);
  assert.equal(findActiveLrcIndex(lines, 5), 0);
  assert.equal(findActiveLrcIndex(lines, 14.2), 1);
  assert.equal(findActiveLrcIndex(lines, 25), 2);
});

test('parseCueSheet splits album tracks and computes durations', () => {
  const cue = `PERFORMER "Artist X"
TITLE "Night Album"
FILE "night.flac" WAVE
  TRACK 01 AUDIO
    TITLE "Intro"
    INDEX 01 00:00:00
  TRACK 02 AUDIO
    TITLE "Drift"
    INDEX 01 03:30:00`;
  const result = parseCueSheet(cue, 420);
  assert.equal(result.errors.length, 0);
  assert.equal(result.albumTitle, 'Night Album');
  assert.equal(result.albumPerformer, 'Artist X');
  assert.equal(result.tracks.length, 2);
  assert.equal(result.tracks[0].startSec, 0);
  assert.equal(result.tracks[0].endSec, 210);
  assert.equal(result.tracks[1].startSec, 210);
  assert.equal(result.tracks[1].endSec, 420);
});

test('parseCueSheet reports error when no TRACK blocks present', () => {
  const result = parseCueSheet('TITLE "Empty"');
  assert.equal(result.tracks.length, 0);
  assert.equal(result.errors.length, 1);
});

test('computeReplayGainDb and dbToLinearGain work as expected', () => {
  assert.equal(computeReplayGainDb('off', -4.2, -3.1), 0);
  assert.equal(computeReplayGainDb('track', -4.2, -3.1), -4.2);
  assert.equal(computeReplayGainDb('album', -4.2, -3.1), -3.1);
  assert.ok(Math.abs(dbToLinearGain(0) - 1) < 1e-6);
  assert.ok(Math.abs(dbToLinearGain(-6.0206) - 0.5) < 0.005);
});

test('moveQueueItem reorders queue immutably', () => {
  const list = ['a', 'b', 'c', 'd'];
  const moved = moveQueueItem(list, 0, 2);
  assert.deepEqual(moved, ['b', 'c', 'a', 'd']);
  assert.deepEqual(list, ['a', 'b', 'c', 'd']);
});

test('computeNextIndex and computePrevIndex handle repeat and shuffle', () => {
  assert.equal(computeNextIndex(2, 3, 'off', false), -1);
  assert.equal(computeNextIndex(2, 3, 'all', false), 0);
  assert.equal(computeNextIndex(1, 3, 'one', false), 1);
  assert.notEqual(computeNextIndex(1, 3, 'off', true, 0.4), 1);
  assert.equal(computePrevIndex(0, 3, 'all'), 2);
  assert.equal(computePrevIndex(0, 3, 'off'), 0);
});

test('filterAndSortTracks filters by query/format and sorts by duration', () => {
  const mockTracks: Track[] = [
    {
      id: '1',
      title: 'Beta',
      artist: 'Artist 1',
      album: 'Alb',
      durationSec: 200,
      format: 'FLAC',
      accentColor: '#20B982',
      accentSecondary: '#102820',
      source: 'synth',
      replayGainTrackDb: 0,
      replayGainAlbumDb: 0,
      addedAt: 1,
    },
    {
      id: '2',
      title: 'Alpha',
      artist: 'Artist 2',
      album: 'Zen',
      durationSec: 120,
      format: 'MP3',
      accentColor: '#20B982',
      accentSecondary: '#102820',
      source: 'synth',
      replayGainTrackDb: 0,
      replayGainAlbumDb: 0,
      addedAt: 2,
    },
  ];
  assert.equal(filterAndSortTracks(mockTracks, 'zen', 'ALL', 'title', 'asc')[0].id, '2');
  assert.equal(filterAndSortTracks(mockTracks, '', 'FLAC', 'title', 'asc').length, 1);
  assert.equal(filterAndSortTracks(mockTracks, '', 'ALL', 'duration', 'asc')[0].id, '2');
});
