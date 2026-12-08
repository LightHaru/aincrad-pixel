import type {
  BreakableProp,
  FarmPlot,
  Monster,
  NpcEntity,
  OnlinePeer,
  TileKind,
  WorldProp,
} from './types';

export const TILE = 16;
export const MAP_W = 44;
export const MAP_H = 30;

export interface Floor01World {
  tiles: TileKind[][];
  flowerTiles: Array<{ tx: number; ty: number; phase: number }>;
  props: WorldProp[];
  breakables: BreakableProp[];
  farmPlots: FarmPlot[];
  monsters: Monster[];
  npcs: NpcEntity[];
  peers: OnlinePeer[];
  fishingSpot: { x: number; y: number; radius: number };
}

export function createFloor01World(): Floor01World {
  const tiles: TileKind[][] = Array.from({ length: MAP_H }, (_, y) =>
    Array.from({ length: MAP_W }, (_, x) => ((x + y) % 5 === 0 ? 'meadow' : 'grass')),
  );

  const fillRect = (x0: number, y0: number, x1: number, y1: number, kind: TileKind) => {
    for (let y = Math.max(0, y0); y <= Math.min(MAP_H - 1, y1); y++) {
      for (let x = Math.max(0, x0); x <= Math.min(MAP_W - 1, x1); x++) {
        tiles[y][x] = kind;
      }
    }
  };

  // Town of Beginnings cobblestone plaza
  fillRect(7, 8, 17, 14, 'stone');
  // Main dirt avenues connecting Town -> Farm -> Lake -> Boar Plains
  fillRect(11, 14, 13, 21, 'dirt'); // South road to Farm & Lake
  fillRect(6, 19, 13, 20, 'dirt');  // West branch to Farmstead
  fillRect(13, 20, 22, 21, 'dirt'); // Southeast road to Mirror Lake Pier
  fillRect(17, 10, 34, 12, 'dirt'); // East road to Western Boar Plains
  fillRect(28, 7, 30, 16, 'dirt');  // North-south plains trail

  // Sunlit Farmstead cleared ground
  fillRect(4, 21, 13, 26, 'farm_border');

  // Mirror Lake (south-central to southeast)
  fillRect(17, 23, 31, 28, 'water');
  fillRect(18, 22, 30, 22, 'water');
  // Wooden Pier jutting into Mirror Lake
  fillRect(21, 21, 23, 24, 'pier');

  // Animated flowers scattered on grass
  const flowerTiles: Array<{ tx: number; ty: number; phase: number }> = [];
  const flowerCoords = [
    [5, 11], [6, 15], [19, 8], [21, 14], [24, 9], [25, 15],
    [27, 6], [32, 9], [35, 13], [37, 8], [33, 18], [26, 19],
    [15, 17], [3, 16], [39, 14], [36, 20],
  ];
  flowerCoords.forEach(([tx, ty], i) => {
    if (tiles[ty]?.[tx] === 'grass' || tiles[ty]?.[tx] === 'meadow') {
      flowerTiles.push({ tx, ty, phase: i * 0.45 });
    }
  });

  // Multi-tile CC0 Ninja Adventure structures & trees from tileset_village_abandoned.png
  const props: WorldProp[] = [];
  let propCounter = 0;
  const addProp = (
    tx: number,
    ty: number,
    sx: number,
    sy: number,
    sw: number,
    sh: number,
    collide?: { ox: number; oy: number; w: number; h: number },
  ) => {
    const x = tx * TILE;
    const y = ty * TILE;
    props.push({
      id: `prop_${propCounter++}`,
      x,
      y,
      sx,
      sy,
      sw,
      sh,
      sortY: y + sh * TILE - 4,
      collide,
    });
  };

  // Town buildings (Guild Hall, Timber Cottage, Watchtower, Stone Gatehouse)
  addProp(6, 3, 12, 6, 4, 5, { ox: 4, oy: 40, w: 56, h: 36 });  // Klein's Training Cottage
  addProp(13, 3, 16, 5, 4, 5, { ox: 4, oy: 40, w: 56, h: 36 }); // Agil's Guild Hall & Forge
  addProp(18, 4, 14, 0, 3, 5, { ox: 4, oy: 44, w: 40, h: 32 }); // Town Watchtower
  addProp(3, 11, 11, 0, 3, 3, { ox: 4, oy: 18, w: 40, h: 26 }); // West Stone Arch

  // Plaza statues & Frog Shrine in the East
  addProp(10, 8, 0, 3, 2, 3, { ox: 4, oy: 26, w: 24, h: 18 });  // Hero Statue in Plaza
  addProp(35, 5, 9, 5, 2, 2, { ox: 2, oy: 12, w: 28, h: 18 });  // Ancient Frog Shrine (Plains)

  // Perimeter forest & lush tree clusters (4x3 clusters & 2x2 single trees)
  const bigTrees: Array<[number, number]> = [
    [0, 0], [4, 0], [9, 0], [17, 0], [22, 0], [27, 0], [32, 0], [37, 0], [40, 2],
    [0, 5], [0, 10], [0, 15], [0, 20], [0, 25],
    [40, 7], [40, 13], [40, 19], [39, 24],
    [34, 24], [14, 26], [4, 27],
  ];
  for (const [tx, ty] of bigTrees) {
    addProp(tx, ty, 0, 6, 4, 3, { ox: 8, oy: 22, w: 48, h: 22 });
  }

  const singleTrees: Array<[number, number]> = [
    [22, 5], [25, 16], [31, 4], [38, 10], [34, 17], [15, 16], [4, 17], [32, 21],
  ];
  for (const [tx, ty] of singleTrees) {
    addProp(tx, ty, 4, 6, 2, 2, { ox: 5, oy: 16, w: 22, h: 14 });
  }

  // Farm wooden fence logs
  addProp(4, 20, 9, 9, 3, 2, { ox: 2, oy: 14, w: 44, h: 14 });
  addProp(9, 20, 9, 9, 3, 2, { ox: 2, oy: 14, w: 44, h: 14 });

  // Breakable crates, ceramic pots, and tall cuttable grass
  const breakables: BreakableProp[] = [
    { id: 'b1', kind: 'crate', x: 7.5 * TILE, y: 8.5 * TILE, alive: true, respawnTimer: 0 },
    { id: 'b2', kind: 'crate', x: 8.6 * TILE, y: 8.5 * TILE, alive: true, respawnTimer: 0 },
    { id: 'b3', kind: 'pot', x: 16.5 * TILE, y: 8.5 * TILE, alive: true, respawnTimer: 0 },
    { id: 'b4', kind: 'pot', x: 17.5 * TILE, y: 9.2 * TILE, alive: true, respawnTimer: 0 },
    { id: 'b5', kind: 'crate', x: 13.5 * TILE, y: 15.5 * TILE, alive: true, respawnTimer: 0 },
    { id: 'b6', kind: 'grass', x: 23 * TILE, y: 13 * TILE, alive: true, respawnTimer: 0 },
    { id: 'b7', kind: 'grass', x: 24 * TILE, y: 13.5 * TILE, alive: true, respawnTimer: 0 },
    { id: 'b8', kind: 'grass', x: 25 * TILE, y: 13 * TILE, alive: true, respawnTimer: 0 },
    { id: 'b9', kind: 'grass', x: 31 * TILE, y: 14 * TILE, alive: true, respawnTimer: 0 },
    { id: 'b10', kind: 'grass', x: 32 * TILE, y: 14.5 * TILE, alive: true, respawnTimer: 0 },
    { id: 'b11', kind: 'grass', x: 33 * TILE, y: 13.8 * TILE, alive: true, respawnTimer: 0 },
    { id: 'b12', kind: 'pot', x: 34.5 * TILE, y: 7.5 * TILE, alive: true, respawnTimer: 0 },
  ];

  // 8 Interactive Farm Plots (2 rows x 4 cols in Sunlit Farmstead)
  const farmPlots: FarmPlot[] = [];
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 4; col++) {
      const idx = row * 4 + col;
      farmPlots.push({
        id: `plot_${idx}`,
        tx: 5 + col * 2,
        ty: 22 + row * 2,
        stage: idx < 2 ? 'ready' : idx < 4 ? 'watered' : 'empty',
        growth: idx < 2 ? 1 : idx < 4 ? 0.55 : 0,
        cropName: idx % 2 === 0 ? 'Aincrad Herb' : 'Golden Wheat',
      });
    }
  }

  // Floor 01 Monsters: 5 Frenzy Boars + 1 Alpha Frenzy Boar Mini-Boss
  const makeBoar = (id: string, tx: number, ty: number, isBoss = false): Monster => ({
    id,
    name: isBoss ? 'Alpha Frenzy Boar' : 'Frenzy Boar',
    isBoss,
    x: tx * TILE,
    y: ty * TILE,
    homeX: tx * TILE,
    homeY: ty * TILE,
    vx: 0,
    vy: 0,
    hp: isBoss ? 140 : 52,
    maxHp: isBoss ? 140 : 52,
    atk: isBoss ? 18 : 9,
    expReward: isBoss ? 65 : 22,
    colReward: isBoss ? 90 : 28,
    dirX: 1,
    animTime: Math.random() * 5,
    state: 'patrol',
    stateTimer: 1.5,
    hitFlash: 0,
    respawnTimer: 0,
  });

  const monsters: Monster[] = [
    makeBoar('boar_1', 24, 9),
    makeBoar('boar_2', 27, 14),
    makeBoar('boar_3', 31, 9),
    makeBoar('boar_4', 33, 15),
    makeBoar('boar_5', 29, 17),
    makeBoar('boar_boss', 36, 11, true),
  ];

  // Story NPCs
  const npcs: NpcEntity[] = [
    {
      id: 'npc_klein',
      name: 'Klein',
      role: 'Kiếm Sư Floor 01',
      skin: 'crimson_knight',
      x: 9.5 * TILE,
      y: 11 * TILE,
      dir: 0,
      lines: [
        'Chào mừng tới Town of Beginnings — Tầng 01 của Aincrad!',
        'Đi về hướng Đông qua con đường đất sẽ gặp bầy Frenzy Boar. Nhấn Space hoặc Click chuột để vung kiếm!',
        'Nếu máu yếu, nhớ ghé nông trại Tây Nam thu hoạch Thảo Dược hoặc ra cầu gỗ Hồ Gương câu cá về rèn Potion nhé!',
      ],
    },
    {
      id: 'npc_agil',
      name: 'Agil',
      role: 'Thợ Rèn & Chế Tạo',
      skin: 'samurai_green',
      x: 15 * TILE,
      y: 9.5 * TILE,
      dir: 0,
      opensCraft: true,
      lines: [
        'Cần rèn kiếm mạnh hơn hay nấu Boar Stew hồi máu? Đem thịt heo rừng, cá và thảo dược tới đây, ta xử lý gọn!',
      ],
    },
    {
      id: 'npc_lisbeth',
      name: 'Lisbeth',
      role: 'Hướng Dẫn Nông Trại',
      skin: 'samurai_blue',
      x: 12.5 * TILE,
      y: 22.5 * TILE,
      dir: 2,
      lines: [
        'Đứng cạnh ô đất rồi nhấn [E] để Gieo hạt → Tưới nước → Thu hoạch!',
        'Đi sang phía Đông một chút là cầu gỗ Hồ Gương — nhấn [E] ở đầu cầu để thả cần câu cá nhé!',
      ],
    },
  ];

  // Simulated online players (MMO feel, structured for future WebSocket sync)
  const peers: OnlinePeer[] = [
    {
      id: 'peer_asuna',
      name: 'Asuna',
      title: 'KoB Sub-Leader',
      skin: 'crimson_knight',
      x: 14 * TILE,
      y: 12 * TILE,
      dir: 3,
      waypoints: [
        { x: 14 * TILE, y: 12 * TILE },
        { x: 21 * TILE, y: 11 * TILE },
        { x: 21 * TILE, y: 15 * TILE },
        { x: 13 * TILE, y: 13 * TILE },
      ],
      wpIndex: 1,
      animTime: 0,
      chatText: 'Party săn Alpha Boar không mọi người?',
      chatTimer: 4,
    },
    {
      id: 'peer_silica',
      name: 'Silica',
      title: 'Beast Tamer',
      skin: 'ninja_blue',
      x: 19 * TILE,
      y: 19.5 * TILE,
      dir: 0,
      waypoints: [
        { x: 19 * TILE, y: 19.5 * TILE },
        { x: 12 * TILE, y: 19.5 * TILE },
        { x: 12 * TILE, y: 14 * TILE },
        { x: 18 * TILE, y: 14 * TILE },
      ],
      wpIndex: 1,
      animTime: 1.2,
      chatText: 'Cầu gỗ Hồ Gương câu được cá vàng kìa!',
      chatTimer: 8,
    },
    {
      id: 'peer_egil',
      name: 'Argo',
      title: 'Info Broker',
      skin: 'samurai_blue',
      x: 26 * TILE,
      y: 11 * TILE,
      dir: 2,
      waypoints: [
        { x: 26 * TILE, y: 11 * TILE },
        { x: 30 * TILE, y: 11 * TILE },
        { x: 30 * TILE, y: 15 * TILE },
        { x: 26 * TILE, y: 15 * TILE },
      ],
      wpIndex: 1,
      animTime: 2.5,
      chatText: 'Đền Ếch phía Đông Bắc có rương bí mật đó~',
      chatTimer: 12,
    },
  ];

  return {
    tiles,
    flowerTiles,
    props,
    breakables,
    farmPlots,
    monsters,
    npcs,
    peers,
    fishingSpot: { x: 22.5 * TILE, y: 24.4 * TILE, radius: 22 },
  };
}

export function getZoneName(x: number, y: number): string {
  const tx = x / TILE;
  const ty = y / TILE;
  if (tx < 20 && ty < 17) return 'Town of Beginnings';
  if (tx < 16 && ty >= 17) return 'Sunlit Farmstead';
  if (tx >= 16 && ty >= 20) return 'Mirror Lake Pier';
  return 'Western Boar Plains';
}
