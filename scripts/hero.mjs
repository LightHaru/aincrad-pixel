import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { PNG } from 'pngjs';

const url = path => new URL(path, import.meta.url);
const read = path => readFileSync(url(path));
const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const checkOnly = process.argv.includes('--check');
if (!checkOnly) {
  const run = spawnSync('python3', [fileURLToPath(url('./hero.py'))], { stdio: 'inherit' });
  if (run.error) throw run.error;
  if (run.status !== 0) process.exit(run.status ?? 1);
}
const meta = JSON.parse(read('../src/sprites.json'));
const { cell, walk, slash, palette, sources, atlasDigest } = meta;
assert.equal(cell, 80);
assert.deepEqual(Object.keys(walk), ['side', 'down', 'up']);
assert.deepEqual(Object.keys(sources).sort(), [
  'hero-slash-sheet.png', 'hero-walk-down-sheet.png', 'hero-walk-sheet.png', 'hero-walk-up-sheet.png',
]);
for (const [name, expected] of Object.entries(sources)) {
  assert.equal(digest(read(`../art/${name}`)), expected, `${name} changed; run npm run assets`);
}
const bytes = read('../public/sprites/hero.png');
assert.equal(digest(bytes), atlasDigest, 'Atlas changed; run npm run assets');
const atlas = PNG.sync.read(bytes);
assert.equal(atlas.width, cell * 6);
assert.equal(atlas.height, cell * 4);
assert.equal(new Set(palette).size, 22);
const allowed = new Set(palette.map(value => Number.parseInt(value, 16)));
for (let i = 0; i < atlas.data.length; i += 4) {
  const [r, g, b, a] = atlas.data.subarray(i, i + 4);
  assert(a === 0 || (a === 255 && allowed.has((r << 16) | (g << 8) | b)), 'Atlas pixels must use binary alpha and the V1 palette');
}
const bootNames = ['leftFoot', 'rightFoot'];
const keys = ['grip', 'leftFoot', 'leftHand', 'rightFoot', 'rightHand', 'root'];
const sequences = [...Object.values(walk), { frames: slash }];
for (const [row, { frames, idle }] of sequences.entries()) {
  assert.equal(frames.length, row === 3 ? 4 : 6);
  if (row !== 3) assert(Number.isInteger(idle) && idle >= 0 && idle < frames.length);
  for (const [index, frame] of frames.entries()) {
    assert.equal(frame.x, index * cell);
    assert.equal(frame.y, row * cell);
    assert.deepEqual(Object.keys(frame.pivots).sort(), keys);
    if (row !== 3) assert(bootNames.includes(frame.planted));
    assert.deepEqual(frame.pivots.root, { x: 40, y: 69 });
    for (const [name, { x, y }] of Object.entries(frame.pivots)) {
      assert(Number.isInteger(x) && Number.isInteger(y) && x >= 0 && y >= 0 && x < cell && y < cell, `Invalid ${name} pivot`);
      if (name !== 'root') {
        assert.equal(atlas.data[((frame.y + y) * atlas.width + frame.x + x) * 4 + 3], 255, `${name} pivot is outside the sprite`);
      }
    }
  }
}
console.log('Hero atlas: 18 walk + 4 slash, 80×80 cells, 22-color V1 palette, six pivots per frame verified');
