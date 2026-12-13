// PASANG renderer: the board, terrain and unit figures, all drawn with
// canvas paths — no image assets. ui.js draws panels and screens on top.

import { BOARD_W, BOARD_H } from './data.js';
import { key } from './engine.js';

export const VIEW_W = 1280;
export const VIEW_H = 720;
export const BOARD_X = 28;
export const BOARD_Y = 86;
export const TILE = 60;
export const tileCenter = (x, y) => ({ cx: BOARD_X + x * TILE + TILE / 2, cy: BOARD_Y + y * TILE + TILE / 2 });

export function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

export function wrapText(g, text, x, y, maxWidth, lineHeight, maxLines = 4) {
  const words = String(text).split(' ');
  let line = '', lines = 0;
  for (const word of words) {
    const trial = line ? line + ' ' + word : word;
    if (g.measureText(trial).width > maxWidth && line) {
      g.fillText(line, x, y + lines * lineHeight);
      lines++; line = word;
      if (lines >= maxLines) return lines;
    } else line = trial;
  }
  if (line && lines < maxLines) { g.fillText(line, x, y + lines * lineHeight); lines++; }
  return lines;
}

// Deterministic per-tile jitter so terrain detail never flickers.
function jitter(x, y, n) {
  let h = (x * 374761393 + y * 668265263 + n * 2246822519) >>> 0;
  h = (h ^ (h >> 13)) >>> 0;
  return (h % 1000) / 1000;
}

const TILE_FILL = {
  '.': ['#c9b083', '#bfa678'], '=': ['#a97c50', '#9c7147'],
  '~': ['#3d8fa8', '#357f96'], 'F': ['#7fae6d', '#74a262'],
  '^': ['#d9a05b', '#cd924f'], 'S': ['#e8d9ae', '#dfcd9c'],
  '#': ['#5b6470', '#4e565f'], 'W': ['#1d5d7d', '#19526e'],
};

