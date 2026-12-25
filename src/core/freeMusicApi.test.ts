import test from 'node:test';
import assert from 'node:assert/strict';
import { formatFileSize, parseArchiveFiles, parseArchiveSearchDocs } from './freeMusicApi';

test('parseArchiveSearchDocs sanitizes valid docs and ignores invalid ones', () => {
  const parsed = parseArchiveSearchDocs([
    null,
    { title: 'No id' },
    {
      identifier: 'cool-release',
      title: ['Night Waves'],
      creator: 'Echo Artist',
      year: 2024,
      downloads: 420,
      licenseurl: 'https://creativecommons.org/licenses/by/4.0/',
    },
  ]);

  assert.equal(parsed.length, 1);
  assert.equal(parsed[0].identifier, 'cool-release');
  assert.equal(parsed[0].title, 'Night Waves');
  assert.equal(parsed[0].creator, 'Echo Artist');
  assert.equal(parsed[0].year, '2024');
  assert.equal(parsed[0].downloads, 420);
  assert.ok(parsed[0].coverUrl.includes('cool-release'));
});

test('parseArchiveFiles filters audio extensions and builds download URLs', () => {
  const rawFiles = [
    { name: 'album.zip', size: '500000' },
    { name: '01_Horizon.mp3', title: 'Horizon', length: '03:45', size: '5242880' },
    { name: '02_Waves.flac', length: '250.4', size: '25000000' },
  ];

  const all = parseArchiveFiles('my-album', rawFiles, 'ALL');
  assert.equal(all.length, 2);
  assert.equal(all[0].format, 'MP3');
  assert.equal(all[0].title, 'Horizon');
  assert.equal(all[0].durationSec, 225);
  assert.equal(all[1].format, 'FLAC');
  assert.equal(all[1].durationSec, 250);

  const flacOnly = parseArchiveFiles('my-album', rawFiles, 'FLAC');
  assert.equal(flacOnly.length, 1);
  assert.ok(flacOnly[0].downloadUrl.endsWith('02_Waves.flac'));
});

test('formatFileSize formats MB and KB cleanly', () => {
  assert.equal(formatFileSize(0), '—');
  assert.equal(formatFileSize(512 * 1024), '512 КБ');
  assert.equal(formatFileSize(4.5 * 1024 * 1024), '4.5 МБ');
});
