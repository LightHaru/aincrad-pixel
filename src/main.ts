import './style.css';
import { createArena, DUMMY, HEIGHT, heroOrigin, slashFrame, SLASH_TIME, swordOrigin, swing, updateArena, WIDTH } from './arena.ts';
import { atlas, drawCel, drawHero, image } from './hero.ts';
import { drawArc, drawArena, drawDummy, shadow } from './scenery.ts';
import { mirror, walkSequence, type Facing } from './walk.ts';

const canvas = document.querySelector<HTMLCanvasElement>('#arena')!;
const ctx = canvas.getContext('2d', { alpha: false })!;
ctx.imageSmoothingEnabled = false;
const stage = canvas.parentElement!;
const hits = document.querySelector<HTMLOutputElement>('#hits')!;
const pivotState = document.querySelector<HTMLParagraphElement>('#pivot-state')!;
const debug = new URLSearchParams(location.search).has('debug');
const arena = createArena();
const pressed = new Set<string>();
const pointers = new Map<number, string>();
const actions = new Map([
  ['KeyW', 'up'], ['ArrowUp', 'up'], ['KeyS', 'down'], ['ArrowDown', 'down'],
  ['KeyA', 'left'], ['ArrowLeft', 'left'], ['KeyD', 'right'], ['ArrowRight', 'right'],
]);

window.addEventListener('keydown', event => {
  if (event.altKey || event.ctrlKey || event.metaKey || event.target instanceof HTMLButtonElement) return;
  if (event.code === 'Space') {
    if (event.target instanceof HTMLAnchorElement) return;
    event.preventDefault();
    if (!event.repeat) swing(arena);
  }
  if (actions.has(event.code)) {
    event.preventDefault();
    pressed.add(event.code);
  }
});
window.addEventListener('keyup', event => pressed.delete(event.code));

for (const button of document.querySelectorAll<HTMLButtonElement>('[data-input]')) {
  const action = button.dataset.input!;
  button.addEventListener('pointerdown', event => {
    if (event.button !== 0) return;
    event.preventDefault();
    button.setPointerCapture(event.pointerId);
    button.setAttribute('data-pressed', '');
    pointers.set(event.pointerId, action);
    if (action === 'slash') swing(arena);
  });
  button.addEventListener('lostpointercapture', event => {
    pointers.delete(event.pointerId);
    if (![...pointers.values()].includes(action)) button.removeAttribute('data-pressed');
  });
  button.addEventListener('click', event => {
    if (event.detail === 0 && action === 'slash') swing(arena);
  });
}

window.addEventListener('blur', () => {
  pressed.clear();
  pointers.clear();
  for (const button of document.querySelectorAll('[data-pressed]')) button.removeAttribute('data-pressed');
});

let available = 0, scale = 1;
new ResizeObserver(() => {
  available = stage.clientWidth;
  scale = Math.max(1, Math.floor(available / WIDTH));
  canvas.style.width = `${WIDTH * scale}px`;
  canvas.style.height = `${HEIGHT * scale}px`;
}).observe(stage);

function frameStudy() {
  const strip = document.querySelector<HTMLCanvasElement>('#cycle')!;
  const view = strip.getContext('2d')!;
  view.imageSmoothingEnabled = false;
  view.font = '7px monospace';
  view.fillStyle = '#1c2130';
  view.fillRect(0, 0, strip.width, strip.height);
  const directions: Facing[] = ['right', 'left', 'down', 'up', 'right'];
  for (const [row, direction] of directions.entries()) {
    const frames = row === 4 ? atlas.slash : walkSequence(direction).frames;
    for (const [i, cel] of frames.entries()) {
      const x = i * atlas.cell, y = row * atlas.cell;
      const root = { x: x + cel.pivots.root.x, y: y + cel.pivots.root.y };
      view.fillStyle = i % 2 ? '#232838' : '#1c2130';
      view.fillRect(x, y, atlas.cell, atlas.cell);
      view.fillStyle = '#454b57';
      view.fillRect(x + 3, root.y + 1, atlas.cell - 6, 1);
      const plant = 'planted' in cel && cel.planted !== 'leftFoot' ? 'rightFoot' : 'leftFoot';
      drawCel(view, cel, root, direction, true, plant);
      view.fillStyle = '#edb884';
      view.fillText(`${row === 4 ? 'SLASH' : direction.toUpperCase()} 0${i + 1}`, x + 4, y + 78);
    }
  }
}

if (debug) {
  pivotState.hidden = false;
  document.querySelector<HTMLElement>('#study')!.hidden = false;
  const link = document.querySelector<HTMLAnchorElement>('#view-mode')!;
  link.href = location.pathname;
  link.textContent = 'Play view ↗';
  void image.decode().then(frameStudy);
}

let last = performance.now(), announced = 0;
function frame(now: number) {
  const dt = Math.min((now - last) / 1000, 0.04);
  last = now;
  const held = (action: string) => [...pressed].some(key => actions.get(key) === action) || [...pointers.values()].includes(action);
  updateArena(arena, dt, {
    x: Number(held('right')) - Number(held('left')),
    y: Number(held('down')) - Number(held('up')),
  });
  const { walk, walking, horizontal, slashTime, flash } = arena;
  if (arena.hits !== announced) {
    announced = arena.hits;
    hits.value = `${String(announced).padStart(2, '0')} ${announced === 1 ? 'HIT' : 'HITS'}`;
  }
  const viewX = available < WIDTH * scale
    ? -Math.min(WIDTH * scale - available, Math.max(0, Math.round(walk.position.x * scale - available / 2)))
    : Math.floor((available - WIDTH * scale) / 2);
  canvas.style.transform = `translateX(${viewX}px)`;
  const origin = heroOrigin(arena);
  const slash = slashTime < SLASH_TIME ? slashTime / SLASH_TIME : -1;
  const attack = slash < 0 ? -1 : slashFrame(slashTime);
  drawArena(ctx);
  if (origin.y > DUMMY.y) drawDummy(ctx, flash);
  shadow(ctx, origin);
  drawHero(ctx, origin, attack < 0 ? walk.facing : horizontal, walking ? walk.frame : -1, attack, debug);
  if (attack >= 0) drawArc(ctx, swordOrigin(arena, attack), mirror(horizontal), slash);
  if (origin.y <= DUMMY.y) drawDummy(ctx, flash);
  if (debug) {
    const mode = attack >= 0 ? `Slash ${horizontal} ${attack + 1}/${atlas.slash.length}`
      : walking ? `Walk ${walk.facing} ${walk.frame + 1}/${walkSequence(walk.facing).frames.length}` : `Idle ${walk.facing}`;
    const plant = attack >= 0 ? arena.slashPlant : walk.plant;
    pivotState.textContent = walking || attack >= 0 ? `${mode}  ·  Plant ${plant.x},${plant.y}` : mode;
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
