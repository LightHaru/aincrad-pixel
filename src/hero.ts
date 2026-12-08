import atlas from './sprites.json' with { type: 'json' };
import type { Point } from './walk.ts';

export const image = new Image();
image.src = `${import.meta.env.BASE_URL}sprites/hero.png`;
export { atlas };

type Cel = (typeof atlas.slash)[number];
type Boot = 'rear' | 'front';

export function drawCel(ctx: CanvasRenderingContext2D, cel: Cel, origin: Point, facing: number, debug: boolean, plant?: Boot) {
  if (!image.complete || !image.naturalWidth) return;
  const { root, rear, front } = cel.pivots;
  ctx.save();
  ctx.translate(Math.round(origin.x), Math.round(origin.y));
  ctx.scale(facing, 1);
  ctx.drawImage(image, cel.x, cel.y, atlas.cell, atlas.cell, -root.x, -root.y, atlas.cell, atlas.cell);
  if (debug) {
    const mark = (point: Point, color: string, planted = false) => {
      ctx.fillStyle = color;
      const x = point.x - root.x, y = point.y - root.y;
      ctx.fillRect(x - 1, y, 3, 1);
      ctx.fillRect(x, y - 1, 1, 3);
      if (planted) ctx.fillRect(x - 2, y + 2, 5, 1);
    };
    mark(root, '#b8a1ee');
    mark(rear, '#f4b775', plant === 'rear');
    mark(front, '#7ef0ca', plant === 'front');
  }
  ctx.restore();
}

export function drawHero(ctx: CanvasRenderingContext2D, origin: Point, facing: number, walkFrame: number, attackFrame: number, debug: boolean) {
  if (attackFrame >= 0) {
    drawCel(ctx, atlas.slash[attackFrame], origin, facing, debug, 'rear');
  } else if (walkFrame < 0) {
    drawCel(ctx, atlas.slash.at(-1)!, origin, facing, debug);
  } else {
    const cel = atlas.walk[walkFrame];
    drawCel(ctx, cel, origin, facing, debug, cel.planted === 'rear' ? 'rear' : 'front');
  }
}
