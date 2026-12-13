// PASANG interface: top bar, side panel (turn order, unit card, actions,
// damage forecast), battle log, title/campaign screen and overlays.
// Buttons are registered into ui.buttons each frame; main.js hit-tests them.

import { MISSIONS, DIFFICULTIES, HEROES } from './data.js';
import { turnOrder, living } from './engine.js';
import { VIEW_W, VIEW_H, roundRect, wrapText, drawUnitFigure } from './render.js';

export const PANEL_X = 772;
export const PANEL_W = 480;

const INK = '#eaf4fb';
const DIM = '#9db8c8';
const GOLD = '#ffd166';

export function drawBackdrop(g, time) {
  const grad = g.createLinearGradient(0, 0, 0, VIEW_H);
  grad.addColorStop(0, '#0d2b3e');
  grad.addColorStop(0.55, '#10394e');
  grad.addColorStop(1, '#081c2a');
  g.fillStyle = grad;
  g.fillRect(0, 0, VIEW_W, VIEW_H);
  // Distant reef silhouettes and drifting foam lines.
  g.fillStyle = 'rgba(6,24,36,0.55)';
  g.beginPath();
  g.moveTo(0, 660);
  for (let x = 0; x <= VIEW_W; x += 80) g.lineTo(x, 640 + Math.sin(x / 140 + 2) * 26);
  g.lineTo(VIEW_W, VIEW_H); g.lineTo(0, VIEW_H); g.closePath(); g.fill();
  g.strokeStyle = 'rgba(150,215,240,0.13)';
  g.lineWidth = 2;
  for (let i = 0; i < 5; i++) {
    g.beginPath();
    for (let x = 0; x <= VIEW_W; x += 32) {
      const y = 90 + i * 130 + Math.sin(x / 90 + time / 1400 + i * 2) * 5;
      if (x === 0) g.moveTo(x, y); else g.lineTo(x, y);
    }
    g.stroke();
  }
}

function button(g, ui, id, x, y, w, h, label, opts = {}) {
  const hover = ui.mouse && ui.mouse.x >= x && ui.mouse.x <= x + w && ui.mouse.y >= y && ui.mouse.y <= y + h;
  const disabled = !!opts.disabled;
  g.fillStyle = disabled ? 'rgba(70,90,105,0.55)'
    : opts.primary ? (hover ? '#ffb02e' : '#f59e0b')
    : opts.active ? '#1d6fb8'
    : hover ? 'rgba(70,130,170,0.85)' : 'rgba(28,64,88,0.9)';
  roundRect(g, x, y, w, h, 9); g.fill();
  g.strokeStyle = opts.active ? '#9fdcff' : 'rgba(160,210,240,0.4)';
  g.lineWidth = opts.active ? 2.4 : 1.2;
  roundRect(g, x, y, w, h, 9); g.stroke();
  g.fillStyle = disabled ? '#7d97a8' : opts.primary ? '#2a1a00' : INK;
  g.textAlign = opts.align || 'center';
  g.textBaseline = 'middle';
  g.font = `700 ${opts.font || 16}px system-ui, sans-serif`;
  const tx = opts.align === 'left' ? x + 12 : x + w / 2;
  g.fillText(label, tx, y + (opts.sub ? h / 2 - 9 : h / 2 + 1));
  if (opts.sub) {
    g.font = '500 12px system-ui, sans-serif';
    g.fillStyle = disabled ? '#68808f' : opts.primary ? '#5e4300' : DIM;
    let sub = opts.sub;
    const maxSub = w - (opts.align === 'left' ? 24 : 16);
    while (sub.length > 4 && g.measureText(sub).width > maxSub) sub = sub.slice(0, -2);
    if (sub !== opts.sub) sub = sub.trimEnd() + '…';
    g.fillText(sub, tx, y + h / 2 + 11);
  }
  if (!disabled) ui.buttons.push({ id, x, y, w, h });
}

