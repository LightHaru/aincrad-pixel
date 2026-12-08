import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createArena, DUMMY, SLASH_TIME, swing, updateArena } from '../src/arena.ts';
import { advanceGait, createGait, gaitPose, STRIDE } from '../src/gait.ts';

test('one stride samples exactly six poses, based on displacement, not update count', () => {
  const slow = createGait({ x: 0, y: 100 });
  const fast = createGait({ x: 0, y: 100 });
  for (let x = 1; x <= STRIDE * 2; x++) advanceGait(slow, { x, y: 100 });
  advanceGait(fast, { x: STRIDE * 2, y: 100 });
  assert.deepEqual(gaitPose(slow, 1, 1), gaitPose(fast, 1, 1));
  const seen = new Set();
  for (let x = STRIDE * 2; x < STRIDE * 3; x++) {
    advanceGait(slow, { x, y: 100 });
    seen.add(gaitPose(slow, 1, 1).frame);
  }
  assert.deepEqual([...seen], [0, 1, 2, 3, 4, 5]);
  const pose = gaitPose(slow, 1, 1);
  for (let i = 0; i < 100; i++) advanceGait(slow, slow.position);
  assert.deepEqual(gaitPose(slow, 1, 1), pose);
});

test('planted ankles have zero world drift and both bones retain length through turns and depth changes', () => {
  const gait = createGait({ x: 40, y: 100 });
  let previous = gaitPose(gait, 1, 1);
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [-1, -1], [1, -1], [0, -1]]) {
    for (let step = 0; step < 40; step++) {
      advanceGait(gait, { x: gait.position.x + dx, y: gait.position.y + dy });
      const pose = gaitPose(gait, dx < 0 ? -1 : 1, 1);
      for (const [i, leg] of pose.legs.entries()) {
        if (leg.planted && previous.legs[i].planted && gait.distance > 1.5) {
          assert.deepEqual(leg.ankle, previous.legs[i].ankle);
        }
        assert(Math.abs(Math.hypot(leg.knee.x - leg.hip.x, leg.knee.y - leg.hip.y) - 13) < 1e-8);
        assert(Math.abs(Math.hypot(leg.ankle.x - leg.knee.x, leg.ankle.y - leg.knee.y) - 19) < 1e-8);
      }
      previous = pose;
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
  advanceGait(arena.gait, { x: DUMMY.x - 24, y: DUMMY.y });
  arena.facing = -1;
  swing(arena);
  finish();
  assert.equal(arena.hits, 0);
  arena.facing = 1;
  swing(arena);
  updateArena(arena, 0.18, zero);
  assert.equal(arena.hits, 0);
  finish();
  assert.equal(arena.hits, 1);
});
