export type Point = { x: number; y: number };
export const STRIDE = 30;
export const FRAME_COUNT = 6;
const HALF = STRIDE / 2;
const AHEAD = HALF / 2;
const HIP_HEIGHT = 35;
const ANKLE_HEIGHT = 5;
const UPPER = 13;
const LOWER = 19;
const SWING_HEIGHT = 6;
const DEPTH = [2, -2] as const;

type Leg = { contact: Point };
type Gait = { position: Point; distance: number; heading: Point; legs: [Leg, Leg] };
export type LegPose = { hip: Point; knee: Point; ankle: Point; planted: boolean; contact: Point };
export type Pose = { root: Point; legs: LegPose[]; frame: number; sway: number };

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const shifted = (point: Point, direction: Point, distance: number, depth: number) => ({
  x: point.x + direction.x * distance,
  y: point.y + direction.y * distance + depth,
});

export function createGait(position: Point): Gait {
  return {
    position: { ...position }, distance: 0, heading: { x: 1, y: 0 },
    legs: [
      { contact: { x: position.x - 2, y: position.y + DEPTH[0] } },
      { contact: { x: position.x + 3, y: position.y + DEPTH[1] } },
    ],
  };
}

export function advanceGait(gait: Gait, position: Point): void {
  const dx = position.x - gait.position.x, dy = position.y - gait.position.y;
  const length = Math.hypot(dx, dy);
  if (length === 0) return;
  gait.heading = { x: dx / length, y: dy / length };
  const nextDistance = gait.distance + length;
  for (let step = Math.floor(gait.distance / HALF) + 1; step * HALF <= nextDistance; step++) {
    const crossing = shifted(gait.position, gait.heading, step * HALF - gait.distance, 0);
    gait.legs[step % 2].contact = shifted(crossing, gait.heading, AHEAD, DEPTH[step % 2]);
  }
  gait.distance = nextDistance;
  gait.position = { ...position };
}

export function solveKnee(hip: Point, ankle: Point, facing: number): Point {
  const dx = ankle.x - hip.x, dy = ankle.y - hip.y;
  const distance = Math.hypot(dx, dy);
  const along = (UPPER ** 2 - LOWER ** 2 + distance ** 2) / (2 * distance);
  const normal = Math.sqrt(Math.max(0, UPPER ** 2 - along ** 2));
  return {
    x: hip.x + (dx * along + facing * dy * normal) / distance,
    y: hip.y + (dy * along - facing * dx * normal) / distance,
  };
}

export function gaitPose(gait: Gait, facing: number, activity: number): Pose {
  const phase = gait.distance % STRIDE / STRIDE;
  const frame = Math.floor(phase * FRAME_COUNT);
  const sway = (frame < 3 ? -1 : 1) * [0, 1, 0.6][frame % 3] * activity;
  const feet = gait.legs.map(({ contact }, i) => {
    const cycle = (phase + i / 2) % 1;
    const planted = cycle < 0.5 || gait.distance === 0;
    if (planted) return { contact, planted, lift: 0 };
    const travel = (cycle - 0.5) * 2;
    const target = shifted(gait.position, gait.heading, (1 - travel) * HALF + AHEAD, DEPTH[i]);
    const t = travel * travel * (3 - 2 * travel);
    return {
      contact: { x: mix(contact.x, target.x, t), y: mix(contact.y, target.y, t) },
      planted,
      lift: SWING_HEIGHT * Math.sin(Math.PI * travel) * activity,
    };
  });
  const ankles = feet.map(({ contact, lift }) => ({
    x: contact.x, y: contact.y - ANKLE_HEIGHT - lift,
  }));
  const x = gait.position.x;
  const hips = ankles.map((_, i) => x + (i === 0 ? -1 : 2) * facing);
  const reach = (dx: number, length: number) => Math.sqrt(Math.max(0, length ** 2 - dx ** 2));
  const maxReach = UPPER + LOWER - 0.05;
  const minReach = LOWER - UPPER + 0.05;
  const rest = gait.position.y - HIP_HEIGHT + (frame % 3 === 1 ? -activity : 0);
  const stance = ankles.flatMap((ankle, i) => feet[i].planted ? [{ ankle, dx: ankle.x - hips[i] }] : []);
  const lowest = Math.min(...stance.map(({ ankle, dx }) => ankle.y - reach(dx, minReach)));
  const highest = Math.max(...stance.map(({ ankle, dx }) => ankle.y - reach(dx, maxReach)));
  const root = { x, y: Math.min(lowest, Math.max(highest, rest)) };
  const legs = feet.map((foot, i) => {
    const hip = { x: hips[i], y: root.y };
    const ankle = ankles[i];
    if (!foot.planted) {
      const dx = Math.max(-maxReach, Math.min(maxReach, ankle.x - hip.x));
      ankle.x = hip.x + dx;
      ankle.y = Math.min(hip.y + reach(dx, maxReach), Math.max(hip.y + reach(dx, minReach), ankle.y));
    }
    return { hip, knee: solveKnee(hip, ankle, facing), ankle, ...foot };
  });
  return { root, legs, frame, sway };
}