export function drawTopBar(g, ui) {
  const { st } = ui;
  g.fillStyle = 'rgba(5,20,30,0.82)';
  g.fillRect(0, 0, VIEW_W, 66);
  g.fillStyle = GOLD;
  g.textAlign = 'left'; g.textBaseline = 'middle';
  g.font = '900 30px Georgia, serif';
  g.fillText('PASANG', 28, 26);
  g.font = '600 12.5px system-ui, sans-serif';
  g.fillStyle = DIM;
  g.fillText('TIDEBOUND TACTICS', 29, 50);
  if (st) {
    g.textAlign = 'center';
    g.font = '800 21px system-ui, sans-serif';
    g.fillStyle = st.phase === 'player' ? '#7ee2a8' : '#ff9d8a';
    const banner = st.over ? (st.over === 'victory' ? 'VICTORY' : 'DEFEAT')
      : st.phase === 'player' ? `ROUND ${st.round} — YOUR TURN` : `ROUND ${st.round} — ENEMY TURN`;
    g.fillText(banner, 430, 34);
    g.font = '600 13px system-ui, sans-serif';
    g.fillStyle = DIM;
    g.fillText(`Wardens ${living(st, 'hero').length}  ·  Foes ${living(st, 'foe').length}  ·  Salves ${st.salves}`, 430, 55);
  }
  button(g, ui, 'help', 1010, 14, 76, 38, '? Help', { font: 15 });
  button(g, ui, 'sound', 1094, 14, 76, 38, ui.muted ? '♪ Off' : '♪ On', { font: 15 });
  button(g, ui, 'menu', 1178, 14, 76, 38, 'Menu', { font: 15 });
}

function drawTurnOrder(g, ui, x, y, w) {
  const order = turnOrder(ui.st);
  g.textAlign = 'left'; g.textBaseline = 'middle';
  g.font = '800 13px system-ui, sans-serif';
  g.fillStyle = GOLD;
  g.fillText('TURN ORDER  (fastest first)', x, y + 8);
  const chipW = 74, chipH = 34, gap = 6;
  order.forEach((u, i) => {
    const cx = x + (i % 6) * (chipW + gap);
    const cy = y + 20 + Math.floor(i / 6) * (chipH + gap);
    const active = ui.selected === u || ui.actingFoe === u;
    g.fillStyle = u.side === 'hero' ? 'rgba(24,90,140,0.9)' : 'rgba(120,40,34,0.9)';
    if (u.acted && u.side === 'hero') g.fillStyle = 'rgba(52,72,88,0.8)';
    roundRect(g, cx, cy, chipW, chipH, 7); g.fill();
    g.strokeStyle = active ? '#ffe27a' : 'rgba(255,255,255,0.25)';
    g.lineWidth = active ? 2.6 : 1;
    roundRect(g, cx, cy, chipW, chipH, 7); g.stroke();
    g.fillStyle = u.color;
    g.beginPath(); g.arc(cx + 11, cy + chipH / 2, 6.5, 0, 7); g.fill();
    g.textAlign = 'left';
    g.font = '700 12px system-ui, sans-serif';
    g.fillStyle = INK;
    const label = u.side === 'hero' ? u.name : u.cls.split(' ').pop();
    g.fillText(label.slice(0, 8), cx + 21, cy + 12);
    g.font = '600 11px system-ui, sans-serif';
    g.fillStyle = DIM;
    g.fillText(`⚡${u.speed}  ♥${u.hp}`, cx + 21, cy + 25);
  });
  return y + 20 + Math.ceil(order.length / 6) * (chipH + gap) + 6;
}

function drawUnitCard(g, ui, x, y, w) {
  const u = ui.inspect || ui.selected;
  g.fillStyle = 'rgba(8,30,44,0.88)';
  roundRect(g, x, y, w, 104, 12); g.fill();
  g.strokeStyle = 'rgba(140,200,235,0.35)'; g.lineWidth = 1.2;
  roundRect(g, x, y, w, 104, 12); g.stroke();
  if (!u) {
    g.textAlign = 'left'; g.textBaseline = 'middle';
    g.font = '600 15px system-ui, sans-serif'; g.fillStyle = DIM;
    wrapText(g, 'Select a Warden (blue ring) to move and act. Hover any tile or foe to inspect it.', x + 16, y + 34, w - 32, 21);
    return y + 104;
  }
  drawUnitFigure(g, u, x + 48, y + 56, 1.0, ui.time);
  g.textAlign = 'left'; g.textBaseline = 'middle';
  g.font = '800 21px system-ui, sans-serif'; g.fillStyle = INK;
  g.fillText(u.side === 'hero' ? `${u.name} — ${u.cls}` : u.cls, x + 96, y + 24);
  g.font = '700 14.5px system-ui, sans-serif'; g.fillStyle = GOLD;
  const range = u.range[0] === u.range[1] ? u.range[0] : `${u.range[0]}–${u.range[1]}`;
  g.fillText(`♥ ${u.hp}/${u.maxHp}${u.shield ? `  ⛨${u.shield}` : ''}   Move ${u.move}   Atk ${u.atk}   Def ${u.def}   Range ${range}   ⚡${u.speed}`, x + 96, y + 50);
  const status = Object.keys(u.status).filter((k) => u.status[k]);
  g.font = '600 13px system-ui, sans-serif'; g.fillStyle = '#ffb02e';
  if (status.length) g.fillText('Status: ' + status.join(', '), x + 96, y + 72);
  g.font = '500 13.5px system-ui, sans-serif'; g.fillStyle = DIM;
  wrapText(g, u.blurb, x + 96, y + (status.length ? 88 : 76), w - 112, 17, 1);
  return y + 104;
}

