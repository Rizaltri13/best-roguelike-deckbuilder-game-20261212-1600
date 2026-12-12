// Canvas rendering for Dek Lembah Kabut.
// One job: draw every screen — title, map, combat, reward, shop, rest,
// event, deck view and endings — with big legible cards, enemy intents,
// damage numbers and the branching room map.

import { VIEW, COLORS, FONT, LAYOUT, TITLE, SUBTITLE, MAP } from './config.js';
import { cardDef, cardText, typeLabel, RELICS } from './cards.js';
import { intentText, intentDamage } from './enemies.js';
import { NODE_TYPES, nextChoices } from './mapgen.js';
import { SCREEN, availableNodes } from './run.js';
import { deckCounts } from './combat.js';

export function handRects(run, ui) {
  const rects = [];
  if (!run.combat) return rects;
  const n = run.combat.hand.length;
  const w = LAYOUT.cardW;
  const overlap = n > 5 ? Math.min(46, (n - 5) * 8) : 0;
  const step = w - overlap;
  const total = step * (n - 1) + w;
  const startX = VIEW.w / 2 - total / 2 + 46;
  for (let i = 0; i < n; i++) {
    const lift = ui && (ui.hoverCard === i || ui.selectedCard === i) ? 26 : 0;
    const rot = n > 1 ? (i - (n - 1) / 2) * 0.045 : 0;
    rects.push({ x: startX + i * step, y: LAYOUT.handY - lift, w, h: LAYOUT.cardH, rot, index: i });
  }
  return rects;
}

export function enemyRects(run) {
  if (!run.combat) return [];
  const foes = run.combat.enemies;
  const slots = foes.length === 1 ? [LAYOUT.enemySingle] : foes.length === 2 ? LAYOUT.enemyPair : LAYOUT.enemySlots;
  return foes.map((foe, i) => {
    const s = slots[Math.min(i, slots.length - 1)];
    const big = foe.tier === 'boss' ? 1.35 : foe.tier === 'elite' ? 1.15 : 1;
    return { x: s.x - 85 * big, y: s.y - 105 * big, w: 170 * big, h: 190 * big, cx: s.x, cy: s.y, index: i, enemy: foe };
  });
}

export function mapNodePos(node) {
  const top = 178;
  const bottom = 636;
  const rows = MAP.bossFloor + 2;
  const rowIdx = node.floor + 1;
  const y = bottom - (rowIdx / (rows - 1)) * (bottom - top);
  const x = 240 + node.col * 270;
  return { x, y };
}

export function rewardRects() {
  return [0, 1, 2].map((i) => ({ x: 240 + i * 290, y: 240, w: 220, h: 300, index: i }));
}

export function shopCardRects() {
  return [0, 1, 2, 3].map((i) => ({ x: 120 + i * 215, y: 230, w: 190, h: 260, index: i }));
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, str, x, y, font, color, align) {
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.textAlign = align || 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

function wrapText(ctx, str, x, y, maxW, lineH, font, color) {
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const words = str.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const test = line ? line + ' ' + word : word;
    if (ctx.measureText(test).width > maxW && line) {
      lines.push(line);
      line = word;
    } else line = test;
  }
  if (line) lines.push(line);
  lines.forEach((l, i) => ctx.fillText(l, x, y + i * lineH));
  return lines.length;
}

