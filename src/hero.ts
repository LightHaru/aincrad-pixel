import atlas from './sprites.json' with { type: 'json' };
import { mirror, walkSequence, type Boot, type Facing, type Pivots, type Point } from './walk.ts';

export const image = new Image();
image.src = `${import.meta.env.BASE_URL}sprites/hero.png`;
export { atlas };

type Cel = (typeof atlas.slash)[number];
const PIVOT_COLORS: Record<keyof Pivots, string> = {
  leftFoot: '#f4b775', rightFoot: '#7ef0ca', leftHand: '#f887bd',
  rightHand: '#79baff', grip: '#f5db70', root: '#b8a1ee',
};

export function drawCel(ctx: CanvasRenderingContext2D, cel: Cel, origin: Point, facing: Facing, debug: boolean, plant?: Boot) {
  if (!image.complete || !image.naturalWidth) return;
  const { root } = cel.pivots;
  ctx.save();
  ctx.translate(Math.round(origin.x), Math.round(origin.y));
  ctx.scale(mirror(facing), 1);
  ctx.drawImage(image, cel.x, cel.y, atlas.cell, atlas.cell, -root.x, -root.y, atlas.cell, atlas.cell);
  if (debug) {
    for (const key of Object.keys(PIVOT_COLORS) as (keyof Pivots)[]) {
      const point = cel.pivots[key];
      ctx.fillStyle = PIVOT_COLORS[key];
      const x = point.x - root.x, y = point.y - root.y;
      if (key === 'grip') {
        ctx.strokeStyle = ctx.fillStyle;
        ctx.strokeRect(x - 1.5, y - 1.5, 3, 3);
        continue;
      }
      ctx.fillRect(x - 1, y, 3, 1);
      ctx.fillRect(x, y - 1, 1, 3);
      if (key === plant) ctx.fillRect(x - 2, y + 2, 5, 1);
    }
  }
  ctx.restore();
}

export function drawHero(ctx: CanvasRenderingContext2D, origin: Point, facing: Facing, walkFrame: number, attackFrame: number, debug: boolean) {
  if (attackFrame >= 0) {
    drawCel(ctx, atlas.slash[attackFrame], origin, facing, debug, 'leftFoot');
  } else {
    const sequence = walkSequence(facing);
    const cel = sequence.frames[walkFrame < 0 ? sequence.idle : walkFrame];
    drawCel(ctx, cel, origin, facing, debug, walkFrame < 0 ? undefined : cel.planted === 'leftFoot' ? 'leftFoot' : 'rightFoot');
  }
}
