// PASANG — Tidebound Tactics. Main loop, input, action resolution and the
// enemy phase. Rules live in engine.js, tables in data.js, drawing in
// render.js + ui.js, sound in audio.js.

import { BOARD_W, BOARD_H, TERRAIN, DIFFICULTIES } from './data.js';
import {
  newBattle, reachable, pathTo, hasLineOfSight, inRange, forecast,
  applyDamage, checkEnd, seizeCheck, planFoeTurn, startPhase, phaseUpkeep,
  living, unitAt, dist, key,
} from './engine.js';
import {
  VIEW_W, VIEW_H, BOARD_X, BOARD_Y, TILE, tileCenter,
  drawBoard, drawUnits, drawEffects,
} from './render.js';
import {
  drawBackdrop, drawTopBar, drawSidePanel, drawLogStrip,
  drawTitle, drawHelp, drawEndOverlay,
} from './ui.js';
import { sfx, setMuted, isMuted } from './audio.js';

const canvas = document.getElementById('game');
const g = canvas.getContext('2d');
canvas.width = VIEW_W;
canvas.height = VIEW_H;
const statusEl = document.getElementById('status');

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 7);

const ui = {
  screen: 'title', st: null, time: 0, buttons: [], mouse: null,
  selected: null, inspect: null, reach: null, hover: null, cursor: { x: 1, y: 3 },
  mode: null, abilityIdx: 0, targetTiles: null, aoeTiles: null, aoeKind: null,
  pathPreview: null, forecastInfo: null, hint: null, terrainInfo: null,
  floaters: [], particles: [], projectiles: [], busy: false, actingFoe: null,
  undo: null, help: false, muted: false,
  diffIdx: Math.min(2, Number(localStorage.getItem('pasang-diff') || 1)),
  unlocked: Math.min(2, Number(localStorage.getItem('pasang-unlocked') || 0)),
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (line) => { ui.st.log.push(line); statusEl.textContent = line; };

function startMission(idx) {
  ui.st = newBattle(idx, DIFFICULTIES[ui.diffIdx], seed + idx * 131);
  ui.screen = 'battle';
  ui.mode = null; ui.undo = null; ui.busy = false; ui.actingFoe = null;
  ui.floaters = []; ui.particles = []; ui.projectiles = [];
  log(ui.st.mission.intro);
  log(`Objective: ${ui.st.mission.goal}`);
  selectUnit(living(ui.st, 'hero')[0]);
}

function selectUnit(unit) {
  ui.selected = unit;
  ui.inspect = unit;
  ui.mode = null;
  ui.targetTiles = null;
  ui.forecastInfo = null;
  ui.reach = unit && unit.side === 'hero' && !unit.moved && !unit.acted && ui.st.phase === 'player'
    ? reachable(ui.st, unit) : null;
  if (unit) ui.cursor = { x: unit.x, y: unit.y };
}

function nextReadyHero(after) {
  const heroes = living(ui.st, 'hero').filter((u) => !u.acted);
  if (!heroes.length) { ui.selected = null; ui.reach = null; ui.mode = null; return; }
  const idx = after ? heroes.indexOf(after) : -1;
  selectUnit(heroes[(idx + 1) % heroes.length] || heroes[0]);
}

// ---- Targeting -------------------------------------------------------------

function currentAbility() {
  return ui.selected && ui.mode === 'ability' ? ui.selected.abilities[ui.abilityIdx] : null;
}

function computeTargets() {
  const u = ui.selected;
  ui.targetTiles = null;
  if (!u || !ui.mode) return;
  const ability = currentAbility();
  const tiles = [];
  if (ui.mode === 'attack' || (ability && ['shot', 'line', 'chain'].includes(ability.kind))) {
    const range = ui.mode === 'attack' ? u.range : ability.range;
    for (const foe of living(ui.st, 'foe')) {
      if (!inRange(u, foe, range)) continue;
      if (dist(u, foe) > 1 && !hasLineOfSight(ui.st, u, foe)) continue;
      tiles.push({ x: foe.x, y: foe.y, unit: foe });
    }
  } else if (ability && ['aoe', 'rain'].includes(ability.kind)) {
    for (let y = 0; y < BOARD_H; y++) for (let x = 0; x < BOARD_W; x++) {
      if (dist(u, { x, y }) <= ability.range && dist(u, { x, y }) >= 1) tiles.push({ x, y });
    }
  }
  ui.targetTiles = tiles;
}

function setMode(mode, abilityIdx = 0) {
  const u = ui.selected;
  if (!u || u.acted || ui.busy) return;
  ui.abilityIdx = abilityIdx;
  const ability = mode === 'ability' ? u.abilities[abilityIdx] : null;
  if (ability && ['shieldAllies', 'shieldSelf', 'veil'].includes(ability.kind)) {
    executeInstantAbility(u, ability);
    return;
  }
  ui.mode = ui.mode === mode && (mode === 'attack' || ui.abilityIdx === abilityIdx) ? null : mode;
  ui.forecastInfo = null;
  computeTargets();
  if (ui.mode && ui.targetTiles && ui.targetTiles.length === 0) {
    ui.hint = 'No target in range from here — move first, or pick another action.';
  } else ui.hint = null;
  sfx.select();
}

function refreshHover() {
  ui.pathPreview = null;
  ui.aoeTiles = null;
  ui.forecastInfo = null;
  const h = ui.hover || ui.cursor;
  if (!ui.st || !h) { ui.terrainInfo = null; return; }
  const ch = ui.st.mission.map[h.y][h.x];
  const t = TERRAIN[ch];
  ui.terrainInfo = `${t.name} — ${t.blurb}`;
  const occ = unitAt(ui.st, h.x, h.y);
  if (occ) ui.inspect = occ;
  else if (ui.selected) ui.inspect = ui.selected;

  if (ui.mode && ui.targetTiles) {
    const hitTile = ui.targetTiles.find((t2) => t2.x === h.x && t2.y === h.y);
    const ability = currentAbility();
    if (ability && ['aoe', 'rain'].includes(ability.kind) && hitTile) {
      ui.aoeKind = ability.kind;
      ui.aoeTiles = [];
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const x = h.x + dx, y = h.y + dy;
        if (x >= 0 && y >= 0 && x < BOARD_W && y < BOARD_H) ui.aoeTiles.push({ x, y });
      }
    }
    if (hitTile && hitTile.unit && ui.selected) {
      const power = ui.mode === 'attack' ? ui.selected.atk : ability.power;
      const baseHit = ui.mode === 'attack' ? ui.selected.hit : ability.hit;
      const f = forecast(ui.st, ui.selected, hitTile.unit, power, baseHit, ability?.critBonus || 0);
      ui.forecastInfo = {
        ...f,
        title: ui.mode === 'attack' ? `${ui.selected.name} attacks` : ability.name,
        targetName: hitTile.unit.cls,
      };
    }
  } else if (ui.reach && ui.selected && !ui.busy) {
    if (ui.reach.has(key(h.x, h.y)) && !(h.x === ui.selected.x && h.y === ui.selected.y)) {
      ui.pathPreview = pathTo(ui.reach, h.x, h.y);
    }
  }
}

