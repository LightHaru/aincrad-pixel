import atlas from './sprites.json' with { type: 'json' };
import { advanceWalk, createWalk, dominantFacing, mirror, pivotOffset, walkOrigin, type Horizontal, type Point } from './walk.ts';

export const WIDTH = 448;
export const HEIGHT = 248;
export const SLASH_TIME = 0.34;
const SPEED = 72;
const FRAME_TIME = SLASH_TIME / atlas.slash.length;
const HIT_FRAMES = [1, 2];
export const DUMMY = { x: 289, y: 190 };
const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));

export function createArena() {
  return {
    walk: createWalk({ x: 205, y: 190 }),
    horizontal: 'right' as Horizontal, walking: false, slashTime: SLASH_TIME, hitThisSwing: false, hits: 0, flash: 0,
    slashPlant: { x: 0, y: 0 },
  };
}

export type Arena = ReturnType<typeof createArena>;

export function slashFrame(time: number) {
  return Math.min(atlas.slash.length - 1, Math.floor(time / SLASH_TIME * atlas.slash.length));
}

export function swing(arena: Arena) {
  if (arena.slashTime < SLASH_TIME) return;
  const at = walkOrigin(arena.walk);
  const foot = pivotOffset(atlas.slash[0].pivots, 'leftFoot', arena.horizontal);
  arena.slashPlant = { x: Math.round(at.x) + foot.x, y: Math.round(at.y) + foot.y };
  arena.slashTime = 0;
  arena.hitThisSwing = false;
}

function slashOrigin(arena: Arena, frame: number): Point {
  const foot = pivotOffset(atlas.slash[frame].pivots, 'leftFoot', arena.horizontal);
  return { x: arena.slashPlant.x - foot.x, y: arena.slashPlant.y - foot.y };
}

export function heroOrigin(arena: Arena): Point {
  return arena.slashTime >= SLASH_TIME ? walkOrigin(arena.walk) : slashOrigin(arena, slashFrame(arena.slashTime));
}

export function swordOrigin(arena: Arena, frame: number): Point {
  const root = slashOrigin(arena, frame);
  const grip = pivotOffset(atlas.slash[frame].pivots, 'grip', arena.horizontal);
  return { x: root.x + grip.x, y: root.y + grip.y };
}

export function updateArena(arena: Arena, dt: number, input: Point) {
  const magnitude = Math.hypot(input.x, input.y);
  const { position } = arena.walk;
  const attacking = arena.slashTime < SLASH_TIME;
  const facing = attacking ? arena.walk.facing : dominantFacing(input, arena.walk.facing);
  if (facing === 'left' || facing === 'right') arena.horizontal = facing;
  const speed = attacking ? 0 : SPEED;
  const target = {
    x: clamp(position.x + (magnitude ? input.x / magnitude : 0) * dt * speed, 25, WIDTH - 25),
    y: clamp(position.y + (magnitude ? input.y / magnitude : 0) * dt * speed, 146, HEIGHT - 18),
  };
  arena.walking = position.x !== target.x || position.y !== target.y;
  advanceWalk(arena.walk, target, facing);
  const previous = arena.slashTime;
  arena.slashTime = Math.min(SLASH_TIME, previous + dt);
  arena.flash = Math.max(0, arena.flash - dt);
  if (!arena.hitThisSwing && HIT_FRAMES.some(frame => {
    if (arena.slashTime < frame * FRAME_TIME || previous >= (frame + 1) * FRAME_TIME) return false;
    const grip = swordOrigin(arena, frame);
    const dx = (DUMMY.x - grip.x) * mirror(arena.horizontal), dy = (DUMMY.y - 20) - grip.y;
    return dx > 0 && Math.hypot(dx, dy) <= 28 && Math.abs(Math.atan2(dy, dx)) <= Math.PI / 4;
  })) {
    arena.hits++;
    arena.flash = 0.22;
    arena.hitThisSwing = true;
  }
}
