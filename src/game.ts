import { SKINS, WEAPONS, loadGameAssets } from './assets';
import type {
  Direction,
  FloatingText,
  GameAssets,
  Inventory,
  Monster,
  NpcEntity,
  Particle,
  QuestProgress,
  SkinKey,
} from './types';
import { MAP_H, MAP_W, TILE, createFloor01World, getZoneName } from './world';
import type { Floor01World } from './world';

const ZOOM = 3;

export interface HudCallbacks {
  onHudUpdate: () => void;
  onToast: (msg: string) => void;
  onDialogue: (speaker: string | null, text: string) => void;
  onInteractPrompt: (text: string | null) => void;
  onFishingUi: (active: boolean, cursor: number, zoneStart: number, zoneWidth: number) => void;
  onOpenCraft: () => void;
  onOpenCustomize: () => void;
}

class RetroAudio {
  private ctx: AudioContext | null = null;
  private bgm: HTMLAudioElement | null = null;
  public bgmPlaying = false;

  private ensureCtx(): AudioContext | null {
    if (!this.ctx && typeof window !== 'undefined') {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public playTone(freq: number, dur: number, type: OscillatorType = 'triangle', vol = 0.08, endFreq?: number) {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    if (endFreq) osc.frequency.exponentialRampToValueAtTime(endFreq, ctx.currentTime + dur);
    gain.gain.setValueAtTime(vol, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + dur);
  }

  public toggleBgm(): boolean {
    if (!this.bgm) {
      this.bgm = new Audio('./assets/ninja/audio/theme_plain.ogg');
      this.bgm.loop = true;
      this.bgm.volume = 0.28;
    }
    if (this.bgmPlaying) {
      this.bgm.pause();
      this.bgmPlaying = false;
    } else {
      this.bgm.play().catch(() => {});
      this.bgmPlaying = true;
    }
    return this.bgmPlaying;
  }
}

export class AincradGame {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private minimap: HTMLCanvasElement;
  private miniCtx: CanvasRenderingContext2D;
  private cb: HudCallbacks;

  public assets!: GameAssets;
  public world: Floor01World;
  public audio = new RetroAudio();

  // Player state
  public player = {
    name: 'Kirito',
    skin: 'black_swordsman' as SkinKey,
    x: 12 * TILE,
    y: 12.5 * TILE,
    dir: 0 as Direction,
    hp: 100,
    maxHp: 100,
    level: 1,
    exp: 0,
    expNext: 50,
    col: 120,
    weaponIndex: 0,
    animTime: 0,
    moving: false,
    attackTimer: 0,
    attackCooldown: 0,
    dashTimer: 0,
    dashCooldown: 0,
    invulnTimer: 0,
    hitFlash: 0,
  };

  public pet = {
    enabled: true,
    x: 11 * TILE,
    y: 12.5 * TILE,
    dirX: 1,
    animTime: 0,
  };

  public inventory: Inventory = {
    potions: 2,
    boarMeat: 1,
    herbs: 2,
    wheat: 1,
    fish: 0,
    weaponUpgrade: 0,
  };

  public quests: QuestProgress = {
    boarsSlain: 0,
    cropsHarvested: 0,
    fishCaught: 0,
    itemsCrafted: 0,
    talkedToKlein: false,
  };

  // Systems
  private keys = new Set<string>();
  private camera = { x: 0, y: 0 };
  private time = 0;
  private hitstop = 0;
  private particles: Particle[] = [];
  private floats: FloatingText[] = [];

  // Dialogue & Fishing state
  private dialogueNpc: NpcEntity | null = null;
  private dialogueIdx = 0;
  private fishing = {
    active: false,
    cursor: 0.1,
    dir: 1,
    speed: 1.05,
    zoneStart: 0.36,
    zoneWidth: 0.24,
  };
  public modalOpen = false;
  private hudThrottle = 0;
  private lastTs = 0;

  constructor(canvas: HTMLCanvasElement, minimap: HTMLCanvasElement, cb: HudCallbacks) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d')!;
    this.minimap = minimap;
    this.miniCtx = minimap.getContext('2d')!;
    this.cb = cb;
    this.world = createFloor01World();
  }

  public async start() {
    this.assets = await loadGameAssets();
    this.resize();
    window.addEventListener('resize', () => this.resize());
    this.bindInputs();

    this.camera.x = this.player.x;
    this.camera.y = this.player.y;
    this.cb.onHudUpdate();
    this.cb.onToast('Chào mừng đến Aincrad Floor 01 — Town of Beginnings!');

    this.lastTs = performance.now();
    requestAnimationFrame((ts) => this.loop(ts));
  }

  private resize() {
    this.canvas.width = window.innerWidth;
    this.canvas.height = window.innerHeight;
  }

  private bindInputs() {
    window.addEventListener('keydown', (e) => {
      const k = e.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) {
        e.preventDefault();
      }
      if (this.modalOpen) {
        if (k === 'escape') {
          this.modalOpen = false;
        }
        return;
      }

      if (k === 'e') {
        this.handleInteract();
        return;
      }
      if (k === ' ' || k === 'j') {
        if (this.dialogueNpc) {
          this.advanceDialogue();
        } else if (this.fishing.active) {
          this.reelFish();
        } else {
          this.triggerAttack();
        }
        return;
      }
      if (k === 'shift') {
        this.triggerDash();
        return;
      }
      if (k === '1' || k === '2' || k === '3' || k === '4') {
        this.selectWeapon(Number(k) - 1);
        return;
      }
      if (k === 'h') {
        this.usePotion();
        return;
      }
      if (k === 'k') {
        this.cb.onOpenCraft();
        return;
      }
      if (k === 'c') {
        this.cb.onOpenCustomize();
        return;
      }
      if (k === 'm') {
        this.toggleMusic();
        return;
      }
      this.keys.add(k);
    });

    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.key.toLowerCase());
    });

    this.canvas.addEventListener('mousedown', (e) => {
      if (e.button !== 0 || this.modalOpen) return;
      if (this.dialogueNpc) {
        this.advanceDialogue();
        return;
      }
      if (this.fishing.active) {
        this.reelFish();
        return;
      }
      // Face towards click direction before swinging
      const rect = this.canvas.getBoundingClientRect();
      const worldX = (e.clientX - rect.left - this.canvas.width / 2) / ZOOM + this.camera.x;
      const worldY = (e.clientY - rect.top - this.canvas.height / 2) / ZOOM + this.camera.y;
      const dx = worldX - this.player.x;
      const dy = worldY - this.player.y;
      if (Math.abs(dx) > Math.abs(dy)) {
        this.player.dir = dx < 0 ? 2 : 3;
      } else {
        this.player.dir = dy < 0 ? 1 : 0;
      }
      this.triggerAttack();
    });
  }

  public getCurrentWeapon() {
    return WEAPONS[this.player.weaponIndex];
  }

  public getTotalAtk() {
    return this.getCurrentWeapon().damage + this.inventory.weaponUpgrade * 5 + (this.player.level - 1) * 3;
  }

  public selectWeapon(index: number) {
    if (index < 0 || index >= WEAPONS.length) return;
    this.player.weaponIndex = index;
    this.audio.playTone(520, 0.06, 'square', 0.04);
    this.cb.onHudUpdate();
  }

  public setSkin(skin: SkinKey) {
    this.player.skin = skin;
    const found = SKINS.find((s) => s.key === skin);
    this.cb.onToast(`Đã đổi ngoại hình: ${found?.label ?? skin}`);
    this.cb.onHudUpdate();
  }

  public togglePet(): boolean {
    this.pet.enabled = !this.pet.enabled;
    this.cb.onToast(this.pet.enabled ? '🐗 Mini Boar Pet đã xuất hiện!' : '🐗 Đã thu hồi Pet');
    this.cb.onHudUpdate();
    return this.pet.enabled;
  }

  public toggleMusic(): boolean {
    const playing = this.audio.toggleBgm();
    this.cb.onToast(playing ? '🎵 Đang phát nhạc nền CC0 Ninja Adventure' : '🔇 Đã tắt nhạc nền');
    return playing;
  }

  public usePotion() {
    if (this.inventory.potions <= 0) {
      this.cb.onToast('Hết Potion rồi! Nhấn [K] để chế tạo thêm.');
      return;
    }
    if (this.player.hp >= this.player.maxHp) {
      this.cb.onToast('HP đang đầy!');
      return;
    }
    this.inventory.potions--;
    const heal = 45;
    this.player.hp = Math.min(this.player.maxHp, this.player.hp + heal);
    this.audio.playTone(440, 0.14, 'sine', 0.08, 760);
    this.spawnFloat(this.player.x, this.player.y - 12, `+${heal} HP`, '#4ade80');
    this.spawnBurst(this.player.x, this.player.y, '#4ade80', 10);
    this.cb.onHudUpdate();
  }

  public craftRecipe(recipeId: 'potion' | 'stew' | 'upgrade'): boolean {
    if (recipeId === 'potion') {
      if (this.inventory.herbs < 1 || this.inventory.fish < 1) return false;
      this.inventory.herbs -= 1;
      this.inventory.fish -= 1;
      this.inventory.potions += 2;
      this.quests.itemsCrafted++;
      this.cb.onToast('🧪 Chế tạo thành công x2 Health Potion!');
    } else if (recipeId === 'stew') {
      if (this.inventory.boarMeat < 1 || this.inventory.wheat < 1) return false;
      this.inventory.boarMeat -= 1;
      this.inventory.wheat -= 1;
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + 60);
      this.inventory.potions += 1;
      this.quests.itemsCrafted++;
      this.cb.onToast('🍲 Nấu Boar Stew thành công (+60 HP & +1 Potion)!');
    } else if (recipeId === 'upgrade') {
      if (this.inventory.boarMeat < 2 || this.player.col < 80) return false;
      this.inventory.boarMeat -= 2;
      this.player.col -= 80;
      this.inventory.weaponUpgrade += 1;
      this.quests.itemsCrafted++;
      this.cb.onToast(`⚔️ Rèn vũ khí +${this.inventory.weaponUpgrade} (+5 ATK)!`);
    }
    this.audio.playTone(330, 0.12, 'triangle', 0.09, 660);
    this.cb.onHudUpdate();
    return true;
  }

  private triggerDash() {
    if (this.player.dashCooldown > 0 || this.fishing.active || this.dialogueNpc) return;
    this.player.dashTimer = 0.16;
    this.player.dashCooldown = 0.7;
    this.player.invulnTimer = Math.max(this.player.invulnTimer, 0.2);
    this.audio.playTone(280, 0.09, 'sine', 0.05, 140);
    this.spawnBurst(this.player.x, this.player.y + 4, '#bae6fd', 6);
  }

  private triggerAttack() {
    if (this.player.attackCooldown > 0) return;
    const weapon = this.getCurrentWeapon();
    this.player.attackTimer = 0.19;
    this.player.attackCooldown = weapon.cooldown;
    this.audio.playTone(360, 0.08, 'sawtooth', 0.05, 160);

    // Compute attack hitbox center
    const offsets: Record<Direction, [number, number]> = {
      0: [0, 14],
      1: [0, -14],
      2: [-15, 0],
      3: [15, 0],
    };
    const [ox, oy] = offsets[this.player.dir];
    const hx = this.player.x + ox;
    const hy = this.player.y + oy;
    const atk = this.getTotalAtk();

    // Hit monsters
    for (const m of this.world.monsters) {
      if (m.state === 'dead') continue;
      const dist = Math.hypot(m.x - hx, m.y - hy);
      if (dist <= weapon.range + (m.isBoss ? 10 : 5)) {
        const crit = Math.random() < 0.22;
        const dmg = crit ? Math.round(atk * 1.45) : atk;
        m.hp -= dmg;
        m.hitFlash = 0.16;
        const ang = Math.atan2(m.y - this.player.y, m.x - this.player.x);
        m.vx = Math.cos(ang) * weapon.knockback;
        m.vy = Math.sin(ang) * weapon.knockback;
        this.hitstop = 0.032;
        this.audio.playTone(190, 0.08, 'square', 0.08, 95);
        this.spawnFloat(m.x, m.y - 12, crit ? `${dmg}!` : `${dmg}`, crit ? '#fde047' : '#f8fafc');
        this.spawnBurst(m.x, m.y, weapon.color, 8);

        if (m.hp <= 0) {
          this.killMonster(m);
        }
      }
    }

    // Hit breakables (crates, pots, tall grass)
    for (const b of this.world.breakables) {
      if (!b.alive) continue;
      if (Math.hypot(b.x - hx, b.y - hy) <= weapon.range) {
        b.alive = false;
        b.respawnTimer = 25;
        this.audio.playTone(240, 0.07, 'triangle', 0.06, 110);
        this.spawnBurst(b.x, b.y, b.kind === 'grass' ? '#4ade80' : '#d97706', 8);
        if (b.kind === 'grass') {
          if (Math.random() < 0.5) {
            this.inventory.herbs++;
            this.spawnFloat(b.x, b.y - 8, '+1 Herb', '#4ade80');
          }
        } else {
          const bonusCol = 8 + Math.floor(Math.random() * 10);
          this.player.col += bonusCol;
          this.spawnFloat(b.x, b.y - 8, `+${bonusCol} Col`, '#fde047');
        }
        this.cb.onHudUpdate();
      }
    }
  }

  private killMonster(m: Monster) {
    m.state = 'dead';
    m.respawnTimer = m.isBoss ? 24 : 12;
    this.quests.boarsSlain++;
    this.player.col += m.colReward;
    this.inventory.boarMeat += m.isBoss ? 3 : 1;
    this.gainExp(m.expReward);
    this.spawnBurst(m.x, m.y, '#fb7185', 14);
    this.spawnFloat(m.x, m.y - 16, `+${m.expReward} EXP`, '#38bdf8');
    this.cb.onToast(
      m.isBoss
        ? `🏆 Hạ gục ${m.name}! +${m.colReward} Col, +3 Boar Meat`
        : `⚔️ Hạ ${m.name}! +${m.colReward} Col, +1 Boar Meat`,
    );
    this.cb.onHudUpdate();
  }

  private gainExp(amount: number) {
    this.player.exp += amount;
    while (this.player.exp >= this.player.expNext) {
      this.player.exp -= this.player.expNext;
      this.player.level++;
      this.player.expNext = Math.round(this.player.expNext * 1.45);
      this.player.maxHp += 15;
      this.player.hp = this.player.maxHp;
      this.audio.playTone(440, 0.1, 'triangle', 0.09, 880);
      this.spawnFloat(this.player.x, this.player.y - 18, `LEVEL UP! LV ${this.player.level}`, '#fde047');
      this.spawnBurst(this.player.x, this.player.y, '#fde047', 18);
      this.cb.onToast(`✨ Lên cấp ${this.player.level}! HP đầy và +3 ATK.`);
    }
  }

  private handleInteract() {
    if (this.dialogueNpc) {
      this.advanceDialogue();
      return;
    }
    if (this.fishing.active) {
      this.reelFish();
      return;
    }

    // 1. Check NPCs
    for (const npc of this.world.npcs) {
      if (Math.hypot(npc.x - this.player.x, npc.y - this.player.y) < 28) {
        this.dialogueNpc = npc;
        this.dialogueIdx = 0;
        if (npc.id === 'npc_klein') this.quests.talkedToKlein = true;
        this.audio.playTone(540, 0.06, 'sine', 0.05);
        this.cb.onDialogue(`${npc.name} (${npc.role})`, npc.lines[0]);
        this.cb.onHudUpdate();
        return;
      }
    }

    // 2. Check Farm Plots
    for (const plot of this.world.farmPlots) {
      const px = (plot.tx + 0.5) * TILE;
      const py = (plot.ty + 0.5) * TILE;
      if (Math.hypot(px - this.player.x, py - this.player.y) < 24) {
        if (plot.stage === 'empty') {
          plot.stage = 'planted';
          plot.growth = 0.1;
          this.audio.playTone(340, 0.07, 'triangle', 0.06);
          this.spawnFloat(px, py - 8, 'Đã gieo hạt', '#a3e635');
        } else if (plot.stage === 'planted') {
          plot.stage = 'watered';
          this.audio.playTone(480, 0.09, 'sine', 0.06, 620);
          this.spawnBurst(px, py, '#38bdf8', 7);
          this.spawnFloat(px, py - 8, 'Đã tưới nước!', '#38bdf8');
        } else if (plot.stage === 'ready') {
          plot.stage = 'empty';
          plot.growth = 0;
          this.quests.cropsHarvested++;
          if (plot.cropName === 'Aincrad Herb') {
            this.inventory.herbs += 2;
            this.spawnFloat(px, py - 8, '+2 Aincrad Herb', '#4ade80');
          } else {
            this.inventory.wheat += 2;
            this.spawnFloat(px, py - 8, '+2 Golden Wheat', '#fde047');
          }
          this.player.col += 12;
          this.audio.playTone(520, 0.1, 'triangle', 0.08, 780);
          this.spawnBurst(px, py, '#fde047', 10);
          this.cb.onHudUpdate();
        } else {
          this.spawnFloat(px, py - 8, `Đang lớn ${Math.round(plot.growth * 100)}%`, '#bae6fd');
        }
        return;
      }
    }

    // 3. Check Fishing Spot on Mirror Lake Pier
    const fs = this.world.fishingSpot;
    if (Math.hypot(fs.x - this.player.x, fs.y - this.player.y) < fs.radius + 14) {
      this.player.dir = 0;
      this.fishing.active = true;
      this.fishing.cursor = 0.08;
      this.fishing.dir = 1;
      this.fishing.zoneStart = 0.28 + Math.random() * 0.34;
      this.fishing.zoneWidth = 0.24;
      this.audio.playTone(300, 0.12, 'sine', 0.06, 180);
      this.spawnBurst(this.player.x, this.player.y + 22, '#7dd3fc', 10);
      this.cb.onFishingUi(true, this.fishing.cursor, this.fishing.zoneStart, this.fishing.zoneWidth);
      return;
    }
  }

  private advanceDialogue() {
    if (!this.dialogueNpc) return;
    this.dialogueIdx++;
    if (this.dialogueIdx >= this.dialogueNpc.lines.length) {
      const opensCraft = this.dialogueNpc.opensCraft;
      this.dialogueNpc = null;
      this.cb.onDialogue(null, '');
      if (opensCraft) this.cb.onOpenCraft();
    } else {
      this.audio.playTone(540, 0.05, 'sine', 0.04);
      this.cb.onDialogue(
        `${this.dialogueNpc.name} (${this.dialogueNpc.role})`,
        this.dialogueNpc.lines[this.dialogueIdx],
      );
    }
  }

  private reelFish() {
    this.fishing.active = false;
    this.cb.onFishingUi(false, 0, 0, 0);
    const hit =
      this.fishing.cursor >= this.fishing.zoneStart &&
      this.fishing.cursor <= this.fishing.zoneStart + this.fishing.zoneWidth;
    if (hit) {
      this.inventory.fish += 1;
      this.quests.fishCaught++;
      const rare = Math.random() < 0.25;
      const bonusCol = rare ? 45 : 18;
      this.player.col += bonusCol;
      this.gainExp(14);
      this.audio.playTone(520, 0.14, 'triangle', 0.09, 880);
      this.spawnBurst(this.player.x, this.player.y + 20, '#fde047', 12);
      this.spawnFloat(
        this.player.x,
        this.player.y - 12,
        rare ? `🐟 Golden Trout! +${bonusCol} Col` : `🐟 River Carp! +${bonusCol} Col`,
        '#38bdf8',
      );
      this.cb.onToast(rare ? '🎣 Tuyệt đỉnh! Câu được Golden Trout!' : '🎣 Câu được River Carp (+1 Fish)!');
      this.cb.onHudUpdate();
    } else {
      this.audio.playTone(180, 0.14, 'sawtooth', 0.05, 110);
      this.spawnFloat(this.player.x, this.player.y - 12, 'Cá tuột mất rồi!', '#f87171');
    }
  }

  private isSolid(x: number, y: number): boolean {
    const half = 5;
    const corners = [
      [x - half, y - 2],
      [x + half, y - 2],
      [x - half, y + 6],
      [x + half, y + 6],
    ];
    for (const [cx, cy] of corners) {
      const tx = Math.floor(cx / TILE);
      const ty = Math.floor(cy / TILE);
      if (tx < 1 || ty < 1 || tx >= MAP_W - 1 || ty >= MAP_H - 1) return true;
      if (this.world.tiles[ty][tx] === 'water') return true;
    }

    for (const p of this.world.props) {
      if (!p.collide) continue;
      const rx = p.x + p.collide.ox;
      const ry = p.y + p.collide.oy;
      if (
        x + half > rx &&
        x - half < rx + p.collide.w &&
        y + 6 > ry &&
        y - 2 < ry + p.collide.h
      ) {
        return true;
      }
    }
    return false;
  }

  private loop(ts: number) {
    const rawDt = Math.min(0.05, (ts - this.lastTs) / 1000);
    this.lastTs = ts;

    if (this.hitstop > 0) {
      this.hitstop -= rawDt;
    } else {
      this.update(rawDt);
    }
    this.render();
    requestAnimationFrame((t) => this.loop(t));
  }

  private update(dt: number) {
    this.time += dt;

    // Cooldowns
    if (this.player.attackTimer > 0) this.player.attackTimer -= dt;
    if (this.player.attackCooldown > 0) this.player.attackCooldown -= dt;
    if (this.player.dashTimer > 0) this.player.dashTimer -= dt;
    if (this.player.dashCooldown > 0) this.player.dashCooldown -= dt;
    if (this.player.invulnTimer > 0) this.player.invulnTimer -= dt;
    if (this.player.hitFlash > 0) this.player.hitFlash -= dt;

    // Fishing bar update
    if (this.fishing.active) {
      this.fishing.cursor += this.fishing.dir * this.fishing.speed * dt;
      if (this.fishing.cursor >= 0.96) {
        this.fishing.cursor = 0.96;
        this.fishing.dir = -1;
      } else if (this.fishing.cursor <= 0.04) {
        this.fishing.cursor = 0.04;
        this.fishing.dir = 1;
      }
      this.cb.onFishingUi(true, this.fishing.cursor, this.fishing.zoneStart, this.fishing.zoneWidth);
    }

    // Player movement
    if (!this.modalOpen && !this.dialogueNpc && !this.fishing.active) {
      let mx = 0;
      let my = 0;
      if (this.keys.has('w') || this.keys.has('arrowup')) my -= 1;
      if (this.keys.has('s') || this.keys.has('arrowdown')) my += 1;
      if (this.keys.has('a') || this.keys.has('arrowleft')) mx -= 1;
      if (this.keys.has('d') || this.keys.has('arrowright')) mx += 1;

      if (mx !== 0 || my !== 0) {
        const len = Math.hypot(mx, my);
        mx /= len;
        my /= len;
        if (Math.abs(mx) > Math.abs(my)) {
          this.player.dir = mx < 0 ? 2 : 3;
        } else {
          this.player.dir = my < 0 ? 1 : 0;
        }
        const speed = this.player.dashTimer > 0 ? 165 : 78;
        const nx = this.player.x + mx * speed * dt;
        const ny = this.player.y + my * speed * dt;
        if (!this.isSolid(nx, this.player.y)) this.player.x = nx;
        if (!this.isSolid(this.player.x, ny)) this.player.y = ny;
        this.player.moving = true;
        this.player.animTime += dt * (this.player.dashTimer > 0 ? 12 : 7.5);
      } else {
        this.player.moving = false;
      }
    } else {
      this.player.moving = false;
    }

    // Pet follow smoothly
    if (this.pet.enabled) {
      const targetX = this.player.x - (this.player.dir === 3 ? 16 : this.player.dir === 2 ? -16 : 12);
      const targetY = this.player.y + 5;
      const dx = targetX - this.pet.x;
      const dy = targetY - this.pet.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 6) {
        this.pet.x += (dx / dist) * Math.min(dist, 72 * dt);
        this.pet.y += (dy / dist) * Math.min(dist, 72 * dt);
        this.pet.dirX = dx < 0 ? -1 : 1;
        this.pet.animTime += dt * 7;
      }
    }

    // Farm crop growth (fast demo pace: ~10s from watered to ready)
    for (const plot of this.world.farmPlots) {
      if (plot.stage === 'watered') {
        plot.growth += dt * 0.1;
        if (plot.growth >= 1) {
          plot.growth = 1;
          plot.stage = 'ready';
        }
      }
    }

    // Breakables respawn
    for (const b of this.world.breakables) {
      if (!b.alive) {
        b.respawnTimer -= dt;
        if (b.respawnTimer <= 0) b.alive = true;
      }
    }

    // Monsters AI
    for (const m of this.world.monsters) {
      if (m.hitFlash > 0) m.hitFlash -= dt;
      if (m.state === 'dead') {
        m.respawnTimer -= dt;
        if (m.respawnTimer <= 0) {
          m.hp = m.maxHp;
          m.x = m.homeX;
          m.y = m.homeY;
          m.state = 'patrol';
        }
        continue;
      }

      // Apply knockback decay
      if (Math.hypot(m.vx, m.vy) > 4) {
        const nx = m.x + m.vx * dt;
        const ny = m.y + m.vy * dt;
        if (!this.isSolid(nx, m.y)) m.x = nx;
        if (!this.isSolid(m.x, ny)) m.y = ny;
        m.vx *= Math.pow(0.05, dt);
        m.vy *= Math.pow(0.05, dt);
      }

      const distToPlayer = Math.hypot(this.player.x - m.x, this.player.y - m.y);
      const aggroRange = m.isBoss ? 92 : 68;
      if (distToPlayer < aggroRange) {
        const ang = Math.atan2(this.player.y - m.y, this.player.x - m.x);
        const spd = m.isBoss ? 42 : 36;
        const nx = m.x + Math.cos(ang) * spd * dt;
        const ny = m.y + Math.sin(ang) * spd * dt;
        if (!this.isSolid(nx, m.y)) m.x = nx;
        if (!this.isSolid(m.x, ny)) m.y = ny;
        m.dirX = Math.cos(ang) >= 0 ? 1 : -1;
        m.animTime += dt * 7;

        // Contact damage
        if (distToPlayer < (m.isBoss ? 16 : 12) && this.player.invulnTimer <= 0) {
          this.player.hp = Math.max(0, this.player.hp - m.atk);
          this.player.invulnTimer = 0.85;
          this.player.hitFlash = 0.2;
          this.audio.playTone(130, 0.14, 'sawtooth', 0.08, 70);
          this.spawnFloat(this.player.x, this.player.y - 12, `-${m.atk}`, '#f87171');
          this.cb.onHudUpdate();
          if (this.player.hp <= 0) {
            // Respawn safely at Town of Beginnings plaza
            this.player.hp = this.player.maxHp;
            this.player.x = 12 * TILE;
            this.player.y = 12.5 * TILE;
            this.cb.onToast('💫 Đã hồi sinh tại Quảng trường Town of Beginnings!');
            this.cb.onHudUpdate();
          }
        }
      } else {
        // Gentle patrol around home
        m.stateTimer -= dt;
        if (m.stateTimer <= 0) {
          m.stateTimer = 1.6 + Math.random() * 1.8;
          const ang = Math.random() * Math.PI * 2;
          m.vx = Math.cos(ang) * 24;
          m.vy = Math.sin(ang) * 24;
          m.dirX = m.vx >= 0 ? 1 : -1;
        }
        m.animTime += dt * 3.5;
      }
    }

    // Online MMO Peers patrol
    for (const peer of this.world.peers) {
      const wp = peer.waypoints[peer.wpIndex];
      const dx = wp.x - peer.x;
      const dy = wp.y - peer.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 4) {
        peer.wpIndex = (peer.wpIndex + 1) % peer.waypoints.length;
      } else {
        const spd = 34;
        peer.x += (dx / dist) * spd * dt;
        peer.y += (dy / dist) * spd * dt;
        peer.dir = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 2 : 3) : dy < 0 ? 1 : 0;
        peer.animTime += dt * 5.5;
      }
      peer.chatTimer -= dt;
      if (peer.chatTimer < -5) peer.chatTimer = 9 + Math.random() * 6;
    }

    // Particles & Floating texts
    this.particles = this.particles.filter((p) => {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      return p.life > 0;
    });
    this.floats = this.floats.filter((f) => {
      f.y += f.vy * dt;
      f.life -= dt;
      return f.life > 0;
    });

    // Camera smooth follow clamped to map
    const viewW = this.canvas.width / ZOOM;
    const viewH = this.canvas.height / ZOOM;
    const targetCamX = Math.max(viewW / 2, Math.min(MAP_W * TILE - viewW / 2, this.player.x));
    const targetCamY = Math.max(viewH / 2, Math.min(MAP_H * TILE - viewH / 2, this.player.y));
    this.camera.x += (targetCamX - this.camera.x) * Math.min(1, dt * 8);
    this.camera.y += (targetCamY - this.camera.y) * Math.min(1, dt * 8);

    // Update nearby interact prompt
    this.updateInteractPrompt();

    this.hudThrottle += dt;
    if (this.hudThrottle >= 0.25) {
      this.hudThrottle = 0;
      this.cb.onHudUpdate();
    }
  }

  private updateInteractPrompt() {
    if (this.dialogueNpc || this.fishing.active || this.modalOpen) {
      this.cb.onInteractPrompt(null);
      return;
    }
    for (const npc of this.world.npcs) {
      if (Math.hypot(npc.x - this.player.x, npc.y - this.player.y) < 28) {
        this.cb.onInteractPrompt(`Nói chuyện với ${npc.name} (${npc.role})`);
        return;
      }
    }
    for (const plot of this.world.farmPlots) {
      const px = (plot.tx + 0.5) * TILE;
      const py = (plot.ty + 0.5) * TILE;
      if (Math.hypot(px - this.player.x, py - this.player.y) < 24) {
        const label =
          plot.stage === 'empty'
            ? `Gieo hạt ${plot.cropName}`
            : plot.stage === 'planted'
              ? 'Tưới nước cho cây'
              : plot.stage === 'ready'
                ? `Thu hoạch ${plot.cropName}`
                : `Đang mọc (${Math.round(plot.growth * 100)}%)`;
        this.cb.onInteractPrompt(label);
        return;
      }
    }
    const fs = this.world.fishingSpot;
    if (Math.hypot(fs.x - this.player.x, fs.y - this.player.y) < fs.radius + 14) {
      this.cb.onInteractPrompt('Thả cần câu cá tại Hồ Gương');
      return;
    }
    this.cb.onInteractPrompt(null);
  }

  private spawnBurst(x: number, y: number, color: string, count: number) {
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + Math.random() * 0.4;
      const spd = 25 + Math.random() * 55;
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        life: 0.28 + Math.random() * 0.2,
        maxLife: 0.45,
        color,
        size: 2 + Math.random() * 2,
      });
    }
  }

  private spawnFloat(x: number, y: number, text: string, color: string) {
    this.floats.push({ x, y, vy: -22, text, color, life: 0.95, maxLife: 0.95 });
  }

  private render() {
    const ctx = this.ctx;
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = '#1d2b1f';
    ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

    ctx.save();
    ctx.translate(
      Math.round(this.canvas.width / 2 - this.camera.x * ZOOM),
      Math.round(this.canvas.height / 2 - this.camera.y * ZOOM),
    );
    ctx.scale(ZOOM, ZOOM);

    this.renderTerrain(ctx);
    this.renderFarmPlots(ctx);
    this.renderDepthSorted(ctx);
    this.renderFishingLine(ctx);
    this.renderParticlesAndFloats(ctx);

    ctx.restore();
    this.renderMinimap();
  }

  private drawFloorTile(ctx: CanvasRenderingContext2D, sx: number, sy: number, tx: number, ty: number) {
    ctx.drawImage(this.assets.tilesetFloor, sx * TILE, sy * TILE, TILE, TILE, tx * TILE, ty * TILE, TILE, TILE);
  }

  private renderTerrain(ctx: CanvasRenderingContext2D) {
    for (let ty = 0; ty < MAP_H; ty++) {
      for (let tx = 0; tx < MAP_W; tx++) {
        const kind = this.world.tiles[ty][tx];
        const hash = (tx * 73 + ty * 31) % 4;
        if (kind === 'grass') {
          this.drawFloorTile(ctx, 12 + (hash % 3), 12, tx, ty);
        } else if (kind === 'meadow') {
          this.drawFloorTile(ctx, 12 + ((tx + ty) % 3), 12, tx, ty);
        } else if (kind === 'dirt') {
          this.drawFloorTile(ctx, hash % 2 === 0 ? 12 : 18, 8, tx, ty);
        } else if (kind === 'stone') {
          this.drawFloorTile(ctx, 12, 15, tx, ty);
        } else if (kind === 'farm_border') {
          this.drawFloorTile(ctx, 12, 8, tx, ty);
        } else if (kind === 'water') {
          this.drawFloorTile(ctx, 1, 22, tx, ty);
          // Animated water shimmer
          const wave = Math.sin(this.time * 2.8 + tx * 0.9 + ty * 0.7);
          if (wave > 0.55) {
            ctx.fillStyle = 'rgba(255,255,255,0.45)';
            ctx.fillRect(tx * TILE + 3, ty * TILE + 6, 6, 1.5);
          }
        } else if (kind === 'pier') {
          this.drawFloorTile(ctx, 1, 22, tx, ty);
          // Wooden pier planks
          ctx.fillStyle = '#8b5a2b';
          ctx.fillRect(tx * TILE, ty * TILE, TILE, TILE);
          ctx.fillStyle = '#a97142';
          ctx.fillRect(tx * TILE + 1, ty * TILE + 1, TILE - 2, 6);
          ctx.fillRect(tx * TILE + 1, ty * TILE + 9, TILE - 2, 6);
          ctx.fillStyle = '#5c3a1d';
          ctx.fillRect(tx * TILE, ty * TILE + 7, TILE, 1);
          ctx.fillRect(tx * TILE, ty * TILE + 15, TILE, 1);
        }
      }
    }

    // Animated flowers from tileset_animated.png (4 frames across top row)
    for (const fl of this.world.flowerTiles) {
      const frame = Math.floor((this.time * 2.5 + fl.phase) % 4);
      ctx.drawImage(
        this.assets.tilesetAnimated,
        frame * TILE,
        0,
        TILE,
        TILE,
        fl.tx * TILE,
        fl.ty * TILE,
        TILE,
        TILE,
      );
    }

    // Zone ground signposts (subtle floating floor labels)
    ctx.font = 'bold 5px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.fillText('TOWN OF BEGINNINGS', 12.5 * TILE, 13.7 * TILE);
    ctx.fillText('SUNLIT FARMSTEAD', 8.5 * TILE, 26.8 * TILE);
    ctx.fillText('MIRROR LAKE PIER', 22.5 * TILE, 21.6 * TILE);
    ctx.fillText('WESTERN BOAR PLAINS →', 24 * TILE, 10.7 * TILE);
  }

  private renderFarmPlots(ctx: CanvasRenderingContext2D) {
    for (const plot of this.world.farmPlots) {
      const x = plot.tx * TILE;
      const y = plot.ty * TILE;
      // Rich tilled soil bed
      ctx.fillStyle = plot.stage === 'watered' ? '#4a2e1b' : '#6b4226';
      ctx.fillRect(x + 1, y + 1, TILE - 2, TILE - 2);
      ctx.fillStyle = plot.stage === 'watered' ? '#362012' : '#52301a';
      ctx.fillRect(x + 2, y + 4, TILE - 4, 2);
      ctx.fillRect(x + 2, y + 9, TILE - 4, 2);

      if (plot.stage === 'planted' || plot.stage === 'watered') {
        const h = plot.stage === 'watered' ? 3 + Math.floor(plot.growth * 5) : 3;
        ctx.fillStyle = '#4ade80';
        ctx.fillRect(x + 5, y + 11 - h, 2, h);
        ctx.fillRect(x + 9, y + 11 - h, 2, h);
      } else if (plot.stage === 'ready') {
        const bob = Math.sin(this.time * 4 + plot.tx) * 0.8;
        ctx.fillStyle = '#22c55e';
        ctx.fillRect(x + 4, y + 5 + bob, 8, 7);
        ctx.fillStyle = plot.cropName === 'Aincrad Herb' ? '#38bdf8' : '#fde047';
        ctx.fillRect(x + 5, y + 3 + bob, 3, 3);
        ctx.fillRect(x + 9, y + 4 + bob, 3, 3);
      }
    }
  }

  private renderDepthSorted(ctx: CanvasRenderingContext2D) {
    const drawList: Array<{ sortY: number; draw: () => void }> = [];

    // 1. Multi-tile props (buildings, trees, statues)
    for (const p of this.world.props) {
      drawList.push({
        sortY: p.sortY,
        draw: () => {
          ctx.drawImage(
            this.assets.tilesetVillage,
            p.sx * TILE,
            p.sy * TILE,
            p.sw * TILE,
            p.sh * TILE,
            p.x,
            p.y,
            p.sw * TILE,
            p.sh * TILE,
          );
        },
      });
    }

    // 2. Breakable crates, pots, tall grass
    for (const b of this.world.breakables) {
      if (!b.alive) continue;
      drawList.push({
        sortY: b.y + 6,
        draw: () => {
          const img =
            b.kind === 'crate'
              ? this.assets.crate
              : b.kind === 'pot'
                ? this.assets.pot
                : this.assets.grassCut;
          ctx.drawImage(img, Math.round(b.x - 8), Math.round(b.y - 8));
        },
      });
    }

    // 3. NPCs
    for (const npc of this.world.npcs) {
      drawList.push({
        sortY: npc.y + 7,
        draw: () => {
          this.drawHumanoid(ctx, this.assets[npc.skin], npc.x, npc.y, npc.dir, 0, false);
          this.drawNameplate(ctx, npc.x, npc.y - 12, npc.name, '#fde047');
        },
      });
    }

    // 4. Simulated Online Peers
    for (const peer of this.world.peers) {
      drawList.push({
        sortY: peer.y + 7,
        draw: () => {
          const frame = Math.floor(peer.animTime) % 4;
          this.drawHumanoid(ctx, this.assets[peer.skin], peer.x, peer.y, peer.dir, frame, false);
          this.drawNameplate(ctx, peer.x, peer.y - 12, peer.name, '#4ade80');
          if (peer.chatTimer > 0 && peer.chatTimer < 4.5) {
            this.drawChatBubble(ctx, peer.x, peer.y - 21, peer.chatText);
          }
        },
      });
    }

    // 5. Monsters (Frenzy Boars & Alpha Boss)
    for (const m of this.world.monsters) {
      if (m.state === 'dead') continue;
      drawList.push({
        sortY: m.y + 7,
        draw: () => {
          const sprite = m.isBoss ? this.assets.alpha_boar : this.assets.pig;
          const frame = Math.floor(m.animTime) % 2;
          const scale = m.isBoss ? 1.45 : 1;
          ctx.save();
          ctx.translate(Math.round(m.x), Math.round(m.y));
          ctx.drawImage(this.assets.shadow, -6 * scale, 3 * scale, 12 * scale, 5 * scale);
          if (m.dirX < 0) ctx.scale(-1, 1);
          if (m.hitFlash > 0) ctx.filter = 'brightness(2.5)';
          ctx.drawImage(sprite, frame * 16, 0, 16, 16, -8 * scale, -8 * scale, 16 * scale, 16 * scale);
          ctx.restore();

          // Monster HP bar
          const bw = m.isBoss ? 26 : 16;
          const by = m.y - (m.isBoss ? 16 : 11);
          ctx.fillStyle = 'rgba(0,0,0,0.65)';
          ctx.fillRect(m.x - bw / 2, by, bw, 3);
          ctx.fillStyle = m.isBoss ? '#f97316' : '#ef4444';
          ctx.fillRect(m.x - bw / 2, by, bw * Math.max(0, m.hp / m.maxHp), 3);
          if (m.isBoss) {
            this.drawNameplate(ctx, m.x, by - 4, '★ Alpha Boar', '#fb923c');
          }
        },
      });
    }

    // 6. Companion Pet Piglet
    if (this.pet.enabled) {
      drawList.push({
        sortY: this.pet.y + 5,
        draw: () => {
          const frame = Math.floor(this.pet.animTime) % 2;
          ctx.save();
          ctx.translate(Math.round(this.pet.x), Math.round(this.pet.y));
          ctx.drawImage(this.assets.shadow, -4, 2, 8, 4);
          if (this.pet.dirX < 0) ctx.scale(-1, 1);
          ctx.drawImage(this.assets.pig, frame * 16, 0, 16, 16, -6, -6, 12, 12);
          ctx.restore();
        },
      });
    }

    // 7. Player + Real CC0 Weapon Swing!
    drawList.push({
      sortY: this.player.y + 7,
      draw: () => {
        const frame = this.player.attackTimer > 0 ? 4 : this.player.moving ? Math.floor(this.player.animTime) % 4 : 0;
        ctx.save();
        if (this.player.hitFlash > 0) ctx.filter = 'brightness(2.2)';
        this.drawHumanoid(
          ctx,
          this.assets[this.player.skin],
          this.player.x,
          this.player.y,
          this.player.dir,
          frame,
          this.player.attackTimer > 0,
        );
        ctx.restore();
        this.drawNameplate(ctx, this.player.x, this.player.y - 12, this.player.name, '#7dd3fc');
      },
    });

    drawList.sort((a, b) => a.sortY - b.sortY);
    for (const item of drawList) item.draw();
  }

  private drawHumanoid(
    ctx: CanvasRenderingContext2D,
    sheet: HTMLImageElement,
    x: number,
    y: number,
    dir: Direction,
    row: number,
    attacking: boolean,
  ) {
    const rx = Math.round(x);
    const ry = Math.round(y);
    ctx.drawImage(this.assets.shadow, rx - 6, ry + 4, 12, 5);
    ctx.drawImage(sheet, dir * 16, row * 16, 16, 16, rx - 8, ry - 8, 16, 16);

    if (attacking) {
      const weapon = this.getCurrentWeapon();
      const handImg = this.assets[weapon.handAsset];
      const progress = 1 - this.player.attackTimer / 0.19;
      const swingSweep = (progress - 0.5) * 1.6;
      const baseAngle: Record<Direction, number> = {
        0: Math.PI / 2,
        1: -Math.PI / 2,
        2: Math.PI,
        3: 0,
      };
      const ang = baseAngle[dir] + swingSweep;
      ctx.save();
      ctx.translate(rx, ry + 1);
      // Glowing slash arc
      ctx.strokeStyle = weapon.color;
      ctx.lineWidth = 2.2;
      ctx.globalAlpha = 0.72 * (1 - progress * 0.6);
      ctx.beginPath();
      ctx.arc(0, 0, 14, baseAngle[dir] - 0.85, baseAngle[dir] + 0.85);
      ctx.stroke();
      ctx.globalAlpha = 1;

      // Actual CC0 weapon sprite in hand
      ctx.rotate(ang + Math.PI / 2);
      ctx.drawImage(handImg, -handImg.width / 2, -handImg.height - 4);
      ctx.restore();
    }
  }

  private drawNameplate(ctx: CanvasRenderingContext2D, x: number, y: number, text: string, color: string) {
    ctx.font = 'bold 4.5px sans-serif';
    ctx.textAlign = 'center';
    const w = ctx.measureText(text).width + 5;
    ctx.fillStyle = 'rgba(10, 15, 24, 0.72)';
    ctx.fillRect(x - w / 2, y - 4.5, w, 6);
    ctx.fillStyle = color;
    ctx.fillText(text, x, y);
  }

  private drawChatBubble(ctx: CanvasRenderingContext2D, x: number, y: number, text: string) {
    ctx.font = '4px sans-serif';
    ctx.textAlign = 'center';
    const w = ctx.measureText(text).width + 6;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
    ctx.fillRect(x - w / 2, y - 5, w, 6.5);
    ctx.fillStyle = '#0f172a';
    ctx.fillText(text, x, y - 0.5);
  }

  private renderFishingLine(ctx: CanvasRenderingContext2D) {
    if (!this.fishing.active) return;
    const bx = this.player.x + 2;
    const by = this.player.y + 24 + Math.sin(this.time * 7) * 1.4;
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(this.player.x + 4, this.player.y);
    ctx.lineTo(bx, by);
    ctx.stroke();
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(bx - 1.5, by - 1.5, 3, 3);
    ctx.strokeStyle = 'rgba(255,255,255,0.6)';
    ctx.beginPath();
    ctx.arc(bx, by, 3 + ((this.time * 6) % 4), 0, Math.PI * 2);
    ctx.stroke();
  }

  private renderParticlesAndFloats(ctx: CanvasRenderingContext2D) {
    for (const p of this.particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    ctx.globalAlpha = 1;

    ctx.font = 'bold 5.5px sans-serif';
    ctx.textAlign = 'center';
    for (const f of this.floats) {
      ctx.globalAlpha = Math.max(0, f.life / f.maxLife);
      ctx.fillStyle = '#000';
      ctx.fillText(f.text, f.x + 0.5, f.y + 0.5);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1;
  }

  private renderMinimap() {
    const ctx = this.miniCtx;
    const sx = this.minimap.width / MAP_W;
    const sy = this.minimap.height / MAP_H;
    for (let ty = 0; ty < MAP_H; ty++) {
      for (let tx = 0; tx < MAP_W; tx++) {
        const k = this.world.tiles[ty][tx];
        ctx.fillStyle =
          k === 'water'
            ? '#38bdf8'
            : k === 'pier'
              ? '#b45309'
              : k === 'stone'
                ? '#94a3b8'
                : k === 'dirt' || k === 'farm_border'
                  ? '#a16207'
                  : '#2e6f40';
        ctx.fillRect(tx * sx, ty * sy, Math.ceil(sx), Math.ceil(sy));
      }
    }
    // Monsters (red dots)
    for (const m of this.world.monsters) {
      if (m.state === 'dead') continue;
      ctx.fillStyle = m.isBoss ? '#f97316' : '#ef4444';
      ctx.fillRect((m.x / TILE) * sx - 1.5, (m.y / TILE) * sy - 1.5, m.isBoss ? 4.5 : 3, m.isBoss ? 4.5 : 3);
    }
    // Peers (green dots)
    ctx.fillStyle = '#4ade80';
    for (const p of this.world.peers) {
      ctx.fillRect((p.x / TILE) * sx - 1.5, (p.y / TILE) * sy - 1.5, 3, 3);
    }
    // Player (bright cyan dot)
    ctx.fillStyle = '#fff';
    ctx.fillRect((this.player.x / TILE) * sx - 2, (this.player.y / TILE) * sy - 2, 4.5, 4.5);
  }

  public getZone() {
    return getZoneName(this.player.x, this.player.y);
  }
}