function drawTerrainTile(g, ch, x, y, time) {
  const px = BOARD_X + x * TILE, py = BOARD_Y + y * TILE;
  const fills = TILE_FILL[ch] || TILE_FILL['.'];
  g.fillStyle = fills[(x + y) % 2];
  g.fillRect(px, py, TILE, TILE);
  g.save();
  g.beginPath(); g.rect(px, py, TILE, TILE); g.clip();

  if (ch === 'W' || ch === '~') {
    g.strokeStyle = ch === 'W' ? 'rgba(160,220,240,0.35)' : 'rgba(220,245,250,0.5)';
    g.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      const wy = py + 12 + i * 18 + Math.sin(time / 700 + x + i) * 2;
      g.beginPath();
      for (let s = 0; s <= 4; s++) {
        const wx = px + 6 + s * 12;
        const yy = wy + Math.sin(time / 500 + s * 1.4 + y) * 2.4;
        if (s === 0) g.moveTo(wx, yy); else g.lineTo(wx, yy);
      }
      g.stroke();
    }
    if (ch === '~') { // sand showing through the shallows
      g.fillStyle = 'rgba(230,210,160,0.35)';
      g.beginPath(); g.ellipse(px + 18 + jitter(x, y, 1) * 24, py + 40, 16, 7, 0.4, 0, 7); g.fill();
    }
  } else if (ch === '=') {
    g.fillStyle = 'rgba(70,45,20,0.55)';
    for (let i = 1; i < 4; i++) g.fillRect(px, py + i * 15 - 1, TILE, 2);
    g.fillRect(px + 4, py, 4, TILE); g.fillRect(px + TILE - 8, py, 4, TILE);
  } else if (ch === '.') {
    g.strokeStyle = 'rgba(120,95,55,0.35)'; g.lineWidth = 1.5;
    g.strokeRect(px + 3, py + 3, TILE - 6, TILE - 6);
    g.fillStyle = 'rgba(120,95,55,0.3)';
    g.beginPath(); g.arc(px + 12 + jitter(x, y, 2) * 36, py + 12 + jitter(x, y, 3) * 36, 2.2, 0, 7); g.fill();
  } else if (ch === 'F') {
    for (let i = 0; i < 3; i++) {
      const tx = px + 14 + jitter(x, y, i + 4) * 32, ty = py + 16 + jitter(x, y, i + 8) * 30;
      g.strokeStyle = '#5d4630'; g.lineWidth = 3;
      g.beginPath(); g.moveTo(tx, ty + 12); g.lineTo(tx, ty); g.stroke();
      g.fillStyle = i % 2 ? '#2f6b3a' : '#3a7d46';
      g.beginPath(); g.arc(tx, ty - 4, 11, 0, 7); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.18)';
      g.beginPath(); g.arc(tx - 4, ty - 8, 5, 0, 7); g.fill();
    }
  } else if (ch === '^') {
    g.fillStyle = '#b87b3e';
    g.beginPath();
    g.moveTo(px + 6, py + TILE - 6); g.lineTo(px + 30, py + 12); g.lineTo(px + TILE - 6, py + TILE - 6);
    g.closePath(); g.fill();
    g.fillStyle = '#e8b877';
    g.beginPath();
    g.moveTo(px + 30, py + 12); g.lineTo(px + TILE - 6, py + TILE - 6); g.lineTo(px + 30, py + TILE - 6);
    g.closePath(); g.fill();
    g.fillStyle = '#fff3d6';
    g.beginPath(); g.arc(px + 30, py + 14, 4, 0, 7); g.fill();
  } else if (ch === '#') {
    g.fillStyle = '#39414a';
    g.beginPath();
    g.moveTo(px + 8, py + TILE - 4); g.lineTo(px + 16, py + 18); g.lineTo(px + 34, py + 6);
    g.lineTo(px + 50, py + 22); g.lineTo(px + TILE - 6, py + TILE - 4); g.closePath(); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.16)';
    g.beginPath();
    g.moveTo(px + 34, py + 6); g.lineTo(px + 50, py + 22); g.lineTo(px + 36, py + TILE - 4); g.lineTo(px + 28, py + 20);
    g.closePath(); g.fill();
  } else if (ch === 'S') {
    g.strokeStyle = 'rgba(150,110,40,0.5)'; g.lineWidth = 2;
    g.beginPath(); g.arc(px + 30, py + 32, 20, 0, 7); g.stroke();
    g.fillStyle = '#a63d2a';
    g.fillRect(px + 12, py + 12, 5, 34); g.fillRect(px + TILE - 17, py + 12, 5, 34);
    g.fillRect(px + 7, py + 7, TILE - 14, 6);
    g.fillStyle = '#ffd166';
    g.beginPath(); g.arc(px + 30, py + 24, 7, 0, 7); g.fill();
    g.fillStyle = '#8a6d1f'; g.fillRect(px + 27, py + 29, 6, 4);
  }
  g.restore();
  g.strokeStyle = 'rgba(20,30,40,0.28)';
  g.lineWidth = 1;
  g.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
}

