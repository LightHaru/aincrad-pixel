import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createArena, DUMMY, heroOrigin, slashFrame, SLASH_TIME, swing, updateArena } from '../src/arena.ts';
import atlas from '../src/sprites.json' with { type: 'json' };
import { advanceWalk, createWalk, footOffset, pivotOffset, STRIDE, walkOrigin } from '../src/walk.ts';

test('one stride samples exactly six poses, based on displacement, not update count', () => {
  const slow = createWalk({ x: 0, y: 100 });
  const fast = createWalk({ x: 0, y: 100 });
  for (let x = 1; x <= STRIDE * 2; x++) advanceWalk(slow, { x, y: 100 }, 1);
  advanceWalk(fast, { x: STRIDE * 2, y: 100 }, 1);
  assert.deepEqual(slow, fast);
  const seen = new Set();
  for (let x = STRIDE * 2; x < STRIDE * 3; x++) {
    advanceWalk(slow, { x, y: 100 }, 1);
    seen.add(slow.frame);
  }
  assert.deepEqual([...seen], [0, 1, 2, 3, 4, 5]);
  const stationary = structuredClone(slow);
  for (let i = 0; i < 100; i++) advanceWalk(slow, slow.position, 1);
  assert.deepEqual(slow, stationary);
});

test('the selected boot pivot has zero world drift during its stance, including turns', () => {
  const walk = createWalk({ x: 40, y: 100 });
  const sum = (a, b) => ({ x: a.x + b.x, y: a.y + b.y });
  let previous = walk.plant;
  let stance = atlas.walk[walk.frame].stance;
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [-1, -1], [1, -1], [0, -1]]) {
    for (let step = 0; step < 40; step++) {
      const facing = dx < 0 ? -1 : 1;
      advanceWalk(walk, { x: walk.position.x + dx, y: walk.position.y + dy }, facing);
      const actual = sum(walkOrigin(walk, facing), footOffset(walk.frame, facing));
      assert.deepEqual(actual, walk.plant);
      if (stance === atlas.walk[walk.frame].stance) assert.deepEqual(actual, previous);
      stance = atlas.walk[walk.frame].stance;
      previous = actual;
    }
  }
});

test('a slash counts once in front and misses when out of range or facing away', () => {
  const arena = createArena();
  const zero = { x: 0, y: 0 };
  const finish = () => {
    for (let elapsed = 0; elapsed <= SLASH_TIME; elapsed += 0.01) updateArena(arena, 0.01, zero);
  };
  swing(arena);
  finish();
  assert.equal(arena.hits, 0);
  advanceWalk(arena.walk, { x: DUMMY.x - 20, y: DUMMY.y }, 1);
  arena.facing = -1;
  swing(arena);
  finish();
  assert.equal(arena.hits, 0);
  arena.facing = 1;
  swing(arena);
  updateArena(arena, 0.07, zero);
  assert.equal(arena.hits, 0);
  finish();
  assert.equal(arena.hits, 1);
});

test('all four slash frames keep their rear boot on the original world pivot', () => {
  const arena = createArena();
  arena.facing = -1;
  swing(arena);
  const seen = new Set();
  while (arena.slashTime < SLASH_TIME) {
    const frame = slashFrame(arena.slashTime);
    seen.add(frame);
    const origin = heroOrigin(arena);
    const boot = pivotOffset(atlas.slash[frame].pivots, 'rear', arena.facing);
    assert.deepEqual({ x: origin.x + boot.x, y: origin.y + boot.y }, arena.slashPlant);
    updateArena(arena, 0.01, { x: 1, y: 0 });
  }
  assert.deepEqual([...seen], [0, 1, 2, 3]);
});