function drawBackground(ctx, t) {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW.h);
  grad.addColorStop(0, COLORS.skyTop);
  grad.addColorStop(0.62, '#10243a');
  grad.addColorStop(1, COLORS.skyBottom);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  // distant valley ridges
  ctx.fillStyle = '#1b3350';
  ctx.beginPath();
  ctx.moveTo(0, 420);
  for (let x = 0; x <= VIEW.w; x += 80) ctx.lineTo(x, 400 - Math.sin(x * 0.008 + 2) * 46 - Math.cos(x * 0.003) * 30);
  ctx.lineTo(VIEW.w, 520);
  ctx.lineTo(0, 520);
  ctx.closePath();
  ctx.fill();
  // moon
  ctx.fillStyle = '#f7e8b8';
  ctx.beginPath();
  ctx.arc(1130, 92, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(247,232,184,0.16)';
  ctx.beginPath();
  ctx.arc(1130, 92, 58, 0, Math.PI * 2);
  ctx.fill();
  // ground
  ctx.fillStyle = COLORS.ground;
  ctx.fillRect(0, 500, VIEW.w, 220);
  ctx.fillStyle = COLORS.groundDark;
  ctx.fillRect(0, 500, VIEW.w, 10);
  // drifting mist bands
  ctx.fillStyle = COLORS.mist;
  for (let i = 0; i < 4; i++) {
    const y = 360 + i * 44 + Math.sin(t * 0.4 + i * 2) * 6;
    ctx.beginPath();
    ctx.ellipse(((t * 14 * (i + 1)) % (VIEW.w + 400)) - 200, y, 300, 20, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // silhouetted pines
  ctx.fillStyle = '#0d1d2e';
  for (const px of [40, 120, 1160, 1230]) {
    ctx.beginPath();
    ctx.moveTo(px, 500);
    ctx.lineTo(px + 22, 410);
    ctx.lineTo(px + 44, 500);
    ctx.closePath();
    ctx.fill();
  }
}

function drawTopBar(ctx, run, ui) {
  ctx.fillStyle = 'rgba(8,18,30,0.88)';
  ctx.fillRect(0, 0, VIEW.w, LAYOUT.topBarH);
  ctx.fillStyle = COLORS.panelEdge;
  ctx.fillRect(0, LAYOUT.topBarH - 2, VIEW.w, 2);
  // HP
  text(ctx, 'HP', 34, 28, FONT.small, COLORS.inkDim, 'left');
  ctx.fillStyle = COLORS.hpBack;
  rr(ctx, 70, 16, 210, 24, 8);
  ctx.fill();
  ctx.fillStyle = COLORS.hp;
  const hpW = Math.max(0, 210 * (run.hp / run.maxHp));
  if (hpW > 0) { rr(ctx, 70, 16, hpW, 24, 8); ctx.fill(); }
  text(ctx, `${run.hp}/${run.maxHp}`, 175, 29, FONT.small, '#ffffff');
  // gold
  ctx.fillStyle = COLORS.gold;
  ctx.beginPath();
  ctx.arc(320, 28, 11, 0, Math.PI * 2);
  ctx.fill();
  text(ctx, `${run.gold} EMAS`, 338, 29, FONT.small, COLORS.gold, 'left');
  // floor
  const node = run.map.byId.get(run.currentNodeId);
  const floorLabel = node && node.type === 'boss' ? 'BOSS' : `LANTAI ${Math.max(1, (node ? node.floor : 0) + 1)}/10`;
  text(ctx, floorLabel, 500, 29, FONT.small, COLORS.ink, 'left');
  // deck button
  const deckBtn = { x: 640, y: 10, w: 150, h: 36 };
  ui.deckBtn = deckBtn;
  ctx.fillStyle = '#1d3a56';
  rr(ctx, deckBtn.x, deckBtn.y, deckBtn.w, deckBtn.h, 9);
  ctx.fill();
  ctx.strokeStyle = COLORS.panelEdge;
  ctx.stroke();
  text(ctx, `DEK ${run.deck.length} KARTU`, deckBtn.x + deckBtn.w / 2, 29, FONT.small, COLORS.ink);
  // relics
  let rx = 820;
  for (const id of run.relics) {
    const relic = RELICS[id];
    if (!relic) continue;
    ctx.fillStyle = '#243d24';
    rr(ctx, rx, 12, 32, 32, 8);
    ctx.fill();
    ctx.strokeStyle = COLORS.good;
    ctx.stroke();
    drawRelicIcon(ctx, relic.icon, rx + 16, 28, 11);
    rx += 40;
  }
  text(ctx, 'H BANTUAN · M SUARA', 1266, 29, FONT.tiny, COLORS.inkDim, 'right');
}

function drawRelicIcon(ctx, icon, cx, cy, s) {
  ctx.fillStyle = COLORS.gold;
  ctx.strokeStyle = COLORS.gold;
  ctx.lineWidth = 2;
  if (icon === 'lamp') {
    ctx.beginPath(); ctx.arc(cx, cy, s * 0.7, 0, Math.PI * 2); ctx.fill();
  } else if (icon === 'boot') {
    ctx.fillRect(cx - s * 0.4, cy - s, s * 0.7, s * 1.4);
    ctx.fillRect(cx - s * 0.4, cy + s * 0.3, s * 1.2, s * 0.5);
  } else if (icon === 'map') {
    ctx.strokeRect(cx - s, cy - s * 0.7, s * 2, s * 1.4);
    ctx.beginPath(); ctx.moveTo(cx - s * 0.4, cy - s * 0.7); ctx.lineTo(cx - s * 0.4, cy + s * 0.7); ctx.stroke();
  } else if (icon === 'thorn') {
    ctx.beginPath(); ctx.moveTo(cx, cy - s); ctx.lineTo(cx + s * 0.7, cy + s); ctx.lineTo(cx - s * 0.7, cy + s); ctx.closePath(); ctx.fill();
  } else if (icon === 'tea') {
    ctx.beginPath(); ctx.arc(cx, cy, s * 0.8, 0, Math.PI); ctx.fill();
  } else {
    ctx.beginPath(); ctx.arc(cx, cy, s * 0.6, 0, Math.PI * 2); ctx.fill();
  }
}

function statusChips(ctx, statuses, x, y) {
  let cx = x;
  for (const s of statuses) {
    if (!s.value) continue;
    const label = `${s.icon} ${s.value}`;
    ctx.font = FONT.tiny;
    const w = ctx.measureText(label).width + 16;
    ctx.fillStyle = s.color;
    rr(ctx, cx, y, w, 24, 7);
    ctx.fill();
    text(ctx, label, cx + w / 2, y + 13, FONT.tiny, '#101820');
    cx += w + 6;
  }
}

function drawPlayer(ctx, run, ui, t) {
  const x = LAYOUT.playerX;
  const y = LAYOUT.playerY + Math.sin(t * 2) * 3;
  const p = run.combat.player;
  // cloak
  ctx.fillStyle = '#2e6f8e';
  ctx.beginPath();
  ctx.moveTo(x, y - 78);
  ctx.quadraticCurveTo(x + 52, y - 20, x + 44, y + 78);
  ctx.lineTo(x - 44, y + 78);
  ctx.quadraticCurveTo(x - 52, y - 20, x, y - 78);
  ctx.fill();
  ctx.fillStyle = '#1f4d66';
  ctx.beginPath();
  ctx.arc(x, y - 62, 26, 0, Math.PI * 2);
  ctx.fill();
  // face + hood
  ctx.fillStyle = '#f2c99a';
  ctx.beginPath();
  ctx.arc(x, y - 58, 17, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#16303f';
  ctx.beginPath();
  ctx.arc(x - 6, y - 60, 3, 0, Math.PI * 2);
  ctx.arc(x + 6, y - 60, 3, 0, Math.PI * 2);
  ctx.fill();
  // lantern with glow
  const lx = x + 58;
  const ly = y + 6 + Math.sin(t * 2.4) * 4;
  ctx.fillStyle = 'rgba(255,196,80,0.22)';
  ctx.beginPath();
  ctx.arc(lx, ly, 52, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#3a2c14';
  rr(ctx, lx - 11, ly - 16, 22, 32, 5);
  ctx.fill();
  ctx.fillStyle = '#ffd166';
  rr(ctx, lx - 7, ly - 10, 14, 20, 4);
  ctx.fill();
  // scarf
  ctx.fillStyle = COLORS.gold;
  ctx.fillRect(x - 20, y - 38, 40, 10);
  text(ctx, 'PENJAGA LENTERA', x, y + 104, FONT.small, COLORS.ink);
  drawHpBar(ctx, x - 78, y + 116, 156, p.hp, p.maxHp, p.block);
  statusChips(ctx, [
    { icon: 'BLOK', value: p.block, color: COLORS.block },
    { icon: 'KUAT', value: p.strength, color: COLORS.strength },
    { icon: 'RACUN', value: p.poison, color: COLORS.poison },
    { icon: 'RENTAN', value: p.vuln, color: COLORS.vuln },
    { icon: 'LEMAH', value: p.weak, color: COLORS.weak },
    { icon: 'BARA', value: p.ember, color: '#ff9d5c' },
  ], x - 102, y + 146);
}

function drawHpBar(ctx, x, y, w, hp, maxHp, block) {
  ctx.fillStyle = COLORS.hpBack;
  rr(ctx, x, y, w, 22, 7);
  ctx.fill();
  ctx.fillStyle = COLORS.hp;
  const fill = Math.max(0, w * (hp / maxHp));
  if (fill > 0) { rr(ctx, x, y, fill, 22, 7); ctx.fill(); }
  text(ctx, `${hp}/${maxHp}`, x + w / 2, y + 12, FONT.tiny, '#ffffff');
  if (block > 0) {
    ctx.fillStyle = COLORS.block;
    ctx.beginPath();
    ctx.moveTo(x + w + 16, y - 2);
    ctx.lineTo(x + w + 30, y + 3);
    ctx.lineTo(x + w + 28, y + 16);
    ctx.lineTo(x + w + 16, y + 26);
    ctx.lineTo(x + w + 4, y + 16);
    ctx.lineTo(x + w + 2, y + 3);
    ctx.closePath();
    ctx.fill();
    text(ctx, `${block}`, x + w + 16, y + 13, FONT.tiny, '#0b2436');
  }
}

function drawIntentPill(ctx, foe, cx, y) {
  const label = intentText(foe.intent, foe);
  const isAttack = foe.intent && foe.intent.kind === 'attack';
  const w = Math.max(146, label.length * 11 + 50);
  ctx.fillStyle = isAttack ? '#7d2118' : foe.intent && foe.intent.kind === 'block' ? '#174a6b' : '#4a2d6b';
  rr(ctx, cx - w / 2, y, w, 38, 12);
  ctx.fill();
  ctx.strokeStyle = isAttack ? COLORS.bad : '#b9d9ee';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  // sword / shield glyph
  const gx = cx - w / 2 + 24;
  const gy = y + 19;
  ctx.strokeStyle = '#ffffff';
  ctx.fillStyle = '#ffffff';
  ctx.lineWidth = 3;
  if (isAttack) {
    ctx.beginPath();
    ctx.moveTo(gx - 8, gy + 9);
    ctx.lineTo(gx + 8, gy - 9);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(gx + 3, gy - 10);
    ctx.lineTo(gx + 10, gy - 10);
    ctx.lineTo(gx + 9, gy - 2);
    ctx.closePath();
    ctx.fill();
  } else if (foe.intent && foe.intent.kind === 'block') {
    ctx.beginPath();
    ctx.moveTo(gx, gy - 10);
    ctx.lineTo(gx + 9, gy - 6);
    ctx.lineTo(gx + 7, gy + 5);
    ctx.lineTo(gx, gy + 11);
    ctx.lineTo(gx - 7, gy + 5);
    ctx.lineTo(gx - 9, gy - 6);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.arc(gx, gy, 8, 0, Math.PI * 2);
    ctx.fill();
  }
  text(ctx, label, cx + 14, y + 20, '800 17px system-ui, Arial, sans-serif', '#ffffff');
  text(ctx, 'NIAT MUSUH', cx, y - 12, FONT.tiny, COLORS.inkDim);
}

function drawEnemyShape(ctx, foe, cx, cy, s, t) {
  const bob = Math.sin(t * 2.2 + cx) * 3;
  cy += bob;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(s, s);
  if (foe.kind === 'wolf') {
    ctx.fillStyle = '#5a6b7d';
    ctx.beginPath(); ctx.ellipse(0, 10, 62, 34, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(52, -14, 24, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#42505f';
    ctx.beginPath(); ctx.moveTo(38, -32); ctx.lineTo(48, -52); ctx.lineTo(56, -32); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(58, -32); ctx.lineTo(68, -50); ctx.lineTo(72, -30); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#e8f2f8';
    ctx.beginPath(); ctx.moveTo(70, -6); ctx.lineTo(92, 2); ctx.lineTo(70, 8); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffd166';
    ctx.beginPath(); ctx.arc(56, -18, 4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#42505f';
    ctx.fillRect(-44, 30, 12, 30); ctx.fillRect(28, 30, 12, 30);
    ctx.beginPath(); ctx.moveTo(-58, 0); ctx.quadraticCurveTo(-92, -22, -84, -44); ctx.lineTo(-58, -18); ctx.closePath(); ctx.fill();
  } else if (foe.kind === 'golem') {
    ctx.fillStyle = '#6d7c5e';
    rr(ctx, -42, -46, 84, 96, 16); ctx.fill();
    ctx.fillStyle = '#57664a';
    rr(ctx, -24, -76, 48, 38, 10); ctx.fill();
    ctx.fillStyle = '#8fae6b';
    ctx.beginPath(); ctx.arc(-10, -56, 5, 0, Math.PI * 2); ctx.arc(12, -56, 5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#57664a';
    rr(ctx, -66, -30, 22, 62, 10); ctx.fill();
    rr(ctx, 44, -30, 22, 62, 10); ctx.fill();
    ctx.strokeStyle = '#3f4c36'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(-30, -10); ctx.lineTo(-6, 14); ctx.lineTo(-24, 34); ctx.stroke();
    ctx.fillStyle = '#7fae56';
    ctx.beginPath(); ctx.arc(24, -30, 10, 0, Math.PI * 2); ctx.arc(-32, 22, 8, 0, Math.PI * 2); ctx.fill();
  } else if (foe.kind === 'witch') {
    ctx.fillStyle = '#5b4a7d';
    ctx.beginPath(); ctx.moveTo(0, -34); ctx.quadraticCurveTo(40, 6, 34, 58); ctx.lineTo(-34, 58); ctx.quadraticCurveTo(-40, 6, 0, -34); ctx.fill();
    ctx.fillStyle = '#d9b48a';
    ctx.beginPath(); ctx.arc(0, -40, 19, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#2e2347';
    ctx.beginPath(); ctx.moveTo(-34, -52); ctx.lineTo(0, -96); ctx.lineTo(34, -52); ctx.closePath(); ctx.fill();
    ctx.fillRect(-42, -56, 84, 8);
    ctx.fillStyle = '#8fe388';
    ctx.beginPath(); ctx.arc(-6, -42, 3, 0, Math.PI * 2); ctx.arc(7, -42, 3, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#8fe388'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(44, 6, 13, 0, Math.PI * 2); ctx.stroke();
  } else if (foe.kind === 'bat') {
    ctx.fillStyle = '#4a3a5e';
    ctx.beginPath(); ctx.moveTo(-8, -8); ctx.quadraticCurveTo(-66, -48, -84, -8); ctx.quadraticCurveTo(-56, 2, -50, 18); ctx.quadraticCurveTo(-28, 8, -8, 14); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(8, -8); ctx.quadraticCurveTo(66, -48, 84, -8); ctx.quadraticCurveTo(56, 2, 50, 18); ctx.quadraticCurveTo(28, 8, 8, 14); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.ellipse(0, 6, 22, 28, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ff6b5e';
    ctx.beginPath(); ctx.arc(-7, -4, 3.5, 0, Math.PI * 2); ctx.arc(7, -4, 3.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.moveTo(-6, 8); ctx.lineTo(-3, 16); ctx.lineTo(0, 8); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(2, 8); ctx.lineTo(5, 16); ctx.lineTo(8, 8); ctx.closePath(); ctx.fill();
  } else if (foe.kind === 'beetle') {
    ctx.fillStyle = '#3f5a52';
    ctx.beginPath(); ctx.ellipse(0, 8, 56, 42, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#5d8a7c';
    ctx.beginPath(); ctx.ellipse(0, 0, 44, 30, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#2b423b'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(0, -30); ctx.lineTo(0, 42); ctx.stroke();
    ctx.fillStyle = '#d9b48a';
    ctx.beginPath(); ctx.moveTo(48, -14); ctx.quadraticCurveTo(78, -30, 86, -8); ctx.quadraticCurveTo(64, 0, 50, 2); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffd166';
    ctx.beginPath(); ctx.arc(44, -16, 4, 0, Math.PI * 2); ctx.fill();
  } else if (foe.kind === 'shadow') {
    ctx.fillStyle = 'rgba(24,20,44,0.92)';
    ctx.beginPath(); ctx.moveTo(0, -70); ctx.quadraticCurveTo(46, -30, 38, 40); ctx.lineTo(20, 58); ctx.lineTo(6, 42); ctx.lineTo(-8, 58); ctx.lineTo(-22, 42); ctx.lineTo(-38, 40); ctx.quadraticCurveTo(-46, -30, 0, -70); ctx.fill();
    ctx.fillStyle = '#b388ff';
    ctx.beginPath(); ctx.arc(-11, -30, 5, 0, Math.PI * 2); ctx.arc(11, -30, 5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#b388ff'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(0, -10, 12, 0.3, Math.PI - 0.3); ctx.stroke();
  } else if (foe.kind === 'guardian') {
    ctx.fillStyle = '#7d4a2e';
    rr(ctx, -40, -40, 80, 96, 14); ctx.fill();
    ctx.fillStyle = '#d9b48a';
    ctx.beginPath(); ctx.arc(0, -58, 22, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#a8a29a';
    ctx.beginPath(); ctx.moveTo(-28, -72); ctx.lineTo(0, -102); ctx.lineTo(28, -72); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ff8a5c';
    ctx.beginPath(); ctx.arc(-8, -58, 4, 0, Math.PI * 2); ctx.arc(8, -58, 4, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#e8e2d4'; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(52, -40); ctx.lineTo(52, 44); ctx.stroke();
    ctx.fillStyle = COLORS.gold;
    ctx.fillRect(42, -46, 20, 8);
  } else if (foe.kind === 'giant') {
    ctx.fillStyle = '#5e7d4a';
    rr(ctx, -52, -52, 104, 110, 22); ctx.fill();
    ctx.fillStyle = '#d9b48a';
    ctx.beginPath(); ctx.arc(0, -70, 26, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#7fae56';
    ctx.beginPath(); ctx.arc(-20, -84, 12, 0, Math.PI * 2); ctx.arc(16, -88, 10, 0, Math.PI * 2); ctx.arc(30, -40, 12, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#2b2118';
    ctx.beginPath(); ctx.arc(-9, -72, 4, 0, Math.PI * 2); ctx.arc(9, -72, 4, 0, Math.PI * 2); ctx.fill();
    ctx.fillRect(-12, -56, 24, 5);
    ctx.fillStyle = '#4a6638';
    rr(ctx, -80, -30, 24, 70, 11); ctx.fill();
    rr(ctx, 56, -30, 24, 70, 11); ctx.fill();
  } else {
    // boss: Raja Kabut
    ctx.fillStyle = 'rgba(32,24,60,0.96)';
    ctx.beginPath(); ctx.moveTo(0, -92); ctx.quadraticCurveTo(64, -40, 54, 62); ctx.lineTo(-54, 62); ctx.quadraticCurveTo(-64, -40, 0, -92); ctx.fill();
    ctx.fillStyle = '#e8dff5';
    ctx.beginPath(); ctx.arc(0, -66, 26, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = COLORS.gold;
    ctx.beginPath(); ctx.moveTo(-28, -88); ctx.lineTo(-20, -112); ctx.lineTo(-8, -94); ctx.lineTo(0, -118); ctx.lineTo(8, -94); ctx.lineTo(20, -112); ctx.lineTo(28, -88); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#7d2118';
    ctx.beginPath(); ctx.arc(-10, -68, 5, 0, Math.PI * 2); ctx.arc(10, -68, 5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#7d2118'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(0, -52, 11, 0.2, Math.PI - 0.2); ctx.stroke();
    ctx.strokeStyle = '#b388ff'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(62, -6, 20, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#b388ff';
    ctx.beginPath(); ctx.arc(62, -6, 7, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

function drawEnemy(ctx, run, foe, rect, ui, t) {
  if (!foe.alive) {
    ctx.save();
    ctx.globalAlpha = 0.25;
    drawEnemyShape(ctx, foe, rect.cx, rect.cy + 30, rect.w / 190, t);
    ctx.restore();
    text(ctx, 'KALAH', rect.cx, rect.cy + 40, FONT.med, COLORS.inkDim);
    return;
  }
  const targeted = ui.selectedCard >= 0;
  if (targeted) {
    ctx.strokeStyle = COLORS.gold;
    ctx.lineWidth = 3;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.ellipse(rect.cx, rect.cy + 40, rect.w / 2 + 8, 96, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  drawEnemyShape(ctx, foe, rect.cx, rect.cy, rect.w / 190, t);
  const tierColor = foe.tier === 'boss' ? COLORS.boss : foe.tier === 'elite' ? COLORS.elite : COLORS.ink;
  text(ctx, foe.name.toUpperCase(), rect.cx, rect.cy + 96, FONT.small, tierColor);
  if (foe.tier !== 'biasa') text(ctx, foe.tier === 'boss' ? '★ BOSS ★' : 'ELITE', rect.cx, rect.cy + 116, FONT.tiny, tierColor);
  drawHpBar(ctx, rect.cx - 74, rect.cy + 124, 148, foe.hp, foe.maxHp, foe.block);
  statusChips(ctx, [
    { icon: 'RACUN', value: foe.poison, color: COLORS.poison },
    { icon: 'RENTAN', value: foe.vuln, color: COLORS.vuln },
    { icon: 'LEMAH', value: foe.weak, color: COLORS.weak },
    { icon: 'KUAT', value: foe.strength, color: COLORS.strength },
  ], rect.cx - 74, rect.cy + 152);
  drawIntentPill(ctx, foe, rect.cx, rect.cy - 148);
}

function drawCardArt(ctx, art, cx, cy, s, color) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(s, s);
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  if (art === 'sword' || art === 'axe' || art === 'dagger') {
    ctx.beginPath(); ctx.moveTo(-14, 16); ctx.lineTo(12, -14); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(6, -16); ctx.lineTo(16, -16); ctx.lineTo(15, -6); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-16, 8); ctx.lineTo(-8, 16); ctx.stroke();
  } else if (art === 'shield' || art === 'wall' || art === 'stone' || art === 'mirror') {
    ctx.beginPath(); ctx.moveTo(0, -18); ctx.lineTo(15, -11); ctx.lineTo(12, 8); ctx.lineTo(0, 19); ctx.lineTo(-12, 8); ctx.lineTo(-15, -11); ctx.closePath(); ctx.fill();
  } else if (art === 'flame' || art === 'ember' || art === 'burst' || art === 'sun') {
    ctx.beginPath(); ctx.moveTo(0, -20); ctx.quadraticCurveTo(14, -4, 10, 8); ctx.quadraticCurveTo(6, 18, 0, 18); ctx.quadraticCurveTo(-10, 14, -10, 2); ctx.quadraticCurveTo(-10, -8, 0, -20); ctx.fill();
  } else if (art === 'multi' || art === 'rain' || art === 'needle') {
    for (const dx of [-12, 0, 12]) { ctx.beginPath(); ctx.moveTo(dx - 5, 14); ctx.lineTo(dx + 5, -14); ctx.stroke(); }
  } else if (art === 'arrow') {
    ctx.beginPath(); ctx.moveTo(-16, 12); ctx.lineTo(12, -12); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(4, -14); ctx.lineTo(15, -13); ctx.lineTo(13, -3); ctx.closePath(); ctx.fill();
  } else if (art === 'leaf') {
    ctx.beginPath(); ctx.ellipse(0, 0, 11, 18, 0.6, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#f3ead2'; ctx.beginPath(); ctx.moveTo(-8, 12); ctx.lineTo(8, -12); ctx.stroke();
  } else if (art === 'smoke' || art === 'swirl') {
    ctx.beginPath(); ctx.arc(0, 0, 15, 0.4, Math.PI * 1.7); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, 8, Math.PI, Math.PI * 2.6); ctx.stroke();
  } else if (art === 'boot') {
    ctx.fillRect(-6, -18, 11, 24);
    ctx.fillRect(-6, 4, 20, 9);
  } else if (art === 'tea') {
    ctx.beginPath(); ctx.arc(0, 2, 15, 0, Math.PI); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-7, -12); ctx.quadraticCurveTo(-4, -18, -7, -22); ctx.stroke();
  } else if (art === 'muscle' || art === 'fist') {
    ctx.beginPath(); ctx.arc(0, 0, 14, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f3ead2';
    ctx.beginPath(); ctx.arc(-4, -4, 5, 0, Math.PI * 2); ctx.fill();
  } else if (art === 'push') {
    ctx.beginPath(); ctx.moveTo(-16, 0); ctx.lineTo(10, 0); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(4, -9); ctx.lineTo(16, 0); ctx.lineTo(4, 9); ctx.closePath(); ctx.fill();
  } else if (art === 'heart') {
    ctx.beginPath(); ctx.moveTo(0, 14); ctx.quadraticCurveTo(-18, -2, -9, -12); ctx.quadraticCurveTo(0, -18, 0, -8); ctx.quadraticCurveTo(0, -18, 9, -12); ctx.quadraticCurveTo(18, -2, 0, 14); ctx.fill();
  } else if (art === 'eye') {
    ctx.beginPath(); ctx.ellipse(0, 0, 18, 10, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, 5, 0, Math.PI * 2); ctx.fill();
  } else if (art === 'thorn') {
    ctx.beginPath(); ctx.moveTo(0, -18); ctx.lineTo(7, 4); ctx.lineTo(16, 14); ctx.lineTo(3, 12); ctx.lineTo(-4, 18); ctx.lineTo(-5, 8); ctx.lineTo(-16, 12); ctx.lineTo(-7, 2); ctx.closePath(); ctx.fill();
  } else if (art === 'both') {
    ctx.beginPath(); ctx.moveTo(-15, 14); ctx.lineTo(4, -10); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(12, -8); ctx.lineTo(19, -4); ctx.lineTo(17, 7); ctx.lineTo(12, 12); ctx.lineTo(7, 7); ctx.lineTo(6, -4); ctx.closePath(); ctx.fill();
  } else {
    ctx.beginPath(); ctx.moveTo(0, -16); ctx.lineTo(5, -5); ctx.lineTo(16, -5); ctx.lineTo(7, 3); ctx.lineTo(10, 15); ctx.lineTo(0, 8); ctx.lineTo(-10, 15); ctx.lineTo(-7, 3); ctx.lineTo(-16, -5); ctx.lineTo(-5, -5); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}

export function drawCard(ctx, card, x, y, w, h, opts) {
  const o = opts || {};
  const d = cardDef(card);
  const frame = d.type === 'attack' ? COLORS.attack : d.type === 'power' ? COLORS.power : COLORS.skill;
  ctx.save();
  if (o.rot) {
    ctx.translate(x + w / 2, y + h);
    ctx.rotate(o.rot);
    ctx.translate(-w / 2, -h);
    x = 0; y = 0;
  }
  ctx.shadowColor = 'rgba(0,0,0,0.45)';
  ctx.shadowBlur = o.raised ? 18 : 8;
  ctx.shadowOffsetY = o.raised ? 8 : 4;
  ctx.fillStyle = frame;
  rr(ctx, x, y, w, h, 14);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
  ctx.fillStyle = COLORS.cardFace;
  rr(ctx, x + 7, y + 7, w - 14, h - 14, 10);
  ctx.fill();
  if (d.upgraded) {
    ctx.strokeStyle = COLORS.gold;
    ctx.lineWidth = 3;
    rr(ctx, x + 3, y + 3, w - 6, h - 6, 12);
    ctx.stroke();
  }
  // cost orb
  ctx.fillStyle = o.unaffordable ? '#8a8a8a' : COLORS.energy;
  ctx.beginPath();
  ctx.arc(x + 24, y + 24, 17, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#7a5410';
  ctx.lineWidth = 2;
  ctx.stroke();
  text(ctx, `${d.cost}`, x + 24, y + 25, '800 20px system-ui, Arial, sans-serif', '#2b1c04');
  // name (shrink to fit, never truncate)
  let nameSize = w > 180 ? 19 : 17;
  ctx.font = `800 ${nameSize}px system-ui, Arial, sans-serif`;
  while (ctx.measureText(d.displayName).width > w - 54 && nameSize > 10) {
    nameSize -= 1;
    ctx.font = `800 ${nameSize}px system-ui, Arial, sans-serif`;
  }
  text(ctx, d.displayName, x + w / 2 + 12, y + 25, ctx.font, COLORS.cardInk);
  // art panel
  ctx.fillStyle = frame;
  ctx.globalAlpha = 0.18;
  rr(ctx, x + 14, y + 46, w - 28, h * 0.34, 8);
  ctx.fill();
  ctx.globalAlpha = 1;
  drawCardArt(ctx, d.art, x + w / 2, y + 46 + h * 0.17, Math.min(1.5, w / 130), frame);
  // type + text
  text(ctx, typeLabel(d.type) + (d.target === 'all' ? ' · SEMUA' : d.target === 'enemy' ? ' · 1 MUSUH' : ''), x + w / 2, y + 56 + h * 0.34, FONT.tiny, frame);
  wrapText(ctx, cardText(card), x + w / 2, y + 78 + h * 0.34, w - 26, 17, w > 180 ? '600 15px system-ui, Arial, sans-serif' : FONT.cardText, COLORS.cardInk);
  if (o.keyHint) text(ctx, o.keyHint, x + w / 2, y + h - 14, FONT.tiny, '#7a6a4a');
  if (o.unaffordable) {
    ctx.fillStyle = 'rgba(30,30,30,0.35)';
    rr(ctx, x, y, w, h, 14);
    ctx.fill();
  }
  ctx.restore();
}

function drawEnergyOrb(ctx, combat) {
  const cx = LAYOUT.energyX;
  const cy = LAYOUT.energyY;
  ctx.fillStyle = 'rgba(255,176,46,0.18)';
  ctx.beginPath();
  ctx.arc(cx, cy, 58, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = COLORS.energyBack;
  ctx.beginPath();
  ctx.arc(cx, cy, 46, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = COLORS.energy;
  ctx.beginPath();
  ctx.arc(cx, cy, 46, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * combat.energy) / Math.max(1, combat.maxEnergy + 1));
  ctx.lineTo(cx, cy);
  ctx.fill();
  ctx.fillStyle = '#fff7e0';
  ctx.beginPath();
  ctx.arc(cx, cy, 33, 0, Math.PI * 2);
  ctx.fill();
  text(ctx, `${combat.energy}/${combat.maxEnergy}`, cx, cy - 4, '800 26px system-ui, Arial, sans-serif', '#5c3d05');
  text(ctx, 'ENERGI', cx, cy + 20, FONT.tiny, '#5c3d05');
}

function drawPile(ctx, rect, count, label, color) {
  ctx.fillStyle = color;
  rr(ctx, rect.x, rect.y, rect.w, rect.h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  rr(ctx, rect.x + 8, rect.y + 8, rect.w - 16, rect.h - 16, 7);
  ctx.fill();
  text(ctx, `${count}`, rect.x + rect.w / 2, rect.y + 30, FONT.num, '#ffffff');
  text(ctx, label, rect.x + rect.w / 2, rect.y + 58, FONT.tiny, '#ffffff');
}

function drawCombat(ctx, run, ui, t) {
  const combat = run.combat;
  drawPlayer(ctx, run, ui, t);
  for (const rect of enemyRects(run)) drawEnemy(ctx, run, rect.enemy, rect, ui, t);
  // turn banner + total incoming attack damage (planning aid)
  text(ctx, `GILIRAN ${combat.turn}`, 640, 84, FONT.med, COLORS.ink);
  const incoming = combat.enemies.filter((e) => e.alive).reduce((sum, e) => sum + intentDamage(e.intent, e), 0);
  if (incoming > 0) {
    const label = `SERANGAN MASUK: ${incoming}`;
    ctx.font = FONT.small;
    const w = ctx.measureText(label).width + 28;
    ctx.fillStyle = '#7d2118';
    rr(ctx, LAYOUT.playerX - w / 2, 128, w, 32, 10);
    ctx.fill();
    ctx.strokeStyle = COLORS.bad;
    ctx.lineWidth = 2;
    ctx.stroke();
    text(ctx, label, LAYOUT.playerX, 145, FONT.small, '#ffffff');
  }
  if (ui.selectedCard >= 0) {
    text(ctx, 'PILIH MUSUH SASARAN — klik musuh, atau Esc untuk batal', 640, 112, FONT.small, COLORS.gold);
  } else if (run.message) {
    text(ctx, run.message, 640, 112, FONT.small, COLORS.inkDim);
  }
  // hand
  const rects = handRects(run, ui);
  rects.forEach((rect, i) => {
    const card = combat.hand[i];
    const d = cardDef(card);
    drawCard(ctx, card, rect.x, rect.y, rect.w, rect.h, {
      rot: rect.rot,
      raised: ui.hoverCard === i || ui.selectedCard === i,
      unaffordable: d.cost > combat.energy,
      keyHint: `${i + 1}`,
    });
    if (ui.selectedCard === i) {
      ctx.strokeStyle = COLORS.gold;
      ctx.lineWidth = 4;
      rr(ctx, rect.x - 3, rect.y - 3, rect.w + 6, rect.h + 6, 15);
      ctx.stroke();
    }
  });
  drawEnergyOrb(ctx, combat);
  const counts = deckCounts(combat);
  drawPile(ctx, LAYOUT.drawPile, counts.draw, 'TARIK', '#2e6f8e');
  drawPile(ctx, LAYOUT.discardPile, counts.discard, 'BUANG', '#6b4a2e');
  if (counts.exhaust > 0) text(ctx, `Musnah: ${counts.exhaust}`, LAYOUT.discardPile.x + 46, LAYOUT.discardPile.y - 14, FONT.tiny, COLORS.inkDim);
  // end turn button
  const b = LAYOUT.endTurn;
  const hover = ui.hoverEnd;
  ctx.fillStyle = hover ? '#2f9e57' : '#237a43';
  rr(ctx, b.x, b.y, b.w, b.h, 14);
  ctx.fill();
  ctx.strokeStyle = '#b9f0c9';
  ctx.lineWidth = 2;
  ctx.stroke();
  text(ctx, 'AKHIRI', b.x + b.w / 2, b.y + 22, FONT.med, '#ffffff');
  text(ctx, 'GILIRAN ▸', b.x + b.w / 2, b.y + 46, FONT.med, '#ffffff');
  text(ctx, 'E / Enter', b.x + b.w / 2, b.y - 14, FONT.tiny, COLORS.inkDim);
  text(ctx, 'Klik kartu lalu musuh · 1-5 pilih kartu · D lihat dek', 640, 706, FONT.tiny, COLORS.inkDim);
}

function drawNodeIcon(ctx, type, cx, cy, s, color) {
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.lineWidth = 3;
  if (type === 'battle') {
    ctx.beginPath(); ctx.moveTo(cx - s, cy + s); ctx.lineTo(cx + s, cy - s); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx + s, cy + s); ctx.lineTo(cx - s, cy - s); ctx.stroke();
  } else if (type === 'elite') {
    ctx.beginPath(); ctx.moveTo(cx - s, cy + s * 0.4); ctx.quadraticCurveTo(cx - s * 1.2, cy - s, cx - s * 0.2, cy - s * 0.5); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx + s, cy + s * 0.4); ctx.quadraticCurveTo(cx + s * 1.2, cy - s, cx + s * 0.2, cy - s * 0.5); ctx.stroke();
    ctx.beginPath(); ctx.arc(cx, cy + s * 0.3, s * 0.45, 0, Math.PI * 2); ctx.fill();
  } else if (type === 'shop') {
    ctx.beginPath(); ctx.arc(cx, cy, s * 0.8, 0, Math.PI * 2); ctx.stroke();
    text(ctx, 'E', cx, cy + 1, FONT.small, color);
  } else if (type === 'rest') {
    ctx.beginPath(); ctx.moveTo(cx, cy - s); ctx.quadraticCurveTo(cx + s * 0.9, cy, cx + s * 0.5, cy + s * 0.7); ctx.quadraticCurveTo(cx, cy + s, cx - s * 0.5, cy + s * 0.7); ctx.quadraticCurveTo(cx - s * 0.9, cy, cx, cy - s); ctx.fill();
  } else if (type === 'event') {
    text(ctx, '?', cx, cy + 1, FONT.med, color);
  } else if (type === 'boss') {
    ctx.beginPath(); ctx.moveTo(cx - s, cy + s * 0.5); ctx.lineTo(cx - s * 0.7, cy - s * 0.6); ctx.lineTo(cx - s * 0.2, cy - s * 0.1); ctx.lineTo(cx, cy - s); ctx.lineTo(cx + s * 0.2, cy - s * 0.1); ctx.lineTo(cx + s * 0.7, cy - s * 0.6); ctx.lineTo(cx + s, cy + s * 0.5); ctx.closePath(); ctx.fill();
  } else {
    ctx.fillRect(cx - 2, cy - s, 4, s * 2);
    ctx.beginPath(); ctx.moveTo(cx + 2, cy - s); ctx.lineTo(cx + s, cy - s * 0.5); ctx.lineTo(cx + 2, cy); ctx.closePath(); ctx.fill();
  }
}

function drawMap(ctx, run, ui, t) {
  ctx.fillStyle = 'rgba(6,14,24,0.55)';
  ctx.fillRect(0, LAYOUT.topBarH, VIEW.w, VIEW.h - LAYOUT.topBarH);
  text(ctx, 'PETA LEMBAH KABUT', 56, 86, FONT.big, COLORS.ink, 'left');
  text(ctx, 'Pilih ruangan bercahaya — semua jalur berakhir di RAJA KABUT', 56, 116, FONT.small, COLORS.inkDim, 'left');
  const choices = availableNodes(run);
  const choiceIds = new Set(choices.map((n) => n.id));
  // paths
  for (const node of run.map.nodes) {
    const a = mapNodePos(node);
    for (const nid of node.next) {
      const b = mapNodePos(run.map.byId.get(nid));
      const hot = node.id === run.currentNodeId && choiceIds.has(nid);
      ctx.strokeStyle = hot ? COLORS.pathHot : COLORS.path;
      ctx.lineWidth = hot ? 4 : 2.5;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
  }
  for (const node of run.map.nodes) {
    const pos = mapNodePos(node);
    const isCurrent = node.id === run.currentNodeId;
    const isChoice = choiceIds.has(node.id);
    const isBoss = node.type === 'boss';
    const r = isBoss ? 31 : 22;
    const pulse = isChoice ? 3 + Math.sin(t * 4) * 2 : 0;
    ctx.fillStyle = isCurrent ? '#2f9e57' : isBoss ? '#4a2d6b' : node.visited ? '#274b3a' : '#1d3a56';
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, r + pulse * 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = isChoice ? COLORS.gold : isCurrent ? '#b9f0c9' : COLORS.panelEdge;
    ctx.lineWidth = isChoice || isCurrent ? 3.5 : 2;
    ctx.stroke();
    const iconColor = isBoss ? COLORS.boss : node.type === 'elite' ? COLORS.elite : node.type === 'shop' ? COLORS.gold : node.type === 'rest' ? '#ff9d5c' : COLORS.ink;
    drawNodeIcon(ctx, node.type, pos.x, pos.y, isBoss ? 17 : 12, iconColor);
    if (node.visited && !isCurrent && node.type !== 'start') text(ctx, '✓', pos.x + r - 2, pos.y + r - 3, FONT.tiny, COLORS.gold);
    if (isCurrent) text(ctx, 'KAMU DI SINI', pos.x + r + 10, pos.y, FONT.tiny, '#b9f0c9', 'left');
    if (isBoss) text(ctx, 'RAJA KABUT — BOSS', pos.x, pos.y - r - 15, FONT.small, COLORS.boss);
    if (isChoice) text(ctx, NODE_TYPES[node.type].label, pos.x + r + 10, pos.y, FONT.tiny, COLORS.gold, 'left');
  }
  // legend
  const legend = [['battle', 'Pertarungan'], ['elite', 'Elite'], ['shop', 'Toko'], ['rest', 'Api Unggun'], ['event', 'Kejadian'], ['boss', 'Boss']];
  let lx = 70;
  ctx.fillStyle = 'rgba(10,22,36,0.85)';
  rr(ctx, 50, 662, 560, 44, 10);
  ctx.fill();
  for (const [type, label] of legend) {
    drawNodeIcon(ctx, type, lx + 10, 684, 9, COLORS.ink);
    text(ctx, label, lx + 26, 685, FONT.tiny, COLORS.ink, 'left');
    lx += 26 + label.length * 7.4 + 12;
  }
  text(ctx, `Dek ${run.deck.length} kartu · klik ruangan bercahaya untuk maju`, 1000, 685, FONT.tiny, COLORS.inkDim);
}

function drawReward(ctx, run, ui) {
  ctx.fillStyle = 'rgba(6,14,24,0.72)';
  ctx.fillRect(0, LAYOUT.topBarH, VIEW.w, VIEW.h - LAYOUT.topBarH);
  text(ctx, 'MENANG!', 640, 110, FONT.big, COLORS.good);
  text(ctx, `+${run.reward.gold} emas — PILIH 1 KARTU untuk dekmu`, 640, 148, FONT.med, COLORS.gold);
  if (run.reward.relic) text(ctx, `Relik baru: ${run.reward.relic.name} — ${run.reward.relic.text}`, 640, 180, FONT.small, COLORS.good);
  const rects = rewardRects();
  rects.forEach((rect, i) => {
    const hover = ui.hoverReward === i;
    drawCard(ctx, run.reward.choices[i], rect.x, rect.y - (hover ? 12 : 0), rect.w, rect.h, { raised: hover });
    text(ctx, `${i + 1}`, rect.x + rect.w / 2, rect.y + rect.h + 22, FONT.small, COLORS.inkDim);
  });
  const skip = { x: 540, y: 600, w: 200, h: 48 };
  ui.skipBtn = skip;
  ctx.fillStyle = '#33465c';
  rr(ctx, skip.x, skip.y, skip.w, skip.h, 11);
  ctx.fill();
  text(ctx, 'LEWATI (S)', skip.x + skip.w / 2, skip.y + 25, FONT.small, COLORS.ink);
}

function drawShop(ctx, run, ui) {
  ctx.fillStyle = 'rgba(6,14,24,0.72)';
  ctx.fillRect(0, LAYOUT.topBarH, VIEW.w, VIEW.h - LAYOUT.topBarH);
  text(ctx, 'TOKO KELILING', 640, 104, FONT.big, COLORS.gold);
  text(ctx, `Emasmu: ${run.gold} — klik kartu untuk membeli`, 640, 140, FONT.small, COLORS.ink);
  const rects = shopCardRects();
  rects.forEach((rect, i) => {
    const item = run.shop.cards[i];
    if (!item) return;
    if (item.sold) {
      ctx.fillStyle = '#1a2a3c';
      rr(ctx, rect.x, rect.y, rect.w, rect.h, 12);
      ctx.fill();
      text(ctx, 'TERJUAL', rect.x + rect.w / 2, rect.y + rect.h / 2, FONT.med, COLORS.inkDim);
      return;
    }
    drawCard(ctx, item.card, rect.x, rect.y, rect.w, rect.h, { raised: ui.hoverShop === i, unaffordable: run.gold < item.price });
    text(ctx, `${item.price} EMAS`, rect.x + rect.w / 2, rect.y + rect.h + 20, FONT.small, run.gold >= item.price ? COLORS.gold : COLORS.bad);
  });
  const bx = 1000;
  const buttons = [];
  if (run.shop.relic && !run.shop.relic.sold) buttons.push({ id: 'relic', label: `Relik: ${run.shop.relic.def.name} — ${run.shop.relic.price}`, y: 230 });
  if (!run.shop.healed) buttons.push({ id: 'heal', label: `Pulih 25 HP — 30 emas`, y: 290 });
  if (!run.shop.removed) buttons.push({ id: 'remove', label: `Buang 1 kartu — 75 emas`, y: 350 });
  ui.shopButtons = [];
  for (const b of buttons) {
    const rect = { x: bx, y: b.y, w: 250, h: 48, id: b.id };
    ui.shopButtons.push(rect);
    ctx.fillStyle = '#1d3a56';
    rr(ctx, rect.x, rect.y, rect.w, rect.h, 10);
    ctx.fill();
    ctx.strokeStyle = COLORS.panelEdge;
    ctx.stroke();
    wrapText(ctx, b.label, rect.x + rect.w / 2, rect.y + 16, rect.w - 16, 16, FONT.tiny, COLORS.ink);
  }
  if (ui.shopRemoveMode) text(ctx, 'Klik kartu di daftar dek untuk membuangnya (Esc batal)', 640, 560, FONT.small, COLORS.gold);
  const leave = { x: 540, y: 620, w: 200, h: 48 };
  ui.leaveBtn = leave;
  ctx.fillStyle = '#237a43';
  rr(ctx, leave.x, leave.y, leave.w, leave.h, 11);
  ctx.fill();
  text(ctx, 'LANJUT ▸', leave.x + leave.w / 2, leave.y + 25, FONT.small, '#ffffff');
  if (ui.shopRemoveMode || ui.restUpgradeMode) drawDeckGrid(ctx, run, ui, true);
}

export function deckGridRects(run) {
  const rects = [];
  const perRow = 6;
  run.deck.forEach((card, i) => {
    const col = i % perRow;
    const row = Math.floor(i / perRow);
    rects.push({ x: 110 + col * 182, y: 150 + row * 240, w: 160, h: 220, index: i });
  });
  return rects;
}

function drawDeckGrid(ctx, run, ui, selectable) {
  ctx.fillStyle = 'rgba(4,10,18,0.88)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  text(ctx, selectable ? 'PILIH KARTU' : `DEKMU — ${run.deck.length} KARTU`, 640, 92, FONT.big, COLORS.ink);
  text(ctx, selectable ? 'Klik satu kartu' : 'Klik di mana saja / D / Esc untuk menutup', 640, 122, FONT.small, COLORS.inkDim);
  const rects = deckGridRects(run);
  rects.slice(0, 12).forEach((rect, i) => {
    drawCard(ctx, run.deck[i], rect.x, rect.y, rect.w, rect.h, { raised: ui.hoverDeck === i });
  });
  if (run.deck.length > 12) text(ctx, `…dan ${run.deck.length - 12} kartu lagi`, 640, 660, FONT.small, COLORS.inkDim);
}

function drawRest(ctx, run, ui) {
  ctx.fillStyle = 'rgba(6,14,24,0.72)';
  ctx.fillRect(0, LAYOUT.topBarH, VIEW.w, VIEW.h - LAYOUT.topBarH);
  text(ctx, 'API UNGGUN', 640, 120, FONT.big, '#ff9d5c');
  text(ctx, 'Istirahat sejenak di lembah yang sunyi…', 640, 156, FONT.small, COLORS.inkDim);
  // campfire
  ctx.fillStyle = '#ff9d5c';
  ctx.beginPath(); ctx.moveTo(640, 210); ctx.quadraticCurveTo(680, 260, 662, 300); ctx.quadraticCurveTo(640, 318, 618, 300); ctx.quadraticCurveTo(600, 260, 640, 210); ctx.fill();
  ctx.fillStyle = '#ffd166';
  ctx.beginPath(); ctx.moveTo(640, 246); ctx.quadraticCurveTo(660, 274, 650, 296); ctx.quadraticCurveTo(640, 306, 630, 296); ctx.quadraticCurveTo(620, 274, 640, 246); ctx.fill();
  ctx.strokeStyle = '#6b4a2e'; ctx.lineWidth = 8;
  ctx.beginPath(); ctx.moveTo(596, 312); ctx.lineTo(684, 300); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(596, 300); ctx.lineTo(684, 312); ctx.stroke();
  const heal = { x: 330, y: 400, w: 280, h: 90, id: 'heal' };
  const up = { x: 670, y: 400, w: 280, h: 90, id: 'upgrade' };
  ui.restButtons = [heal, up];
  for (const b of [heal, up]) {
    ctx.fillStyle = '#1d3a56';
    rr(ctx, b.x, b.y, b.w, b.h, 14);
    ctx.fill();
    ctx.strokeStyle = COLORS.panelEdge;
    ctx.stroke();
  }
  text(ctx, 'TIDUR', heal.x + 140, heal.y + 30, FONT.med, COLORS.good);
  text(ctx, `Pulih ${Math.round(run.maxHp * 0.3)} HP (30%)`, heal.x + 140, heal.y + 62, FONT.small, COLORS.ink);
  text(ctx, 'ASAH KARTU', up.x + 140, up.y + 30, FONT.med, COLORS.gold);
  text(ctx, 'Upgrade 1 kartu di dek', up.x + 140, up.y + 62, FONT.small, COLORS.ink);
  if (ui.restUpgradeMode) drawDeckGrid(ctx, run, ui, true);
}

function drawEvent(ctx, run, ui) {
  ctx.fillStyle = 'rgba(6,14,24,0.72)';
  ctx.fillRect(0, LAYOUT.topBarH, VIEW.w, VIEW.h - LAYOUT.topBarH);
  const ev = run.event;
  text(ctx, 'KEJADIAN', 640, 110, FONT.small, COLORS.inkDim);
  text(ctx, ev.def.title.toUpperCase(), 640, 150, FONT.big, COLORS.ink);
  wrapText(ctx, ev.def.text, 640, 210, 760, 26, FONT.med, COLORS.ink);
  ui.eventButtons = [];
  if (ev.resolved) {
    text(ctx, ev.resolved, 640, 320, FONT.med, COLORS.gold);
    const leave = { x: 540, y: 420, w: 200, h: 52 };
    ui.leaveBtn = leave;
    ctx.fillStyle = '#237a43';
    rr(ctx, leave.x, leave.y, leave.w, leave.h, 11);
    ctx.fill();
    text(ctx, 'LANJUT ▸', leave.x + leave.w / 2, leave.y + 27, FONT.small, '#ffffff');
  } else {
    ev.def.choices.forEach((choice, i) => {
      const rect = { x: 340, y: 300 + i * 84, w: 600, h: 64, index: i };
      ui.eventButtons.push(rect);
      ctx.fillStyle = '#1d3a56';
      rr(ctx, rect.x, rect.y, rect.w, rect.h, 12);
      ctx.fill();
      ctx.strokeStyle = COLORS.panelEdge;
      ctx.stroke();
      text(ctx, `${i + 1}. ${choice.label}`, rect.x + rect.w / 2, rect.y + 33, FONT.small, COLORS.ink);
    });
  }
}

function drawTitle(ctx, run, ui, t) {
  // staged combat behind the title panel
  if (run.combat) {
    drawPlayer(ctx, run, ui, t);
    for (const rect of enemyRects(run)) drawEnemy(ctx, run, rect.enemy, rect, ui, t);
  }
  ctx.fillStyle = 'rgba(6,14,24,0.45)';
  ctx.fillRect(0, LAYOUT.topBarH, VIEW.w, VIEW.h - LAYOUT.topBarH);
  const px = 104;
  const py = 104;
  const pw = 528;
  const ph = 408;
  ctx.fillStyle = 'rgba(10,22,36,0.94)';
  rr(ctx, px, py, pw, ph, 20);
  ctx.fill();
  ctx.strokeStyle = COLORS.gold;
  ctx.lineWidth = 3;
  ctx.stroke();
  text(ctx, TITLE, px + pw / 2, py + 56, '800 41px system-ui, "Segoe UI", Arial, sans-serif', COLORS.gold);
  wrapText(ctx, SUBTITLE, px + pw / 2, py + 100, pw - 60, 24, FONT.small, COLORS.ink);
  const lines = [
    'Bangun dekmu, baca NIAT musuh, dan kalahkan Raja Kabut.',
    '',
    'Klik kartu → klik musuh · 1-5 pilih kartu',
    'E / Enter akhiri giliran · D lihat dek · H bantuan',
    'Peta bercabang: bertarung, elite, toko, api unggun, kejadian.',
  ];
  lines.forEach((l, i) => text(ctx, l, px + pw / 2, py + 150 + i * 30, FONT.small, COLORS.ink));
  const pulse = 0.75 + Math.sin(t * 3.4) * 0.25;
  ctx.save();
  ctx.globalAlpha = pulse;
  text(ctx, 'TEKAN ENTER / KLIK UNTUK MULAI', px + pw / 2, py + ph - 48, FONT.med, COLORS.good);
  ctx.restore();
  if (run.combat) {
    const rects = handRects(run, ui);
    rects.forEach((rect, i) => {
      if (rect.x + rect.w < px + pw + 40) return;
      drawCard(ctx, run.combat.hand[i], rect.x, rect.y, rect.w, rect.h, { rot: rect.rot, keyHint: `${i + 1}` });
    });
    drawEnergyOrb(ctx, run.combat);
    const counts = deckCounts(run.combat);
    drawPile(ctx, LAYOUT.drawPile, counts.draw, 'TARIK', '#2e6f8e');
    drawPile(ctx, LAYOUT.discardPile, counts.discard, 'BUANG', '#6b4a2e');
  }
}

function drawEnding(ctx, run, won) {
  ctx.fillStyle = 'rgba(6,14,24,0.78)';
  ctx.fillRect(0, LAYOUT.topBarH, VIEW.w, VIEW.h - LAYOUT.topBarH);
  const px = 340;
  const py = 150;
  const pw = 600;
  const ph = 380;
  ctx.fillStyle = 'rgba(10,22,36,0.95)';
  rr(ctx, px, py, pw, ph, 20);
  ctx.fill();
  ctx.strokeStyle = won ? COLORS.gold : COLORS.bad;
  ctx.lineWidth = 3;
  ctx.stroke();
  text(ctx, won ? 'RAJA KABUT TUMBANG!' : 'LENTERA PADAM…', px + pw / 2, py + 60, FONT.big, won ? COLORS.gold : COLORS.bad);
  text(ctx, won ? 'Lembah kembali terang. Run selesai — kamu MENANG!' : 'Bayangan lembah menang kali ini. Coba lagi dengan dek baru!', px + pw / 2, py + 104, FONT.small, COLORS.ink);
  const rows = [
    ['Pertarungan dimenangkan', `${run.battlesWon}`],
    ['Lantai dicapai', `${run.floorsCleared}/10`],
    ['Kartu di dek', `${run.deck.length}`],
    ['Emas tersisa', `${run.gold}`],
    ['Relik', `${run.relics.length}`],
    ['SKOR RUN', `${run.battlesWon * 100 + run.floorsCleared * 40 + run.gold + run.deck.length * 5 + (won ? 500 : 0)}`],
  ];
  rows.forEach(([k, v], i) => {
    text(ctx, k, px + 90, py + 160 + i * 34, FONT.small, COLORS.inkDim, 'left');
    text(ctx, v, px + pw - 90, py + 160 + i * 34, FONT.small, COLORS.ink, 'right');
  });
  text(ctx, 'TEKAN ENTER UNTUK RUN BARU', px + pw / 2, py + ph - 40, FONT.med, COLORS.good);
}

function drawHelp(ctx) {
  ctx.fillStyle = 'rgba(4,10,18,0.9)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  text(ctx, 'CARA BERMAIN', 640, 100, FONT.big, COLORS.gold);
  const lines = [
    'Tujuan: jelajahi peta bercabang dan kalahkan RAJA KABUT di puncak.',
    'Tiap giliran: 3 Energi, tarik 5 kartu. Kartu butuh Energi sebesar angka di pojoknya.',
    'NIAT MUSUH di atas kepala musuh menunjukkan aksi berikutnya — bersiaplah!',
    'Blok menyerap serangan. Rentan: kena +50%. Lemah: serangan -25%. Racun: kena tiap giliran.',
    'Menang pertarungan → pilih 1 dari 3 kartu + emas. Elite memberi relik.',
    'Toko: beli kartu/relik, pulih, buang kartu. Api Unggun: tidur atau upgrade kartu.',
    'Klik kartu lalu klik musuh (kartu sasaran). 1-5 pilih kartu, E/Enter akhiri giliran.',
    'D lihat dek · H bantuan · M suara · R run baru.',
  ];
  lines.forEach((l, i) => text(ctx, l, 640, 170 + i * 40, FONT.small, COLORS.ink));
  text(ctx, 'Klik / H / Esc untuk kembali', 640, 560, FONT.small, COLORS.inkDim);
}

function drawFloaters(ctx, ui) {
  for (const f of ui.floaters) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - f.t / 1.1);
    const y = f.y - f.t * 46;
    ctx.font = '800 30px system-ui, Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 5;
    ctx.strokeStyle = 'rgba(0,0,0,0.65)';
    ctx.strokeText(f.text, f.x, y);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, y);
    ctx.restore();
  }
}

export function render(ctx, run, ui) {
  const t = ui.time;
  ctx.save();
  if (ui.shake > 0) {
    ctx.translate((Math.random() - 0.5) * ui.shake, (Math.random() - 0.5) * ui.shake);
  }
  drawBackground(ctx, t);
  drawTopBar(ctx, run, ui);
  if (run.screen === SCREEN.TITLE) drawTitle(ctx, run, ui, t);
  else if (run.screen === SCREEN.MAP) drawMap(ctx, run, ui, t);
  else if (run.screen === SCREEN.COMBAT && run.combat) drawCombat(ctx, run, ui, t);
  else if (run.screen === SCREEN.REWARD && run.reward) drawReward(ctx, run, ui);
  else if (run.screen === SCREEN.SHOP && run.shop) drawShop(ctx, run, ui);
  else if (run.screen === SCREEN.REST) drawRest(ctx, run, ui);
  else if (run.screen === SCREEN.EVENT && run.event) drawEvent(ctx, run, ui);
  else if (run.screen === SCREEN.WIN) drawEnding(ctx, run, true);
  else if (run.screen === SCREEN.LOSE) drawEnding(ctx, run, false);
  else drawMap(ctx, run, ui, t);
  if (ui.deckOpen) drawDeckGrid(ctx, run, ui, false);
  if (ui.helpOpen) drawHelp(ctx);
  drawFloaters(ctx, ui);
  ctx.restore();
}
