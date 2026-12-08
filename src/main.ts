import { SKINS } from './assets';
import { AincradGame } from './game';

const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
const minimap = document.getElementById('minimap-canvas') as HTMLCanvasElement;

const hudLevel = document.getElementById('hud-level')!;
const hudZone = document.getElementById('hud-zone')!;
const hudHearts = document.getElementById('hud-hearts')!;
const hudHpBar = document.getElementById('hud-hp-bar')!;
const hudHpText = document.getElementById('hud-hp-text')!;
const hudExpBar = document.getElementById('hud-exp-bar')!;
const hudExpText = document.getElementById('hud-exp-text')!;
const hudCol = document.getElementById('hud-col')!;
const hudAtk = document.getElementById('hud-atk')!;
const hudPotions = document.getElementById('hud-potions')!;
const questList = document.getElementById('quest-list')!;
const interactPrompt = document.getElementById('interact-prompt')!;
const interactText = document.getElementById('interact-text')!;
const fishingUi = document.getElementById('fishing-ui')!;
const fishingZone = document.getElementById('fishing-zone')!;
const fishingCursor = document.getElementById('fishing-cursor')!;
const dialogueBox = document.getElementById('dialogue-box')!;
const dialogueSpeaker = document.getElementById('dialogue-speaker')!;
const dialogueText = document.getElementById('dialogue-text')!;
const toastContainer = document.getElementById('toast-container')!;
const craftModal = document.getElementById('craft-modal')!;
const invSummary = document.getElementById('inv-summary')!;
const recipeList = document.getElementById('recipe-list')!;
const customizeModal = document.getElementById('customize-modal')!;
const skinGrid = document.getElementById('skin-grid')!;
const btnPet = document.getElementById('btn-toggle-pet')!;
const btnMusic = document.getElementById('btn-music')!;

function showToast(msg: string) {
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = msg;
  toastContainer.appendChild(el);
  setTimeout(() => el.remove(), 3200);
}

let game!: AincradGame;

function renderHearts() {
  const maxHearts = 5;
  const ratio = game.player.hp / game.player.maxHp;
  const filled = Math.ceil(ratio * maxHearts);
  hudHearts.innerHTML = '';
  for (let i = 0; i < maxHearts; i++) {
    const c = document.createElement('canvas');
    c.width = 16;
    c.height = 16;
    c.className = 'heart-icon';
    const ctx = c.getContext('2d')!;
    ctx.imageSmoothingEnabled = false;
    // heart.png has 5 frames: col 0 = empty, col 4 = full
    const col = i < filled ? 4 : 0;
    if (game.assets?.heart) {
      ctx.drawImage(game.assets.heart, col * 16, 0, 16, 16, 0, 0, 16, 16);
    }
    hudHearts.appendChild(c);
  }
}

function updateHud() {
  hudLevel.textContent = `LV ${game.player.level}`;
  hudZone.textContent = game.getZone();
  const hpPct = Math.max(0, Math.min(100, (game.player.hp / game.player.maxHp) * 100));
  hudHpBar.style.width = `${hpPct}%`;
  hudHpBar.classList.toggle('low', hpPct < 35);
  hudHpText.textContent = `${Math.ceil(game.player.hp)}/${game.player.maxHp}`;

  const expPct = Math.max(0, Math.min(100, (game.player.exp / game.player.expNext) * 100));
  hudExpBar.style.width = `${expPct}%`;
  hudExpText.textContent = `${game.player.exp}/${game.player.expNext}`;

  hudCol.textContent = String(game.player.col);
  hudAtk.textContent = String(game.getTotalAtk());
  hudPotions.textContent = String(game.inventory.potions);
  btnPet.textContent = game.pet.enabled ? 'PET: ON' : 'PET: OFF';

  renderHearts();

  document.querySelectorAll<HTMLButtonElement>('#hotbar .slot').forEach((btn) => {
    btn.classList.toggle('active', Number(btn.dataset.weapon) === game.player.weaponIndex);
  });

  const q = game.quests;
  const items = [
    { label: 'Nói chuyện với Klein', cur: q.talkedToKlein ? 1 : 0, max: 1 },
    { label: 'Săn Frenzy Boar', cur: Math.min(q.boarsSlain, 3), max: 3 },
    { label: 'Thu hoạch Nông trại', cur: Math.min(q.cropsHarvested, 2), max: 2 },
    { label: 'Câu cá Hồ Gương', cur: Math.min(q.fishCaught, 1), max: 1 },
    { label: 'Chế tạo / Rèn đồ [K]', cur: Math.min(q.itemsCrafted, 1), max: 1 },
  ];
  questList.innerHTML = items
    .map(
      (it) =>
        `<li class="${it.cur >= it.max ? 'done' : ''}"><span>${it.cur >= it.max ? '✓' : '•'} ${it.label}</span><b>${it.cur}/${it.max}</b></li>`,
    )
    .join('');

  if (!craftModal.classList.contains('hidden')) renderCraftModal();
}

