// Run state machine for Dek Lembah Kabut.
// One job: one whole run — map travel, battles, rewards, shop, rest,
// events, relics, and the win/lose endings — with no drawing code.

import { PLAYER, REWARD, SHOP, REST } from './config.js';
import { starterDeck, rewardChoices, upgradeCard, randomRelic, RELICS, makeCard, REWARD_POOL } from './cards.js';
import { generateMap, nextChoices } from './mapgen.js';
import { encounterFor } from './enemies.js';
import { createCombat } from './combat.js';

export const SCREEN = {
  TITLE: 'title',
  MAP: 'map',
  COMBAT: 'combat',
  REWARD: 'reward',
  SHOP: 'shop',
  REST: 'rest',
  EVENT: 'event',
  DECK: 'deck',
  WIN: 'win',
  LOSE: 'lose',
  HELP: 'help',
};

export const EVENTS = [
  {
    id: 'sumur',
    title: 'Sumur Bercahaya',
    text: 'Air sumur berkilau. Minum untuk pulih, atau celupkan lentera untuk emas.',
    choices: [
      { label: 'Minum — pulih 14 HP', apply: (run) => { run.hp = Math.min(run.maxHp, run.hp + 14); return 'HP pulih 14.'; } },
      { label: 'Celupkan lentera — +45 emas', apply: (run) => { run.gold += 45; return '+45 emas.'; } },
    ],
  },
  {
    id: 'pedagang',
    title: 'Pedagang Bayangan',
    text: 'Sosok berkerudung menawarkan kartu langka… bayar dengan darah atau emas.',
    choices: [
      { label: 'Bayar 8 HP — kartu acak', apply: (run, rng) => { run.hp = Math.max(1, run.hp - 8); const c = makeCard(rng.pick(REWARD_POOL)); run.deck.push(c); return 'Kartu baru masuk dek.'; } },
      { label: 'Bayar 40 emas — kartu acak', apply: (run, rng) => { if (run.gold < 40) return 'Emas tidak cukup.'; run.gold -= 40; run.deck.push(makeCard(rng.pick(REWARD_POOL))); return 'Kartu baru masuk dek.'; } },
    ],
  },
  {
    id: 'judi',
    title: 'Dadu Kabut',
    text: 'Dadu batu di atas tunggul. Lempar: menang dapat emas besar, kalah kehilangan HP.',
    choices: [
      { label: 'Lempar dadu — 50/50', apply: (run, rng) => { if (rng.chance(0.5)) { run.gold += 70; return 'Menang! +70 emas.'; } run.hp = Math.max(1, run.hp - 10); return 'Kalah. -10 HP.'; } },
      { label: 'Pergi saja', apply: () => 'Kamu melanjutkan perjalanan.' },
    ],
  },
  {
    id: 'altar',
    title: 'Altar Akar',
    text: 'Akar tua berdenyut. Persembahkan kartu untuk meng-upgrade kartu lain.',
    choices: [
      { label: 'Upgrade 1 kartu acak', apply: (run, rng) => { const idxs = run.deck.map((c, i) => (c.upgraded ? -1 : i)).filter((i) => i >= 0); if (!idxs.length) return 'Semua kartu sudah ter-upgrade.'; const i = rng.pick(idxs); run.deck[i] = upgradeCard(run.deck[i]); return 'Satu kartu ter-upgrade!'; } },
      { label: 'Berdoa — pulih 8 HP', apply: (run) => { run.hp = Math.min(run.maxHp, run.hp + 8); return 'HP pulih 8.'; } },
    ],
  },
];

export function createRun(seed, rng) {
  const run = {
    seed,
    rng,
    hp: PLAYER.maxHp,
    maxHp: PLAYER.maxHp,
    gold: PLAYER.startGold,
    deck: starterDeck(),
    relics: [],
    map: generateMap(rng),
    currentNodeId: 'start',
    screen: SCREEN.TITLE,
    combat: null,
    combatTier: 'battle',
    reward: null,
    shop: null,
    event: null,
    message: '',
    battlesWon: 0,
    floorsCleared: 0,
    cardsPlayed: 0,
    started: false,
  };
  return run;
}

export function startRun(run) {
  run.started = true;
  run.screen = SCREEN.MAP;
  run.message = 'Pilih ruangan berikutnya di peta.';
}

export function currentNode(run) {
  return run.map.byId.get(run.currentNodeId);
}

export function availableNodes(run) {
  return nextChoices(run.map, run.currentNodeId);
}