function drawActions(g, ui, x, y, w) {
  const u = ui.selected;
  const canAct = u && u.side === 'hero' && !u.acted && ui.st.phase === 'player' && !ui.busy && !ui.st.over;
  const bw = (w - 8) / 2, bh = 48;
  const atkRange = u ? (u.range[0] === u.range[1] ? u.range[0] : `${u.range[0]}–${u.range[1]}`) : '';
  button(g, ui, 'act:attack', x, y, bw, bh, '⚔ Attack  [1]', {
    sub: u ? `range ${atkRange} · atk ${u.atk}` : 'select a Warden',
    disabled: !canAct, active: ui.mode === 'attack', align: 'left', font: 16,
  });
  button(g, ui, 'act:salve', x + bw + 8, y, bw, bh, `✚ Tide Salve  [4]`, {
    sub: `heal 12 · ${ui.st.salves} left`, disabled: !canAct || ui.st.salves === 0 || u.hp >= u.maxHp,
    align: 'left', font: 16,
  });
  let row = y + bh + 8;
  if (u && u.abilities.length) {
    u.abilities.forEach((a, i) => {
      button(g, ui, 'act:ability:' + i, x + i * (bw + 8), row, bw, bh, `${a.icon} ${a.name}  [${i + 2}]`, {
        sub: a.left > 0 ? `ready in ${a.left} turn${a.left > 1 ? 's' : ''}` : a.blurb,
        disabled: !canAct || a.left > 0, active: ui.mode === 'ability' && ui.abilityIdx === i,
        align: 'left', font: 15,
      });
    });
    row += bh + 8;
  }
  button(g, ui, 'act:wait', x, row, bw, 40, 'Wait  [W]', { disabled: !canAct, font: 15 });
  button(g, ui, 'act:undo', x + bw + 8, row, bw, 40, 'Undo move  [U]', {
    disabled: !(u && ui.undo && ui.undo.unit === u && !u.acted && !ui.busy), font: 15,
  });
  row += 48;
  button(g, ui, 'endturn', x, row, w, 50, 'END TURN  ⏎', {
    primary: true, disabled: ui.st.phase !== 'player' || ui.busy || !!ui.st.over, font: 20,
    sub: 'foes move next — check red ranges first',
  });
  return row + 50;
}

function drawForecast(g, ui, x, y, w) {
  const f = ui.forecastInfo;
  g.fillStyle = 'rgba(40,16,12,0.88)';
  roundRect(g, x, y, w, 86, 12); g.fill();
  g.strokeStyle = 'rgba(255,140,110,0.5)'; g.lineWidth = 1.2;
  roundRect(g, x, y, w, 86, 12); g.stroke();
  g.textAlign = 'left'; g.textBaseline = 'middle';
  if (!f) {
    g.font = '600 14px system-ui, sans-serif'; g.fillStyle = DIM;
    wrapText(g, ui.hint || 'Blue tiles: movement. Red brackets: targets. Hover a foe while aiming to see the exact forecast — cover, high ground and flanking all count.', x + 16, y + 26, w - 32, 20, 3);
    return;
  }
  g.font = '800 17px system-ui, sans-serif'; g.fillStyle = '#ffb59d';
  g.fillText(`${f.title}  →  ${f.targetName}`, x + 16, y + 20);
  g.font = '800 19px system-ui, sans-serif'; g.fillStyle = INK;
  g.fillText(`${f.hit}% hit   ·   ${f.dmg} damage   ·   ${f.crit}% crit (${f.critDmg})`, x + 16, y + 47);
  g.font = '600 13px system-ui, sans-serif'; g.fillStyle = GOLD;
  g.fillText(f.reasons.length ? f.reasons.join('   ') : 'clean shot — no modifiers', x + 16, y + 72);
}

