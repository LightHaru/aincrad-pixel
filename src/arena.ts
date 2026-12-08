import atlas from './sprites.json' with { type: 'json' };
import { advanceWalk, createWalk, pivotOffset, walkOrigin, type Point } from './walk.ts';

export const WIDTH = 448;
export const HEIGHT = 248;
export const SLASH_TIME = 0.34;
const SPEED = 72;
const HIT_START = SLASH_TIME / 4;
const HIT_END = SLASH_TIME * 3 / 4;
export const DUMMY = { x: 289, y: 190 };
const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));

export function createArena() {
  return {
    walk: createWalk({ x: 205, y: 190 }),
    facing: 1, slashTime: SLASH_TIME, hitThisSwing: false, hits: 0, flash: 0,
    slashPlant: { x: 0, y: 0 },
  };
}

export type Arena = ReturnType<typeof createArena>;

export function slashFrame(time: number) {
  return Math.min(atlas.slash.length - 1, Math.floor(time / SLASH_TIME * atlas.slash.length));
}

export function swing(arena: Arena) {
  if (arena.slashTime < SLASH_TIME) return;
  const at = walkOrigin(arena.walk, arena.facing);
  const foot = pivotOffset(atlas.slash[0].pivots, 'rear', arena.facing);
  arena.slashPlant = { x: Math.round(at.x) + foot.x, y: Math.round(at.y) + foot.y };
  arena.slashTime = 0;
  arena.hitThisSwing = false;
}

export function heroOrigin(arena: Arena): Point {
  if (arena.slashTime >= SLASH_TIME) return walkOrigin(arena.walk, arena.facing);
  const foot = pivotOffset(atlas.slash[slashFrame(arena.slashTime)].pivots, 'rear', arena.facing);
  return { x: arena.slashPlant.x - foot.x, y: arena.slashPlant.y - foot.y };
}

export function updateArena(arena: Arena, dt: number, input: Point) {
  const magnitude = Math.hypot(input.x, input.y);
  const { position } = arena.walk;
  const attacking = arena.slashTime < SLASH_TIME;
  if (input.x && !attacking) arena.facing = Math.sign(input.x);
  const speed = attacking ? 0 : SPEED;
  const target = {
    x: clamp(position.x + (magnitude ? input.x / magnitude : 0) * dt * speed, 25, WIDTH - 25),
    y: clamp(position.y + (magnitude ? input.y / magnitude : 0) * dt * speed, 146, HEIGHT - 18),
  };
  advanceWalk(arena.walk, target, arena.facing);
  const previous = arena.slashTime;
  arena.slashTime = Math.min(SLASH_TIME, previous + dt);
  arena.flash = Math.max(0, arena.flash - dt);
  const at = heroOrigin(arena);
  const dx = (DUMMY.x - at.x) * arena.facing, dy = DUMMY.y - at.y;
  if (!arena.hitThisSwing && arena.slashTime >= HIT_START && previous < HIT_END &&
      dx > 0 && Math.hypot(dx, dy) <= 28 && Math.abs(Math.atan2(dy, dx)) <= Math.PI / 4) {
    arena.hits++;
    arena.flash = 0.22;
    arena.hitThisSwing = true;
  }
}
