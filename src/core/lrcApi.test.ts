import test from 'node:test';
import assert from 'node:assert/strict';
import { pickBestLrclibMatch } from './lrcApi';

test('pickBestLrclibMatch prioritizes syncedLyrics over plainLyrics', () => {
  const result = pickBestLrclibMatch(
    [
      { trackName: 'Song A', artistName: 'Artist', plainLyrics: 'Plain only' },
      {
        trackName: 'Song A',
        artistName: 'Artist',
        syncedLyrics: '[00:01.00]Synced line',
        plainLyrics: 'Plain too',
      },
    ],
    'Song A',
    'Artist'
  );
  assert.ok(result);
  assert.equal(result.syncedLyrics, '[00:01.00]Synced line');
});

test('pickBestLrclibMatch returns null when payload has no lyrics', () => {
  assert.equal(pickBestLrclibMatch([{ trackName: 'Empty' }], 'Empty', 'A'), null);
  assert.equal(pickBestLrclibMatch(null, 'X', 'Y'), null);
});