export function drawSidePanel(g, ui) {
  const x = PANEL_X, w = PANEL_W;
  g.fillStyle = 'rgba(6,24,36,0.72)';
  roundRect(g, x - 10, 78, w + 20, 626, 16); g.fill();
  g.textAlign = 'left'; g.textBaseline = 'middle';
  g.font = '800 19px Georgia, serif'; g.fillStyle = INK;
  g.fillText(ui.st.mission.title, x, 100);
  g.font = '600 13.5px system-ui, sans-serif'; g.fillStyle = GOLD;
  const goalLines = wrapText(g, 'Objective: ' + ui.st.mission.goal, x, 124, w, 18, 2);
  let y = drawTurnOrder(g, ui, x, 124 + goalLines * 18 + 6, w);
  y = drawUnitCard(g, ui, x, y + 4, w) + 10;
  y = drawActions(g, ui, x, y, w) + 10;
  drawForecast(g, ui, x, Math.min(y, 612), w);
}

export function drawLogStrip(g, ui) {
  const x = 28, y = 578, w = 720, h = 122;
  g.fillStyle = 'rgba(6,24,36,0.78)';
  roundRect(g, x, y, w, h, 12); g.fill();
  g.strokeStyle = 'rgba(140,200,235,0.3)'; g.lineWidth = 1.2;
  roundRect(g, x, y, w, h, 12); g.stroke();
  g.textAlign = 'left'; g.textBaseline = 'middle';
  g.font = '800 12.5px system-ui, sans-serif'; g.fillStyle = GOLD;
  g.fillText('BATTLE LOG', x + 14, y + 16);
  g.font = '600 12.5px system-ui, sans-serif'; g.fillStyle = DIM;
  g.textAlign = 'right';
  g.fillText(ui.terrainInfo || 'Arrows/WASD cursor · Enter select · Tab next Warden · Esc cancel', x + w - 14, y + 16);
  g.textAlign = 'left';
  g.font = '500 14.5px system-ui, sans-serif';
  const visual = [];
  for (const line of ui.st.log.slice(-6)) {
    const words = line.split(' ');
    let cur = '';
    for (const word of words) {
      const trial = cur ? cur + ' ' + word : word;
      if (g.measureText(trial).width > w - 28 && cur) { visual.push(cur); cur = word; }
      else cur = trial;
    }
    if (cur) visual.push(cur);
  }
  visual.slice(-4).forEach((line, i, arr) => {
    g.fillStyle = i === arr.length - 1 ? INK : DIM;
    g.fillText(line, x + 14, y + 42 + i * 20);
  });
}

// ---- Title / campaign -----------------------------------------------------