// ---- Animation helpers ------------------------------------------------------

function floater(x, y, text, color, size = 21) {
  const { cx, cy } = tileCenter(x, y);
  ui.floaters.push({ x: cx, y: cy - 34, text, color, size, life: 1300 });
}
function burst(x, y, color, n = 16, speed = 130) {
  const { cx, cy } = tileCenter(x, y);
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, v = speed * (0.35 + Math.random() * 0.8);
    ui.particles.push({
      x: cx, y: cy, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60,
      r: 2 + Math.random() * 3.4, color, life: 650, maxLife: 650,
    });
  }
}
async function animateMove(unit, path) {
  if (!path || path.length < 2) return;
  sfx.move();
  for (const step of path.slice(1)) {
    const fromX = unit.px, fromY = unit.py;
    unit.face = Math.sign(step.x - unit.x) || unit.face;
    for (let i = 1; i <= 7; i++) {
      unit.px = fromX + (step.x - fromX) * (i / 7);
      unit.py = fromY + (step.y - fromY) * (i / 7);
      await sleep(24);
    }
    unit.x = step.x; unit.y = step.y;
    burst(step.x, step.y, 'rgba(220,240,250,0.8)', 3, 55);
  }
  unit.px = unit.x; unit.py = unit.y;
}
async function animateProjectile(from, to, color) {
  const a = tileCenter(from.x, from.y), b = tileCenter(to.x, to.y);
  const pr = { x: a.cx, y: a.cy - 18, vx: 0, vy: 0, color };
  ui.projectiles.push(pr);
  const steps = 11;
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    pr.vx = (b.cx - a.cx) * 3.2; pr.vy = (b.cy - a.cy) * 3.2;
    pr.x = a.cx + (b.cx - a.cx) * t;
    pr.y = a.cy - 18 + (b.cy - 14 - (a.cy - 18)) * t - Math.sin(t * Math.PI) * 34;
    await sleep(26);
  }
  ui.projectiles = ui.projectiles.filter((p) => p !== pr);
}
async function lunge(unit, target) {
  const dx = Math.sign(target.x - unit.x) * 0.34, dy = Math.sign(target.y - unit.y) * 0.34;
  unit.face = Math.sign(target.x - unit.x) || unit.face;
  for (let i = 1; i <= 4; i++) { unit.px = unit.x + dx * (i / 4); unit.py = unit.y + dy * (i / 4); await sleep(26); }
  for (let i = 3; i >= 0; i--) { unit.px = unit.x + dx * (i / 4); unit.py = unit.y + dy * (i / 4); await sleep(26); }
  unit.px = unit.x; unit.py = unit.y;
}

