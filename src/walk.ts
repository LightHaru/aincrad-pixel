import atlas from './sprites.json' with { type: 'json' };

export type Point = { x: number; y: number };
type Pivots = (typeof atlas.slash)[number]['pivots'];
export const FRAME_DISTANCE = 4;
export const STRIDE = FRAME_DISTANCE * atlas.walk.length;

export function pivotOffset(pivots: Pivots, boot: 'rear' | 'front', facing: number): Point {
  const foot = pivots[boot];
  return { x: (foot.x - pivots.root.x) * facing, y: foot.y - pivots.root.y };
}

export function footOffset(frame: number, facing: number): Point {
  const { pivots, planted } = atlas.walk[frame];
  return pivotOffset(pivots, planted === 'rear' ? 'rear' : 'front', facing);
}

export function createWalk(position: Point) {
  const offset = footOffset(0, 1);
  return {
    position: { ...position }, distance: 0, frame: 0,
    plant: { x: Math.round(position.x) + offset.x, y: Math.round(position.y) + offset.y },
  };
}

export type Walk = ReturnType<typeof createWalk>;

export function advanceWalk(walk: Walk, position: Point, facing: number) {
  const dx = position.x - walk.position.x, dy = position.y - walk.position.y;
  const length = Math.hypot(dx, dy);
  if (!length) return;
  const nextDistance = walk.distance + length;
  if (!walk.distance) {
    const offset = footOffset(0, facing);
    walk.plant = { x: Math.round(walk.position.x) + offset.x, y: Math.round(walk.position.y) + offset.y };
  }
  for (let step = Math.floor(walk.distance / FRAME_DISTANCE) + 1; step * FRAME_DISTANCE <= nextDistance; step++) {
    const previous = atlas.walk[walk.frame];
    walk.frame = step % atlas.walk.length;
    if (atlas.walk[walk.frame].stance === previous.stance) continue;
    const t = (step * FRAME_DISTANCE - walk.distance) / length;
    const offset = footOffset(walk.frame, facing);
    walk.plant = {
      x: Math.round(walk.position.x + dx * t) + offset.x,
      y: Math.round(walk.position.y + dy * t) + offset.y,
    };
  }
  walk.position = { ...position };
  walk.distance = nextDistance;
}

export function walkOrigin(walk: Walk, facing: number): Point {
  if (!walk.distance) return walk.position;
  const offset = footOffset(walk.frame, facing);
  return { x: walk.plant.x - offset.x, y: walk.plant.y - offset.y };
}
