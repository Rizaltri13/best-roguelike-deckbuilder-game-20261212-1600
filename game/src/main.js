// Boot, game loop and screen routing for Dek Lembah Kabut.
// One job: own the run + UI state, translate clicks/keys into run and
// combat calls, turn combat events into floaters/sound/shake, and draw.

import { VIEW, LAYOUT } from './config.js';
import { makeRng } from './random.js';
import { cardDef } from './cards.js';
import { createRun, startRun, enterNode, syncAfterCombat, takeReward, buyShopCard, buyShopRelic, buyShopHeal, buyShopRemove, leaveShop, restHeal, restUpgrade, resolveEvent, leaveEvent, SCREEN, availableNodes } from './run.js';
import { playCard, endPlayerTurn, canPlay } from './combat.js';
import { render, handRects, enemyRects, mapNodePos, rewardRects, shopCardRects, deckGridRects, drawCard } from './render.js';
import { createInput, hitRect, hitCircle } from './input.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
canvas.width = VIEW.w;
canvas.height = VIEW.h;
const ctx = canvas.getContext('2d');

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 42) >>> 0;
const shot = params.get('shot');

const audio = createAudio();
let run = createRun(seed, makeRng(seed));
const ui = {
  time: 0,
  hoverCard: -1,
  selectedCard: -1,
  hoverEnd: false,
  hoverReward: -1,
  hoverShop: -1,
  hoverDeck: -1,
  floaters: [],
  shake: 0,
  deckOpen: false,
  helpOpen: false,
  deckBtn: null,
  skipBtn: null,
  leaveBtn: null,
  shopButtons: [],
  restButtons: [],
  eventButtons: [],
  shopRemoveMode: false,
  restUpgradeMode: false,
  pendingSync: 0,
  flyCard: null,
  frozen: false,
};

function freshRun(newSeed) {
  run = createRun(newSeed, makeRng(newSeed));
  ui.selectedCard = -1;
  ui.hoverCard = -1;
  ui.floaters = [];
  ui.deckOpen = false;
  ui.shopRemoveMode = false;
  ui.restUpgradeMode = false;
  ui.pendingSync = 0;
  startRun(run);
  audio.play('start');
}

if (shot && stageShot(run, ui, shot)) {
  ui.frozen = true;
  ui.time = 1.25;
} else {
  // Title backdrop: a staged real combat behind the title panel.
  stageShot(run, ui, 'cover');
  run.screen = SCREEN.TITLE;
  ui.selectedCard = -1;
  ui.hoverCard = -1;
}

function enemyPos(index) {
  const rects = enemyRects(run);
  const r = rects[index] || rects[0];
  return r ? { x: r.cx, y: r.cy - 60 } : { x: 880, y: 260 };
}

function processCombatEvents() {
  if (!run.combat) return;
  const events = run.combat.events.splice(0);
  for (const ev of events) {
    if (ev.kind === 'enemyDamage') {
      const idx = run.combat.enemies.indexOf(ev.enemy);
      const pos = enemyPos(idx);
      ui.floaters.push({ x: pos.x, y: pos.y, text: ev.amount > 0 ? `-${ev.amount}` : 'BLOK!', color: ev.source === 'racun' ? '#8fe388' : '#ff6b5e', t: 0 });
      ui.shake = Math.max(ui.shake, ev.amount >= 10 ? 7 : 3);
      audio.play(ev.source === 'racun' ? 'poison' : 'hit');
    } else if (ev.kind === 'playerDamage') {
      ui.floaters.push({ x: LAYOUT.playerX, y: 230, text: ev.amount > 0 ? `-${ev.amount}` : 'BLOK!', color: ev.amount > 0 ? '#ff6b5e' : '#57b6e8', t: 0 });
      if (ev.amount > 0) { ui.shake = Math.max(ui.shake, 6); audio.play('hurt'); } else audio.play('block');
    } else if (ev.kind === 'playerBlock') {
      ui.floaters.push({ x: LAYOUT.playerX, y: 250, text: `Blok ${ev.amount}`, color: '#57b6e8', t: 0 });
      audio.play('block');
    } else if (ev.kind === 'playerHeal') {
      ui.floaters.push({ x: LAYOUT.playerX, y: 250, text: `+${ev.amount} HP`, color: '#63d68a', t: 0 });
    } else if (ev.kind === 'enemyDown') {
      const idx = run.combat.enemies.indexOf(ev.enemy);
      const pos = enemyPos(idx);
      ui.floaters.push({ x: pos.x, y: pos.y - 30, text: 'KALAH!', color: '#ffd166', t: 0 });
    } else if (ev.kind === 'enrage') {
      const idx = run.combat.enemies.indexOf(ev.enemy);
      const pos = enemyPos(idx);
      ui.floaters.push({ x: pos.x, y: pos.y - 40, text: 'RAJA MENGAMUK!', color: '#b388ff', t: 0 });
      run.message = 'Raja Kabut mengamuk: Kekuatan +3!';
    } else if (ev.kind === 'cardPlayed') {
      audio.play('card');
    } else if (ev.kind === 'victory') {
      audio.play('win');
    } else if (ev.kind === 'playerDown') {
      audio.play('lose');
    }
  }
  if (run.combat && run.combat.over) ui.pendingSync = Math.max(ui.pendingSync, 1.0);
}

