// Turn-based combat engine for Dek Lembah Kabut.
// One job: cards, energy, block, statuses and enemy intents resolve here,
// with no drawing code, so Node tests can drive the exact same rules.

import { cardDef } from './cards.js';
import { chooseIntent, advanceIntent } from './enemies.js';

export function makePlayerState(run) {
  return {
    hp: run.hp,
    maxHp: run.maxHp,
    block: 0,
    strength: run.relics.includes('batuBara') ? 1 : 0,
    dex: 0,
    thorns: run.relics.includes('duriEmas') ? 2 : 0,
    ember: 0,
    vuln: 0,
    weak: 0,
    poison: 0,
  };
}

export function createCombat(run, enemies, rng) {
  const combat = {
    rng,
    player: makePlayerState(run),
    enemies,
    drawPile: rng.shuffle(run.deck.map((c) => ({ ...c }))),
    hand: [],
    discardPile: [],
    exhaustPile: [],
    energy: 0,
    maxEnergy: 3,
    turn: 0,
    over: false,
    won: false,
    log: [],
    events: [],
  };
  for (const foe of enemies) chooseIntent(foe);
  startPlayerTurn(combat, run);
  return combat;
}

export function drawCards(combat, count) {
  let drawn = 0;
  for (let i = 0; i < count; i++) {
    if (!combat.drawPile.length) {
      if (!combat.discardPile.length) break;
      combat.drawPile = combat.rng.shuffle(combat.discardPile);
      combat.discardPile = [];
      combat.events.push({ kind: 'reshuffle' });
    }
    combat.hand.push(combat.drawPile.pop());
    drawn++;
  }
  return drawn;
}

export function startPlayerTurn(combat, run) {
  combat.turn++;
  const p = combat.player;
  p.block = 0;
  if (p.poison > 0) {
    damagePlayer(combat, p.poison, 'racun');
    p.poison--;
    if (combat.over) return;
  }
  let energy = combat.maxEnergy;
  let draw = 5;
  if (combat.turn === 1 && run) {
    if (run.relics.includes('lentera')) energy += 1;
    if (run.relics.includes('sepatu')) draw += 1;
  }
  combat.energy = energy;
  drawCards(combat, draw);
  combat.events.push({ kind: 'turnStart', turn: combat.turn });
}

export function attackDamage(combat, base, target) {
  let dmg = base + combat.player.strength;
  if (combat.player.weak > 0) dmg = Math.floor(dmg * 0.75);
  if (target && target.vuln > 0) dmg = Math.floor(dmg * 1.5);
  return Math.max(0, dmg);
}

export function damageEnemy(combat, enemy, amount, source) {
  if (!enemy.alive) return 0;
  const blocked = Math.min(enemy.block, amount);
  enemy.block -= blocked;
  const dealt = amount - blocked;
  enemy.hp -= dealt;
  combat.events.push({ kind: 'enemyDamage', enemy, amount: dealt, blocked, source: source || 'kartu' });
  if (enemy.hp <= 0) {
    enemy.hp = 0;
    enemy.alive = false;
    combat.events.push({ kind: 'enemyDown', enemy });
    checkWin(combat);
  } else if (enemy.tier === 'boss' && !enemy.enraged && enemy.hp <= enemy.maxHp / 2) {
    enemy.enraged = true;
    enemy.strength += 3;
    combat.events.push({ kind: 'enrage', enemy });
  }
  return dealt;
}

export function damagePlayer(combat, amount, source) {
  const p = combat.player;
  const blocked = Math.min(p.block, amount);
  p.block -= blocked;
  const dealt = amount - blocked;
  p.hp -= dealt;
  combat.events.push({ kind: 'playerDamage', amount: dealt, blocked, source: source || 'musuh' });
  if (p.hp <= 0) {
    p.hp = 0;
    combat.over = true;
    combat.won = false;
    combat.events.push({ kind: 'playerDown' });
  }
  return dealt;
}

function checkWin(combat) {
  if (combat.enemies.every((e) => !e.alive)) {
    combat.over = true;
    combat.won = true;
    combat.events.push({ kind: 'victory' });
  }
}

export function canPlay(combat, handIndex) {
  if (combat.over) return false;
  const card = combat.hand[handIndex];
  if (!card) return false;
  return cardDef(card).cost <= combat.energy;
}

