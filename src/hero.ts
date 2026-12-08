import atlas from './sprites.json';
import type { Point, Pose } from './gait.ts';

export const image = new Image();
image.src = `${import.meta.env.BASE_URL}sprites/hero.png`;
type Name = keyof typeof atlas.parts;

function part(ctx: CanvasRenderingContext2D, name: Name, at: Point, facing: number, rotation = 0) {
  const { x, y, pivot } = atlas.parts[name];
  ctx.save();
  ctx.translate(Math.round(at.x), Math.round(at.y));
  ctx.scale(facing, 1);
  ctx.rotate(rotation);
  ctx.drawImage(image, x, y, atlas.cell, atlas.cell, -pivot[0], -pivot[1], atlas.cell, atlas.cell);
  ctx.restore();
}

function segment(ctx: CanvasRenderingContext2D, name: Name, from: Point, to: Point, facing: number) {
  const { pivot, end } = atlas.parts[name];
  const rest = Math.atan2(end[1] - pivot[1], end[0] - pivot[0]);
  part(ctx, name, from, facing, Math.atan2(to.y - from.y, (to.x - from.x) * facing) - rest);
}

function limb(ctx: CanvasRenderingContext2D, leg: Pose['legs'][number], side: 'near' | 'far', facing: number) {
  segment(ctx, `${side}Shin`, leg.knee, leg.ankle, facing);
  segment(ctx, `${side}Thigh`, leg.hip, leg.knee, facing);
  part(ctx, `${side}Foot`, leg.ankle, facing);
}

const slashAngles = [-0.85, -1.65, -2.3, -1.05, 0.38, 0.82, 0.3];

export function drawHero(ctx: CanvasRenderingContext2D, pose: Pose, facing: number, slash = -1) {
  if (!image.complete || !image.naturalWidth) return;
  const { root, legs, sway } = pose;
  limb(ctx, legs[1], 'far', facing);
  ctx.save();
  ctx.globalAlpha = 0.75;
  part(ctx, 'backArm', { x: root.x + 3 * facing, y: root.y - 13 }, facing, sway * -0.13);
  ctx.restore();
  limb(ctx, legs[0], 'near', facing);
  part(ctx, 'torso', root, facing);
  part(ctx, 'head', { x: root.x + facing, y: root.y - 22 }, facing);
  const shoulder = { x: root.x - 3 * facing, y: root.y - 18 };
  const armAngle = slash < 0 ? sway * 0.22 - 0.1 : slashAngles[Math.min(6, Math.floor(slash * 7))];
  const { end, pivot } = atlas.parts.nearArm;
  const dx = end[0] - pivot[0], dy = end[1] - pivot[1];
  const grip = {
    x: shoulder.x + facing * (Math.cos(armAngle) * dx - Math.sin(armAngle) * dy),
    y: shoulder.y + Math.sin(armAngle) * dx + Math.cos(armAngle) * dy,
  };
  part(ctx, 'sword', grip, facing, slash < 0 ? armAngle - 0.22 : armAngle - 0.55);
  part(ctx, 'nearArm', shoulder, facing, armAngle);
}

export function drawRig(ctx: CanvasRenderingContext2D, pose: Pose) {
  for (const { hip, knee, ankle, planted, contact } of pose.legs) {
    ctx.strokeStyle = ctx.fillStyle = planted ? '#73ebca' : '#f6bd74';
    ctx.beginPath();
    ctx.moveTo(hip.x, hip.y);
    ctx.lineTo(knee.x, knee.y);
    ctx.lineTo(ankle.x, ankle.y);
    ctx.lineTo(contact.x, contact.y);
    ctx.stroke();
    for (const point of [hip, knee, ankle]) ctx.fillRect(Math.round(point.x) - 1, Math.round(point.y) - 1, 3, 3);
    ctx.fillRect(Math.round(contact.x) - 2, Math.round(contact.y), 5, 1);
  }
}
