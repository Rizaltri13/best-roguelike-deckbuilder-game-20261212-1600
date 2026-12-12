// Dek Lembah Kabut — tuning, palette and layout constants.
// One job: every number and colour the other modules share lives here.

export const VIEW = { w: 1280, h: 720 };

export const TITLE = 'DEK LEMBAH KABUT';
export const SUBTITLE = 'Roguelike Deckbuilder — Penjaga Lentera vs Bayangan Lembah';

export const PLAYER = {
  maxHp: 72,
  energyPerTurn: 3,
  drawPerTurn: 5,
  startGold: 60,
};

export const MAP = {
  floors: 9,          // regular floors 0..8, boss sits on floor 9
  columns: 4,
  bossFloor: 9,
};

export const REWARD = {
  battleGoldMin: 16,
  battleGoldMax: 34,
  eliteGoldMin: 45,
  eliteGoldMax: 70,
  cardChoices: 3,
};

export const SHOP = {
  cardCount: 4,
  healAmount: 25,
  healPrice: 30,
  removePrice: 75,
  relicPrice: 120,
};

export const REST = { healFraction: 0.3 };

export const COLORS = {
  skyTop: '#16283d',
  skyBottom: '#0a1420',
  mist: 'rgba(150,190,215,0.10)',
  ground: '#1d2f26',
  groundDark: '#12211a',
  panel: '#132233',
  panelEdge: '#2c4a63',
  ink: '#eef6fb',
  inkDim: '#9db8c9',
  gold: '#f5c04a',
  hp: '#e2483d',
  hpBack: '#3a1d1d',
  block: '#57b6e8',
  energy: '#ffb02e',
  energyBack: '#4a3410',
  attack: '#c94f38',
  skill: '#2e8f86',
  power: '#7d5fc0',
  cardFace: '#f3ead2',
  cardInk: '#2b2118',
  good: '#63d68a',
  bad: '#ff6b5e',
  poison: '#8fe388',
  vuln: '#ff9d5c',
  weak: '#c9a7eb',
  strength: '#ffd166',
  boss: '#b388ff',
  elite: '#ff8a5c',
  path: 'rgba(180,215,240,0.35)',
  pathHot: '#ffd166',
};

export const FONT = {
  title: '800 54px system-ui, "Segoe UI", Arial, sans-serif',
  big: '800 34px system-ui, "Segoe UI", Arial, sans-serif',
  med: '700 22px system-ui, "Segoe UI", Arial, sans-serif',
  small: '600 16px system-ui, "Segoe UI", Arial, sans-serif',
  tiny: '600 13px system-ui, "Segoe UI", Arial, sans-serif',
  cardName: '800 17px system-ui, "Segoe UI", Arial, sans-serif',
  cardText: '600 14px system-ui, "Segoe UI", Arial, sans-serif',
  num: '800 30px system-ui, "Segoe UI", Arial, sans-serif',
};

export const LAYOUT = {
  topBarH: 56,
  cardW: 152,
  cardH: 214,
  handY: 486,
  energyX: 86,
  energyY: 550,
  endTurn: { x: 1088, y: 536, w: 168, h: 62 },
  drawPile: { x: 36, y: 622, w: 92, h: 76 },
  discardPile: { x: 1152, y: 622, w: 92, h: 76 },
  playerX: 250,
  playerY: 306,
  enemySlots: [
    { x: 590, y: 298 },
    { x: 850, y: 298 },
    { x: 1110, y: 298 },
  ],
  enemyPair: [
    { x: 660, y: 298 },
    { x: 1010, y: 298 },
  ],
  enemySingle: { x: 880, y: 298 },
};