export function drawTitle(g, ui) {
  drawBackdrop(g, ui.time);
  // A causeway of stepping stones across the lower sea.
  for (let i = 0; i < 12; i++) {
    const x = 60 + i * 102, y = 596 + Math.sin(i * 1.3) * 16;
    g.fillStyle = i % 2 ? '#bfa678' : '#c9b083';
    g.beginPath(); g.ellipse(x, y, 52, 17, 0, 0, 7); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.25)';
    g.beginPath(); g.ellipse(x - 12, y - 5, 26, 7, 0, 0, 7); g.fill();
  }
  HEROES.forEach((h, i) => {
    const fake = { ...h, side: 'hero', face: 1, id: i + 1, name: h.name };
    drawUnitFigure(g, fake, 120 + i * 138, 556, 1.2, ui.time);
  });

  g.textAlign = 'left'; g.textBaseline = 'middle';
  g.font = '900 84px Georgia, serif'; g.fillStyle = GOLD;
  g.fillText('PASANG', 56, 108);
  g.font = '800 25px system-ui, sans-serif'; g.fillStyle = INK;
  g.fillText('T I D E B O U N D   T A C T I C S', 60, 162);
  g.font = '500 17.5px system-ui, sans-serif'; g.fillStyle = '#c6dde9';
  wrapText(g, 'Command five Causeway Wardens on a reef that floods twice a day. '
    + 'Grid movement, attack ranges, cover, high ground, flanking, abilities that combine — '
    + 'and a forecast that tells you exactly why a shot will miss before you take it.',
    60, 202, 600, 25, 5);

  g.font = '800 14px system-ui, sans-serif'; g.fillStyle = GOLD;
  g.fillText('HOW TO PLAY', 60, 330);
  g.font = '500 15.5px system-ui, sans-serif'; g.fillStyle = '#c6dde9';
  const how = [
    'Click a Warden → blue tiles are its move, red brackets its targets.',
    'Each Warden moves once and acts once per turn, in any order.',
    'Mangrove cover −25% · reef crest +10% hit · flank for +15% and +2 dmg.',
    'Abilities cool down; salves heal; the shrine mends whoever holds it.',
    'Keyboard: arrows + Enter, Tab cycles Wardens, 1–4 actions, Space ends turn.',
  ];
  how.forEach((line, i) => g.fillText('•  ' + line, 60, 356 + i * 24));

  // Mission cards on the right.
  const mx = 716, mw = 508;
  g.font = '800 14px system-ui, sans-serif'; g.fillStyle = GOLD;
  g.fillText('CHOOSE A MISSION', mx, 84);
  MISSIONS.forEach((m, i) => {
    const y = 102 + i * 118;
    const locked = i > ui.unlocked;
    const hover = ui.mouse && ui.mouse.x >= mx && ui.mouse.x <= mx + mw && ui.mouse.y >= y && ui.mouse.y <= y + 106;
    g.fillStyle = locked ? 'rgba(30,48,62,0.75)' : hover ? 'rgba(24,84,120,0.95)' : 'rgba(12,48,70,0.92)';
    roundRect(g, mx, y, mw, 106, 14); g.fill();
    g.strokeStyle = locked ? 'rgba(120,150,170,0.3)' : GOLD;
    g.lineWidth = hover && !locked ? 2.6 : 1.4;
    roundRect(g, mx, y, mw, 106, 14); g.stroke();
    g.textAlign = 'left';
    g.font = '800 20px Georgia, serif'; g.fillStyle = locked ? DIM : INK;
    g.fillText((locked ? '🔒 ' : '') + m.title, mx + 18, y + 26);
    g.font = '600 14px system-ui, sans-serif'; g.fillStyle = locked ? DIM : GOLD;
    g.fillText(m.goal, mx + 18, y + 50);
    g.font = '500 13.5px system-ui, sans-serif'; g.fillStyle = DIM;
    wrapText(g, locked ? 'Finish the previous mission to unlock.' : m.intro, mx + 18, y + 72, mw - 36, 18, 2);
    if (!locked) ui.buttons.push({ id: 'mission:' + i, x: mx, y, w: mw, h: 106 });
  });

  g.font = '800 14px system-ui, sans-serif'; g.fillStyle = GOLD;
  g.fillText('DIFFICULTY', mx, 470);
  DIFFICULTIES.forEach((d, i) => {
    button(g, ui, 'diff:' + i, mx + i * 172, 486, 164, 52, d.name, {
      sub: d.blurb, active: ui.diffIdx === i, font: 15,
    });
  });
  g.font = '600 13px system-ui, sans-serif'; g.fillStyle = DIM;
  g.textAlign = 'left';
  g.fillText('Progress is saved on this device. Sound: M · Help: H', 60, 482);
}