export function playCard(combat, handIndex, targetIndex) {
  if (!canPlay(combat, handIndex)) return { ok: false, reason: 'energi' };
  const card = combat.hand[handIndex];
  const d = cardDef(card);
  const fx = d.fx;
  const needsTarget = d.target === 'enemy';
  let target = null;
  if (needsTarget) {
    target = combat.enemies[targetIndex];
    if (!target || !target.alive) return { ok: false, reason: 'target' };
  }
  combat.energy -= d.cost;
  combat.hand.splice(handIndex, 1);
  const p = combat.player;

  const targets = d.target === 'all' ? combat.enemies.filter((e) => e.alive) : target ? [target] : [];
  if (fx.dmg || fx.randomDmg) {
    const hits = fx.hits || 1;
    for (const foe of targets) {
      for (let h = 0; h < hits; h++) {
        if (!foe.alive) break;
        const base = fx.randomDmg ? combat.rng.int(fx.randomDmg[0], fx.randomDmg[1]) : fx.dmg;
        damageEnemy(combat, foe, attackDamage(combat, base, foe), d.displayName);
      }
    }
  }
  for (const foe of targets) {
    if (!foe.alive) continue;
    if (fx.poison) foe.poison += fx.poison;
    if (fx.vuln) foe.vuln += fx.vuln;
    if (fx.weak) foe.weak += fx.weak;
  }
  if (fx.block) {
    p.block += fx.block + p.dex;
    combat.events.push({ kind: 'playerBlock', amount: fx.block + p.dex });
  }
  if (fx.strength) p.strength += fx.strength;
  if (fx.dex) p.dex += fx.dex;
  if (fx.thorns) p.thorns += fx.thorns;
  if (fx.ember) p.ember += fx.ember;
  if (fx.heal) {
    p.hp = Math.min(p.maxHp, p.hp + fx.heal);
    combat.events.push({ kind: 'playerHeal', amount: fx.heal });
  }
  if (fx.energy) combat.energy += fx.energy;
  if (fx.draw) drawCards(combat, fx.draw);

  if (fx.exhaust || d.type === 'power') combat.exhaustPile.push(card);
  else combat.discardPile.push(card);
  combat.events.push({ kind: 'cardPlayed', card, name: d.displayName });
  checkWin(combat);
  return { ok: true };
}

export function endPlayerTurn(combat, run) {
  if (combat.over) return;
  const p = combat.player;
  if (p.ember > 0) {
    for (const foe of combat.enemies.filter((e) => e.alive)) damageEnemy(combat, foe, p.ember, 'bara');
    if (combat.over) return;
  }
  combat.discardPile.push(...combat.hand);
  combat.hand = [];
  if (p.vuln > 0) p.vuln--;
  if (p.weak > 0) p.weak--;
  enemyTurn(combat);
  if (!combat.over) startPlayerTurn(combat, run);
}

export function enemyTurn(combat) {
  for (const foe of combat.enemies) {
    if (combat.over) return;
    if (!foe.alive) continue;
    if (foe.poison > 0) {
      damageEnemy(combat, foe, foe.poison, 'racun');
      foe.poison--;
      if (!foe.alive) continue;
    }
    foe.block = 0;
    const intent = foe.intent || chooseIntent(foe);
    if (intent.kind === 'attack') {
      const hits = intent.hits || 1;
      for (let h = 0; h < hits; h++) {
        let dmg = Math.max(0, intent.dmg + foe.strength);
        if (foe.weak > 0) dmg = Math.floor(dmg * 0.75);
        if (combat.player.vuln > 0) dmg = Math.floor(dmg * 1.5);
        damagePlayer(combat, dmg, foe.name);
        if (combat.player.thorns > 0 && foe.alive) damageEnemy(combat, foe, combat.player.thorns, 'duri');
        if (combat.over) return;
      }
    } else if (intent.kind === 'block') {
      foe.block += intent.block;
      combat.events.push({ kind: 'enemyBlock', enemy: foe, amount: intent.block });
    } else if (intent.kind === 'buff') {
      foe.strength += intent.strength;
      combat.events.push({ kind: 'enemyBuff', enemy: foe, amount: intent.strength });
    } else if (intent.kind === 'debuff') {
      if (intent.weak) combat.player.weak += intent.weak;
      if (intent.vuln) combat.player.vuln += intent.vuln;
      combat.events.push({ kind: 'playerDebuff', enemy: foe });
    } else if (intent.kind === 'poison') {
      combat.player.poison += intent.poison;
      combat.events.push({ kind: 'playerPoison', enemy: foe, amount: intent.poison });
    }
    if (foe.vuln > 0) foe.vuln--;
    if (foe.weak > 0) foe.weak--;
    advanceIntent(foe);
  }
}

export function aliveEnemies(combat) {
  return combat.enemies.filter((e) => e.alive);
}

export function deckCounts(combat) {
  return {
    draw: combat.drawPile.length,
    hand: combat.hand.length,
    discard: combat.discardPile.length,
    exhaust: combat.exhaustPile.length,
    total: combat.drawPile.length + combat.hand.length + combat.discardPile.length + combat.exhaustPile.length,
  };
}