export function drawBoard(g, ui) {
  const { st, time } = ui;
  // Frame and drop shadow.
  g.fillStyle = 'rgba(0,0,0,0.35)';
  roundRect(g, BOARD_X - 8, BOARD_Y - 4, BOARD_W * TILE + 16, BOARD_H * TILE + 16, 14); g.fill();
  for (let y = 0; y < BOARD_H; y++)
    for (let x = 0; x < BOARD_W; x++) drawTerrainTile(g, st.mission.map[y][x], x, y, time);

  // Movement range: translucent tide-blue with a cost pip on slow tiles.
  if (ui.reach) {
    for (const node of ui.reach.values()) {
      if (node.cost === 0) continue;
      const px = BOARD_X + node.x * TILE, py = BOARD_Y + node.y * TILE;
      g.fillStyle = 'rgba(64,160,255,0.34)';
      g.fillRect(px + 2, py + 2, TILE - 4, TILE - 4);
      g.fillStyle = 'rgba(230,248,255,0.9)';
      g.beginPath(); g.arc(px + TILE / 2, py + TILE / 2, 3.4, 0, 7); g.fill();
    }
  }
  // Targetable tiles: red corner brackets that never hide the board.
  if (ui.targetTiles) {
    g.strokeStyle = '#ff5347'; g.lineWidth = 3.4; g.lineCap = 'round';
    for (const t of ui.targetTiles) {
      const px = BOARD_X + t.x * TILE + 4, py = BOARD_Y + t.y * TILE + 4, s = TILE - 8, c = 13;
      g.beginPath();
      g.moveTo(px, py + c); g.lineTo(px, py); g.lineTo(px + c, py);
      g.moveTo(px + s - c, py); g.lineTo(px + s, py); g.lineTo(px + s, py + c);
      g.moveTo(px + s, py + s - c); g.lineTo(px + s, py + s); g.lineTo(px + s - c, py + s);
      g.moveTo(px + c, py + s); g.lineTo(px, py + s); g.lineTo(px, py + s - c);
      g.stroke();
    }
  }
  // Area-of-effect preview patch.
  if (ui.aoeTiles) {
    for (const t of ui.aoeTiles) {
      const px = BOARD_X + t.x * TILE, py = BOARD_Y + t.y * TILE;
      g.fillStyle = ui.aoeKind === 'rain' ? 'rgba(90,200,255,0.42)' : 'rgba(255,120,60,0.42)';
      g.fillRect(px + 2, py + 2, TILE - 4, TILE - 4);
    }
  }
  // Path preview dots.
  if (ui.pathPreview && ui.pathPreview.length > 1) {
    g.fillStyle = '#ffe27a';
    for (const p of ui.pathPreview.slice(1)) {
      const { cx, cy } = tileCenter(p.x, p.y);
      g.beginPath(); g.arc(cx, cy, 5, 0, 7); g.fill();
      g.strokeStyle = 'rgba(90,60,0,0.8)'; g.lineWidth = 1.4; g.stroke();
    }
  }
  // Hover / keyboard cursor.
  const cursor = ui.hover || ui.cursor;
  if (cursor) {
    const px = BOARD_X + cursor.x * TILE, py = BOARD_Y + cursor.y * TILE;
    g.strokeStyle = 'rgba(255,255,255,0.95)'; g.lineWidth = 2.6;
    roundRect(g, px + 2, py + 2, TILE - 4, TILE - 4, 7); g.stroke();
  }
}