// ---- Combat resolution -------------------------------------------------------

async function strike(attacker, target, power, baseHit, opts = {}) {
  const st = ui.st;
  const f = forecast(st, attacker, target, power, baseHit, opts.critBonus || 0);
  if (dist(attacker, target) > 1 || opts.ranged) {
    sfx.shoot();
    await animateProjectile(attacker, target, opts.color || '#ffe27a');
  } else {
    sfx.swing();
    await lunge(attacker, target);
  }
  const heroSide = attacker.side === 'hero';
  if (heroSide) st.stats.shots++;
  const roll = st.rng() * 100;
  if (roll > f.hit) {
    sfx.miss();
    floater(target.x, target.y, 'MISS', '#cfd8e0');
    log(`${attacker.name} misses ${target.cls} (${f.hit}% to hit${f.reasons.length ? '; ' + f.reasons.join(', ') : ''}).`);
    return false;
  }
  const crit = st.rng() * 100 <= f.crit;
  const amount = crit ? f.critDmg : f.dmg;
  const dealt = applyDamage(st, target, amount);
  if (heroSide) { st.stats.hits++; st.stats.dealt += dealt; } else st.stats.taken += dealt;
  if (crit) sfx.crit(); else sfx.hit();
  floater(target.x, target.y, crit ? `CRIT ${amount}` : `-${amount}`, crit ? '#ffe27a' : '#ff8a7a', crit ? 26 : 22);
  burst(target.x, target.y, crit ? '#ffe27a' : '#ff9d8a', crit ? 26 : 16);
  log(`${attacker.name} ${crit ? 'crits' : 'hits'} ${target.cls} for ${amount}${target.shield >= 0 && dealt < amount ? ' (shield soaked some)' : ''}.`);
  if (opts.status && target.alive) {
    if (opts.status === 'rooted') { target.status.rooted = 2; floater(target.x, target.y, 'ROOTED', '#ffd166', 17); }
    if (opts.status === 'stunned' && st.rng() < 0.65) { target.status.stunned = 1; floater(target.x, target.y, 'STUNNED', '#ffe27a', 17); }
  }
  if (attacker.poison && target.alive) {
    target.status.poisoned = 2;
    floater(target.x, target.y, 'POISONED', '#8be04e', 16);
  }
  if (opts.knock && target.alive) {
    const dx = Math.sign(target.x - attacker.x), dy = Math.sign(target.y - attacker.y);
    const nx = target.x + dx, ny = target.y + dy;
    if (nx >= 0 && ny >= 0 && nx < BOARD_W && ny < BOARD_H
      && TERRAIN[st.mission.map[ny][nx]].pass && !unitAt(st, nx, ny)) {
      await animateMove(target, [{ x: target.x, y: target.y }, { x: nx, y: ny }]);
      log(`${target.cls} is knocked back into the ${TERRAIN[st.mission.map[ny][nx]].name.toLowerCase()}.`);
    }
  }
  if (!target.alive) {
    sfx.fall();
    burst(target.x, target.y, target.color, 30, 170);
    floater(target.x, target.y, 'FELLED', '#ffd166', 20);
    if (target.side === 'foe') st.stats.felled++;
    log(`${target.cls} is felled.`);
  }
  checkEnd(st);
  return true;
}

