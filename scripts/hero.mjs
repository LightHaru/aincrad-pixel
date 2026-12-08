import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { PNG } from 'pngjs';

const cell = 128;
const art = PNG.sync.read(readFileSync(new URL('../art/hero-side.png', import.meta.url)));
const pngPath = new URL('../public/sprites/hero.png', import.meta.url);
const jsonPath = new URL('../src/sprites.json', import.meta.url);
const cut = {
  backArm: { pivot: [256, 222], end: [305, 385], mask: [[242,207],[272,217],[283,270],[307,332],[317,382],[309,402],[288,397],[286,366],[275,334],[259,294],[246,254]] },
  farThigh: { pivot: [265, 354], end: [258, 476], mask: [[244,331],[285,343],[287,396],[279,480],[243,499],[230,475],[240,421]] },
  farShin: { pivot: [258, 476], end: [274, 678], mask: [[242,460],[279,466],[282,512],[276,563],[287,583],[281,601],[286,634],[282,660],[294,684],[256,697],[248,657],[237,602],[231,586],[234,564],[232,532],[239,495],[228,483]] },
  farFoot: { pivot: [274, 678], mask: [[248,661],[281,657],[295,680],[313,695],[337,705],[347,717],[340,730],[249,734],[244,712]] },
  nearThigh: { pivot: [220, 355], end: [191, 483], mask: [[202,327],[247,340],[250,370],[236,418],[223,463],[212,495],[176,502],[168,483],[180,461],[191,425]] },
  nearShin: { pivot: [191, 483], end: [176, 679], mask: [[175,461],[216,470],[211,502],[194,535],[192,565],[209,575],[202,604],[193,646],[193,667],[196,688],[151,702],[153,665],[158,645],[156,627],[153,589],[151,567],[158,531],[169,504]] },
  nearFoot: { pivot: [176, 679], mask: [[157,662],[190,661],[194,683],[201,702],[218,716],[230,731],[224,744],[151,744],[153,718]] },
  torso: { pivot: [222, 354], mask: [[196,111],[248,116],[265,135],[269,157],[287,177],[285,216],[276,253],[280,274],[288,354],[276,362],[269,305],[249,365],[184,352],[189,298],[198,279],[196,239],[167,262],[130,267],[136,232],[151,199],[162,182],[164,149]] },
  head: { pivot: [228, 119], mask: [[167,25],[195,9],[236,7],[258,9],[272,20],[288,49],[285,70],[275,76],[278,106],[260,118],[257,132],[213,121],[203,112],[198,109],[183,106],[172,84],[169,60]] },
  nearArm: { pivot: [191, 163], end: [174, 378], mask: [[161,147],[181,131],[205,130],[224,142],[227,161],[215,185],[207,215],[201,233],[195,258],[192,286],[199,296],[191,337],[192,363],[196,376],[184,396],[168,403],[153,380],[156,357],[157,320],[156,286],[164,282],[164,246],[157,231],[156,203],[161,183]] },
  sword: { pivot: [176, 378], end: [414, 575], mask: [[130,352],[139,344],[151,350],[160,361],[187,386],[208,365],[217,372],[202,387],[386,539],[416,575],[391,565],[368,551],[191,404],[175,422],[168,418],[184,394],[148,365],[136,365]] },
};
const palette = [
  '1c1926','302a31','40312d','513934','654936','79543a','947044','ba9454','e3c383',
  '222a3b','2c3852','394966','4c5e7b','523038','703638','91433b','b25b47',
  '3b393e','504d52','69636a','827f83','a39fa0','c4c2bd','e5e0d8',
  '67574c','8b7664','a98e78','c8b195','ebd3b4','a76458','ce9377','f0b892',
].map(color => [0, 2, 4].map(i => Number.parseInt(color.slice(i, i + 2), 16)));
const step = 734 / 70;
const toCell = ([x, y]) => [Math.round(40 + (x - 85) / step), Math.round(28 + (y - 7) / step)];
const toArt = (x, y) => [85 + (x + 0.5 - 40) * step, 7 + (y + 0.5 - 28) * step];

function inside(x, y, polygon) {
  let result = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [ax, ay] = polygon[i], [bx, by] = polygon[j];
    if ((ay > y) !== (by > y) && x < (bx - ax) * (y - ay) / (by - ay) + ax) result = !result;
  }
  return result;
}

function sample(x, y) {
  const offset = (Math.floor(y * 2) * art.width + Math.floor(x * 2)) * 4;
  return Array.from(art.data.subarray(offset, offset + 3));
}

function quantize(rgb) {
  let best = 0, error = Infinity;
  for (let i = 0; i < palette.length; i++) {
    const [r, g, b] = palette[i];
    const distance = (rgb[0] - r) ** 2 + (rgb[1] - g) ** 2 + (rgb[2] - b) ** 2;
    if (distance < error) [best, error] = [i, distance];
  }
  return best;
}

const names = Object.keys(cut);
const atlas = new PNG({ width: cell * 4, height: cell * Math.ceil(names.length / 4) });
const parts = {};
for (const [index, name] of names.entries()) {
  const { mask, pivot, end } = cut[name];
  const col = index % 4 * cell, row = Math.floor(index / 4) * cell;
  const grid = new Int8Array(cell * cell).fill(-1);
  for (let iy = 1; iy < cell - 1; iy++) {
    for (let ix = 1; ix < cell - 1; ix++) {
      const [x, y] = toArt(ix, iy);
      if (!inside(x, y, mask)) continue;
      let rgb = sample(x, y);
      const onSword = inside(x, y, cut.sword.mask);
      if (onSword && name.endsWith('Thigh')) rgb = sample(name === 'farThigh' ? 263 : 219, 398);
      if (rgb.length === 3 && Math.min(...rgb) < 237) grid[iy * cell + ix] = quantize(rgb);
    }
  }
  assert(grid.some(color => color >= 0), `${name}: layer is empty`);
  for (let iy = 1; iy < cell - 1; iy++) {
    for (let ix = 1; ix < cell - 1; ix++) {
      const i = iy * cell + ix;
      if (grid[i] < 0 && ![i - 1, i + 1, i - cell, i + cell].some(n => grid[n] >= 0)) continue;
      atlas.data.set([...palette[Math.max(0, grid[i])], 255], ((row + iy) * atlas.width + col + ix) * 4);
    }
  }
  parts[name] = { x: col, y: row, pivot: toCell(pivot), end: toCell(end ?? pivot) };
}

const png = PNG.sync.write(atlas);
const json = JSON.stringify({ cell, parts }, null, 2) + '\n';
if (process.argv.includes('--check')) {
  const actual = PNG.sync.read(readFileSync(pngPath));
  assert.equal(actual.width, atlas.width, 'Hero atlas width must match the 128 px grid');
  assert.equal(actual.height, atlas.height, 'Hero atlas height must match the 128 px grid');
  assert(actual.data.equals(atlas.data), 'Hero atlas pixels differ from source; run npm run assets');
  assert.equal(readFileSync(jsonPath, 'utf8'), json, 'Hero rig metadata differs; run npm run assets');
  console.log(`Hero atlas: ${names.length} layers, ${cell}×${cell} cells, ${palette.length} palette entries, binary alpha`);
} else {
  writeFileSync(pngPath, png);
  writeFileSync(jsonPath, json);
}
