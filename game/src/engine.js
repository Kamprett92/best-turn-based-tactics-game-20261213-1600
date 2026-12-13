// PASANG engine: grid rules, movement, line of sight, combat forecasts and
// the enemy AI. No canvas, no DOM — main.js drives it and render.js draws it.

import { BOARD_W, BOARD_H, TERRAIN, HEROES, FOES, MISSIONS } from './data.js';

export const key = (x, y) => x + ',' + y;
export const inBoard = (x, y) => x >= 0 && y >= 0 && x < BOARD_W && y < BOARD_H;
export const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return () => {
    s ^= s << 13; s ^= s >>> 17; s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
}

let nextId = 1;
function makeUnit(base, side, x, y, diff) {
  const foe = side === 'foe';
  const maxHp = Math.round(base.hp * (foe ? diff.foeHp : 1));
  return {
    id: nextId++, side, x, y, px: x, py: y,
    name: base.name || base.cls, cls: base.cls, glyph: base.glyph,
    color: base.color, trim: base.trim, blurb: base.blurb,
    hp: maxHp, maxHp, move: base.move, speed: base.speed,
    atk: base.atk + (foe ? diff.foeAtk : 0), def: base.def,
    hit: base.hit, range: base.range, poison: !!base.poison, boss: !!base.boss,
    abilities: (base.abilities || []).map((a) => ({ ...a, left: 0 })),
    moved: false, acted: false, shield: 0, status: {}, alive: true, face: foe ? -1 : 1,
  };
}

export function newBattle(missionIdx, diff, seed) {
  const mission = MISSIONS[missionIdx];
  const units = [];
  mission.heroes.forEach(([x, y], i) => units.push(makeUnit(HEROES[i], 'hero', x, y, diff)));
  mission.foes.forEach(([kind, x, y]) => units.push(makeUnit(FOES[kind], 'foe', x, y, diff)));
  return {
    mission, missionIdx, diff, units, round: 1, phase: 'player',
    salves: 3, log: [], over: null, rng: makeRng(seed),
    stats: { shots: 0, hits: 0, dealt: 0, taken: 0, felled: 0 },
  };
}

export const terrainAt = (st, x, y) => TERRAIN[st.mission.map[y][x]];
export const unitAt = (st, x, y) => st.units.find((u) => u.alive && u.x === x && u.y === y);
export const living = (st, side) => st.units.filter((u) => u.alive && u.side === side);

// Dijkstra over terrain costs. Allies may be passed through, foes block,
// and nobody may stop on an occupied tile.
export function reachable(st, unit) {
  const budget = unit.status.rooted ? 0 : unit.move;
  const best = new Map([[key(unit.x, unit.y), { x: unit.x, y: unit.y, cost: 0, from: null }]]);
  const queue = [best.get(key(unit.x, unit.y))];
  while (queue.length) {
    queue.sort((a, b) => a.cost - b.cost);
    const cur = queue.shift();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = cur.x + dx, y = cur.y + dy;
      if (!inBoard(x, y)) continue;
      const t = terrainAt(st, x, y);
      if (!t.pass) continue;
      const occ = unitAt(st, x, y);
      if (occ && occ.side !== unit.side) continue;
      const cost = cur.cost + t.cost;
      if (cost > budget) continue;
      const old = best.get(key(x, y));
      if (!old || cost < old.cost) {
        const node = { x, y, cost, from: cur };
        best.set(key(x, y), node);
        queue.push(node);
      }
    }
  }
  for (const [k, node] of best) {
    const occ = unitAt(st, node.x, node.y);
    if (occ && occ !== unit) best.delete(k);
  }
  return best;
}

export function pathTo(reach, x, y) {
  const path = [];
  let node = reach.get(key(x, y));
  while (node) { path.unshift({ x: node.x, y: node.y }); node = node.from; }
  return path;
}

// Bresenham line; black rock blocks sight, nothing else does.
export function hasLineOfSight(st, a, b) {
  let x = a.x, y = a.y;
  const dx = Math.abs(b.x - a.x), dy = Math.abs(b.y - a.y);
  const sx = a.x < b.x ? 1 : -1, sy = a.y < b.y ? 1 : -1;
  let err = dx - dy, guard = 0;
  while (!(x === b.x && y === b.y) && guard++ < 40) {
    const e2 = 2 * err;
    if (e2 > -dy) { err -= dy; x += sx; }
    if (e2 < dx) { err += dx; y += sy; }
    if (x === b.x && y === b.y) break;
    if (st.mission.map[y][x] === '#') return false;
  }
  return true;
}

export function inRange(unit, target, range) {
  const d = dist(unit, target);
  const [lo, hi] = Array.isArray(range) ? range : [1, range];
  return d >= lo && d <= hi;
}

// Flanking: an ally of the attacker stands on the target's far side.
export function isFlanked(st, attacker, target) {
  const dx = Math.sign(target.x - attacker.x), dy = Math.sign(target.y - attacker.y);
  if (!dx && !dy) return false;
  const far = unitAt(st, target.x + dx, target.y + dy);
  return !!far && far.side === attacker.side && far !== attacker;
}