async function finishHeroAction(unit) {
  unit.acted = true;
  ui.mode = null; ui.targetTiles = null; ui.forecastInfo = null; ui.undo = null;
  if (checkEnd(ui.st)) return endBattle();
  await sleep(240);
  nextReadyHero(unit);
}

async function executeInstantAbility(unit, ability) {
  ui.busy = true;
  ability.left = ability.cd;
  if (ability.kind === 'shieldAllies') {
    const allies = living(ui.st, 'hero').filter((a) => dist(a, unit) <= 1);
    for (const a of allies) { a.shield += ability.power; floater(a.x, a.y, `⛨+${ability.power}`, '#7cc7ff', 18); burst(a.x, a.y, '#7cc7ff', 10, 80); }
    sfx.shield();
    log(`${unit.name} holds the line: ${allies.length} Warden(s) shielded.`);
  } else if (ability.kind === 'shieldSelf') {
    unit.shield += ability.power;
    delete unit.status.poisoned;
    floater(unit.x, unit.y, `⛨+${ability.power}`, '#7cc7ff', 19);
    burst(unit.x, unit.y, '#a8dcff', 18, 90);
    sfx.shield();
    log(`${unit.name} raises the Aegis of Foam.`);
  } else if (ability.kind === 'veil') {
    unit.status.veiled = 1;
    floater(unit.x, unit.y, 'VEILED', '#cfd8e0', 18);
    burst(unit.x, unit.y, '#b8c8d4', 22, 70);
    sfx.shield();
    log(`${unit.name} vanishes into smoke (+35% evasion).`);
  }
  await sleep(320);
  ui.busy = false;
  await finishHeroAction(unit);
}

async function executeTargeted(tile) {
  const u = ui.selected;
  const ability = currentAbility();
  ui.busy = true;
  ui.targetTiles = null; ui.forecastInfo = null; ui.aoeTiles = null;
  try {
    if (ui.mode === 'attack') {
      await strike(u, tile.unit, u.atk, u.hit);
    } else if (ability.kind === 'shot') {
      ability.left = ability.cd;
      await strike(u, tile.unit, ability.power, ability.hit, {
        status: ability.status, knock: ability.knock, critBonus: ability.critBonus,
        ranged: ability.range > 1, color: '#ffd166',
      });
    } else if (ability.kind === 'line') {
      ability.left = ability.cd;
      const dx = Math.sign(tile.unit.x - u.x), dy = Math.sign(tile.unit.y - u.y);
      const behind = unitAt(ui.st, tile.unit.x + dx, tile.unit.y + dy);
      await strike(u, tile.unit, ability.power, ability.hit);
      if (behind && behind.side === 'foe' && behind.alive) {
        log('The thrust carries through to the foe behind!');
        await strike(u, behind, ability.power - 2, ability.hit);
      }
    } else if (ability.kind === 'chain') {
      ability.left = ability.cd;
      sfx.thunder();
      const hitSet = [tile.unit];
      await strike(u, tile.unit, ability.power, ability.hit, { ranged: true, color: '#ffe27a' });
      for (let jump = 0; jump < 2; jump++) {
        const from = hitSet[hitSet.length - 1];
        const next = living(ui.st, 'foe')
          .filter((f2) => !hitSet.includes(f2) && dist(from, f2) <= 2)
          .sort((a, b) => dist(from, a) - dist(from, b))[0];
        if (!next) break;
        hitSet.push(next);
        log(`Lightning leaps to ${next.cls}!`);
        await strike(u, next, ability.power - 2 - jump, ability.hit, { ranged: true, color: '#ffe27a' });
      }
    } else if (ability.kind === 'aoe' || ability.kind === 'rain') {
      ability.left = ability.cd;
      const victims = ui.st.units.filter((v) => v.alive && Math.abs(v.x - tile.x) <= 1 && Math.abs(v.y - tile.y) <= 1);
      if (ability.kind === 'aoe') {
        sfx.shoot();
        await animateProjectile(u, tile, '#ffb02e');
        for (const v of victims) {
          await strike(u, v, ability.power, ability.hit, { ranged: true, color: '#ffb02e' });
          if (ui.st.over) break;
        }
        if (!victims.length) log('The volley thuds into empty stone.');
      } else {
        sfx.heal();
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          const x = tile.x + dx, y = tile.y + dy;
          if (x >= 0 && y >= 0 && x < BOARD_W && y < BOARD_H) burst(x, y, '#7cc7ff', 6, 60);
        }
        for (const v of victims) {
          if (v.side === 'hero') {
            const healed = Math.min(ability.power, v.maxHp - v.hp);
            v.hp += healed;
            floater(v.x, v.y, `+${healed}`, '#7ee2a8', 19);
          } else {
            v.status.rooted = Math.max(v.status.rooted || 0, 2);
            floater(v.x, v.y, 'SLOWED', '#7cc7ff', 16);
          }
        }
        log(`${u.name} calls the monsoon: allies mend, foes bog down.`);
        await sleep(420);
      }
    }
  } finally {
    ui.busy = false;
  }
  await finishHeroAction(u);
}