export function drawHelp(g, ui) {
  g.fillStyle = 'rgba(3,12,20,0.78)';
  g.fillRect(0, 0, VIEW_W, VIEW_H);
  const x = 290, y = 84, w = 700, h = 552;
  g.fillStyle = '#0b2c40';
  roundRect(g, x, y, w, h, 18); g.fill();
  g.strokeStyle = GOLD; g.lineWidth = 2;
  roundRect(g, x, y, w, h, 18); g.stroke();
  g.textAlign = 'left'; g.textBaseline = 'middle';
  g.font = '900 30px Georgia, serif'; g.fillStyle = GOLD;
  g.fillText('How the tide fights', x + 34, y + 44);
  const rows = [
    ['Your turn', 'Every Warden may move once (blue tiles) and act once — attack, ability, salve or Wait — in any order. End Turn hands the reef to the foes.'],
    ['Ranges', 'Red brackets mark legal targets. Archers cannot shoot adjacent foes; black rock blocks line of sight.'],
    ['Forecast', 'Hover a target while aiming: hit %, damage, crit % and every modifier are listed. Cover, elevation, flanking and smoke all count.'],
    ['Terrain', 'Mangrove: 25% cover, slow. Reef crest: +10% hit, +1 damage. Shallows: slow and low. Shrine: +4 HP each turn. Bridge: the only dry crossing.'],
    ['Abilities', 'Pierce lines, volley patches, chain lightning, healing rain, knockback, shields, roots and smoke — combine them: root a brute, flank it, then lunge.'],
    ['Foes', 'Raiders rush, slingers keep distance, hexers poison, brutes soak hits, and Captain Wira must fall. Their AI hunts wounded Wardens and takes cover.'],
    ['Keys', 'Arrows/WASD + Enter · Tab next Warden · 1 attack, 2–3 abilities, 4 salve · W wait · U undo move · Space end turn · H help · M mute · Esc cancel.'],
  ];
  let cy = y + 92;
  for (const [head, body] of rows) {
    g.font = '800 16px system-ui, sans-serif'; g.fillStyle = GOLD;
    g.fillText(head, x + 34, cy);
    g.font = '500 15px system-ui, sans-serif'; g.fillStyle = INK;
    const lines = wrapText(g, body, x + 150, cy, w - 184, 20, 3);
    cy += Math.max(1, lines) * 20 + 14;
  }
  button(g, ui, 'closehelp', x + w / 2 - 90, y + h - 62, 180, 44, 'Back to battle', { primary: true, font: 16 });
}

export function drawEndOverlay(g, ui) {
  const st = ui.st;
  const won = st.over === 'victory';
  g.fillStyle = won ? 'rgba(20,40,16,0.55)' : 'rgba(40,10,8,0.6)';
  g.fillRect(0, 0, VIEW_W, VIEW_H);
  const x = 340, y = 150, w = 600, h = 420;
  g.fillStyle = '#0b2c40';
  roundRect(g, x, y, w, h, 20); g.fill();
  g.strokeStyle = won ? '#7ee2a8' : '#ff8a7a'; g.lineWidth = 2.6;
  roundRect(g, x, y, w, h, 20); g.stroke();
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = '900 54px Georgia, serif';
  g.fillStyle = won ? '#7ee2a8' : '#ff8a7a';
  g.fillText(won ? 'THE TIDE RETURNS' : 'THE REEF IS LOST', x + w / 2, y + 66);
  g.font = '600 17px system-ui, sans-serif'; g.fillStyle = INK;
  g.textAlign = 'center';
  wrapText(g, won
    ? `${st.mission.title} is won in ${st.round} rounds. The bell rings over calm water.`
    : 'The Wardens fall back as the water rises. The causeway will keep until low tide.',
    x + w / 2, y + 116, w - 120, 24, 2);
  const acc = st.stats.shots ? Math.round((st.stats.hits / st.stats.shots) * 100) : 100;
  const rows = [
    ['Rounds', st.round], ['Foes felled', st.stats.felled],
    ['Accuracy', acc + '%'], ['Damage dealt', st.stats.dealt],
    ['Damage taken', st.stats.taken], ['Wardens standing', living(st, 'hero').length + ' / 5'],
  ];
  rows.forEach(([label, value], i) => {
    const cx = x + 110 + (i % 3) * 190, cy = y + 196 + Math.floor(i / 3) * 74;
    g.font = '800 30px system-ui, sans-serif'; g.fillStyle = GOLD;
    g.fillText(String(value), cx, cy);
    g.font = '600 13px system-ui, sans-serif'; g.fillStyle = DIM;
    g.fillText(label, cx, cy + 26);
  });
  const hasNext = won && st.missionIdx < MISSIONS.length - 1;
  if (hasNext) button(g, ui, 'next', x + 60, y + h - 78, 220, 52, 'Next mission →', { primary: true, font: 17 });
  button(g, ui, 'retry', x + (hasNext ? 300 : 110), y + h - 78, 180, 52, won ? 'Replay' : 'Try again', { font: 16 });
  button(g, ui, 'menu', x + (hasNext ? 496 : 310), y + h - 78, hasNext ? 70 : 180, 52, 'Menu', { font: 16 });
}
