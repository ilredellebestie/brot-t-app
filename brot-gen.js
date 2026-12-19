// BROT-T // dati dei Brot-t: elementi, colori, nomi e generazione dal barcode.
// Caricato da index.html prima di brot-sprite.js.

const ELEMENTS = ['FUOCO', 'ACQUA', 'ERBA', 'ELETTRO'];
const ELEM_COLORS = {
  FUOCO:   { main: '#d64526', light: '#ff9a3c', dark: '#5e1408' },
  ACQUA:   { main: '#2574a9', light: '#6bb9f0', dark: '#0d2b45' },
  ERBA:    { main: '#2e8b57', light: '#82d173', dark: '#113821' },
  ELETTRO: { main: '#d4a017', light: '#ffe169', dark: '#5c4200' }
};
const SYLLABLES_A = ['KRO', 'BRA', 'ZUL', 'PIK', 'TOR', 'VEX', 'MOR', 'DRU', 'FEN', 'GLO'];
const SYLLABLES_B = ['BIX', 'MON', 'TIX', 'DOR', 'KIL', 'ZOR', 'NUS', 'PAK', 'REX', 'LUM'];

// --- HASH & GENERATION ---
function hashCode(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function generateBrotFromBarcode(code) {
  const clean = String(code).trim();
  const h1 = hashCode(clean);
  const h2 = hashCode(clean + '_stats');
  const h3 = hashCode(clean + '_look');

  const element = ELEMENTS[h1 % ELEMENTS.length];
  const name = SYLLABLES_A[h1 % SYLLABLES_A.length] + '-' + SYLLABLES_B[(h1 >>> 4) % SYLLABLES_B.length];

  return {
    code: clean,
    seed: h3,
    name,
    element,
    level: 1,
    xp: 0,
    hp: 60 + (h2 % 71),               // 60 - 130
    stamina: 35 + ((h2 >>> 6) % 56),  // 35 - 90
    attack: 14 + ((h2 >>> 12) % 27),  // 14 - 40
    defense: 6 + ((h2 >>> 18) % 23)   // 6 - 28
  };
}