async function moveSelected(tile) {
  const u = ui.selected;
  const path = pathTo(ui.reach, tile.x, tile.y);
  ui.undo = { unit: u, x: u.x, y: u.y };
  ui.busy = true;
  ui.reach = null; ui.pathPreview = null;
  await animateMove(u, path);
  u.moved = true;
  ui.busy = false;
  log(`${u.name} moves to the ${TERRAIN[ui.st.mission.map[u.y][u.x]].name.toLowerCase()}. Now choose an action.`);
  refreshHover();
}

// ---- Enemy phase ---------------------------------------------------------------

async function endTurn() {
  const st = ui.st;
  if (ui.busy || st.phase !== 'player' || st.over) return;
  if (seizeCheck(st)) {
    st.over = 'victory';
    log('A Warden stands on the shrine as the bell should ring — the shrine is retaken!');
    return endBattle();
  }
  ui.busy = true;
  ui.mode = null; ui.targetTiles = null; ui.reach = null; ui.selected = null;
  st.phase = 'foe';
  sfx.turn();
  log(`— Enemy turn, round ${st.round} —`);
  await sleep(420);
  for (const ev of phaseUpkeep(st, 'foe')) {
    floater(ev.unit.x, ev.unit.y, ev.text, ev.kind === 'poison' ? '#8be04e' : '#7ee2a8', 17);
    if (!ev.unit.alive) log(`${ev.unit.cls} succumbs to poison.`);
  }
  checkEnd(st);
  if (!st.over) {
    const foes = living(st, 'foe').sort((a, b) => b.speed - a.speed);
    for (const foe of foes) {
      if (!foe.alive || st.over) continue;
      ui.actingFoe = foe;
      ui.inspect = foe;
      if (foe.boss) {
        const hurt = living(st, 'foe').filter((f2) => f2 !== foe && dist(f2, foe) <= 1 && f2.hp < f2.maxHp);
        for (const ally of hurt) {
          ally.hp = Math.min(ally.maxHp, ally.hp + 5);
          floater(ally.x, ally.y, '+5 rally', '#ffd166', 16);
        }
        if (hurt.length) { log('Captain Wira rallies his crew (+5 HP).'); sfx.shield(); await sleep(360); }
      }
      const plan = planFoeTurn(st, foe);
      if (plan.stunned) {
        floater(foe.x, foe.y, 'STUNNED', '#ffe27a', 17);
        log(`${foe.cls} is stunned and loses its turn.`);
        delete foe.status.stunned;
        await sleep(420);
        continue;
      }
      if (plan.path && plan.path.length > 1) await animateMove(foe, plan.path);
      if (plan.target && plan.target.alive && inRange(foe, plan.target, foe.range)) {
        await strike(foe, plan.target, foe.atk, foe.hit);
      }
      await sleep(200);
    }
  }
  ui.actingFoe = null;
  if (checkEnd(st)) { ui.busy = false; return endBattle(); }
  st.round++;
  st.phase = 'player';
  startPhase(st, 'hero');
  for (const ev of phaseUpkeep(st, 'hero')) {
    floater(ev.unit.x, ev.unit.y, ev.text, ev.kind === 'poison' ? '#8be04e' : '#7ee2a8', 17);
    if (!ev.unit.alive) log(`${ev.unit.name} succumbs to poison.`);
  }
  ui.busy = false;
  if (checkEnd(st)) return endBattle();
  sfx.turn();
  log(`— Round ${st.round}: your turn —`);
  nextReadyHero(null);
  refreshHover();
}

