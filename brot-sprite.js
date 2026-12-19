// BROT-T // disegno degli sprite: griglia di pixel 48 (larghezza) x 64 (altezza) -> SVG.
// Usa ELEM_COLORS e hashCode definiti in brot-gen.js.
// Per cambiare l'aspetto dei Brot-t si modifica solo questo file.

const SPRITE_W = 48;
const SPRITE_H = 64;

// Materiali fissi (metallo, oro, argento) e colori dei led per elemento
const METAL = { hi: '#c4cad0', base: '#8c939b', shade: '#585f67' };
const GOLD = { hi: '#f7e08a', base: '#e5b83a', shade: '#9b7418' };
const SILVER = { hi: '#ffffff', base: '#d5dbe0', shade: '#8f989f' };
const VISOR_DARK = '#1b2027';
const GLOWS = {
  FUOCO:   { base: '#3de6ff', hi: '#e2fbff', edge: '#0f7f99' },
  ACQUA:   { base: '#ff5a3c', hi: '#ffe0c8', edge: '#9a2410' },
  ERBA:    { base: '#ffa629', hi: '#fff0b8', edge: '#9a5a08' },
  ELETTRO: { base: '#4dff6b', hi: '#e4ffe9', edge: '#118a2c' }
};

function hexToRgb(h) {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function mixColor(c1, c2, t) {
  const a = hexToRgb(c1);
  const b = hexToRgb(c2);
  return '#' + a.map((v, i) => Math.round(v + (b[i] - v) * t).toString(16).padStart(2, '0')).join('');
}

function generatePixelSVG(brot, width = 144) {
  const W = SPRITE_W;
  const H = SPRITE_H;
  const pal = ELEM_COLORS[brot.element] || ELEM_COLORS.ERBA;
  const glow = GLOWS[brot.element] || GLOWS.ERBA;
  const lvl = brot.level || 1;
  // Ogni parte usa un tratto indipendente ricavato dal seme: il livello non cambia la forma di base.
  const pick = (salt, n) => hashCode(brot.seed + '_' + salt) % n;

  const bodyPal = { hi: pal.light, base: pal.main, shade: mixColor(pal.main, pal.dark, 0.45) };
  const wingPal = {
    hi: mixColor(pal.main, pal.light, 0.3),
    base: mixColor(pal.main, pal.dark, 0.35),
    shade: mixColor(pal.main, pal.dark, 0.7)
  };
  const accent = brot.element === 'ELETTRO' ? SILVER : GOLD;
  const line = mixColor(pal.dark, '#000000', 0.55);

  const g = Array.from({ length: H }, () => Array(W).fill(null));
  const inGrid = (x, y) => x >= 0 && x < W && y >= 0 && y < H;
  const put = (x, y, c) => { if (inGrid(x, y)) g[y][x] = c; };
  const isFill = (x, y) => inGrid(x, y) && g[y][x] && g[y][x] !== line;

  // --- Forme: ogni cella porta anche la posizione normalizzata (dx, dy) usata per luci e ombre ---
  const normalize = (cells) => {
    if (!cells.length) return cells;
    let x0 = W, x1 = 0, y0 = H, y1 = 0;
    cells.forEach((c) => {
      x0 = Math.min(x0, c.x); x1 = Math.max(x1, c.x);
      y0 = Math.min(y0, c.y); y1 = Math.max(y1, c.y);
    });
    const cx = (x0 + x1 + 1) / 2;
    const cy = (y0 + y1 + 1) / 2;
    const a = (x1 - x0 + 1) / 2;
    const b = (y1 - y0 + 1) / 2;
    cells.forEach((c) => { c.dx = (c.x + 0.5 - cx) / a; c.dy = (c.y + 0.5 - cy) / b; });
    return cells;
  };

  const ellipse = (cx, cy, a, b, p = 2) => {
    const cells = [];
    for (let y = Math.max(0, Math.floor(cy - b) - 1); y <= Math.min(H - 1, Math.ceil(cy + b) + 1); y++) {
      for (let x = Math.max(0, Math.floor(cx - a) - 1); x <= Math.min(W - 1, Math.ceil(cx + a) + 1); x++) {
        const dx = (x + 0.5 - cx) / a;
        const dy = (y + 0.5 - cy) / b;
        if (Math.pow(Math.abs(dx), p) + Math.pow(Math.abs(dy), p) <= 1) cells.push({ x, y, dx, dy });
      }
    }
    return cells;
  };

  const rectCells = (x0, y0, x1, y1, cut = false) => {
    const cells = [];
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        if (cut && (x === x0 || x === x1) && (y === y0 || y === y1)) continue;
        cells.push({ x, y });
      }
    }
    return normalize(cells);
  };

  const poly = (verts) => {
    const cells = [];
    const ys = verts.map((v) => v[1]);
    const xs = verts.map((v) => v[0]);
    for (let y = Math.floor(Math.min(...ys)); y <= Math.ceil(Math.max(...ys)); y++) {
      for (let x = Math.floor(Math.min(...xs)); x <= Math.ceil(Math.max(...xs)); x++) {
        if (!inGrid(x, y)) continue;
        const px = x + 0.5;
        const py = y + 0.5;
        let inside = false;
        for (let i = 0, j = verts.length - 1; i < verts.length; j = i++) {
          const [xi, yi] = verts[i];
          const [xj, yj] = verts[j];
          if ((yi > py) !== (yj > py) && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) inside = !inside;
        }
        if (inside) cells.push({ x, y });
      }
    }
    return normalize(cells);
  };

  const thickPath = (pts, radii) => {
    const map = new Map();
    for (let i = 0; i < pts.length - 1; i++) {
      const [x0, y0] = pts[i];
      const [x1, y1] = pts[i + 1];
      const steps = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0) * 2));
      for (let s = 0; s <= steps; s++) {
        const t = s / steps;
        const x = x0 + (x1 - x0) * t;
        const y = y0 + (y1 - y0) * t;
        const r = radii[i] + (radii[i + 1] - radii[i]) * t;
        for (let yy = Math.floor(y - r - 1); yy <= Math.ceil(y + r + 1); yy++) {
          for (let xx = Math.floor(x - r - 1); xx <= Math.ceil(x + r + 1); xx++) {
            if (inGrid(xx, yy) && Math.hypot(xx + 0.5 - x, yy + 0.5 - y) <= r) map.set(yy * W + xx, { x: xx, y: yy });
          }
        }
      }
    }
    return normalize([...map.values()]);
  };

  // --- Colori: luce in alto a sinistra, ombra in basso a destra ---
  const lit = (dx, dy, p) => {
    const t = -dx * 0.55 - dy * 0.85;
    return t > 0.7 ? p.hi : (t < -0.3 ? p.shade : p.base);
  };
  const paint = (cells, p) => cells.map((c) => ({ x: c.x, y: c.y, c: lit(c.dx, c.dy, p) }));

  // Disegna le celle; 'in' = contorno scuro sul bordo interno, 'out' = contorno fuori dalla forma
  const commit = (cells, mode = 'in') => {
    const keys = new Set(cells.map((c) => c.y * W + c.x));
    const has = (x, y) => inGrid(x, y) && keys.has(y * W + x);
    cells.forEach((c) => put(c.x, c.y, c.c));
    if (mode === 'in') {
      cells.forEach((c) => {
        if (!has(c.x - 1, c.y) || !has(c.x + 1, c.y) || !has(c.x, c.y - 1) || !has(c.x, c.y + 1)) put(c.x, c.y, line);
      });
    } else if (mode === 'out') {
      cells.forEach((c) => {
        [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([ox, oy]) => {
          const x = c.x + ox;
          const y = c.y + oy;
          if (inGrid(x, y) && !has(x, y) && !g[y][x]) put(x, y, line);
        });
      });
    }
  };

  // Celle luminose: bordo scuro del led, centro acceso, riflesso in alto a sinistra
  const glowCells = (cells) => {
    const keys = new Set(cells.map((c) => c.y * W + c.x));
    const has = (x, y) => keys.has(y * W + x);
    const inner = [];
    const out = cells.map((c) => {
      const edge = !has(c.x - 1, c.y) || !has(c.x + 1, c.y) || !has(c.x, c.y - 1) || !has(c.x, c.y + 1);
      if (!edge) inner.push(c);
      return { x: c.x, y: c.y, c: edge ? glow.edge : glow.base };
    });
    inner.sort((a, b) => a.y - b.y || a.x - b.x);
    if (inner.length) {
      const first = inner[0];
      out.forEach((o) => {
        if (o.y === first.y && (o.x === first.x || (o.x === first.x + 1 && inner.some((i) => i.x === o.x && i.y === o.y)))) o.c = glow.hi;
      });
    }
    return out;
  };

  const W1 = W - 1;       // specchio di una colonna: x -> W1 - x
  const WC = W;           // specchio di una coordinata continua: x -> W - x

  // ======================= Tratti scelti dal seme =======================
  const ha = 12 + pick('headW', 3);                 // semi-larghezza testa 12-14
  const hb = 11 + pick('headH', 3);                 // semi-altezza testa 11-13
  const hp = [2, 2.7, 3.4][pick('headShape', 3)];   // tonda, arrotondata, a elmo
  const cyH = 19.5;
  const ta = 8 + pick('torsoW', 3);                 // semi-larghezza busto 8-10
  const tb = 8;
  const cyT = 40;
  const lw = pick('legs', 2) === 0 ? 7 : 6;         // larghezza gambe
  const extra = pick('extra', 4);                   // 1 = coda, 2 = ali

  const headCells = paint(ellipse(24, cyH, ha, hb, hp), bodyPal);
  const headSet = new Set(headCells.map((c) => c.y * W + c.x));
  const headTopAt = (x) => {
    for (let y = 0; y < H; y++) if (headSet.has(y * W + x)) return y;
    return Math.round(cyH - hb * 0.5);
  };
  const yTop = headTopAt(24);
  const axL = 24 - Math.round(ha * 0.55);
  const hT = headTopAt(axL);

  // ======================= 1. Parti dietro =======================
  if (extra === 2 && lvl >= 3) {
    const s = lvl >= 5 ? 1 : 0.75;
    const base = [[14, 31], [8, 23], [2, 15], [4, 24], [1, 30], [5, 33], [3, 41], [9, 40], [14, 38]];
    const scaled = base.map(([x, y]) => [14 + (x - 14) * s, 33 + (y - 33) * s]);
    [false, true].forEach((m) => {
      const X = (x) => (m ? WC - x : x);
      commit(paint(poly(scaled.map(([x, y]) => [X(x), y])), wingPal), 'in');
      const edge = thickPath([scaled[0], scaled[1], scaled[2]].map(([x, y]) => [X(x), y]), [0.9, 0.9, 0.7]);
      edge.forEach((c) => { if (isFill(c.x, c.y)) put(c.x, c.y, accent.base); });
    });
  }
  if (extra === 1) {
    const pts = [[33, 45], [37, 47], [40, 46], [42, 43], [42, 39], [40.5, 36]];
    commit(paint(thickPath(pts, [2.2, 2, 1.8, 1.6, 1.4, 1.2]), bodyPal), 'out');
    commit(paint(ellipse(40.5, 35.5, 2, 2), accent), 'in');
  }

  // Decorazione in cima alla testa (disegnata prima: la testa ne copre la base)
  const topType = pick('top', 5);
  [false, true].forEach((m) => {
    const X = (x) => (m ? WC - x : x);
    if (topType === 0) {
      commit(paint(thickPath([[X(axL), hT + 3], [X(axL - 4), 4.5]], [1.1, 0.9]), METAL), 'out');
      commit(paint(ellipse(X(axL - 4), 3.5, 1.9, 1.9), accent), 'in');
    } else if (topType === 1) {
      const pts = [[X(axL + 1), hT + 3], [X(axL - 1.5), hT - 1.5], [X(axL - 3.5), hT - 4.5], [X(axL - 2.5), Math.max(2.5, hT - 6.5)]];
      commit(paint(thickPath(pts, [2.4, 1.9, 1.4, 0.7]), accent), 'out');
    } else if (topType === 2) {
      const b1 = [axL - 6, headTopAt(axL - 6) + 3];
      const b2 = [axL + 3, hT + 1];
      const ap = [axL - 7, Math.max(2, hT - 9)];
      commit(paint(poly([b1, b2, ap].map(([x, y]) => [X(x), y])), bodyPal), 'in');
      const inner = [[b1[0] + 2, b1[1] - 1.5], [b2[0] - 2, b2[1]], [ap[0] + 0.8, ap[1] + 3.5]];
      poly(inner.map(([x, y]) => [X(x), y])).forEach((c) => { if (isFill(c.x, c.y)) put(c.x, c.y, METAL.shade); });
    } else if (topType === 3) {
      commit(paint(ellipse(X(23.5 - ha), 19.5, 4.2, 4.2), METAL), 'in');
      ellipse(X(23.5 - ha), 19.5, 2.2, 2.2).forEach((c) => { if (isFill(c.x, c.y)) put(c.x, c.y, accent.base); });
    } else {
      commit(paint(poly([[X(axL - 3.5), hT + 3], [X(axL + 1.5), hT + 3], [X(axL - 3), Math.max(2, hT - 6)]]), accent), 'in');
      commit(paint(poly([[X(24 - ha + 1.5), 20], [X(24 - ha - 4), 14], [X(24 - ha + 1.5), 14.5]]), METAL), 'in');
    }
  });
  if (topType === 3) {
    commit(paint(thickPath([[24, hT + 3], [24, hT - 4]], [1, 1]), METAL), 'out');
    commit(paint(ellipse(24, hT - 4.5, 1.6, 1.6), accent), 'in');
  }

  // ======================= 2. Gambe e stivali =======================
  [false, true].forEach((m) => {
    const lx1 = 22;
    const lx0 = lx1 - lw + 1;
    const bx0 = lx0 - 2;
    const toX = (x0, x1) => (m ? [W1 - x1, W1 - x0] : [x0, x1]);

    const [a0, a1] = toX(lx0, lx1);
    commit(paint(rectCells(a0, 46, a1, 58), bodyPal), 'in');
    // ginocchio: fascia metallica, dal livello 4 una placca dorata
    const kneeRows = [51, 52];
    kneeRows.forEach((y, i) => {
      for (let x = a0; x <= a1; x++) {
        if (!isFill(x, y)) continue;
        const mid = x >= a0 + 1 && x <= a1 - 1;
        put(x, y, lvl >= 4 && mid ? (i === 0 ? accent.hi : accent.base) : (i === 0 ? METAL.hi : METAL.base));
      }
    });
    const [b0, b1] = toX(bx0, lx1);
    commit(paint(rectCells(b0, 57, b1, 61), bodyPal), 'in');
    for (let x = b0; x <= b1; x++) if (isFill(x, 60)) put(x, 60, METAL.shade);
  });

  // ======================= 3. Busto =======================
  const torso = paint(ellipse(24, cyT, ta, tb, 2.3), bodyPal);
  commit(torso, 'in');
  torso.forEach((c) => {
    if ((c.y === 45 || c.y === 46) && isFill(c.x, c.y)) put(c.x, c.y, c.y === 45 ? METAL.base : METAL.shade);
  });
  if (lvl >= 3) {
    [[34, 18, 20], [43, 19, 21]].forEach(([y, xa, xb]) => {
      for (let x = xa; x <= xb; x++) {
        if (isFill(x, y)) put(x, y, accent.base);
        if (isFill(W1 - x, y)) put(W1 - x, y, accent.base);
      }
    });
  }
  // nucleo luminoso sul petto
  const rRing = lvl >= 5 ? 5.4 : 4.6;
  const rGlow = lvl >= 5 ? 3.9 : 3.2;
  const ringPal = pick('core', 2) === 0 ? METAL : accent;
  commit(paint(ellipse(24, 38.5, rRing, rRing), ringPal), 'in');
  glowCells(ellipse(24, 38.5, rGlow, rGlow)).forEach((c) => put(c.x, c.y, c.c));

  // collo
  commit(paint(rectCells(21, 29, 26, 33), METAL), 'in');

  // ======================= 4. Braccia e spalline =======================
  const xA = ta + 3;
  const ax0 = 24 - xA - 3;
  const ax1 = 24 - xA + 1;
  const hands = pick('hands', 2);
  const padPal = [bodyPal, accent, METAL][pick('shoulder', 3)];
  [false, true].forEach((m) => {
    const toX = (x0, x1) => (m ? [W1 - x1, W1 - x0] : [x0, x1]);
    const [a0, a1] = toX(ax0, ax1);
    commit(paint(rectCells(a0, 38, a1, 42), bodyPal), 'in');
    commit(paint(rectCells(a0, 43, a1, 47), METAL), 'in');
    if (hands === 0) {
      commit(paint(rectCells(a0, 48, a1, 51, true), METAL), 'in');
    } else {
      commit(paint(rectCells(a0, 48, a1, 49), METAL), 'in');
      const fingers = [a0, a0 + 2, a1].map((x) => ({ x, y: 50 })).concat([a0, a0 + 2, a1].map((x) => ({ x, y: 51 })), [a0, a0 + 2, a1].map((x) => ({ x, y: 52 })));
      commit(fingers.map((c) => ({ x: c.x, y: c.y, c: METAL.shade })), 'out');
    }
    const padCx = m ? WC - ((ax0 + ax1 + 1) / 2) : (ax0 + ax1 + 1) / 2;
    commit(paint(ellipse(padCx, 35, 4.8, 4.2), padPal), 'in');
    if (lvl >= 2) {
      const sx = Math.round(padCx) - 1;
      const stud = padPal === accent ? METAL : accent;
      [[0, 0], [1, 0], [0, 1], [1, 1]].forEach(([ox, oy]) => put(sx + ox, 34 + oy, oy === 0 ? stud.hi : stud.base));
    }
  });

  // ======================= 5. Testa e viso =======================
  commit(headCells, 'in');
  const faceDraw = (cells) => cells.forEach((c) => {
    if (headSet.has(c.y * W + c.x) && isFill(c.x, c.y)) put(c.x, c.y, c.c);
  });
  const facePlate = (cells) => {
    const ok = cells.filter((c) => headSet.has(c.y * W + c.x) && isFill(c.x, c.y));
    commit(ok, 'in');
  };

  // placca sulla fronte (dal livello 5 diventa una cresta)
  [[2, 22, 25, accent.hi], [3, 21, 26, accent.base], [4, 22, 25, accent.shade]].forEach(([dy, xa, xb, col]) => {
    for (let x = xa; x <= xb; x++) faceDraw([{ x, y: yTop + dy, c: col }]);
  });
  if (lvl >= 5) {
    for (let y = yTop + 5; y <= Math.min(yTop + 8, 14); y++) faceDraw([{ x: 23, y, c: accent.base }, { x: 24, y, c: accent.base }]);
  }

  const vw = ha - 3;
  const visor = (y0, y1) => rectCells(24 - vw, y0, 23 + vw, y1, true).map((c) => ({ x: c.x, y: c.y, c: VISOR_DARK }));
  const mirrorCells = (cells) => cells.map((c) => ({ x: W1 - c.x, y: c.y }));
  const faceType = pick('face', 4);
  if (faceType === 0) {
    faceDraw(visor(16, 22));
    const x0e = 24 - vw + 2;
    const eye = rectCells(x0e, 17, x0e + 4, 20, true);
    faceDraw(glowCells(eye));
    faceDraw(glowCells(mirrorCells(eye)));
  } else if (faceType === 1) {
    [16.5, 31.5].forEach((cx) => {
      faceDraw(ellipse(cx, 19.5, 4.7, 4.7).map((c) => ({ x: c.x, y: c.y, c: VISOR_DARK })));
      faceDraw(glowCells(ellipse(cx, 19.5, 3.7, 3.7)));
    });
  } else if (faceType === 2) {
    faceDraw(visor(16, 22));
    faceDraw(glowCells(rectCells(19, 17, 28, 20, true)));
  } else {
    faceDraw(visor(16, 22));
    const eye = [];
    for (let r = 0; r < 4; r++) for (let x = 16 + r; x <= 19 + r; x++) eye.push({ x, y: 17 + r });
    faceDraw(glowCells(eye));
    faceDraw(glowCells(mirrorCells(eye)));
    const brow = [];
    for (let x = 15; x <= 19; x++) brow.push({ x, y: 15, c: accent.base });
    for (let x = 17; x <= 20; x++) brow.push({ x, y: 14, c: accent.hi });
    faceDraw(brow);
    faceDraw(mirrorCells(brow).map((c, i) => ({ x: c.x, y: c.y, c: brow[i].c })));
  }

  // bocca / muso
  const mouthType = pick('mouth', 3);
  if (mouthType === 0) {
    const rows = [[24, 20, 27], [25, 20, 27], [26, 21, 26], [27, 22, 25]];
    const cells = [];
    rows.forEach(([y, xa, xb]) => { for (let x = xa; x <= xb; x++) cells.push({ x, y }); });
    facePlate(paint(normalize(cells), METAL));
  } else if (mouthType === 1) {
    const dark = [];
    for (let x = 22; x <= 25; x++) dark.push({ x, y: 24, c: VISOR_DARK });
    dark.push({ x: 23, y: 25, c: VISOR_DARK }, { x: 24, y: 25, c: VISOR_DARK });
    for (let x = 21; x <= 26; x++) dark.push({ x, y: 27, c: VISOR_DARK });
    dark.push({ x: 20, y: 26, c: VISOR_DARK }, { x: 27, y: 26, c: VISOR_DARK });
    faceDraw(dark);
  } else {
    facePlate(paint(rectCells(19, 24, 28, 28, true), METAL));
    const slits = [];
    [21, 23, 24, 26].forEach((x) => { for (let y = 25; y <= 27; y++) slits.push({ x, y, c: VISOR_DARK }); });
    faceDraw(slits);
  }

  // guance corazzate dal livello 4
  if (lvl >= 4) {
    const cheek = [];
    for (let y = 24; y <= 26; y++) for (let x = 24 - ha + 2; x <= 24 - ha + 4; x++) cheek.push({ x, y, c: y === 24 ? accent.hi : accent.base });
    faceDraw(cheek);
    faceDraw(mirrorCells(cheek).map((c, i) => ({ x: c.x, y: c.y, c: cheek[i].c })));
  }

  // ======================= Disegno SVG =======================
  const cell = width / W;
  const height = H * cell;
  let rects = '';
  for (let y = 0; y < H; y++) {
    let x = 0;
    while (x < W) {
      const c = g[y][x];
      if (!c) { x++; continue; }
      let x2 = x;
      while (x2 + 1 < W && g[y][x2 + 1] === c) x2++;
      rects += `<rect x="${x * cell}" y="${y * cell}" width="${(x2 - x + 1) * cell}" height="${cell}" fill="${c}" />`;
      x = x2 + 1;
    }
  }
  return `<svg viewBox="0 0 ${width} ${height}" shape-rendering="crispEdges" xmlns="http://www.w3.org/2000/svg">${rects}</svg>`;
}
