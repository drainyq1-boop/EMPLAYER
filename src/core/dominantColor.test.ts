import assert from 'node:assert/strict';
import test from 'node:test';
import { computeDominantHexFromPixels } from './dominantColor';

test('computeDominantHexFromPixels favors vibrant emerald accent over dark background', () => {
  // 8 dark pixels + 2 saturated emerald pixels
  const pixels: number[] = [];
  for (let i = 0; i < 8; i++) pixels.push(6, 10, 9, 255);
  for (let i = 0; i < 2; i++) pixels.push(28, 195, 130, 255);

  const hex = computeDominantHexFromPixels(pixels, '#20B982');
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  assert.ok(g > r && g > b, `expected emerald-dominant color, got ${hex}`);
});

test('computeDominantHexFromPixels returns fallback when pixels are transparent', () => {
  const hex = computeDominantHexFromPixels([255, 0, 0, 0, 0, 255, 0, 0], '#20B982');
  assert.equal(hex, '#20B982');
});