function renderCraftModal() {
  const inv = game.inventory;
  invSummary.innerHTML = `
    <span>🥩 Boar Meat: <b>${inv.boarMeat}</b></span>
    <span>🌿 Herbs: <b>${inv.herbs}</b></span>
    <span>🌾 Wheat: <b>${inv.wheat}</b></span>
    <span>🐟 Fish: <b>${inv.fish}</b></span>
    <span>🪙 Col: <b>${game.player.col}</b></span>
  `;

  const recipes: Array<{
    id: 'potion' | 'stew' | 'upgrade';
    title: string;
    desc: string;
    can: boolean;
  }> = [
    {
      id: 'potion',
      title: '🧪 Health Potion (x2)',
      desc: 'Cần: 1 Aincrad Herb + 1 Fish',
      can: inv.herbs >= 1 && inv.fish >= 1,
    },
    {
      id: 'stew',
      title: '🍲 Floor 01 Boar Stew (+60 HP & +1 Potion)',
      desc: 'Cần: 1 Boar Meat + 1 Golden Wheat',
      can: inv.boarMeat >= 1 && inv.wheat >= 1,
    },
    {
      id: 'upgrade',
      title: `⚔️ Cường hóa Vũ Khí (+${inv.weaponUpgrade + 1} → +5 ATK)`,
      desc: 'Cần: 2 Boar Meat + 80 Col',
      can: inv.boarMeat >= 2 && game.player.col >= 80,
    },
  ];

  recipeList.innerHTML = '';
  for (const r of recipes) {
    const row = document.createElement('div');
    row.className = 'recipe-item';
    row.innerHTML = `
      <div class="recipe-info">
        <h3>${r.title}</h3>
        <p>${r.desc}</p>
      </div>
    `;
    const btn = document.createElement('button');
    btn.className = 'craft-btn';
    btn.textContent = 'Chế tạo';
    btn.disabled = !r.can;
    btn.onclick = () => {
      game.craftRecipe(r.id);
      renderCraftModal();
    };
    row.appendChild(btn);
    recipeList.appendChild(row);
  }
}

function renderCustomizeModal() {
  skinGrid.innerHTML = '';
  for (const s of SKINS) {
    const btn = document.createElement('button');
    btn.className = `skin-card ${game.player.skin === s.key ? 'active' : ''}`;
    const preview = document.createElement('canvas');
    preview.width = 16;
    preview.height = 16;
    preview.className = 'skin-preview';
    const pctx = preview.getContext('2d')!;
    pctx.imageSmoothingEnabled = false;
    pctx.drawImage(game.assets[s.key], 0, 0, 16, 16, 0, 0, 16, 16);

    const textWrap = document.createElement('div');
    textWrap.innerHTML = `<div style="font-weight:700;font-size:13px">${s.label}</div><div style="font-size:11px;color:#94a3b8;margin-top:2px">${s.desc}</div>`;

    btn.appendChild(preview);
    btn.appendChild(textWrap);
    btn.onclick = () => {
      game.setSkin(s.key);
      renderCustomizeModal();
    };
    skinGrid.appendChild(btn);
  }
}

function openCraft() {
  customizeModal.classList.add('hidden');
  craftModal.classList.remove('hidden');
  game.modalOpen = true;
  renderCraftModal();
}

function openCustomize() {
  craftModal.classList.add('hidden');
  customizeModal.classList.remove('hidden');
  game.modalOpen = true;
  renderCustomizeModal();
}

function closeModals() {
  craftModal.classList.add('hidden');
  customizeModal.classList.add('hidden');
  game.modalOpen = false;
}

game = new AincradGame(canvas, minimap, {
  onHudUpdate: updateHud,
  onToast: showToast,
  onDialogue: (speaker, text) => {
    if (!speaker) {
      dialogueBox.classList.add('hidden');
    } else {
      dialogueSpeaker.textContent = speaker;
      dialogueText.textContent = text;
      dialogueBox.classList.remove('hidden');
    }
  },
  onInteractPrompt: (text) => {
    if (!text) {
      interactPrompt.classList.add('hidden');
    } else {
      interactText.textContent = text;
      interactPrompt.classList.remove('hidden');
    }
  },
  onFishingUi: (active, cursor, zoneStart, zoneWidth) => {
    fishingUi.classList.toggle('hidden', !active);
    if (active) {
      fishingZone.style.left = `${zoneStart * 100}%`;
      fishingZone.style.width = `${zoneWidth * 100}%`;
      fishingCursor.style.left = `${cursor * 100}%`;
    }
  },
  onOpenCraft: openCraft,
  onOpenCustomize: openCustomize,
});

// Wire HUD buttons
document.querySelectorAll<HTMLButtonElement>('#hotbar .slot').forEach((btn) => {
  btn.addEventListener('click', () => game.selectWeapon(Number(btn.dataset.weapon)));
});
document.getElementById('btn-potion')!.addEventListener('click', () => game.usePotion());
document.getElementById('btn-craft')!.addEventListener('click', openCraft);
document.getElementById('btn-customize')!.addEventListener('click', openCustomize);
document.getElementById('close-craft')!.addEventListener('click', closeModals);
document.getElementById('close-customize')!.addEventListener('click', closeModals);
btnPet.addEventListener('click', () => game.togglePet());
btnMusic.addEventListener('click', () => {
  const playing = game.toggleMusic();
  btnMusic.textContent = playing ? 'BGM: ON [M]' : 'BGM: OFF [M]';
});

game.start();
