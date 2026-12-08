import atlas from './sprites.json' with { type: 'json' };

export type Point = { x: number; y: number };
export type Facing = 'right' | 'left' | 'down' | 'up';
export type Horizontal = Extract<Facing, 'left' | 'right'>;
export type Boot = 'leftFoot' | 'rightFoot';
export type Pivots = (typeof atlas.slash)[number]['pivots'];
export const FRAME_DISTANCE = 4;
export const STRIDE = FRAME_DISTANCE * atlas.walk.side.frames.length;

export function walkSequence(facing: Facing) {
  return atlas.walk[facing === 'up' || facing === 'down' ? facing : 'side'];
}

export function dominantFacing(input: Point, previous: Facing): Facing {
  if (!input.x && !input.y) return previous;
  const horizontal = Math.abs(input.x), vertical = Math.abs(input.y);
  if (horizontal > vertical || (horizontal === vertical && (previous === 'left' || previous === 'right'))) {
    return input.x < 0 ? 'left' : 'right';
  }
  return input.y < 0 ? 'up' : 'down';
}

export const mirror = (facing: Facing) => facing === 'left' ? -1 : 1;

export function pivotOffset(pivots: Pivots, key: keyof Pivots, facing: Facing): Point {
  const pivot = pivots[key];
  return { x: (pivot.x - pivots.root.x) * mirror(facing), y: pivot.y - pivots.root.y };
}

export function footOffset(frame: number, facing: Facing): Point {
  const { pivots, planted } = walkSequence(facing).frames[frame];
  return pivotOffset(pivots, planted === 'leftFoot' ? 'leftFoot' : 'rightFoot', facing);
}

export function createWalk(position: Point) {
  const facing: Facing = 'right';
  const offset = footOffset(0, facing);
  return {
    position: { ...position }, distance: 0, frame: 0, facing: facing as Facing,
    plant: { x: Math.round(position.x) + offset.x, y: Math.round(position.y) + offset.y },
  };
}

export type Walk = ReturnType<typeof createWalk>;

export function advanceWalk(walk: Walk, position: Point, facing: Facing) {
  if (walk.facing !== facing) {
    if (!walk.distance || walkSequence(walk.facing) !== walkSequence(facing)) {
      const origin = walkOrigin(walk);
      const offset = footOffset(walk.frame, facing);
      walk.plant = { x: Math.round(origin.x) + offset.x, y: Math.round(origin.y) + offset.y };
    }
    walk.facing = facing;
  }
  const dx = position.x - walk.position.x, dy = position.y - walk.position.y;
  const length = Math.hypot(dx, dy);
  if (!length) return;
  const nextDistance = walk.distance + length;
  const { frames } = walkSequence(facing);
  for (let step = Math.floor(walk.distance / FRAME_DISTANCE) + 1; step * FRAME_DISTANCE <= nextDistance; step++) {
    const previous = frames[walk.frame];
    walk.frame = step % frames.length;
    if (frames[walk.frame].planted === previous.planted) continue;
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

export function walkOrigin(walk: Walk): Point {
  if (!walk.distance) return walk.position;
  const offset = footOffset(walk.frame, walk.facing);
  return { x: walk.plant.x - offset.x, y: walk.plant.y - offset.y };
}