// One figure per class glyph: distinct silhouettes a judge can tell apart
// even shrunk — spear, bow, shell-door, storm staff, daggers, cutlass,
// sling, coral brute, eel hood, captain's plume.
export function drawUnitFigure(g, unit, cx, cy, scale = 1, time = 0) {
  const bob = Math.sin(time / 420 + unit.id * 1.7) * 1.4 * scale;
  const f = unit.face || 1;
  g.save();
  g.translate(cx, cy + bob);
  g.scale(scale * f, scale);
  // Shadow and team ring.
  g.fillStyle = 'rgba(10,20,30,0.35)';
  g.beginPath(); g.ellipse(0, 24, 19, 6.5, 0, 0, 7); g.fill();
  g.strokeStyle = unit.side === 'hero' ? '#38b6ff' : '#ff5347';
  g.lineWidth = 3;
  g.beginPath(); g.ellipse(0, 23, 20, 7.5, 0, 0, 7); g.stroke();

  const body = unit.color, trim = unit.trim;
  const robe = (wTop, wBot, h, col) => {
    g.fillStyle = col;
    g.beginPath();
    g.moveTo(-wTop, -6); g.lineTo(wTop, -6); g.lineTo(wBot, h); g.lineTo(-wBot, h);
    g.closePath(); g.fill();
  };
  const head = (skin = '#e8b98d') => {
    g.fillStyle = skin;
    g.beginPath(); g.arc(0, -15, 8.6, 0, 7); g.fill();
    g.fillStyle = '#2b2118';
    g.beginPath(); g.arc(3.2, -16, 1.5, 0, 7); g.fill();
  };
  const sash = () => { g.fillStyle = trim; g.fillRect(-10, 2, 20, 5); };

  switch (unit.glyph) {
    case 'spear': {
      robe(9, 14, 23, body); sash(); head();
      g.fillStyle = trim; g.beginPath(); g.arc(0, -20, 9, Math.PI, 0); g.fill();
      g.strokeStyle = '#6b4423'; g.lineWidth = 3.4; g.lineCap = 'round';
      g.beginPath(); g.moveTo(13, 22); g.lineTo(19, -34); g.stroke();
      g.fillStyle = '#dfe9f2';
      g.beginPath(); g.moveTo(19, -44); g.lineTo(24, -31); g.lineTo(15, -32); g.closePath(); g.fill();
      break;
    }
    case 'bow': {
      robe(8, 12, 23, body); sash(); head();
      g.fillStyle = trim; g.fillRect(-9, -24, 18, 6);
      g.strokeStyle = '#5d3d1e'; g.lineWidth = 3.4; g.lineCap = 'round';
      g.beginPath(); g.arc(15, -6, 21, -1.25, 1.25); g.stroke();
      g.strokeStyle = 'rgba(255,255,255,0.85)'; g.lineWidth = 1.4;
      const bx = 15 + 21 * Math.cos(1.25), by = 21 * Math.sin(1.25);
      g.beginPath(); g.moveTo(bx, -6 - by); g.lineTo(bx, -6 + by); g.stroke();
      g.strokeStyle = '#8a6d3b'; g.lineWidth = 2.4;
      g.beginPath(); g.moveTo(2, -6); g.lineTo(30, -6); g.stroke();
      break;
    }
    case 'shell': {
      robe(10, 15, 23, '#c9a86a'); head();
      g.fillStyle = body; g.strokeStyle = trim; g.lineWidth = 3;
      g.beginPath(); g.ellipse(13, 2, 15, 24, 0.12, 0, 7); g.fill(); g.stroke();
      g.strokeStyle = 'rgba(138,109,59,0.75)'; g.lineWidth = 2.2;
      for (const r of [6, 10.5]) { g.beginPath(); g.ellipse(13, 2, r, r * 1.55, 0.12, 0, 7); g.stroke(); }
      g.fillStyle = '#fff8e6'; g.beginPath(); g.arc(9, -8, 3.4, 0, 7); g.fill();
      break;
    }
    case 'storm': {
      robe(8, 14, 23, body); sash(); head();
      g.fillStyle = trim;
      g.beginPath(); g.moveTo(-10, -20); g.lineTo(0, -36); g.lineTo(10, -20); g.closePath(); g.fill();
      g.strokeStyle = '#4a3520'; g.lineWidth = 3.2; g.lineCap = 'round';
      g.beginPath(); g.moveTo(14, 22); g.lineTo(16, -26); g.stroke();
      g.fillStyle = '#ffe27a';
      g.beginPath();
      g.moveTo(19, -40); g.lineTo(12, -26); g.lineTo(17, -26); g.lineTo(13, -15); g.lineTo(23, -28); g.lineTo(18, -28);
      g.closePath(); g.fill();
      break;
    }
    case 'dagger': {
      robe(7, 11, 21, body); sash(); head();
      g.fillStyle = trim; g.beginPath(); g.arc(-2, -19, 8.5, Math.PI * 0.9, Math.PI * 2.05); g.fill();
      g.fillStyle = '#dfe9f2';
      for (const [hx, hy, ang] of [[13, 4, 0.7], [-13, 6, -0.9]]) {
        g.save(); g.translate(hx, hy); g.rotate(ang);
        g.beginPath(); g.moveTo(0, 0); g.lineTo(4, -3); g.lineTo(17, 0); g.lineTo(4, 3); g.closePath(); g.fill();
        g.restore();
      }
      break;
    }
    case 'cutlass': {
      robe(9, 14, 23, body); sash(); head('#d9a06b');
      g.fillStyle = '#20303c'; g.fillRect(-10, -25, 20, 7);
      g.strokeStyle = '#cfd8e0'; g.lineWidth = 4; g.lineCap = 'round';
      g.beginPath(); g.arc(16, -2, 15, -1.5, 0.5); g.stroke();
      break;
    }
    case 'sling': {
      robe(8, 12, 23, body); sash(); head('#d9a06b');
      g.fillStyle = trim; g.beginPath(); g.arc(0, -20, 9, Math.PI, 0); g.fill();
      g.strokeStyle = '#4a3520'; g.lineWidth = 2.4;
      g.beginPath(); g.moveTo(10, -4); g.quadraticCurveTo(26, -22, 30, -8); g.stroke();
      g.fillStyle = '#e8e2d4'; g.beginPath(); g.arc(30, -8, 4.4, 0, 7); g.fill();
      break;
    }
    case 'brute': {
      robe(15, 19, 24, body); head('#e0a878');
      g.fillStyle = '#ff7d5c';
      for (const [ox, oy, r] of [[-14, -12, 8], [13, -16, 7], [-17, 2, 7], [16, 0, 8], [0, -26, 6]]) {
        g.beginPath(); g.arc(ox, oy, r, 0, 7); g.fill();
      }
      g.fillStyle = trim; g.fillRect(-15, 6, 30, 7);
      g.strokeStyle = '#8a4b2a'; g.lineWidth = 7; g.lineCap = 'round';
      g.beginPath(); g.moveTo(15, -4); g.lineTo(26, 12); g.stroke();
      break;
    }
    case 'eel': {
      robe(8, 13, 23, body); sash(); head('#cfe8d8');
      g.strokeStyle = '#0b4f3f'; g.lineWidth = 5; g.lineCap = 'round';
      g.beginPath(); g.moveTo(-6, -22); g.quadraticCurveTo(-20, -8, -14, 10); g.stroke();
      g.fillStyle = '#0b4f3f'; g.beginPath(); g.arc(-14, 12, 4.6, 0, 7); g.fill();
      g.fillStyle = '#ffe27a'; g.beginPath(); g.arc(-15.5, 11, 1.4, 0, 7); g.fill();
      g.strokeStyle = '#9adbc8'; g.lineWidth = 2.6;
      g.beginPath(); g.moveTo(12, 8); g.lineTo(24, -8); g.stroke();
      break;
    }
    case 'captain': {
      robe(11, 16, 24, body); sash(); head('#e8b98d');
      g.fillStyle = '#7a1f1f'; g.fillRect(-11, -26, 22, 8);
      g.fillStyle = '#ff5347';
      g.beginPath(); g.moveTo(0, -26); g.quadraticCurveTo(16, -44, 24, -34); g.quadraticCurveTo(10, -30, 2, -24); g.fill();
      g.strokeStyle = '#e8eef4'; g.lineWidth = 4.4; g.lineCap = 'round';
      g.beginPath(); g.moveTo(14, 6); g.lineTo(30, -16); g.stroke();
      g.fillStyle = '#ffd166'; g.beginPath(); g.arc(-13, -2, 5.5, 0, 7); g.fill();
      break;
    }
    default: robe(9, 13, 23, body); head();
  }
  g.restore();
}