function tryPlayCard(handIndex, targetIndex) {
  if (!run.combat) return false;
  const card = run.combat.hand[handIndex];
  if (!card) return false;
  const rects = handRects(run, ui);
  const from = rects[handIndex];
  const result = playCard(run.combat, handIndex, targetIndex);
  if (!result.ok) {
    audio.play('error');
    run.message = result.reason === 'energi' ? 'Energi tidak cukup!' : 'Pilih musuh yang masih hidup.';
    return false;
  }
  run.cardsPlayed++;
  ui.selectedCard = -1;
  ui.hoverCard = -1;
  if (from) {
    const to = targetIndex >= 0 ? enemyPos(targetIndex) : { x: LAYOUT.playerX, y: 320 };
    ui.flyCard = { card, x: from.x, y: from.y, tx: to.x - 40, ty: to.y - 60, t: 0 };
  }
  processCombatEvents();
  return true;
}

function clickCard(handIndex) {
  if (!run.combat) return;
  const card = run.combat.hand[handIndex];
  if (!card) return;
  const d = cardDef(card);
  if (!canPlay(run.combat, handIndex)) {
    audio.play('error');
    run.message = 'Energi tidak cukup untuk kartu itu.';
    return;
  }
  if (d.target === 'enemy') {
    if (ui.selectedCard === handIndex) {
      ui.selectedCard = -1;
    } else {
      ui.selectedCard = handIndex;
      audio.play('select');
      run.message = `Pilih musuh untuk ${d.displayName}.`;
    }
    return;
  }
  tryPlayCard(handIndex, -1);
}

function endTurn() {
  if (!run.combat || run.combat.over) return;
  ui.selectedCard = -1;
  endPlayerTurn(run.combat, run);
  audio.play('turn');
  processCombatEvents();
  if (!run.combat.over) run.message = `Giliran ${run.combat.turn} — baca NIAT MUSUH!`;
}

