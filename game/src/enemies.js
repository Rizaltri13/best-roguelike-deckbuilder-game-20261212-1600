// Enemy definitions and intent patterns for Dek Lembah Kabut.
// One job: who the player fights and what each enemy plans to do next,
// so the intent pill on screen is always the truth.

export const ENEMY_DEFS = {
  serigala: {
    id: 'serigala', name: 'Serigala Kabut', hp: 30, kind: 'wolf', tier: 'biasa',
    moves: [
      { kind: 'attack', dmg: 6, label: 'SERANG' },
      { kind: 'attack', dmg: 8, label: 'SERANG' },
      { kind: 'buff', strength: 2, label: 'KUAT' },
    ],
  },
  golem: {
    id: 'golem', name: 'Golem Akar', hp: 44, kind: 'golem', tier: 'biasa',
    moves: [
      { kind: 'attack', dmg: 9, label: 'SERANG' },
      { kind: 'block', block: 12, label: 'BLOK' },
      { kind: 'attack', dmg: 12, label: 'SERANG' },
    ],
  },
  penyihir: {
    id: 'penyihir', name: 'Penyihir Rawa', hp: 32, kind: 'witch', tier: 'biasa',
    moves: [
      { kind: 'debuff', weak: 1, vuln: 1, label: 'KUTUK' },
      { kind: 'attack', dmg: 6, hits: 2, label: 'SERANG' },
      { kind: 'poison', poison: 3, label: 'RACUN' },
    ],
  },
  kelelawar: {
    id: 'kelelawar', name: 'Kelelawar Senja', hp: 24, kind: 'bat', tier: 'biasa',
    moves: [
      { kind: 'attack', dmg: 3, hits: 2, label: 'SERANG' },
      { kind: 'attack', dmg: 6, label: 'SERANG' },
      { kind: 'buff', strength: 1, label: 'KUAT' },
    ],
  },
  kumbang: {
    id: 'kumbang', name: 'Kumbang Baja', hp: 38, kind: 'beetle', tier: 'biasa',
    moves: [
      { kind: 'block', block: 10, label: 'BLOK' },
      { kind: 'attack', dmg: 10, label: 'SERANG' },
      { kind: 'attack', dmg: 8, label: 'SERANG' },
    ],
  },
  bayangan: {
    id: 'bayangan', name: 'Bayangan Peniru', hp: 36, kind: 'shadow', tier: 'biasa',
    moves: [
      { kind: 'attack', dmg: 8, label: 'SERANG' },
      { kind: 'debuff', vuln: 2, label: 'KUTUK' },
      { kind: 'attack', dmg: 12, label: 'SERANG' },
    ],
  },
  penjaga: {
    id: 'penjaga', name: 'Penjaga Gerbang', hp: 72, kind: 'guardian', tier: 'elite',
    moves: [
      { kind: 'attack', dmg: 13, label: 'SERANG' },
      { kind: 'block', block: 16, label: 'BLOK' },
      { kind: 'attack', dmg: 7, hits: 2, label: 'SERANG' },
      { kind: 'buff', strength: 2, label: 'KUAT' },
    ],
  },
  raksasa: {
    id: 'raksasa', name: 'Raksasa Lumut', hp: 88, kind: 'giant', tier: 'elite',
    moves: [
      { kind: 'attack', dmg: 16, label: 'SERANG' },
      { kind: 'debuff', weak: 2, label: 'KUTUK' },
      { kind: 'attack', dmg: 10, hits: 2, label: 'SERANG' },
    ],
  },
  raja: {
    id: 'raja', name: 'Raja Kabut', hp: 122, kind: 'boss', tier: 'boss',
    moves: [
      { kind: 'attack', dmg: 15, label: 'SERANG' },
      { kind: 'debuff', weak: 1, vuln: 1, label: 'KUTUK' },
      { kind: 'attack', dmg: 8, hits: 3, label: 'SERANG' },
      { kind: 'block', block: 20, label: 'BLOK' },
      { kind: 'attack', dmg: 20, label: 'SERANG' },
    ],
  },
};

export const NORMAL_POOL = ['serigala', 'golem', 'penyihir', 'kelelawar', 'kumbang', 'bayangan'];
export const ELITE_POOL = ['penjaga', 'raksasa'];

export function makeEnemy(id, rng, floor) {
  const base = ENEMY_DEFS[id];
  if (!base) throw new Error('unknown enemy ' + id);
  const scale = 1 + Math.max(0, floor - 1) * 0.045;
  const maxHp = Math.round(base.hp * (base.tier === 'boss' ? 1 : scale)) + (rng ? rng.int(0, 4) : 0);
  return {
    defId: id,
    name: base.name,
    kind: base.kind,
    tier: base.tier,
    maxHp,
    hp: maxHp,
    block: 0,
    strength: 0,
    vuln: 0,
    weak: 0,
    poison: 0,
    moveIndex: rng ? rng.int(0, base.moves.length - 1) : 0,
    intent: null,
    enraged: false,
    alive: true,
  };
}

export function chooseIntent(enemy) {
  const moves = ENEMY_DEFS[enemy.defId].moves;
  enemy.intent = { ...moves[enemy.moveIndex % moves.length] };
  return enemy.intent;
}

export function advanceIntent(enemy) {
  const moves = ENEMY_DEFS[enemy.defId].moves;
  enemy.moveIndex = (enemy.moveIndex + 1) % moves.length;
  return chooseIntent(enemy);
}

export function intentDamage(intent, enemy) {
  if (!intent || intent.kind !== 'attack') return 0;
  const per = Math.max(0, intent.dmg + (enemy ? enemy.strength : 0));
  const weakened = enemy && enemy.weak > 0 ? Math.floor(per * 0.75) : per;
  return weakened * (intent.hits || 1);
}

export function intentText(intent, enemy) {
  if (!intent) return '?';
  if (intent.kind === 'attack') {
    const per = Math.max(0, intent.dmg + (enemy ? enemy.strength : 0));
    const shown = enemy && enemy.weak > 0 ? Math.floor(per * 0.75) : per;
    return intent.hits ? `SERANG ${shown}×${intent.hits}` : `SERANG ${shown}`;
  }
  if (intent.kind === 'block') return `BLOK ${intent.block}`;
  if (intent.kind === 'buff') return `KUAT +${intent.strength}`;
  if (intent.kind === 'poison') return `RACUN ${intent.poison}`;
  if (intent.kind === 'debuff') {
    const bits = [];
    if (intent.weak) bits.push(`Lemah ${intent.weak}`);
    if (intent.vuln) bits.push(`Rentan ${intent.vuln}`);
    return `KUTUK ${bits.join(' ')}`;
  }
  return intent.label || '?';
}

export function encounterFor(rng, tier, floor) {
  if (tier === 'boss') return [makeEnemy('raja', rng, floor)];
  if (tier === 'elite') return [makeEnemy(rng.pick(ELITE_POOL), rng, floor)];
  const count = floor >= 6 && rng.chance(0.25) ? 3 : floor >= 3 && rng.chance(0.5) ? 2 : rng.chance(0.35) ? 2 : 1;
  const foes = [];
  for (let i = 0; i < count; i++) foes.push(makeEnemy(rng.pick(NORMAL_POOL), rng, floor));
  return foes;
}