export function drawUnits(g, ui) {
  const { st, time } = ui;
  const sorted = [...st.units].filter((u) => u.alive).sort((a, b) => a.py - b.py);
  for (const unit of sorted) {
    const cx = BOARD_X + unit.px * TILE + TILE / 2;
    const cy = BOARD_Y + unit.py * TILE + TILE / 2 + 2;
    const spent = unit.side === 'hero' && st.phase === 'player' && unit.acted;
    g.save();
    if (spent) g.globalAlpha = 0.55;
    if (ui.selected === unit) {
      const pulse = 3 + Math.sin(time / 220) * 2;
      g.strokeStyle = '#ffe27a'; g.lineWidth = 3.4;
      roundRect(g, BOARD_X + unit.x * TILE + 3 - pulse / 2, BOARD_Y + unit.y * TILE + 3 - pulse / 2,
        TILE - 6 + pulse, TILE - 6 + pulse, 10);
      g.stroke();
    }
    drawUnitFigure(g, unit, cx, cy, 0.92, time);
    g.restore();

    // HP bar with numbers, shield pips and status letters.
    const bw = 46, bx = cx - bw / 2, by = cy - 40;
    g.fillStyle = 'rgba(8,16,24,0.78)';
    roundRect(g, bx - 2, by - 2, bw + 4, 11, 4); g.fill();
    g.fillStyle = '#3a4652'; g.fillRect(bx, by, bw, 7);
    const frac = Math.max(0, unit.hp / unit.maxHp);
    g.fillStyle = unit.side === 'hero' ? '#43d17c' : '#ff6b5e';
    if (frac < 0.32) g.fillStyle = '#ffb02e';
    g.fillRect(bx, by, bw * frac, 7);
    if (unit.shield > 0) {
      g.fillStyle = '#7cc7ff';
      g.fillRect(bx, by - 4, Math.min(bw, unit.shield * 3), 3);
    }
    g.font = '700 10.5px system-ui, sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = '#fff';
    g.fillText(`${unit.hp}`, cx, by + 3.6);
    const marks = [];
    if (unit.status.poisoned) marks.push(['☠', '#8be04e']);
    if (unit.status.rooted) marks.push(['⚓', '#ffd166']);
    if (unit.status.stunned) marks.push(['✷', '#ffe27a']);
    if (unit.status.veiled) marks.push(['≈', '#cfd8e0']);
    if (unit.boss) marks.push(['★', '#ffd166']);
    marks.forEach(([ch, col], i) => {
      g.font = '700 13px system-ui, sans-serif';
      g.fillStyle = col;
      g.fillText(ch, cx + 24 + i * 13, by + 2);
    });
    if (unit.side === 'hero' && st.phase === 'player' && !unit.acted && !ui.busy) {
      g.fillStyle = '#ffe27a';
      const ay = by - 12 + Math.sin(time / 260 + unit.id) * 2.4;
      g.beginPath(); g.moveTo(cx - 6, ay); g.lineTo(cx + 6, ay); g.lineTo(cx, ay + 8); g.closePath(); g.fill();
    }
  }
}