function onClick(x, y) {
  audio.unlock();
  if (ui.helpOpen) { ui.helpOpen = false; return; }
  if (ui.restUpgradeMode) {
    const rects = deckGridRects(run);
    for (const r of rects) if (hitRect(x, y, r)) { if (restUpgrade(run, r.index)) audio.play('coin'); ui.restUpgradeMode = false; return; }
    return;
  }
  if (ui.shopRemoveMode) {
    const rects = deckGridRects(run);
    for (const r of rects) if (hitRect(x, y, r)) { if (buyShopRemove(run, r.index)) audio.play('coin'); else audio.play('error'); ui.shopRemoveMode = false; return; }
    return;
  }
  if (ui.deckOpen) { ui.deckOpen = false; return; }
  if (run.screen === SCREEN.TITLE || run.screen === SCREEN.WIN || run.screen === SCREEN.LOSE) {
    freshRun((seed + Math.floor(Math.random() * 100000)) >>> 0);
    return;
  }
  if (hitRect(x, y, ui.deckBtn)) { ui.deckOpen = true; return; }
  if (run.screen === SCREEN.MAP) {
    for (const node of availableNodes(run)) {
      const pos = mapNodePos(node);
      if (hitCircle(x, y, pos.x, pos.y, 40)) {
        if (enterNode(run, node.id)) audio.play('select');
        return;
      }
    }
    return;
  }
  if (run.screen === SCREEN.COMBAT && run.combat) {
    if (hitRect(x, y, LAYOUT.endTurn)) { endTurn(); return; }
    const rects = handRects(run, ui);
    for (let i = rects.length - 1; i >= 0; i--) {
      if (hitRect(x, y, rects[i])) { clickCard(i); return; }
    }
    if (ui.selectedCard >= 0) {
      const erects = enemyRects(run);
      for (const r of erects) {
        if (r.enemy.alive && hitRect(x, y, r)) { tryPlayCard(ui.selectedCard, r.index); return; }
      }
    }
    return;
  }
  if (run.screen === SCREEN.REWARD && run.reward) {
    const rects = rewardRects();
    for (const r of rects) if (hitRect(x, y, r)) { takeReward(run, r.index); audio.play('coin'); return; }
    if (hitRect(x, y, ui.skipBtn)) { takeReward(run, -1); return; }
    return;
  }
  if (run.screen === SCREEN.SHOP && run.shop) {
    const rects = shopCardRects();
    for (const r of rects) if (hitRect(x, y, r)) { if (buyShopCard(run, r.index)) audio.play('coin'); else audio.play('error'); return; }
    for (const b of ui.shopButtons) {
      if (hitRect(x, y, b)) {
        if (b.id === 'relic') { if (buyShopRelic(run)) audio.play('coin'); else audio.play('error'); }
        else if (b.id === 'heal') { if (buyShopHeal(run)) audio.play('coin'); else audio.play('error'); }
        else if (b.id === 'remove') ui.shopRemoveMode = true;
        return;
      }
    }
    if (hitRect(x, y, ui.leaveBtn)) leaveShop(run);
    return;
  }
  if (run.screen === SCREEN.REST) {
    for (const b of ui.restButtons) {
      if (hitRect(x, y, b)) {
        if (b.id === 'heal') { restHeal(run); audio.play('coin'); }
        else ui.restUpgradeMode = true;
        return;
      }
    }
    return;
  }
  if (run.screen === SCREEN.EVENT && run.event) {
    if (run.event.resolved) { if (hitRect(x, y, ui.leaveBtn)) leaveEvent(run); return; }
    for (const b of ui.eventButtons) if (hitRect(x, y, b)) { resolveEvent(run, b.index); audio.play('select'); return; }
  }
}

function onMove(x, y) {
  ui.hoverEnd = hitRect(x, y, LAYOUT.endTurn);
  ui.hoverCard = -1;
  ui.hoverReward = -1;
  ui.hoverShop = -1;
  ui.hoverDeck = -1;
  if (ui.deckOpen || ui.restUpgradeMode || ui.shopRemoveMode) {
    const rects = deckGridRects(run);
    rects.forEach((r, i) => { if (hitRect(x, y, r)) ui.hoverDeck = i; });
    return;
  }
  if (run.screen === SCREEN.COMBAT && run.combat) {
    const rects = handRects(run, ui);
    for (let i = rects.length - 1; i >= 0; i--) if (hitRect(x, y, rects[i])) { ui.hoverCard = i; break; }
  }
  if (run.screen === SCREEN.REWARD) rewardRects().forEach((r, i) => { if (hitRect(x, y, r)) ui.hoverReward = i; });
  if (run.screen === SCREEN.SHOP) shopCardRects().forEach((r, i) => { if (hitRect(x, y, r)) ui.hoverShop = i; });
}

function onKey(action) {
  audio.unlock();
  if (action === 'help') { ui.helpOpen = !ui.helpOpen; return; }
  if (action === 'mute') { audio.toggleMute(); return; }
  if (action === 'escape') {
    if (ui.helpOpen) ui.helpOpen = false;
    else if (ui.deckOpen) ui.deckOpen = false;
    else if (ui.restUpgradeMode) ui.restUpgradeMode = false;
    else if (ui.shopRemoveMode) ui.shopRemoveMode = false;
    else ui.selectedCard = -1;
    return;
  }
  if (action === 'deck') {
    if (run.screen !== SCREEN.TITLE) ui.deckOpen = !ui.deckOpen;
    return;
  }
  if (action === 'restart') {
    if (run.screen !== SCREEN.TITLE) freshRun((seed + Math.floor(Math.random() * 100000)) >>> 0);
    return;
  }
  if (run.screen === SCREEN.TITLE || run.screen === SCREEN.WIN || run.screen === SCREEN.LOSE) {
    if (action === 'end') freshRun((seed + Math.floor(Math.random() * 100000)) >>> 0);
    return;
  }
  if (action.startsWith('card')) {
    const n = Number(action.slice(4)) - 1;
    if (run.screen === SCREEN.COMBAT) clickCard(n);
    else if (run.screen === SCREEN.REWARD && run.reward && run.reward.choices[n]) { takeReward(run, n); audio.play('coin'); }
    else if (run.screen === SCREEN.EVENT && run.event && !run.event.resolved) resolveEvent(run, n);
    return;
  }
  if (action === 'end') {
    if (run.screen === SCREEN.COMBAT) endTurn();
    else if (run.screen === SCREEN.SHOP) leaveShop(run);
    else if (run.screen === SCREEN.EVENT && run.event && run.event.resolved) leaveEvent(run);
    return;
  }
  if (action === 'skip' && run.screen === SCREEN.REWARD) { takeReward(run, -1); return; }
  if ((action === 'left' || action === 'right') && run.screen === SCREEN.COMBAT && run.combat) {
    const n = run.combat.hand.length;
    if (!n) return;
    const cur = ui.selectedCard >= 0 ? ui.selectedCard : ui.hoverCard >= 0 ? ui.hoverCard : 0;
    const next = (cur + (action === 'right' ? 1 : -1) + n) % n;
    clickCard(next);
  }
}

