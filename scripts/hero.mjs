import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { PNG } from 'pngjs';

const CELL = 64;
const BASELINE = 54;
const CENTER = CELL / 2;
const footGuides = {
  walk: [
    [[55, 786], [200, 777]], [[306, 774], [388, 786]], [[536, 761], [594, 790]],
    [[771, 786], [897, 777]], [[998, 769], [1072, 788]], [[1229, 760], [1287, 790]],
  ],
  slash: [[[117, 785], [267, 775]], [[426, 785], [576, 775]], [[774, 785], [928, 775]], [[1126, 785], [1281, 775]]],
};
const pngPath = new URL('../public/sprites/hero.png', import.meta.url);
const jsonPath = new URL('../src/sprites.json', import.meta.url);
const palette = [
  '1c1926','302a31','40312d','513934','654936','79543a','947044','ba9454','e3c383',
  '222a3b','2c3852','394966','4c5e7b','523038','703638','91433b','b25b47',
  '3b393e','504d52','69636a','827f83','a39fa0','c4c2bd','e5e0d8',
  '67574c','8b7664','a98e78','c8b195','ebd3b4','a76458','ce9377','f0b892',
].map(color => [0, 2, 4].map(i => Number.parseInt(color.slice(i, i + 2), 16)));

function quantize(r, g, b) {
  let best = 0, error = Infinity;
  for (let i = 0; i < palette.length; i++) {
    const [pr, pg, pb] = palette[i];
    const distance = (r - pr) ** 2 + (g - pg) ** 2 + (b - pb) ** 2;
    if (distance < error) [best, error] = [i, distance];
  }
  return palette[best];
}

function readSheet(kind, count) {
  const { width, height, data } = PNG.sync.read(readFileSync(new URL(`../art/hero-${kind}-sheet.png`, import.meta.url)));
  const labels = new Int32Array(width * height);
  for (let i = 0; i < labels.length; i++) {
    const j = i * 4;
    if (data[j + 3] >= 128 && Math.min(data[j], data[j + 1], data[j + 2]) < 230) labels[i] = -1;
  }
  const stack = new Int32Array(labels.length);
  const components = [];
  let label = 0;
  for (let i = 0; i < labels.length; i++) {
    if (labels[i] !== -1) continue;
    const id = ++label;
    const bounds = { id, left: width, right: -1, top: height, bottom: -1 };
    let length = 1;
    stack[0] = i;
    labels[i] = id;
    const visit = pos => {
      if (labels[pos] !== -1) return;
      labels[pos] = id;
      stack[length++] = pos;
    };
    for (let cursor = 0; cursor < length; cursor++) {
      const pixel = stack[cursor];
      const x = pixel % width, y = Math.floor(pixel / width);
      bounds.left = Math.min(bounds.left, x);
      bounds.right = Math.max(bounds.right, x);
      bounds.top = Math.min(bounds.top, y);
      bounds.bottom = Math.max(bounds.bottom, y);
      if (x > 0) visit(pixel - 1);
      if (x + 1 < width) visit(pixel + 1);
      if (y > 0) visit(pixel - width);
      if (y + 1 < height) visit(pixel + width);
    }
    if (length > width * height * 0.015) components.push(bounds);
  }
  assert.equal(components.length, count, `${kind}: expected ${count} separate character silhouettes`);
  return { width, data, labels, components: components.sort((a, b) => a.left - b.left) };
}

function torsoCenter(sheet, frame) {
  const row = Math.round(frame.bottom - (frame.bottom - frame.top) * 0.58);
  const pixels = [];
  for (let x = frame.left; x <= frame.right; x++) {
    if (sheet.labels[row * sheet.width + x] === frame.id) pixels.push(x);
  }
  assert(pixels.length > 0, 'Expected a torso on the alignment row');
  return pixels[Math.floor(pixels.length / 2)];
}

const walkSheet = readSheet('walk', 6);
const slashSheet = readSheet('slash', 4);
const scale = 48 / Math.max(...walkSheet.components.map(frame => frame.bottom - frame.top + 1));
const atlas = new PNG({ width: CELL * 6, height: CELL * 2 });

