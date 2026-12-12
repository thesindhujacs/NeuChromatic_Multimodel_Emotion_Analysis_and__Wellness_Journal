export const mean = (a) => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : null);
export const sd = (a) => {
  if (a.length < 2) return null;
  const m = mean(a);
  return Math.sqrt(a.reduce((s, x) => s + (x - m) ** 2, 0) / (a.length - 1));
};
export const median = (a) => {
  if (!a.length) return null;
  const b = [...a].sort((x, y) => x - y);
  const h = Math.floor(b.length / 2);
  return b.length % 2 ? b[h] : (b[h - 1] + b[h]) / 2;
};

export function pearson(xs, ys) {
  const n = xs.length;
  if (n < 3) return null;
  const mx = mean(xs), my = mean(ys);
  let sxy = 0, sxx = 0, syy = 0;
  for (let i = 0; i < n; i++) {
    const dx = xs[i] - mx, dy = ys[i] - my;
    sxy += dx * dy; sxx += dx * dx; syy += dy * dy;
  }
  if (sxx === 0 || syy === 0) return null;
  return sxy / Math.sqrt(sxx * syy);
}

function ranks(a) {
  const idx = a.map((v, i) => [v, i]).sort((p, q) => p[0] - q[0]);
  const r = new Array(a.length);
  let i = 0;
  while (i < idx.length) {
    let j = i;
    while (j + 1 < idx.length && idx[j + 1][0] === idx[i][0]) j++;
    const avg = (i + j) / 2 + 1;
    for (let k = i; k <= j; k++) r[idx[k][1]] = avg;
    i = j + 1;
  }
  return r;
}
export const spearman = (xs, ys) => (xs.length < 3 ? null : pearson(ranks(xs), ranks(ys)));

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Sessions are nested within people, so a plain bootstrap overstates certainty.
// This resamples PARTICIPANTS (items need a .pid) and returns a 95% percentile interval.
export function clusterBootstrap(items, stat, B = 1000, seed = 7) {
  const groups = {};
  items.forEach((it) => { (groups[it.pid] = groups[it.pid] || []).push(it); });
  const ids = Object.keys(groups);
  if (ids.length < 3) return null;
  const rand = rng(seed);
  const vals = [];
  for (let b = 0; b < B; b++) {
    const pick = [];
    for (let k = 0; k < ids.length; k++) pick.push(...groups[ids[Math.floor(rand() * ids.length)]]);
    const v = stat(pick);
    if (v !== null && v !== undefined && Number.isFinite(v)) vals.push(v);
  }
  if (vals.length < B * 0.5) return null;
  vals.sort((a, c) => a - c);
  return [vals[Math.floor(0.025 * vals.length)], vals[Math.min(vals.length - 1, Math.floor(0.975 * vals.length))]];
}