createInput(canvas, { onClick, onMove, onKey });

let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!ui.frozen) {
    ui.time += dt;
    for (const f of ui.floaters) f.t += dt;
    ui.floaters = ui.floaters.filter((f) => f.t < 1.15);
    ui.shake = Math.max(0, ui.shake - dt * 26);
    if (ui.flyCard) {
      ui.flyCard.t += dt * 3.2;
      if (ui.flyCard.t >= 1) ui.flyCard = null;
    }
    if (ui.pendingSync > 0) {
      ui.pendingSync -= dt;
      if (ui.pendingSync <= 0) {
        syncAfterCombat(run);
        ui.selectedCard = -1;
        if (run.screen === SCREEN.REWARD) audio.play('coin');
      }
    }
  }
  render(ctx, run, ui);
  if (ui.flyCard) {
    const f = ui.flyCard;
    const ease = 1 - Math.pow(1 - f.t, 3);
    const x = f.x + (f.tx - f.x) * ease;
    const y = f.y + (f.ty - f.y) * ease - Math.sin(f.t * Math.PI) * 40;
    const scale = 1 - f.t * 0.45;
    drawCard(ctx, f.card, x, y, 152 * scale, 214 * scale, { raised: true });
  }
}
requestAnimationFrame(frame);

window.__dek = {
  get run() { return run; },
  ui,
  freshRun,
  state() {
    const c = run.combat;
    return {
      screen: run.screen,
      hp: run.hp,
      maxHp: run.maxHp,
      gold: run.gold,
      deck: run.deck.length,
      relics: run.relics.slice(),
      currentNodeId: run.currentNodeId,
      choices: availableNodes(run).map((n) => ({ id: n.id, type: n.type, ...mapNodePos(n) })),
      combat: c ? {
        turn: c.turn,
        energy: c.energy,
        hand: c.hand.map((card) => cardDef(card).displayName),
        handCosts: c.hand.map((card) => cardDef(card).cost),
        handTargets: c.hand.map((card) => cardDef(card).target),
        enemies: c.enemies.map((e) => ({ name: e.name, hp: e.hp, maxHp: e.maxHp, alive: e.alive, block: e.block, poison: e.poison, vuln: e.vuln, intent: e.intent ? e.intent.kind : null })),
        playerBlock: c.player.block,
        playerHp: c.player.hp,
        draw: c.drawPile.length,
        discard: c.discardPile.length,
        over: c.over,
        won: c.won,
      } : null,
      reward: run.reward ? { gold: run.reward.gold, choices: run.reward.choices.map((card) => cardDef(card).displayName) } : null,
      selectedCard: ui.selectedCard,
      battlesWon: run.battlesWon,
    };
  },
  layout() {
    return {
      hand: handRects(run, ui),
      enemies: enemyRects(run).map((r) => ({ x: r.x, y: r.y, w: r.w, h: r.h, cx: r.cx, cy: r.cy, index: r.index })),
      endTurn: LAYOUT.endTurn,
      reward: rewardRects(),
      skip: ui.skipBtn,
      choices: availableNodes(run).map((n) => ({ id: n.id, type: n.type, ...mapNodePos(n) })),
      shop: shopCardRects(),
      leave: ui.leaveBtn,
      rest: ui.restButtons,
      event: ui.eventButtons,
      deckBtn: ui.deckBtn,
    };
  },
  click: onClick,
  key: onKey,
};