// The full damage forecast the panel shows before you commit: every modifier
// named, so a miss or a shrug never feels arbitrary.
export function forecast(st, attacker, target, power, baseHit, critBonus = 0) {
  const reasons = [];
  let hit = baseHit;
  const cover = terrainAt(st, target.x, target.y).cover;
  if (cover) { hit -= cover; reasons.push(`−${cover}% ${terrainAt(st, target.x, target.y).name.toLowerCase()} cover`); }
  const elevDiff = terrainAt(st, attacker.x, attacker.y).elev - terrainAt(st, target.x, target.y).elev;
  if (elevDiff > 0) { hit += 10; reasons.push('+10% high ground'); }
  if (elevDiff < 0) { hit -= 10; reasons.push('−10% shooting uphill'); }
  const flank = isFlanked(st, attacker, target);
  if (flank) { hit += 15; reasons.push('+15% flanking'); }
  if (target.status.veiled) { hit -= 35; reasons.push('−35% smoke veil'); }
  hit = Math.max(5, Math.min(99, hit));
  const crit = Math.min(80, 10 + critBonus + (flank ? 10 : 0));
  const raw = power + (elevDiff > 0 ? 1 : 0) + (flank ? 2 : 0);
  const dmg = Math.max(1, raw - target.def);
  return { hit, crit, dmg, critDmg: Math.round(dmg * 1.6), reasons, flank };
}

export function applyDamage(st, target, amount) {
  let left = amount;
  if (target.shield > 0) {
    const soaked = Math.min(target.shield, left);
    target.shield -= soaked; left -= soaked;
  }
  target.hp -= left;
  if (target.hp <= 0) { target.hp = 0; target.alive = false; }
  return left;
}

export function checkEnd(st) {
  if (st.over) return st.over;
  const heroes = living(st, 'hero').length;
  const foes = living(st, 'foe').length;
  if (heroes === 0) st.over = 'defeat';
  else if (st.mission.objective === 'boss' && !st.units.some((u) => u.boss && u.alive)) st.over = 'victory';
  else if (foes === 0) st.over = 'victory';
  return st.over;
}

export function seizeCheck(st) {
  if (st.mission.objective !== 'seize') return false;
  return living(st, 'hero').some((u) => st.mission.map[u.y][u.x] === 'S');
}

export function turnOrder(st) {
  return [...st.units].filter((u) => u.alive).sort((a, b) => b.speed - a.speed || a.id - b.id);
}

// ---- Enemy AI ------------------------------------------------------------
// Each foe scores every tile it can reach against every hero it could then
// hit: expected damage, kill bonus, focus on the wounded, a taste for cover
// and high ground, and a penalty for ending next to three angry Wardens.
export function planFoeTurn(st, foe) {
  if (foe.status.stunned) return { stay: true, stunned: true };
  const reach = reachable(st, foe);
  const heroes = living(st, 'hero');
  let best = null;
  for (const node of reach.values()) {
    const ghost = { ...foe, x: node.x, y: node.y };
    const tile = terrainAt(st, node.x, node.y);
    let score = tile.cover * 0.12 + tile.elev * 2.5 - node.cost * 0.15;
    // Drift toward the nearest hero when nobody is in range yet.
    const nearest = Math.min(...heroes.map((h) => dist(ghost, h)));
    score -= nearest * 1.6;
    let target = null;
    for (const hero of heroes) {
      if (!inRange(ghost, hero, foe.range)) continue;
      if (dist(ghost, hero) > 1 && !hasLineOfSight(st, ghost, hero)) continue;
      const f = forecast(st, ghost, hero, foe.atk, foe.hit);
      let s = (f.dmg * f.hit) / 10 + (hero.maxHp - hero.hp) * 0.25;
      if (f.dmg >= hero.hp + hero.shield) s += 60;
      if (foe.poison && !hero.status.poisoned) s += 9;
      if (s > (target ? target.s : -Infinity)) target = { hero, s, f };
    }
    if (target) score += target.s;
    const adjacentHeroes = heroes.filter((h) => dist(ghost, h) === 1).length;
    if (foe.range[0] >= 2) score -= adjacentHeroes * 14; // archers dislike company
    else score -= Math.max(0, adjacentHeroes - 1) * 5;
    if (!best || score > best.score) best = { score, node, target: target && target.hero };
  }
  return { path: pathTo(reach, best.node.x, best.node.y), target: best.target };
}

export function startPhase(st, side) {
  for (const u of living(st, side)) {
    u.moved = false; u.acted = false;
    for (const a of u.abilities) a.left = Math.max(0, a.left - 1);
    if (side === 'hero') delete u.status.veiled;
  }
}

// Poison ticks and shrine mending at the start of a side's phase.
export function phaseUpkeep(st, side) {
  const events = [];
  for (const u of living(st, side)) {
    if (u.status.poisoned) {
      const dealt = applyDamage(st, u, 3);
      events.push({ unit: u, text: `-${dealt} poison`, kind: 'poison' });
      u.status.poisoned -= 1;
      if (!u.status.poisoned) delete u.status.poisoned;
    }
    if (u.alive && st.mission.map[u.y][u.x] === 'S' && u.hp < u.maxHp) {
      const healed = Math.min(4, u.maxHp - u.hp);
      u.hp += healed;
      events.push({ unit: u, text: `+${healed} shrine`, kind: 'heal' });
    }
    if (u.status.rooted) { u.status.rooted -= 1; if (!u.status.rooted) delete u.status.rooted; }
  }
  return events;
}
