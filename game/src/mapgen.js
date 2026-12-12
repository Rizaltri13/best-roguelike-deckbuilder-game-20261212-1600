// Branching room-map generation for Dek Lembah Kabut.
// One job: build a seeded map of rooms that always ends at the boss,
// with every node reachable from the start.

import { MAP } from './config.js';

export const NODE_TYPES = {
  battle: { id: 'battle', label: 'Pertarungan', icon: 'sword' },
  elite: { id: 'elite', label: 'Elite', icon: 'horn' },
  shop: { id: 'shop', label: 'Toko', icon: 'coin' },
  rest: { id: 'rest', label: 'Api Unggun', icon: 'fire' },
  event: { id: 'event', label: 'Kejadian', icon: 'mystery' },
  boss: { id: 'boss', label: 'RAJA KABUT', icon: 'crown' },
  start: { id: 'start', label: 'Mulai', icon: 'flag' },
};

function pickType(rng, floor) {
  if (floor === 0) return 'battle';
  if (floor === MAP.floors - 1) return 'rest';
  const roll = rng.next();
  if (roll < 0.46) return 'battle';
  if (roll < 0.58) return floor >= 2 ? 'elite' : 'battle';
  if (roll < 0.72) return 'event';
  if (roll < 0.86) return 'rest';
  return 'shop';
}

export function generateMap(rng) {
  const nodes = [];
  const byId = new Map();
  function add(node) {
    nodes.push(node);
    byId.set(node.id, node);
    return node;
  }
  const start = add({ id: 'start', floor: -1, col: 1.5, type: 'start', next: [], visited: true });
  const floors = [];
  for (let f = 0; f < MAP.floors; f++) {
    const row = [];
    const count = f === 0 ? 2 : rng.int(2, MAP.columns);
    const cols = rng.sample([0, 1, 2, 3], count).sort((a, b) => a - b);
    for (const col of cols) {
      row.push(add({ id: `f${f}c${col}`, floor: f, col, type: pickType(rng, f), next: [], visited: false }));
    }
    floors.push(row);
  }
  const boss = add({ id: 'boss', floor: MAP.bossFloor, col: 1.5, type: 'boss', next: [], visited: false });

  function link(fromRow, toRow) {
    for (const from of fromRow) {
      const sorted = toRow.slice().sort((a, b) => Math.abs(a.col - from.col) - Math.abs(b.col - from.col));
      const reach = sorted.filter((n) => Math.abs(n.col - from.col) <= 1.6);
      const targets = reach.length ? reach.slice(0, rng.int(1, Math.min(2, reach.length))) : [sorted[0]];
      for (const t of targets) if (!from.next.includes(t.id)) from.next.push(t.id);
    }
    // No orphan rooms: every node on the next floor gets at least one path in.
    for (const to of toRow) {
      const hasIn = fromRow.some((n) => n.next.includes(to.id));
      if (!hasIn) {
        const nearest = fromRow.slice().sort((a, b) => Math.abs(a.col - to.col) - Math.abs(b.col - to.col))[0];
        nearest.next.push(to.id);
      }
    }
  }

  link([start], floors[0]);
  for (let f = 0; f < MAP.floors - 1; f++) link(floors[f], floors[f + 1]);
  link(floors[MAP.floors - 1], [boss]);

  return { nodes, byId, startId: 'start', bossId: 'boss', floors };
}

export function reachableFrom(map, nodeId) {
  const seen = new Set();
  const queue = [nodeId];
  while (queue.length) {
    const id = queue.shift();
    if (seen.has(id)) continue;
    seen.add(id);
    const node = map.byId.get(id);
    if (node) for (const n of node.next) queue.push(n);
  }
  return seen;
}

export function mapIsConnected(map) {
  const seen = reachableFrom(map, map.startId);
  return map.nodes.every((n) => seen.has(n.id)) && seen.has(map.bossId);
}

export function nextChoices(map, currentId) {
  const node = map.byId.get(currentId);
  if (!node) return [];
  return node.next.map((id) => map.byId.get(id)).filter(Boolean);
}
