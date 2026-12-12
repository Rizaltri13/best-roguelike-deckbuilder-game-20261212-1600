// Staged screenshot states for Dek Lembah Kabut.
// One job: ?shot=cover|combat|map|reward builds a real mid-run state
// through the game's own run/combat code so screenshots are true renders.

import { makeCard } from './cards.js';
import { makeEnemy, chooseIntent } from './enemies.js';
import { createCombat } from './combat.js';
import { SCREEN, enterNode, availableNodes } from './run.js';

function stageCombat(run, foeIds, handIds, opts) {
  const o = opts || {};
  run.started = true;
  run.hp = o.hp ?? 64;
  run.gold = o.gold ?? 87;
  run.deck = [
    makeCard('tebas'), makeCard('tebas', true), makeCard('perisai'), makeCard('perisai'),
    makeCard('dorong'), makeCard('langkah'), makeCard('tusuk'), makeCard('beruntun'),
    makeCard('sabetApi'), makeCard('asap'), makeCard('racunDaun'), makeCard('pukul'),
  ];
  const foes = foeIds.map((id) => makeEnemy(id, run.rng, 3));
  run.combat = createCombat(run, foes, run.rng);
  const combat = run.combat;
  combat.hand = handIds.map((id) => makeCard(id, id === 'tebas'));
  combat.drawPile = run.deck.slice(0, o.draw ?? 5).map((c) => ({ ...c }));
  combat.discardPile = run.deck.slice(0, o.discard ?? 2).map((c) => ({ ...c }));
  combat.turn = o.turn ?? 1;
  combat.energy = o.energy ?? 3;
  combat.player.hp = run.hp;
  combat.player.block = o.block ?? 0;
  combat.player.strength = o.strength ?? 0;
  foes.forEach((foe, i) => {
    if (o.foeHp && o.foeHp[i] != null) foe.hp = o.foeHp[i];
    if (o.foeVuln && o.foeVuln[i]) foe.vuln = o.foeVuln[i];
    if (o.foePoison && o.foePoison[i]) foe.poison = o.foePoison[i];
    if (o.foeBlock && o.foeBlock[i]) foe.block = o.foeBlock[i];
    if (o.moveIndex && o.moveIndex[i] != null) foe.moveIndex = o.moveIndex[i];
    chooseIntent(foe);
  });
  run.screen = SCREEN.COMBAT;
  run.message = o.message || 'Baca NIAT MUSUH, lalu mainkan kartumu!';
  return combat;
}

export function stageShot(run, ui, name) {
  if (name === 'cover') {
    stageCombat(run, ['serigala', 'penyihir'], ['tebas', 'perisai', 'tusuk', 'beruntun', 'langkah'], {
      hp: 64, gold: 87, turn: 2, energy: 3, draw: 5, discard: 2,
      foeHp: [24, 32], moveIndex: [1, 0],
      message: 'Serigala akan menyerang 9 — blok atau habisi dia!',
    });
    run.currentNodeId = run.map.floors[1][0].id;
    run.map.floors[0].forEach((n) => { n.visited = true; });
    run.currentNodeId = run.map.floors[1][0].id;
    run.map.byId.get(run.currentNodeId).visited = true;
    run.floorsCleared = 2;
    ui.selectedCard = 2;
    ui.hoverCard = 2;
    return true;
  }
  if (name === 'combat') {
    stageCombat(run, ['golem', 'kelelawar'], ['sabetApi', 'asap', 'racunDaun', 'pukul', 'teh'], {
      hp: 51, gold: 132, turn: 3, energy: 2, block: 8, strength: 1, draw: 3, discard: 4,
      foeHp: [27, 15], foeVuln: [2, 0], foePoison: [3, 0], foeBlock: [0, 0], moveIndex: [0, 0],
      message: 'Rentan + Racun bekerja — seranganmu makin sakit!',
    });
    run.relics = ['lentera', 'batuBara'];
    run.currentNodeId = run.map.floors[3][0].id;
    run.map.byId.get(run.currentNodeId).visited = true;
    run.floorsCleared = 4;
    ui.floaters = [
      { x: 660, y: 218, text: '-12', color: '#ff6b5e', t: 0.25 },
      { x: 580, y: 278, text: '-3 racun', color: '#8fe388', t: 0.45 },
      { x: 1010, y: 218, text: '-9', color: '#ff6b5e', t: 0.1 },
      { x: 250, y: 218, text: 'Blok 8', color: '#57b6e8', t: 0.35 },
    ];
    ui.selectedCard = 0;
    return true;
  }
  if (name === 'map') {
    run.started = true;
    run.hp = 58;
    run.gold = 154;
    run.deck.push(makeCard('tusuk'), makeCard('ledak'), makeCard('otot'));
    run.relics = ['lentera', 'petaTua'];
    // walk a real path through the generated map to floor 4
    let guard = 0;
    while (guard++ < 12) {
      const node = run.map.byId.get(run.currentNodeId);
      if (node.floor >= 3) break;
      const choices = availableNodes(run);
      if (!choices.length) break;
      const pick = choices.find((c) => c.next.length >= 2) || choices[0];
      run.currentNodeId = pick.id;
      pick.visited = true;
      run.floorsCleared = Math.max(run.floorsCleared, pick.floor + 1);
    }
    run.screen = SCREEN.MAP;
    run.combat = null;
    run.message = '';
    return true;
  }
  if (name === 'reward') {
    run.started = true;
    run.hp = 47;
    run.gold = 186;
    run.deck.push(makeCard('tusuk'), makeCard('sabetApi', true));
    run.relics = ['lentera'];
    run.reward = {
      gold: 58,
      choices: [makeCard('ledak'), makeCard('otot'), makeCard('beruntun', true)],
      relic: { id: 'batuBara', name: 'Batu Bara', icon: 'coal', text: 'Mulai pertarungan dengan Kekuatan +1.' },
    };
    run.relics.push('batuBara');
    run.battlesWon = 4;
    run.floorsCleared = 4;
    run.currentNodeId = run.map.floors[3][0].id;
    run.screen = SCREEN.REWARD;
    ui.hoverReward = 0;
    return true;
  }
  return false;
}
