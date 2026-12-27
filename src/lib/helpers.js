export const PC = ['#fff1e0', '#6fe0c4', '#ff8f7a', '#c9b2ff', '#f2c14b'];
export const GN = { phones: 'headphones', decks: 'decks', pr: 'PR', crew: '4th crew' };
export const BLANK = {
  name: '',
  cash: 0,
  fans: 0,
  crew: 0,
  left: 0,
  rec: [0, 0, 0, 0],
  mix: [0, 0, 0, 0],
  up: {},
};

export const gc = (g) => `--c:var(--g${g})`;
export const init = (n) => String(n || '').replace(/^DJ /i, '').trim().charAt(0).toUpperCase() || '?';

export function spotSummary(id, p) {
  switch (id) {
    case 'shop':
      return [{ t: `${p.up.phones ? 3 : 2} of one genre ` }, { pay: 2 }];
    case 'dip':
      return [{ t: `${p.up.phones ? 4 : 3} random records` }];
    case 'studio':
      return [{ t: `Make up to ${p.up.decks ? 4 : 3} mixes` }];
    case 'gig':
      return [{ t: 'Mixes into fans' }];
    case 'wed':
      return [{ t: 'Play the shaadi ' }, { earn: 3 }];
    case 'gear':
      return [{ t: 'Buy an upgrade' }];
    case 'usb':
      return [{ t: 'Take a rival’s mix' }];
    case 'viral':
      return [{ t: '2 fans, go first next' }];
    default:
      return [{ t: '' }];
  }
}

/** Splits log text into safe render parts so −₹N / +₹N are tinted without {@html}. */
export function tintParts(text) {
  const parts = [];
  const re = /([−+]₹\d+)/g;
  let last = 0;
  let m;
  while ((m = re.exec(String(text || '')))) {
    if (m.index > last) parts.push({ t: text.slice(last, m.index) });
    const tok = m[1];
    const num = tok.slice(2);
    if (tok.startsWith('−')) parts.push({ pay: num });
    else parts.push({ earn: num });
    last = m.index + tok.length;
  }
  if (last < String(text || '').length) parts.push({ t: text.slice(last) });
  return parts;
}

export function qrSvg(text) {
  if (!text || typeof globalThis.qrcode !== 'function') return '';
  const code = globalThis.qrcode(0, 'M');
  code.addData(text);
  code.make();
  return code.createSvgTag({ cellSize: 4, margin: 4, scalable: true });
}
