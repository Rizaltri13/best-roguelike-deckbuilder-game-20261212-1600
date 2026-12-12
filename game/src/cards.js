// Card and relic definitions for Dek Lembah Kabut.
// One job: what every card does, its upgraded form, and the reward pool.
// Effect fields are read by combat.js; text is generated from the numbers
// so a card can never promise something its numbers do not do.

export const CARD_TYPES = { ATTACK: 'attack', SKILL: 'skill', POWER: 'power' };

function def(id, name, cost, type, target, art, fx, upFx) {
  return { id, name, cost, type, target, art, fx, up: upFx || null, rarity: fx.rarity || 'biasa' };
}

// fx keys: dmg, hits, block, draw, energy, heal, vuln, weak, poison,
// strength, dex, thorns, ember, aoe, exhaust, randomDmg
export const CARD_DEFS = {
  tebas: def('tebas', 'Tebasan Lentera', 1, 'attack', 'enemy', 'sword', { dmg: 7 }, { dmg: 10 }),
  perisai: def('perisai', 'Perisai Kayu', 1, 'skill', 'self', 'shield', { block: 7 }, { block: 10 }),
  dorong: def('dorong', 'Dorong Kabut', 1, 'attack', 'enemy', 'push', { dmg: 5, weak: 1 }, { dmg: 7, weak: 2 }),
  sabetApi: def('sabetApi', 'Sabetan Api', 1, 'attack', 'enemy', 'flame', { dmg: 9 }, { dmg: 13 }),
  beruntun: def('beruntun', 'Tebas Beruntun', 1, 'attack', 'enemy', 'multi', { dmg: 3, hits: 3 }, { dmg: 4, hits: 3 }),
  tusuk: def('tusuk', 'Tusuk Kabut', 1, 'attack', 'enemy', 'dagger', { dmg: 7, vuln: 2 }, { dmg: 9, vuln: 3 }),
  ledak: def('ledak', 'Ledak Lentera', 2, 'attack', 'all', 'burst', { dmg: 8, aoe: true }, { dmg: 12, aoe: true }),
  panah: def('panah', 'Panah Bara', 1, 'attack', 'enemy', 'arrow', { dmg: 12 }, { dmg: 16 }),
  racunDaun: def('racunDaun', 'Racun Daun', 1, 'skill', 'enemy', 'leaf', { poison: 4 }, { poison: 6 }),
  asap: def('asap', 'Tabir Asap', 1, 'skill', 'self', 'smoke', { block: 8 }, { block: 11 }),
  benteng: def('benteng', 'Benteng Akar', 2, 'skill', 'self', 'wall', { block: 14 }, { block: 19 }),
  langkah: def('langkah', 'Langkah Cepat', 0, 'skill', 'self', 'boot', { draw: 2 }, { draw: 3 }),
  teh: def('teh', 'Seruput Teh', 0, 'skill', 'self', 'tea', { energy: 1, draw: 1, exhaust: true }, { energy: 1, draw: 2, exhaust: true }),
  otot: def('otot', 'Otot Senja', 1, 'power', 'self', 'muscle', { strength: 2 }, { strength: 3 }),
  kulit: def('kulit', 'Kulit Batu', 1, 'power', 'self', 'stone', { dex: 2 }, { dex: 3 }),
  pusaran: def('pusaran', 'Pusaran Lembah', 2, 'attack', 'all', 'swirl', { dmg: 5, aoe: true, weak: 1 }, { dmg: 7, aoe: true, weak: 2 }),
  pukul: def('pukul', 'Pukul Mundur', 1, 'attack', 'enemy', 'fist', { dmg: 8, draw: 1 }, { dmg: 11, draw: 1 }),
  jarum: def('jarum', 'Jarum Racun', 1, 'attack', 'enemy', 'needle', { dmg: 3, poison: 3 }, { dmg: 5, poison: 4 }),
  semangat: def('semangat', 'Semangat Pagi', 0, 'skill', 'self', 'sun', { energy: 2, exhaust: true }, { energy: 2, draw: 1, exhaust: true }),
  serangLindung: def('serangLindung', 'Serang & Lindung', 1, 'attack', 'enemy', 'both', { dmg: 6, block: 6 }, { dmg: 8, block: 8 }),
  baraAbadi: def('baraAbadi', 'Bara Abadi', 2, 'power', 'self', 'ember', { ember: 3 }, { ember: 5 }),
  tebasBerat: def('tebasBerat', 'Tebasan Berat', 2, 'attack', 'enemy', 'axe', { dmg: 16 }, { dmg: 22 }),
  liar: def('liar', 'Kartu Liar', 1, 'attack', 'enemy', 'wild', { randomDmg: [4, 11] }, { randomDmg: [7, 14] }),
  fokus: def('fokus', 'Fokus Dalam', 1, 'skill', 'self', 'eye', { draw: 3, exhaust: true }, { draw: 3 }),
  duri: def('duri', 'Duri Penjaga', 1, 'power', 'self', 'thorn', { thorns: 3 }, { thorns: 5 }),
  sembuh: def('sembuh', 'Sembuh Kecil', 1, 'skill', 'self', 'heart', { heal: 6, exhaust: true }, { heal: 10, exhaust: true }),
  hujan: def('hujan', 'Hujan Jarum', 2, 'attack', 'all', 'rain', { dmg: 4, hits: 2, aoe: true }, { dmg: 5, hits: 2, aoe: true }),
  cermin: def('cermin', 'Cermin Kabut', 1, 'skill', 'self', 'mirror', { block: 6, draw: 1 }, { block: 9, draw: 1 }),
};