function snapFoot(grid, sourceX, sourceY, origin, bottom) {
  const aimX = CENTER + (sourceX - origin) * scale;
  const aimY = BASELINE + (sourceY - bottom) * scale;
  let nearest, error = Infinity;
  for (let y = BASELINE - 8; y <= BASELINE; y++) {
    for (let x = 1; x < CELL - 1; x++) {
      const i = y * CELL + x;
      if (grid[i] < 0 || grid[i + CELL] >= 0) continue;
      const distance = (aimX - x) ** 2 + (aimY - y) ** 2;
      if (distance < error) [nearest, error] = [{ x, y }, distance];
    }
  }
  assert(nearest && error < 16, 'Foot pivot must be within four pixels of its authored sole guide');
  return nearest;
}

function render(sheet, frame, index, row) {
  const x = index * CELL, y = row * CELL;
  const origin = torsoCenter(sheet, frame);
  assert(CENTER + (frame.left - origin) * scale > 0 && CENTER + (frame.right - origin) * scale < CELL);
  assert(BASELINE - (frame.bottom - frame.top) * scale > 0 && BASELINE < CELL);
  const grid = new Int32Array(CELL * CELL).fill(-1);
  for (let iy = 0; iy <= BASELINE; iy++) {
    const sy = frame.bottom - Math.round((BASELINE - iy) / scale);
    if (sy < frame.top) continue;
    for (let ix = 1; ix < CELL - 1; ix++) {
      const sx = origin + Math.round((ix - CENTER) / scale);
      if (sx < frame.left || sx > frame.right) continue;
      const pixel = sy * sheet.width + sx;
      if (sheet.labels[pixel] === frame.id) grid[iy * CELL + ix] = pixel * 4;
    }
  }
  for (let iy = 1; iy <= BASELINE; iy++) {
    for (let ix = 1; ix < CELL - 1; ix++) {
      const i = iy * CELL + ix;
      const src = grid[i];
      if (src < 0 && ![i - 1, i + 1, i - CELL, i + CELL].some(n => grid[n] >= 0)) continue;
      const color = src < 0 ? palette[0] : quantize(sheet.data[src], sheet.data[src + 1], sheet.data[src + 2]);
      atlas.data.set([...color, 255], ((y + iy) * atlas.width + x + ix) * 4);
    }
  }
  const [rear, front] = footGuides[row === 0 ? 'walk' : 'slash'][index].map(([gx, gy]) =>
    snapFoot(grid, gx * sheet.width / 1400, gy * sheet.width / 1400, origin, frame.bottom));
  assert(rear.x < front.x, 'Rear and front pivots must mark separate boots');
  return { x, y, pivots: { root: { x: CENTER, y: BASELINE }, rear, front } };
}

const walk = walkSheet.components.map((frame, i) => ({
  ...render(walkSheet, frame, i, 0),
  planted: i % 3 === 0 ? 'rear' : 'front',
  stance: i === 0 || i >= 4 ? 0 : 1,
}));
const slash = slashSheet.components.map((frame, i) => render(slashSheet, frame, i, 1));
const json = JSON.stringify({ cell: CELL, walk, slash }, null, 2) + '\n';
if (process.argv.includes('--check')) {
  const actual = PNG.sync.read(readFileSync(pngPath));
  assert.equal(actual.width, atlas.width, `Hero atlas width must match the ${CELL} px grid`);
  assert.equal(actual.height, atlas.height, `Hero atlas height must match the ${CELL} px grid`);
  assert(actual.data.equals(atlas.data), 'Hero atlas pixels differ from source; run npm run assets');
  assert.equal(readFileSync(jsonPath, 'utf8'), json, 'Hero alignment metadata differs; run npm run assets');
  console.log(`Hero atlas: ${walk.length} walk + ${slash.length} slash, ${CELL}×${CELL} cells, ${palette.length} palette entries, binary alpha; root and boot pivots verified`);
} else {
  writeFileSync(pngPath, PNG.sync.write(atlas));
  writeFileSync(jsonPath, json);
}
