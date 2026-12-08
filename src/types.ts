export type Direction = 0 | 1 | 2 | 3; // 0: Down, 1: Up, 2: Left, 3: Right (matches Ninja Adventure cols!)

export type SkinKey =
  | 'black_swordsman'
  | 'samurai_blue'
  | 'ninja_blue'
  | 'samurai_green'
  | 'crimson_knight';

export type WeaponId = 'big_sword' | 'axe' | 'club' | 'book';

export interface WeaponDef {
  id: WeaponId;
  name: string;
  damage: number;
  range: number;
  cooldown: number;
  knockback: number;
  handAsset: keyof GameAssets;
  iconPath: string;
  color: string;
}

export interface GameAssets {
  tilesetFloor: HTMLImageElement;
  tilesetVillage: HTMLImageElement;
  tilesetAnimated: HTMLImageElement;
  shadow: HTMLImageElement;
  heart: HTMLImageElement;
  crate: HTMLImageElement;
  pot: HTMLImageElement;
  grassCut: HTMLImageElement;
  particleGrass: HTMLImageElement;
  particleSpark: HTMLImageElement;
  particleSmoke: HTMLImageElement;
  black_swordsman: HTMLImageElement;
  samurai_blue: HTMLImageElement;
  ninja_blue: HTMLImageElement;
  samurai_green: HTMLImageElement;
  crimson_knight: HTMLImageElement;
  pig: HTMLImageElement;
  alpha_boar: HTMLImageElement;
  big_sword_hand: HTMLImageElement;
  axe_hand: HTMLImageElement;
  club_hand: HTMLImageElement;
  book_hand: HTMLImageElement;
}

export type TileKind = 'grass' | 'meadow' | 'dirt' | 'stone' | 'water' | 'pier' | 'farm_border';

export interface WorldProp {
  id: string;
  x: number; // world px (top-left)
  y: number;
  sx: number; // tileset_village tile col
  sy: number; // tileset_village tile row
  sw: number; // width in tiles
  sh: number; // height in tiles
  sortY: number; // foot Y for depth sorting
  collide?: { ox: number; oy: number; w: number; h: number };
}

export interface BreakableProp {
  id: string;
  kind: 'crate' | 'pot' | 'grass';
  x: number;
  y: number;
  alive: boolean;
  respawnTimer: number;
}

export interface FarmPlot {
  id: string;
  tx: number;
  ty: number;
  stage: 'empty' | 'planted' | 'watered' | 'ready';
  growth: number; // 0..1
  cropName: 'Aincrad Herb' | 'Golden Wheat';
}

export interface Monster {
  id: string;
  name: string;
  isBoss: boolean;
  x: number;
  y: number;
  homeX: number;
  homeY: number;
  vx: number;
  vy: number;
  hp: number;
  maxHp: number;
  atk: number;
  expReward: number;
  colReward: number;
  dirX: number;
  animTime: number;
  state: 'patrol' | 'chase' | 'windup' | 'charge' | 'dead';
  stateTimer: number;
  hitFlash: number;
  respawnTimer: number;
}

export interface NpcEntity {
  id: string;
  name: string;
  role: string;
  skin: SkinKey;
  x: number;
  y: number;
  dir: Direction;
  lines: string[];
  opensCraft?: boolean;
}

export interface OnlinePeer {
  id: string;
  name: string;
  title: string;
  skin: SkinKey;
  x: number;
  y: number;
  dir: Direction;
  waypoints: Array<{ x: number; y: number }>;
  wpIndex: number;
  animTime: number;
  chatText: string;
  chatTimer: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
}

export interface FloatingText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

export interface Inventory {
  potions: number;
  boarMeat: number;
  herbs: number;
  wheat: number;
  fish: number;
  weaponUpgrade: number;
}

export interface QuestProgress {
  boarsSlain: number;
  cropsHarvested: number;
  fishCaught: number;
  itemsCrafted: number;
  talkedToKlein: boolean;
}