export function cardDef(card) {
  const base = CARD_DEFS[card.id];
  if (!base) throw new Error('unknown card ' + card.id);
  const fx = card.upgraded && base.up ? { ...base.fx, ...base.up } : base.fx;
  return { ...base, fx, upgraded: !!card.upgraded, displayName: base.name + (card.upgraded ? '+' : '') };
}

export function makeCard(id, upgraded) {
  return { id, upgraded: !!upgraded };
}

export function starterDeck() {
  return [
    makeCard('tebas'), makeCard('tebas'), makeCard('tebas'), makeCard('tebas'),
    makeCard('perisai'), makeCard('perisai'), makeCard('perisai'), makeCard('perisai'),
    makeCard('dorong'), makeCard('langkah'),
  ];
}

export const REWARD_POOL = [
  'sabetApi', 'beruntun', 'tusuk', 'ledak', 'panah', 'racunDaun', 'asap',
  'benteng', 'teh', 'otot', 'kulit', 'pusaran', 'pukul', 'jarum', 'semangat',
  'serangLindung', 'baraAbadi', 'tebasBerat', 'liar', 'fokus', 'duri',
  'sembuh', 'hujan', 'cermin',
];

export function rewardChoices(rng, count) {
  return rng.sample(REWARD_POOL, count).map((id) => makeCard(id));
}

export function upgradeCard(card) {
  return { id: card.id, upgraded: true };
}

export function cardText(card) {
  const d = cardDef(card);
  const fx = d.fx;
  const parts = [];
  if (fx.randomDmg) parts.push(`Serang ${fx.randomDmg[0]}–${fx.randomDmg[1]} acak.`);
  else if (fx.dmg) parts.push(`Serang ${fx.dmg}${fx.hits ? '×' + fx.hits : ''}${fx.aoe ? ' ke SEMUA' : ''}.`);
  if (fx.block) parts.push(`Blok ${fx.block}.`);
  if (fx.poison) parts.push(`Racun ${fx.poison}.`);
  if (fx.vuln) parts.push(`Rentan ${fx.vuln}.`);
  if (fx.weak) parts.push(`Lemah ${fx.weak}${fx.aoe ? ' semua' : ''}.`);
  if (fx.draw) parts.push(`Tarik ${fx.draw} kartu.`);
  if (fx.energy) parts.push(`+${fx.energy} Energi.`);
  if (fx.heal) parts.push(`Pulih ${fx.heal} HP.`);
  if (fx.strength) parts.push(`Kekuatan +${fx.strength}.`);
  if (fx.dex) parts.push(`Kelincahan +${fx.dex}.`);
  if (fx.thorns) parts.push(`Duri ${fx.thorns}: penyerang kena ${fx.thorns}.`);
  if (fx.ember) parts.push(`Tiap akhir giliran musuh kena ${fx.ember}.`);
  if (fx.exhaust) parts.push('Musnah.');
  return parts.join(' ');
}

export function typeLabel(type) {
  if (type === 'attack') return 'SERANG';
  if (type === 'power') return 'KUASA';
  return 'KEAHLIAN';
}

export const RELICS = {
  lentera: { id: 'lentera', name: 'Lentera Abadi', icon: 'lamp', text: '+1 Energi di giliran pertama tiap pertarungan.' },
  sepatu: { id: 'sepatu', name: 'Sepatu Kabut', icon: 'boot', text: 'Tarik +1 kartu di giliran pertama.' },
  batuBara: { id: 'batuBara', name: 'Batu Bara', icon: 'coal', text: 'Mulai pertarungan dengan Kekuatan +1.' },
  tehHangat: { id: 'tehHangat', name: 'Teh Hangat', icon: 'tea', text: 'Pulih 3 HP sesudah menang pertarungan.' },
  duriEmas: { id: 'duriEmas', name: 'Duri Emas', icon: 'thorn', text: 'Duri +2 permanen.' },
  petaTua: { id: 'petaTua', name: 'Peta Tua', icon: 'map', text: 'Emas hadiah +50%.' },
};

export function randomRelic(rng, ownedIds) {
  const pool = Object.keys(RELICS).filter((id) => !ownedIds.includes(id));
  if (!pool.length) return null;
  return RELICS[rng.pick(pool)];
}