function endBattle() {
  const st = ui.st;
  if (st.over === 'victory') {
    sfx.victory();
    const next = Math.min(2, st.missionIdx + 1);
    if (next > ui.unlocked) {
      ui.unlocked = next;
      localStorage.setItem('pasang-unlocked', String(next));
    }
  } else sfx.defeat();
  statusEl.textContent = st.over === 'victory' ? 'Victory' : 'Defeat';
}

// ---- Input -----------------------------------------------------------------------

function tileFromEvent(e) {
  const rect = canvas.getBoundingClientRect();
  const mx = (e.clientX - rect.left) * (VIEW_W / rect.width);
  const my = (e.clientY - rect.top) * (VIEW_H / rect.height);
  ui.mouse = { x: mx, y: my };
  const tx = Math.floor((mx - BOARD_X) / TILE);
  const ty = Math.floor((my - BOARD_Y) / TILE);
  return tx >= 0 && ty >= 0 && tx < BOARD_W && ty < BOARD_H ? { x: tx, y: ty } : null;
}

canvas.addEventListener('mousemove', (e) => {
  const tile = tileFromEvent(e);
  if (ui.screen === 'battle' && !ui.help) {
    ui.hover = tile;
    if (tile) ui.cursor = tile;
    refreshHover();
  }
});

canvas.addEventListener('click', async (e) => {
  const tile = tileFromEvent(e);
  const btn = [...ui.buttons].reverse().find((b) =>
    ui.mouse.x >= b.x && ui.mouse.x <= b.x + b.w && ui.mouse.y >= b.y && ui.mouse.y <= b.y + b.h);
  if (btn) return pressButton(btn.id);
  if (ui.screen !== 'battle' || ui.help || ui.busy || !tile || ui.st.over) return;
  ui.cursor = tile;
  const occ = unitAt(ui.st, tile.x, tile.y);
  if (ui.mode && ui.targetTiles) {
    const target = ui.targetTiles.find((t) => t.x === tile.x && t.y === tile.y);
    if (target) return executeTargeted(target);
    ui.mode = null; ui.targetTiles = null; ui.forecastInfo = null;
    refreshHover();
    return;
  }
  if (occ && occ.side === 'hero') { selectUnit(occ); sfx.select(); refreshHover(); return; }
  if (ui.selected && ui.reach && ui.reach.has(key(tile.x, tile.y))
    && !(tile.x === ui.selected.x && tile.y === ui.selected.y)) {
    return moveSelected(tile);
  }
  if (occ) ui.inspect = occ;
});

async function pressButton(id) {
  if (id === 'help') { ui.help = true; return; }
  if (id === 'closehelp') { ui.help = false; return; }
  if (id === 'sound') { ui.muted = !ui.muted; setMuted(ui.muted); return; }
  if (id === 'menu') { ui.screen = 'title'; ui.help = false; return; }
  if (id.startsWith('mission:')) { startMission(Number(id.split(':')[1])); sfx.turn(); return; }
  if (id.startsWith('diff:')) {
    ui.diffIdx = Number(id.split(':')[1]);
    localStorage.setItem('pasang-diff', String(ui.diffIdx));
    sfx.select();
    return;
  }
  if (ui.screen !== 'battle') return;
  if (id === 'endturn') return endTurn();
  if (id === 'retry') { startMission(ui.st.missionIdx); return; }
  if (id === 'next') { startMission(Math.min(2, ui.st.missionIdx + 1)); return; }
  const u = ui.selected;
  if (!u || ui.busy || ui.st.over) return;
  if (id === 'act:attack') setMode('attack');
  else if (id.startsWith('act:ability:')) setMode('ability', Number(id.split(':')[2]));
  else if (id === 'act:salve' && ui.st.salves > 0 && u.hp < u.maxHp) {
    ui.st.salves--;
    const healed = Math.min(12, u.maxHp - u.hp);
    u.hp += healed;
    floater(u.x, u.y, `+${healed}`, '#7ee2a8', 20);
    burst(u.x, u.y, '#7ee2a8', 14, 80);
    sfx.heal();
    log(`${u.name} drinks a tide salve (+${healed} HP).`);
    await finishHeroAction(u);
  } else if (id === 'act:wait') {
    log(`${u.name} waits, watching the water.`);
    await finishHeroAction(u);
  } else if (id === 'act:undo' && ui.undo && ui.undo.unit === u && !u.acted) {
    u.x = ui.undo.x; u.y = ui.undo.y; u.px = u.x; u.py = u.y;
    u.moved = false; ui.undo = null;
    ui.reach = reachable(ui.st, u);
    sfx.select();
    refreshHover();
  }
  refreshHover();
}

