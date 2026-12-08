import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createArena, DUMMY, heroOrigin, slashFrame, SLASH_TIME, swordOrigin, swing, updateArena } from '../src/arena.ts';
import atlas from '../src/sprites.json' with { type: 'json' };
import { advanceWalk, createWalk, dominantFacing, footOffset, mirror, pivotOffset, STRIDE, walkOrigin, walkSequence } from '../src/walk.ts';

test('one stride samples exactly six poses, based on displacement, not update count', () => {
  const slow = createWalk({ x: 0, y: 100 });
  const fast = createWalk({ x: 0, y: 100 });
  for (let x = 1; x <= STRIDE * 2; x++) advanceWalk(slow, { x, y: 100 }, 'right');
  advanceWalk(fast, { x: STRIDE * 2, y: 100 }, 'right');
  assert.deepEqual(slow, fast);
  const seen = new Set();
  for (let x = STRIDE * 2; x < STRIDE * 3; x++) {
    advanceWalk(slow, { x, y: 100 }, 'right');
    seen.add(slow.frame);
  }
  assert.deepEqual([...seen], [0, 1, 2, 3, 4, 5]);
  const stationary = structuredClone(slow);
  for (let i = 0; i < 100; i++) advanceWalk(slow, slow.position, 'right');
  assert.deepEqual(slow, stationary);
});

test('the selected boot pivot has zero world drift during its stance, including turns', () => {
  const walk = createWalk({ x: 40, y: 100 });
  const sum = (a, b) => ({ x: a.x + b.x, y: a.y + b.y });
  let previous = walk.plant;
  const selected = () => walkSequence(walk.facing).frames[walk.frame].planted;
  let stance = selected();
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [-1, -1], [1, -1], [0, -1]]) {
    for (let step = 0; step < 40; step++) {
      const facing = dominantFacing({ x: dx, y: dy }, walk.facing);
      const sameSheet = walkSequence(walk.facing) === walkSequence(facing);
      advanceWalk(walk, { x: walk.position.x + dx, y: walk.position.y + dy }, facing);
      const actual = sum(walkOrigin(walk), footOffset(walk.frame, facing));
      assert.deepEqual(actual, walk.plant);
      if (sameSheet && stance === selected()) assert.deepEqual(actual, previous);
      stance = selected();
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
  arena.walk = createWalk({ x: DUMMY.x - 20, y: DUMMY.y });
  updateArena(arena, 0, { x: -1, y: 0 });
  swing(arena);
  finish();
  assert.equal(arena.hits, 0);
  updateArena(arena, 0, { x: 1, y: 0 });
  swing(arena);
  updateArena(arena, 0.07, zero);
  assert.equal(arena.hits, 0);
  finish();
  assert.equal(arena.hits, 1);
});

test('all four slash frames keep the left foot anchored and mirror the grip with the last horizontal facing', () => {
  const arena = createArena();
  updateArena(arena, 0.02, { x: -1, y: 0 });
  updateArena(arena, 0.02, { x: 0, y: 1 });
  assert.equal(arena.walk.facing, 'down');
  assert.equal(arena.horizontal, 'left');
  swing(arena);
  const seen = new Set();
  while (arena.slashTime < SLASH_TIME) {
    const frame = slashFrame(arena.slashTime);
    seen.add(frame);
    const origin = heroOrigin(arena);
    const boot = pivotOffset(atlas.slash[frame].pivots, 'leftFoot', arena.horizontal);
    assert.deepEqual({ x: origin.x + boot.x, y: origin.y + boot.y }, arena.slashPlant);
    const { grip, root } = atlas.slash[frame].pivots;
    assert.deepEqual(swordOrigin(arena, frame), { x: origin.x - grip.x + root.x, y: origin.y + grip.y - root.y });
    updateArena(arena, 0.01, { x: 1, y: 0 });
  }
  assert.deepEqual([...seen], [0, 1, 2, 3]);
});

test('four-direction walk uses the dominant axis, retains idle facing and shares mirrored side frames', () => {
  const arena = createArena();
  for (const [x, y, direction, sheet] of [
    [2, 1, 'right', 'side'], [-2, 1, 'left', 'side'], [-1, 2, 'down', 'down'], [1, -2, 'up', 'up'],
  ]) {
    updateArena(arena, 0.05, { x, y });
    assert.equal(arena.walk.facing, direction);
    assert.equal(arena.walking, true);
    assert.deepEqual(walkSequence(direction), atlas.walk[sheet]);
    assert.equal(mirror(direction), direction === 'left' ? -1 : 1);
    const previous = structuredClone(arena.walk);
    updateArena(arena, 0.05, { x: 0, y: 0 });
    assert.equal(arena.walking, false);
    assert.deepEqual(arena.walk, previous);
  }
});

test('the hit window uses the moving grip, and a skipped active frame can still hit', () => {
  const arena = createArena();
  arena.walk = createWalk({ x: DUMMY.x - 35, y: DUMMY.y });
  swing(arena);
  updateArena(arena, SLASH_TIME, { x: 0, y: 0 });
  assert.equal(arena.hits, 1);
});
