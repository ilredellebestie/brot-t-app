// BROT-T // disegno degli sprite: griglia di pixel 48 (larghezza) x 64 (altezza) -> SVG.
// Usa ELEM_COLORS e hashCode definiti in brot-gen.js.
// Per cambiare l'aspetto dei Brot-t si modifica solo questo file.

const SPRITE_W = 48;
const SPRITE_H = 64;

// Materiali fissi (metallo, oro, argento) e colori dei led per elemento
const METAL = { hi: '#cfd6dc', base: '#8e97a1', shade: '#535b64' };
const GOLD = { hi: '#ffe999', base: '#e5b22b', shade: '#966810' };
const SILVER = { hi: '#ffffff', base: '#d9e0e6', shade: '#8b959e' };
const VISOR_DARK = '#1a2028';
const GLOWS = {
  FUOCO:   { base: '#3ae6ff', hi: '#e8fcff', edge: '#0d7b96' },
  ACQUA:   { base: '#ff5d38', hi: '#ffe6d4', edge: '#9c2510' },
  ERBA:    { base: '#ffa526', hi: '#fff2be', edge: '#995706' },
  ELETTRO: { base: '#4dff72', hi: '#e8ffec', edge: '#118a2f' }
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
    hi: mixColor(pal.main, pal.light, 0.35),
    base: mixColor(pal.main, pal.dark, 0.32),
    shade: mixColor(pal.main, pal.dark, 0.68)
  };
  const accent = brot.element === 'ELETTRO' ? SILVER : GOLD;
  const line = mixColor(pal.dark, '#000000', 0.62);

  const g = Array.from({ length: H }, () => Array(W).fill(null));
  const inGrid = (x, y) => x >= 0 && x < W && y >= 0 && y < H;
  const put = (x, y, c) => { if (inGrid(x, y)) g[y][x] = c; };
  const isFill = (x, y) => inGrid(x, y) && g[y][x] && g[y][x] !== line;

  const normalize = (cells) => {
    if (!cells.length) return cells;
    let x0 = W, x1 = 0, y0 = H, y1 = 0;
    cells.forEach((c) => {
      x0 = Math.min(x0, c.x); x1 = Math.max(x1, c.x);
      y0 = Math.min(y0, c.y); y1 = Math.max(y1, c.y);
    });
    const cx = (x0 + x1 + 1) / 2;
    const cy = (y0 + y1 + 1) / 2;
    const a = Math.max(0.5, (x1 - x0 + 1) / 2);
    const b = Math.max(0.5, (y1 - y0 + 1) / 2);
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

  const lit = (dx, dy, p) => {
    const t = -dx * 0.55 - dy * 0.85;
    return t > 0.65 ? p.hi : (t < -0.32 ? p.shade : p.base);
  };
  const paint = (cells, p) => cells.map((c) => ({ x: c.x, y: c.y, c: lit(c.dx, c.dy, p) }));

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

  const W1 = W - 1;
  const WC = W;

  // ======================= Tratti scelti dal seme =======================
  const ha = 12 + pick('headW', 3);                 // 12-14
  const hb = 10.8 + pick('headH', 3) * 0.7;         // 10.8-12.2
  const hp = [2.1, 2.8, 3.6][pick('headShape', 3)];
  const cyH = 19.5;
  const ta = 9.5 + pick('torsoW', 3);               // busto più massiccio (9.5-11.5)
  const tb = 8.8;
  const cyT = 40;
  const lw = pick('legs', 2) === 0 ? 8 : 7;         // gambe più spesse (7-8 px)
  const extra = pick('extra', 4);                   // 1 = coda, 2 = ali

  const headCells = paint(ellipse(24, cyH, ha, hb, hp), bodyPal);
  const headSet = new Set(headCells.map((c) => c.y * W + c.x));
  const headTopAt = (x) => {
    for (let y = 0; y < H; y++) if (headSet.has(y * W + x)) return y;
    return Math.round(cyH - hb * 0.5);
  };
  const yTop = headTopAt(24);
  const axL = 24 - Math.round(ha * 0.58);
  const hT = headTopAt(axL);

  // ======================= 1. Parti dietro (ali ampie e coda) =======================
  if (extra === 2) {
    // Ali sempre visibili dal livello 2, più grandi e articolate ai livelli superiori
    const scale = lvl >= 5 ? 1.15 : (lvl >= 3 ? 0.96 : 0.76);
    const base = [
      [14, 31], [9, 20], [2, 11], [4, 21], [0, 27],
      [5, 32], [1, 41], [8, 43], [15, 39]
    ];
    const wingPts = base.map(([x, y]) => [14 + (x - 14) * scale, 33 + (y - 33) * scale]);
    [false, true].forEach((m) => {
      const X = (x) => (m ? WC - x : x);
      const polyPts = wingPts.map(([x, y]) => [X(x), y]);
      commit(paint(poly(polyPts), wingPal), 'out');
      // nervatura / bordo metallico o dorato sull'ala
      const rib = thickPath([polyPts[0], polyPts[1], polyPts[2]], [1.5, 1.3, 0.9]);
      rib.forEach((c) => { if (isFill(c.x, c.y)) put(c.x, c.y, accent.base); });
      const web = thickPath([polyPts[0], polyPts[4], polyPts[6]], [1.0, 0.9, 0.7]);
      web.forEach((c) => { if (isFill(c.x, c.y)) put(c.x, c.y, METAL.shade); });
    });
  }
  if (extra === 1) {
    const pts = [[33, 45], [38, 48], [42, 46], [44, 42], [44, 37], [41.5, 34]];
    commit(paint(thickPath(pts, [2.8, 2.6, 2.4, 2.1, 1.8, 1.5]), bodyPal), 'out');
    commit(paint(ellipse(41.5, 33.5, 2.6, 2.6), accent), 'in');
  }

  // Decorazioni sulla testa (corna, antenne, orecchie mecha, pinze)
  const topType = pick('top', 5);
  [false, true].forEach((m) => {
    const X = (x) => (m ? WC - x : x);
    if (topType === 0) {
      // Antenne con punta a LED
      commit(paint(thickPath([[X(axL), hT + 3], [X(axL - 5), 4.2]], [1.6, 1.3]), METAL), 'out');
      commit(paint(ellipse(X(axL - 5), 3.2, 2.4, 2.4), accent), 'in');
    } else if (topType === 1) {
      // Corna ricurve robuste
      const pts = [
        [X(axL + 1), hT + 3],
        [X(axL - 2), hT - 2],
        [X(axL - 4.5), hT - 5.5],
        [X(axL - 3), Math.max(2, hT - 8.5)]
      ];
      commit(paint(thickPath(pts, [3.1, 2.6, 2.0, 1.1]), accent), 'out');
    } else if (topType === 2) {
      // Orecchie / lame mecha larghe
      const b1 = [axL - 7, headTopAt(axL - 7) + 3];
      const b2 = [axL + 4, hT + 1];
      const ap = [axL - 8, Math.max(1.5, hT - 10.5)];
      commit(paint(poly([b1, b2, ap].map(([x, y]) => [X(x), y])), bodyPal), 'out');
      const inner = [[b1[0] + 2, b1[1] - 1.5], [b2[0] - 2, b2[1]], [ap[0] + 1.2, ap[1] + 4]];
      poly(inner.map(([x, y]) => [X(x), y])).forEach((c) => { if (isFill(c.x, c.y)) put(c.x, c.y, METAL.shade); });
    } else if (topType === 3) {
      // Cuffie / rotori laterali spessi
      commit(paint(ellipse(X(23.5 - ha), 19.5, 4.8, 4.8), METAL), 'out');
      ellipse(X(23.5 - ha), 19.5, 2.5, 2.5).forEach((c) => { if (isFill(c.x, c.y)) put(c.x, c.y, accent.base); });
    } else {
      // Pinze / corna a forcella
      const pts = [
        [X(axL), hT + 3],
        [X(axL - 3), hT - 3],
        [X(axL - 1.5), Math.max(2, hT - 8.5)]
      ];
      commit(paint(thickPath(pts, [3.0, 2.6, 1.6]), accent), 'out');
      commit(paint(poly([[X(24 - ha + 1), 20], [X(24 - ha - 5), 13.5], [X(24 - ha + 1), 14.5]]), METAL), 'out');
    }
  });
  if (topType === 3) {
    commit(paint(thickPath([[24, hT + 3], [24, hT - 5]], [1.4, 1.3]), METAL), 'out');
    commit(paint(ellipse(24, hT - 5.5, 2.1, 2.1), accent), 'in');
  }

  // ======================= 2. Gambe e stivali massicci =======================
  [false, true].forEach((m) => {
    const lx1 = 22;
    const lx0 = lx1 - lw + 1;
    const bx0 = lx0 - 3;
    const toX = (x0, x1) => (m ? [W1 - x1, W1 - x0] : [x0, x1]);

    const [a0, a1] = toX(lx0, lx1);
    commit(paint(rectCells(a0, 46, a1, 58), bodyPal), 'in');
    // ginocchiere: fascia metallica, dal livello 4 placca dorata centrale
    [50, 51, 52].forEach((y, i) => {
      for (let x = a0; x <= a1; x++) {
        if (!isFill(x, y)) continue;
        const mid = x >= a0 + 1 && x <= a1 - 1;
        put(x, y, lvl >= 4 && mid ? (i === 0 ? accent.hi : accent.base) : (i === 0 ? METAL.hi : METAL.base));
      }
    });
    const [b0, b1] = toX(bx0, lx1);
    commit(paint(rectCells(b0, 57, b1, 62), bodyPal), 'in');
    for (let x = b0; x <= b1; x++) {
      if (isFill(x, 60)) put(x, 60, METAL.base);
      if (isFill(x, 61)) put(x, 61, METAL.shade);
    }
  });

  // ======================= 3. Busto =======================
  const torso = paint(ellipse(24, cyT, ta, tb, 2.25), bodyPal);
  commit(torso, 'in');
  torso.forEach((c) => {
    if ((c.y === 45 || c.y === 46) && isFill(c.x, c.y)) put(c.x, c.y, c.y === 45 ? METAL.base : METAL.shade);
  });
  if (lvl >= 3) {
    [[34, 16, 20], [43, 17, 21]].forEach(([y, xa, xb]) => {
      for (let x = xa; x <= xb; x++) {
        if (isFill(x, y)) put(x, y, accent.base);
        if (isFill(W1 - x, y)) put(W1 - x, y, accent.base);
      }
    });
  }
  const rRing = lvl >= 5 ? 5.8 : 4.9;
  const rGlow = lvl >= 5 ? 4.2 : 3.4;
  const ringPal = pick('core', 2) === 0 ? METAL : accent;
  commit(paint(ellipse(24, 38.5, rRing, rRing), ringPal), 'in');
  glowCells(ellipse(24, 38.5, rGlow, rGlow)).forEach((c) => put(c.x, c.y, c.c));

  // collo
  commit(paint(rectCells(20, 29, 27, 33), METAL), 'in');

  // ======================= 4. Braccia robuste, spalline e mani =======================
  const xA = ta + 3.2;
  const ax0 = Math.floor(24 - xA - 4);
  const ax1 = Math.floor(24 - xA + 1);
  const hands = pick('hands', 2);
  const padPal = [bodyPal, accent, METAL][pick('shoulder', 3)];
  [false, true].forEach((m) => {
    const toX = (x0, x1) => (m ? [W1 - x1, W1 - x0] : [x0, x1]);
    const [a0, a1] = toX(ax0, ax1);
    commit(paint(rectCells(a0, 38, a1, 43), bodyPal), 'in');
    commit(paint(rectCells(a0, 43, a1, 48), METAL), 'in');
    if (hands === 0) {
      commit(paint(rectCells(a0 - 1, 48, a1 + 1, 52, true), METAL), 'in');
    } else {
      commit(paint(rectCells(a0, 48, a1, 50), METAL), 'in');
      const fingers = [
        { x: a0, y: 51 }, { x: a0 + 2, y: 51 }, { x: a1, y: 51 },
        { x: a0, y: 52 }, { x: a0 + 2, y: 52 }, { x: a1, y: 52 },
        { x: a0 + 1, y: 53 }, { x: a1, y: 53 }
      ];
      commit(fingers.map((c) => ({ x: c.x, y: c.y, c: METAL.shade })), 'out');
    }
    const padCx = m ? WC - ((ax0 + ax1 + 1) / 2) : (ax0 + ax1 + 1) / 2;
    commit(paint(ellipse(padCx, 35.5, 5.6, 4.8), padPal), 'in');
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

  [[2, 22, 25, accent.hi], [3, 21, 26, accent.base], [4, 22, 25, accent.shade]].forEach(([dy, xa, xb, col]) => {
    for (let x = xa; x <= xb; x++) faceDraw([{ x, y: yTop + dy, c: col }]);
  });
  if (lvl >= 5) {
    for (let y = yTop + 5; y <= Math.min(yTop + 9, 15); y++) {
      faceDraw([{ x: 23, y, c: accent.base }, { x: 24, y, c: accent.base }]);
    }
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
      faceDraw(ellipse(cx, 19.5, 4.9, 4.9).map((c) => ({ x: c.x, y: c.y, c: VISOR_DARK })));
      faceDraw(glowCells(ellipse(cx, 19.5, 3.8, 3.8)));
    });
  } else if (faceType === 2) {
    faceDraw(visor(16, 22));
    faceDraw(glowCells(rectCells(18, 17, 29, 20, true)));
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