window.addEventListener('keydown', async (e) => {
  const k = e.key.toLowerCase();
  if (k === 'm') { ui.muted = !ui.muted; setMuted(ui.muted); return; }
  if (k === 'h') { ui.help = !ui.help; return; }
  if (ui.help) { if (k === 'escape' || k === 'enter') ui.help = false; return; }
  if (ui.screen !== 'battle') return;
  const dirs = { arrowup: [0, -1], w: [0, -1], arrowdown: [0, 1], s: [0, 1], arrowleft: [-1, 0], a: [-1, 0], arrowright: [1, 0], d: [1, 0] };
  if (dirs[k] && !(k === 'w' && ui.selected && !ui.mode && e.shiftKey)) {
    // 'w' doubles as Wait only when the cursor already sits on the selected unit.
    if (k === 'w' && ui.selected && ui.cursor.x === ui.selected.x && ui.cursor.y === ui.selected.y && !ui.mode) {
      // fall through to wait below
    } else {
      ui.cursor = {
        x: Math.max(0, Math.min(BOARD_W - 1, ui.cursor.x + dirs[k][0])),
        y: Math.max(0, Math.min(BOARD_H - 1, ui.cursor.y + dirs[k][1])),
      };
      ui.hover = ui.cursor;
      refreshHover();
      e.preventDefault();
      return;
    }
  }
  if (ui.busy || ui.st.over) return;
  if (k === 'enter') {
    const tile = ui.cursor;
    const occ = unitAt(ui.st, tile.x, tile.y);
    if (ui.mode && ui.targetTiles) {
      const target = ui.targetTiles.find((t) => t.x === tile.x && t.y === tile.y);
      if (target) return executeTargeted(target);
    } else if (occ && occ.side === 'hero') { selectUnit(occ); refreshHover(); }
    else if (ui.selected && ui.reach && ui.reach.has(key(tile.x, tile.y))) return moveSelected(tile);
  } else if (k === 'tab') { e.preventDefault(); nextReadyHero(ui.selected); refreshHover(); }
  else if (k === ' ') { e.preventDefault(); return endTurn(); }
  else if (k === 'escape') { ui.mode = null; ui.targetTiles = null; ui.forecastInfo = null; refreshHover(); }
  else if (k === '1') setMode('attack');
  else if (k === '2') setMode('ability', 0);
  else if (k === '3') setMode('ability', 1);
  else if (k === '4') pressButton('act:salve');
  else if (k === 'w') pressButton('act:wait');
  else if (k === 'u') pressButton('act:undo');
  refreshHover();
});

// ---- Screenshot staging ---------------------------------------------------------
// ?shot=cover|campaign|boss|victory renders a real, deterministic game state
// so screenshots show the game's own code at its most complete.

