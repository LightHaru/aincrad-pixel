import type { GameAssets, WeaponDef } from './types';

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load image: ${src}`));
    img.src = src;
  });
}

export async function loadGameAssets(): Promise<GameAssets> {
  const base = './assets/ninja';
  const entries: Array<[keyof GameAssets, string]> = [
    ['tilesetFloor', `${base}/map/tileset_floor.png`],
    ['tilesetVillage', `${base}/map/tileset_village_abandoned.png`],
    ['tilesetAnimated', `${base}/map/tileset_animated.png`],
    ['shadow', `${base}/character/Shadow.png`],
    ['heart', `${base}/ui/heart.png`],
    ['crate', `${base}/destroyable/crate.png`],
    ['pot', `${base}/destroyable/pot.png`],
    ['grassCut', `${base}/destroyable/grass.png`],
    ['particleGrass', `${base}/particle/particle_grass.png`],
    ['particleSpark', `${base}/particle/particle_leaf_pink.png`],
    ['particleSmoke', `${base}/particle/particle_wood.png`],
    ['black_swordsman', `${base}/character/black_swordsman.png`],
    ['samurai_blue', `${base}/character/samurai_blue.png`],
    ['ninja_blue', `${base}/character/ninja_blue.png`],
    ['samurai_green', `${base}/character/samurai_green.png`],
    ['crimson_knight', `${base}/character/crimson_knight.png`],
    ['pig', `${base}/character/pig.png`],
    ['alpha_boar', `${base}/character/alpha_boar.png`],
    ['big_sword_hand', `${base}/weapon/big_sword_hand.png`],
    ['axe_hand', `${base}/weapon/axe_hand.png`],
    ['club_hand', `${base}/weapon/club_hand.png`],
    ['book_hand', `${base}/weapon/book_hand.png`],
  ];

  const loaded = await Promise.all(
    entries.map(async ([key, path]) => [key, await loadImage(path)] as const),
  );

  return Object.fromEntries(loaded) as unknown as GameAssets;
}

export const WEAPONS: WeaponDef[] = [
  {
    id: 'big_sword',
    name: 'Elucidator (Big Sword)',
    damage: 18,
    range: 24,
    cooldown: 0.3,
    knockback: 115,
    handAsset: 'big_sword_hand',
    iconPath: './assets/ninja/weapon/big_sword_icon.png',
    color: '#38bdf8',
  },
  {
    id: 'axe',
    name: 'Aincrad Battle Axe',
    damage: 25,
    range: 22,
    cooldown: 0.44,
    knockback: 145,
    handAsset: 'axe_hand',
    iconPath: './assets/ninja/weapon/axe_icon.png',
    color: '#f97316',
  },
  {
    id: 'club',
    name: 'Iron Vanguard Club',
    damage: 21,
    range: 21,
    cooldown: 0.36,
    knockback: 165,
    handAsset: 'club_hand',
    iconPath: './assets/ninja/weapon/club_icon.png',
    color: '#a3e635',
  },
  {
    id: 'book',
    name: 'Floor 01 Grimoire',
    damage: 15,
    range: 34,
    cooldown: 0.28,
    knockback: 90,
    handAsset: 'book_hand',
    iconPath: './assets/ninja/weapon/book_icon.png',
    color: '#c084fc',
  },
];

export const SKINS: Array<{
  key: 'black_swordsman' | 'samurai_blue' | 'ninja_blue' | 'samurai_green' | 'crimson_knight';
  label: string;
  desc: string;
}> = [
  { key: 'black_swordsman', label: 'Black Swordsman', desc: 'Áo choàng đen phong cách Kirito (palette CC0)' },
  { key: 'samurai_blue', label: 'Azure Samurai', desc: 'Kiếm sĩ giáp xanh lam gốc Ninja Adventure' },
  { key: 'ninja_blue', label: 'Shadow Ninja', desc: 'Sát thủ khăn choàng nhanh nhẹn gốc CC0' },
  { key: 'samurai_green', label: 'Emerald Ranger', desc: 'Chiến binh thảo nguyên Floor 01 gốc CC0' },
  { key: 'crimson_knight', label: 'Crimson Knight', desc: 'Hiệp sĩ Huyết Kỵ Sĩ (palette CC0)' },
];
