import { getFamily, computeConsistency, isMicro } from "@/lib/analytics";

const avg = (arr) => (arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : null);
const hasDrawing = (s) => s.drawing && s.drawing.length > 100;

function windowStats(list) {
  const intensities = list.map((s) => Number(s.emotion?.intensity)).filter((n) => !isNaN(n) && n > 0);

  const fam = {};
  list.forEach((s) => { const f = getFamily(s.emotion?.primaryEmotion); fam[f] = (fam[f] || 0) + 1; });
  const domFam = Object.entries(fam).sort((a, b) => b[1] - a[1])[0]?.[0] || null;

  const kw = {};
  list.forEach((s) =>
    new Set((s.emotion?.keywords || []).map((k) => String(k).toLowerCase())).forEach((k) => { kw[k] = (kw[k] || 0) + 1; })
  );
  const keywords = Object.entries(kw).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([k]) => k);

  const cons = list.filter((s) => !isMicro(s)).map(computeConsistency).filter((c) => c.score !== null);

  const regionCounts = {};
  list.forEach((s) =>
    Object.entries(s.colorFill?.regions || {}).forEach(([r, c]) => {
      if (!c?.name) return;
      regionCounts[r] = regionCounts[r] || {};
      regionCounts[r][c.name] = (regionCounts[r][c.name] || 0) + 1;
    })
  );
  const regions = {};
  Object.entries(regionCounts).forEach(([r, counts]) => {
    regions[r] = Object.entries(counts).sort((a, b) => b[1] - a[1])[0][0];
  });

  return { count: list.length, avgIntensity: avg(intensities), domFam, keywords, avgConsistency: avg(cons.map((c) => c.score)), regions };
}

export function computeTrajectory(sessions) {
  const list = (sessions || []).filter((s) => s.emotion?.primaryEmotion);
  const n = list.length;
  if (n < 4) return { ready: false, needed: 4 - n };

  const size = n >= 6 ? 3 : 2;
  const earlier = list.slice(0, size);
  const recent = list.slice(-size);

  return {
    ready: true,
    size,
    earlier: { ...windowStats(earlier), drawing: earlier.find(hasDrawing) || null, from: earlier[0].date, to: earlier[earlier.length - 1].date },
    recent: { ...windowStats(recent), drawing: [...recent].reverse().find(hasDrawing) || null, from: recent[0].date, to: recent[recent.length - 1].date },
  };
}