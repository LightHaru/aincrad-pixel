import { DUMMY, HEIGHT, WIDTH } from './arena.ts';
import type { Point } from './walk.ts';

function surface() {
  const canvas = document.createElement('canvas');
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const g = canvas.getContext('2d')!;
  g.fillStyle = '#1d1b35';
  g.fillRect(0, 0, WIDTH, HEIGHT);
  const rect = (color: string, x: number, y: number, width: number, height: number) => {
    g.fillStyle = color;
    g.fillRect(x, y, width, height);
  };
  const hill = (color: string, points: number[][]) => {
    for (let x = 0, i = 1; x < WIDTH; x++) {
      while (i < points.length - 1 && x > points[i][0]) i++;
      const [x0, y0] = points[i - 1], [x1, y1] = points[i];
      const y = Math.round(y0 + (y1 - y0) * (x - x0) / (x1 - x0));
      rect(color, x, y, 1, 146 - y);
    }
  };
  let seed = 141;
  const random = () => ((seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 2 ** 32);
  for (let y = 0; y < 130; y++) {
    const t = Math.round(y / 5) / 26;
    rect(`rgb(${Math.round(31 + 132 * t)},${Math.round(31 + 52 * t)},${Math.round(58 + 39 * t)})`, 0, y, WIDTH, 1);
  }
  for (let y = -27; y <= 27; y++) {
    const r = Math.floor(Math.sqrt(27 * 27 - y * y));
    rect(y > 12 ? '#f2ad81' : '#ffd9a2', 325 - r, 68 + y, r * 2 + 1, 1);
  }
  for (const [x, y, w] of [[41,48,78],[224,34,57],[267,79,114],[118,62,58],[9,74,43],[381,53,61]]) {
    rect('#aa7585', x, y, w, 2);
    rect('#8f647b', x + 9, y + 2, w - 16, 2);
  }
  for (let i = 0; i < 70; i++) {
    rect(i % 4 === 0 ? '#efbea6' : '#9b829f', Math.floor(random() * WIDTH), Math.floor(random() * 54), 1, 1);
  }
  hill('#5c526a', [[0,95],[27,83],[53,91],[106,61],[128,81],[145,75],[186,105],[228,86],[251,97],[304,85],[335,103],[384,70],[414,88],[447,84]]);
  hill('#424056', [[0,112],[47,106],[85,112],[128,99],[159,110],[192,103],[238,122],[280,109],[307,109],[350,121],[389,104],[425,113],[447,98]]);
  hill('#303b43', [[0,119],[45,110],[86,126],[104,123],[130,132],[170,120],[231,131],[275,117],[339,134],[371,125],[402,129],[447,111]]);
  for (let i = 0; i < 95; i++) {
    const x = Math.floor(random() * WIDTH), y = Math.floor(123 + random() * 22), h = 2 + Math.floor(random() * 7);
    rect(i % 2 ? '#26383e' : '#34464a', x, y - h, 2, h);
    rect('#26383e', x - 1, y - h + 2, 4, 2);
  }
  rect('#344344', 0, 142, WIDTH, 106);
  rect('#46534a', 0, 146, WIDTH, 1);
  for (let y = 148; y < HEIGHT; y += 16) {
    const n = (y - 148) / 16;
    for (let x = (n % 2) * 16 - 32; x < WIDTH; x += 32) {
      rect(random() > 0.58 ? '#374746' : '#3b4948', x + 1, y + 1, 31, 15);
      rect('#47524b', x + 2, y + 2, 27, 1);
      rect('#2d3d3e', x + 2, y + 15, 29, 1);
      if (random() > 0.6) rect('#526054', x + Math.floor(random() * 24), y + 8, 3, 1);
    }
  }
  for (const x of [36, 75, 369, 409]) {
    rect('#262d38', x - 7, 142, 16, 5);
    rect('#3b4249', x - 4, 110, 10, 32);
    rect('#586261', x - 4, 110, 2, 32);
    rect('#242e39', x + 4, 111, 3, 31);
    rect('#66706a', x - 7, 108, 15, 3);
    rect('#42494f', x - 5, 105, 12, 3);
    rect('#f9be7b', x, 99, 2, 7);
    rect('#bc7560', x - 3, 103, 3, 3);
    rect('#bc7560', x + 2, 103, 3, 3);
  }
  rect('#252e36', 0, 243, WIDTH, 5);
  rect('#576058', 0, 241, WIDTH, 2);
  return canvas;
}

let background: HTMLCanvasElement;
export function drawArena(ctx: CanvasRenderingContext2D) {
  background ??= surface();
  ctx.drawImage(background, 0, 0);
}

export function shadow(ctx: CanvasRenderingContext2D, { x, y }: Point) {
  ctx.fillStyle = '#222d36';
  const px = Math.round(x), py = Math.round(y);
  ctx.fillRect(px - 9, py + 1, 19, 3);
  ctx.fillRect(px - 6, py, 13, 5);
}

export function drawDummy(ctx: CanvasRenderingContext2D, flash: number) {
  const { x, y } = DUMMY;
  shadow(ctx, DUMMY);
  ctx.translate(x, y);
  const rect = (color: string, x: number, y: number, w: number, h: number) => {
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(x * 0.75), Math.round(y * 0.75), Math.round(w * 0.75), Math.round(h * 0.75));
  };
  rect('#262531', -10, -4, 21, 5);
  rect('#6a544c', -8, -6, 17, 5);
  rect('#292834', -4, -34, 8, 28);
  rect('#967253', -2, -34, 4, 28);
  const bodyX = flash > 0 ? Math.round(flash * 15) : 0;
  rect('#302a35', -13 + bodyX, -34, 25, 6);
  rect('#947353', -12 + bodyX, -33, 23, 3);
  rect('#302a35', -9 + bodyX, -39, 18, 20);
  rect(flash ? '#ffe6a6' : '#af8b62', -7 + bodyX, -38, 14, 16);
  rect('#634955', -6 + bodyX, -34, 12, 9);
  rect('#bd806a', -4 + bodyX, -32, 8, 5);
  rect('#ead6a2', -1 + bodyX, -31, 2, 3);
  rect('#353041', -5 + bodyX, -47, 10, 9);
  rect('#c7ac78', -4 + bodyX, -46, 8, 7);
  rect('#8b6a55', -4 + bodyX, -42, 8, 2);
  ctx.translate(-x, -y);
}

export function drawArc(ctx: CanvasRenderingContext2D, { x, y }: Point, facing: number, progress: number) {
  if (progress < 0.25 || progress >= 0.75) return;
  const t = (progress - 0.25) * 2;
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y) - 24);
  ctx.scale(facing, 1);
  for (let i = 0; i < 13; i++) {
    const theta = -1.2 + i * 0.13 + t * 0.65;
    const r = 27 - i / 4;
    ctx.fillStyle = i > 8 ? '#fff2bd' : i > 4 ? '#fac986' : '#de9066';
    ctx.fillRect(Math.round(Math.cos(theta) * r), Math.round(Math.sin(theta) * r), i > 4 ? 3 : 2, 3);
  }
  ctx.restore();
}