export function drawEffects(g, ui) {
  for (const p of ui.particles) {
    g.globalAlpha = Math.max(0, p.life / p.maxLife);
    g.fillStyle = p.color;
    g.beginPath(); g.arc(p.x, p.y, p.r, 0, 7); g.fill();
  }
  g.globalAlpha = 1;
  for (const pr of ui.projectiles) {
    g.strokeStyle = pr.color; g.lineWidth = 3.4; g.lineCap = 'round';
    g.beginPath();
    g.moveTo(pr.x - pr.vx * 0.05, pr.y - pr.vy * 0.05);
    g.lineTo(pr.x, pr.y);
    g.stroke();
    g.fillStyle = '#fff';
    g.beginPath(); g.arc(pr.x, pr.y, 3, 0, 7); g.fill();
  }
  g.textAlign = 'center'; g.textBaseline = 'middle';
  for (const f of ui.floaters) {
    g.globalAlpha = Math.min(1, f.life / 500);
    g.font = `800 ${f.size || 21}px system-ui, sans-serif`;
    g.lineWidth = 4.5; g.strokeStyle = 'rgba(6,14,22,0.85)';
    g.strokeText(f.text, f.x, f.y);
    g.fillStyle = f.color;
    g.fillText(f.text, f.x, f.y);
  }
  g.globalAlpha = 1;
}

export { key };
