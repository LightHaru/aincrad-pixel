import { advanceGait, createGait, type Point } from './gait.ts';

export const WIDTH = 448;
export const HEIGHT = 248;
export const SLASH_TIME = 0.34;
const SPEED = 82;
const HIT_START = SLASH_TIME * 4 / 7;
const HIT_END = SLASH_TIME * 6 / 7;
export const DUMMY = { x: 289, y: 190 };
const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));

export function createArena() {
  return {
    gait: createGait({ x: 205, y: 190 }),
    facing: 1, slashTime: SLASH_TIME, hitThisSwing: false, hits: 0, flash: 0, activity: 0,
  };
}

export type Arena = ReturnType<typeof createArena>;

export function swing(arena: Arena) {
  if (arena.slashTime < SLASH_TIME) return;
  arena.slashTime = 0;
  arena.hitThisSwing = false;
}

export function updateArena(arena: Arena, dt: number, input: Point) {
  const magnitude = Math.hypot(input.x, input.y);
  const { position } = arena.gait;
  const attacking = arena.slashTime < SLASH_TIME;
  if (input.x && !attacking) arena.facing = Math.sign(input.x);
  const speed = attacking ? SPEED * 0.35 : SPEED;
  const target = {
    x: clamp(position.x + (magnitude ? input.x / magnitude : 0) * dt * speed, 25, WIDTH - 25),
    y: clamp(position.y + (magnitude ? input.y / magnitude : 0) * dt * speed, 146, HEIGHT - 18),
  };
  const walking = target.x !== position.x || target.y !== position.y;
  advanceGait(arena.gait, target);
  arena.activity = clamp(arena.activity + (walking ? 1 : -1) * dt * 12, 0, 1);
  const previous = arena.slashTime;
  arena.slashTime = Math.min(SLASH_TIME, previous + dt);
  arena.flash = Math.max(0, arena.flash - dt);
  const dx = (DUMMY.x - target.x) * arena.facing, dy = DUMMY.y - target.y;
  if (!arena.hitThisSwing && arena.slashTime >= HIT_START && previous < HIT_END &&
      dx > 0 && Math.hypot(dx, dy) <= 37 && Math.abs(Math.atan2(dy, dx)) <= Math.PI / 4) {
    arena.hits++;
    arena.flash = 0.22;
    arena.hitThisSwing = true;
  }
}