function stageUnit(unit, x, y, hp) {
  unit.x = x; unit.y = y; unit.px = x; unit.py = y;
  if (hp != null) unit.hp = hp;
}
function stageShot(kind) {
  if (kind === 'campaign') { ui.unlocked = 2; ui.screen = 'title'; return; }
  if (kind === 'cover') {
    ui.diffIdx = 1;
    startMission(1);
    const st = ui.st;
    st.round = 4;
    const [laras, bima, sinta, raka, dara] = living(st, 'hero');
    const foes = living(st, 'foe');
    stageUnit(laras, 5, 3, 24); stageUnit(bima, 4, 4, 17); stageUnit(sinta, 6, 4, 33);
    stageUnit(raka, 3, 5, 17); stageUnit(dara, 7, 5, 19);
    stageUnit(foes[0], 7, 2, 15); stageUnit(foes[1], 9, 1, 18); stageUnit(foes[2], 8, 3, 12);
    stageUnit(foes[3], 7, 4, 31); stageUnit(foes[4], 9, 4, 24); stageUnit(foes[5], 10, 6, 18);
    stageUnit(foes[6], 6, 2, 20);
    sinta.shield = 8; dara.status.veiled = 1; foes[2].status.poisoned = 1;
    st.log = [
      'Objective: defeat the guard, or end a turn on the shrine (S).',
      'Sinta raises a shield over the front line.',
      'Laras crits Coral Brute for 9 — flanking paid off.',
      'Bima lines up a shot. Check the forecast before loosing.',
    ];
    selectUnit(bima);
    ui.mode = 'attack';
    computeTargets();
    ui.hover = { x: 7, y: 4 };
    ui.cursor = ui.hover;
    refreshHover();
    // Also show the movement range behind the aim.
    ui.reach = reachable(st, bima);
    return;
  }
  if (kind === 'boss') {
    ui.diffIdx = 1;
    startMission(2);
    const st = ui.st;
    st.round = 6;
    const [laras, bima, sinta, raka, dara] = living(st, 'hero');
    const foes = living(st, 'foe');
    stageUnit(laras, 6, 3, 21); stageUnit(bima, 4, 2, 15); stageUnit(sinta, 7, 4, 28);
    stageUnit(raka, 7, 3, 18); stageUnit(dara, 8, 5, 13);
    stageUnit(foes[0], 9, 3, 34); stageUnit(foes[1], 8, 4, 26); stageUnit(foes[2], 10, 2, 19);
    stageUnit(foes[3], 10, 5, 11); stageUnit(foes[4], 8, 2, 24); stageUnit(foes[5], 7, 6, 9);
    stageUnit(foes[6], 9, 6, 19);
    laras.shield = 8; foes[5].status.rooted = 1;
    st.log = [
      'Objective: defeat Captain Wira before the tide covers the reef.',
      'Dara pins a raider in the shallows — rooted.',
      'Captain Wira rallies his crew (+5 HP).',
      'Raka feels the storm gather — lightning will leap three times.',
    ];
    selectUnit(raka);
    ui.mode = 'ability'; ui.abilityIdx = 0;
    computeTargets();
    ui.hover = { x: 9, y: 3 };
    ui.cursor = ui.hover;
    refreshHover();
    ui.reach = reachable(st, raka);
    return;
  }
  if (kind === 'victory') {
    ui.diffIdx = 1;
    startMission(0);
    const st = ui.st;
    st.round = 7;
    st.stats = { shots: 31, hits: 27, dealt: 148, taken: 57, felled: 6 };
    for (const foe of living(st, 'foe')) { foe.alive = false; foe.hp = 0; }
    const heroes = living(st, 'hero');
    stageUnit(heroes[0], 7, 3, 19); stageUnit(heroes[1], 6, 2, 22); stageUnit(heroes[2], 8, 4, 31);
    stageUnit(heroes[3], 6, 5, 14); stageUnit(heroes[4], 9, 4, 25);
    log('Coral Brute is felled. The causeway is open again.');
    st.over = 'victory';
    ui.selected = heroes[0]; ui.inspect = heroes[0];
  }
}

// ---- Frame loop --------------------------------------------------------------------

let last = performance.now();
function frame(now) {
  ui.time = now;
  const dt = Math.min(50, now - last);
  last = now;
  for (const p of ui.particles) {
    p.life -= dt; p.x += p.vx * dt / 1000; p.y += p.vy * dt / 1000; p.vy += 260 * dt / 1000;
  }
  ui.particles = ui.particles.filter((p) => p.life > 0);
  for (const f of ui.floaters) { f.life -= dt; f.y -= dt * 0.035; }
  ui.floaters = ui.floaters.filter((f) => f.life > 0);

  ui.buttons = [];
  if (ui.screen === 'title') {
    drawTitle(g, ui);
    drawTopBar(g, { ...ui, st: null, buttons: ui.buttons });
  } else {
    drawBackdrop(g, now);
    drawBoard(g, ui);
    drawUnits(g, ui);
    drawEffects(g, ui);
    drawLogStrip(g, ui);
    drawSidePanel(g, ui);
    drawTopBar(g, ui);
    if (ui.st.over) drawEndOverlay(g, ui);
  }
  if (ui.help) drawHelp(g, ui);
  requestAnimationFrame(frame);
}

const shot = params.get('shot');
if (shot) stageShot(shot);
requestAnimationFrame(frame);