export function enterNode(run, nodeId) {
  const node = run.map.byId.get(nodeId);
  if (!node) return false;
  if (!availableNodes(run).some((n) => n.id === nodeId)) return false;
  run.currentNodeId = nodeId;
  node.visited = true;
  run.floorsCleared = Math.max(run.floorsCleared, node.floor + 1);
  if (node.type === 'battle' || node.type === 'elite' || node.type === 'boss') {
    run.combatTier = node.type;
    const foes = encounterFor(run.rng, node.type, node.floor + 1);
    run.combat = createCombat(run, foes, run.rng);
    run.screen = SCREEN.COMBAT;
    run.message = node.type === 'boss' ? 'RAJA KABUT menghadang!' : node.type === 'elite' ? 'Musuh ELITE!' : 'Pertarungan dimulai!';
  } else if (node.type === 'shop') {
    run.shop = makeShop(run);
    run.screen = SCREEN.SHOP;
  } else if (node.type === 'rest') {
    run.screen = SCREEN.REST;
  } else if (node.type === 'event') {
    run.event = { def: run.rng.pick(EVENTS), resolved: '' };
    run.screen = SCREEN.EVENT;
  }
  return true;
}

export function syncAfterCombat(run) {
  if (!run.combat) return;
  run.hp = run.combat.player.hp;
  if (run.combat.over && !run.combat.won) {
    run.screen = SCREEN.LOSE;
    return;
  }
  if (run.combat.over && run.combat.won) {
    run.battlesWon++;
    run.hp = Math.min(run.maxHp, run.hp + 2); // lentera menghangatkan sesudah bertarung
    if (run.relics.includes('tehHangat')) run.hp = Math.min(run.maxHp, run.hp + 3);
    if (run.combatTier === 'boss') {
      run.screen = SCREEN.WIN;
      return;
    }
    let gold = run.combatTier === 'elite'
      ? run.rng.int(REWARD.eliteGoldMin, REWARD.eliteGoldMax)
      : run.rng.int(REWARD.battleGoldMin, REWARD.battleGoldMax);
    if (run.relics.includes('petaTua')) gold = Math.round(gold * 1.5);
    run.gold += gold;
    run.reward = {
      gold,
      choices: rewardChoices(run.rng, REWARD.cardChoices),
      relic: run.combatTier === 'elite' ? randomRelic(run.rng, run.relics) : null,
    };
    if (run.reward.relic) run.relics.push(run.reward.relic.id);
    run.screen = SCREEN.REWARD;
  }
}

export function takeReward(run, index) {
  if (!run.reward) return false;
  if (index >= 0 && run.reward.choices[index]) run.deck.push(run.reward.choices[index]);
  run.reward = null;
  run.combat = null;
  run.screen = SCREEN.MAP;
  run.message = 'Pilih ruangan berikutnya.';
  return true;
}

export function makeShop(run) {
  const cards = run.rng.sample(REWARD_POOL, SHOP.cardCount).map((id) => ({
    card: makeCard(id),
    price: run.rng.int(40, 95),
    sold: false,
  }));
  const relic = randomRelic(run.rng, run.relics);
  return { cards, relic: relic ? { def: relic, price: SHOP.relicPrice, sold: false } : null, healed: false, removed: false };
}

export function buyShopCard(run, index) {
  const item = run.shop && run.shop.cards[index];
  if (!item || item.sold || run.gold < item.price) return false;
  run.gold -= item.price;
  item.sold = true;
  run.deck.push(item.card);
  return true;
}

export function buyShopRelic(run) {
  const item = run.shop && run.shop.relic;
  if (!item || item.sold || run.gold < item.price) return false;
  run.gold -= item.price;
  item.sold = true;
  run.relics.push(item.def.id);
  return true;
}

export function buyShopHeal(run) {
  if (!run.shop || run.shop.healed || run.gold < SHOP.healPrice) return false;
  run.gold -= SHOP.healPrice;
  run.shop.healed = true;
  run.hp = Math.min(run.maxHp, run.hp + SHOP.healAmount);
  return true;
}

export function buyShopRemove(run, deckIndex) {
  if (!run.shop || run.shop.removed || run.gold < SHOP.removePrice) return false;
  if (!run.deck[deckIndex] || run.deck.length <= 5) return false;
  run.gold -= SHOP.removePrice;
  run.shop.removed = true;
  run.deck.splice(deckIndex, 1);
  return true;
}

export function leaveShop(run) {
  run.shop = null;
  run.screen = SCREEN.MAP;
}

export function restHeal(run) {
  const amount = Math.round(run.maxHp * REST.healFraction);
  run.hp = Math.min(run.maxHp, run.hp + amount);
  run.screen = SCREEN.MAP;
  return amount;
}

export function restUpgrade(run, deckIndex) {
  const card = run.deck[deckIndex];
  if (!card || card.upgraded) return false;
  run.deck[deckIndex] = upgradeCard(card);
  run.screen = SCREEN.MAP;
  return true;
}

export function resolveEvent(run, choiceIndex) {
  if (!run.event || run.event.resolved) return '';
  const choice = run.event.def.choices[choiceIndex];
  if (!choice) return '';
  run.event.resolved = choice.apply(run, run.rng);
  return run.event.resolved;
}

export function leaveEvent(run) {
  run.event = null;
  run.screen = SCREEN.MAP;
}

export function relicNames(run) {
  return run.relics.map((id) => RELICS[id]).filter(Boolean);
}

export function runScore(run) {
  return run.battlesWon * 100 + run.floorsCleared * 40 + run.gold + run.deck.length * 5 + (run.screen === SCREEN.WIN ? 500 : 0);
}
