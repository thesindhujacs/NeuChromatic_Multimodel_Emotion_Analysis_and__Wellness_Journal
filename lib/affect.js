// APPROXIMATE valence (-1..1) and arousal (0..1) placements for the 22 emotion labels,
// positioned using Russell's (1980) circumplex model. These are my estimates.
// Before submission, replace with published norms (e.g. Warriner et al. 2013, or the
// NRC VAD lexicon) and cite them. Keeping them in one table makes that a one-file change.
export const AFFECT = {
  Joy: [0.85, 0.65], Excitement: [0.75, 0.9], Hope: [0.6, 0.45], Gratitude: [0.75, 0.35],
  Love: [0.85, 0.5], Pride: [0.7, 0.55], Contentment: [0.7, 0.2], Calm: [0.5, 0.1],
  Neutral: [0, 0.3],
  Sadness: [-0.7, 0.25], Loneliness: [-0.6, 0.3], Grief: [-0.85, 0.4], Longing: [-0.3, 0.4],
  Disappointment: [-0.55, 0.35], Numbness: [-0.4, 0.05],
  Anxiety: [-0.6, 0.8], Stress: [-0.6, 0.8], Overwhelm: [-0.7, 0.85], Fear: [-0.75, 0.9],
  Confusion: [-0.25, 0.55], Frustration: [-0.6, 0.75], Anger: [-0.7, 0.9],
};

// Exact (case-insensitive) match only. Older free-text labels are excluded from validation.
export function labelOf(x) {
  if (!x) return null;
  const s = String(x).trim().toLowerCase();
  return Object.keys(AFFECT).find((k) => k.toLowerCase() === s) || null;
}
export const valenceOf = (x) => { const k = labelOf(x); return k ? AFFECT[k][0] : null; };
export const arousalOf = (x) => { const k = labelOf(x); return k ? AFFECT[k][1] : null; };

// SAM 1-9 sliders -> comparable scales
export const selfV = (x) => (x - 5) / 4;   // -1..1
export const selfA = (x) => (x - 1) / 8;   //  0..1