import { mean, sd, median, pearson, spearman, clusterBootstrap } from "@/lib/stats";
import { valenceOf, arousalOf, selfV, selfA } from "@/lib/affect";
import { computeConsistency, computeConfidence } from "@/lib/analytics";

const has = (x) => x !== null && x !== undefined && !Number.isNaN(x);
const MODS = ["jV", "iV", "dV", "cV"];
const people = (items) => new Set(items.map((i) => i.pid)).size;
const band = (v) => (v < -0.15 ? -1 : v > 0.15 ? 1 : 0);
const fuse = (keys) => (i) => { const v = keys.map((k) => i[k]).filter(has); return v.length ? mean(v) : null; };

// The export has no journal text, so rebuild a minimal session for the existing analytics.
function pseudo(r) {
  return {
    journalText: r.wordCount ? Array(r.wordCount).fill("w").join(" ") : "",
    emotion: r.jEmotion ? { primaryEmotion: r.jEmotion, intensity: r.jIntensity } : null,
    imageReaction: r.iEmotion ? { emotion: { primaryEmotion: r.iEmotion, intensity: r.iIntensity } } : null,
    drawingAnalysis: r.dEmotion ? { emotion: r.dEmotion, intensity: r.dIntensity } : null,
    colorFill: r.cEmotion ? { analysis: { emotion: r.cEmotion } } : null,
  };
}

export function buildItems(rows) {
  return rows.filter((r) => r.type === "session").map((r) => {
    const ps = pseudo(r);
    const c = computeConsistency(ps);
    const conf = computeConfidence(ps);
    const rated = has(r.preV) && has(r.preA) && !r.preSkipped;
    const p = r.proc ? { ...r.proc, avgSpeed: r.proc.activeSec > 0 ? r.proc.pathLen / r.proc.activeSec : null } : null;
    return {
      pid: r.pid, r,
      jV: valenceOf(r.jEmotion), iV: valenceOf(r.iEmotion), dV: valenceOf(r.dEmotion), cV: valenceOf(r.cEmotion),
      jA: arousalOf(r.jEmotion), iA: arousalOf(r.iEmotion), dA: arousalOf(r.dEmotion), cA: arousalOf(r.cEmotion),
      jInt: has(r.jIntensity) ? r.jIntensity : null,
      sV: rated ? selfV(r.preV) : null, sA: rated ? selfA(r.preA) : null,
      pv: rated ? r.preV : null, pa: rated ? r.preA : null,
      qv: has(r.postV) ? r.postV : null, qa: has(r.postA) ? r.postA : null,
      cons: c.score, level: c.level, nMod: c.modalities.length, conf: conf.pct,
      proc: p,
    };
  });
}

export function agreement(items, ai, self, useBand = true) {
  const xs = items.filter((i) => has(ai(i)) && has(self(i)));
  const base = { n: xs.length, people: people(xs), r: null, ci: null, rho: null, mae: null, acc: null };
  if (xs.length < 3) return base;
  const stat = (arr) => pearson(arr.map(ai), arr.map(self));
  return {
    ...base,
    r: stat(xs),
    ci: xs.length >= 8 ? clusterBootstrap(xs, stat) : null,
    rho: spearman(xs.map(ai), xs.map(self)),
    mae: mean(xs.map((i) => Math.abs(ai(i) - self(i)))),
    acc: useBand ? xs.filter((i) => band(ai(i)) === band(self(i))).length / xs.length : null,
  };
}

function corr(items, fx, fy, rank = false) {
  const xs = items.filter((i) => has(fx(i)) && has(fy(i)));
  const f = rank ? spearman : pearson;
  const stat = (arr) => f(arr.map(fx), arr.map(fy));
  return { n: xs.length, people: people(xs), r: xs.length >= 3 ? stat(xs) : null, ci: xs.length >= 8 ? clusterBootstrap(xs, stat) : null };
}

function pairCorr(list, a, b) {
  const xs = list.filter((x) => has(x[a]) && has(x[b]));
  return { n: xs.length, r: xs.length >= 5 ? pearson(xs.map((x) => x[a]), xs.map((x) => x[b])) : null };
}

export function analyze(rows, who5 = []) {
  const items = buildItems(rows);
  const checkins = rows.filter((r) => r.type === "checkin");
  const rated = items.filter((i) => has(i.sV));
  const complete = rated.filter((i) => MODS.every((k) => has(i[k])));

  const sample = {
    participants: new Set(rows.map((r) => r.pid)).size,
    sessions: items.length, checkins: checkins.length,
    rated: rated.length, ratedPeople: people(rated),
    complete: complete.length, completePeople: people(complete),
  };

  // 1. Valence agreement per modality (AI label vs the person's own rating)
  const valence = [["Journal", "jV"], ["Image", "iV"], ["Drawing", "dV"], ["Colour", "cV"]]
    .map(([label, k]) => ({ label, ...agreement(rated, (i) => i[k], (i) => i.sV) }));
  valence.push({ label: "Journal (intensity-scaled)", ...agreement(rated, (i) => (has(i.jV) && has(i.jInt) ? i.jV * (i.jInt / 10) : null), (i) => i.sV) });

  // 2. Ablation on complete-case sessions (same sessions for every row, so rows are comparable)
  const conds = [
    ["Journal only", ["jV"]], ["Image only", ["iV"]], ["Drawing only", ["dV"]], ["Colour only", ["cV"]],
    ["Journal + Image", ["jV", "iV"]], ["Journal + Drawing", ["jV", "dV"]], ["Journal + Colour", ["jV", "cV"]],
    ["All four", MODS],
  ];
  const ablation = conds.map(([label, keys]) => ({ label, ...agreement(complete, fuse(keys), (i) => i.sV) }));

  // 3. Arousal
  const arousal = [["Journal", "jA"], ["Image", "iA"], ["Drawing", "dA"], ["Colour", "cA"]]
    .map(([label, k]) => ({ label, ...agreement(rated, (i) => i[k], (i) => i.sA, false) }));
  const intensityArousal = corr(rated, (i) => i.jInt, (i) => i.sA);

  // 4. Does the consistency score predict where the AI is wrong?
  const withErr = rated.filter((i) => i.nMod >= 2)
    .map((i) => ({ ...i, err: Math.abs(fuse(MODS)(i) - i.sV) })).filter((i) => has(i.err));
  const calibration = {
    byLevel: ["aligned", "mixed", "conflicting"].map((level) => {
      const g = withErr.filter((i) => i.level === level);
      return { level, n: g.length, mae: mean(g.map((i) => i.err)), selfV: mean(g.map((i) => i.sV)), selfA: mean(g.map((i) => i.sA)) };
    }),
    consVsErr: corr(withErr, (i) => i.cons, (i) => i.err, true),
    confVsErr: corr(withErr, (i) => i.conf, (i) => i.err, true),
  };

  // 5. Pre / post change within a session
  const pp = items.filter((i) => has(i.pv) && has(i.qv) && has(i.qa)).map((i) => ({ pid: i.pid, dv: i.qv - i.pv, da: i.qa - i.pa }));
  const mk = (key) => {
    const v = pp.map((x) => x[key]); const m = mean(v); const s = sd(v);
    return { mean: m, sd: s, dz: m !== null && s ? m / s : null, ci: pp.length >= 8 ? clusterBootstrap(pp, (arr) => mean(arr.map((x) => x[key]))) : null };
  };
  const prepost = { n: pp.length, people: people(pp), valence: mk("dv"), arousal: mk("da") };

  // 6. Prompt style, user feedback, evidence verification
  const styles = [...new Set(items.map((i) => i.r.promptStyle || "unknown"))];
  const byStyle = styles.map((style) => {
    const g = items.filter((i) => (i.r.promptStyle || "unknown") === style);
    const fb = g.filter((i) => i.r.feedback);
    const claimed = g.reduce((a, i) => a + (i.r.evClaimed || 0), 0);
    const verified = g.reduce((a, i) => a + (i.r.evVerified || 0), 0);
    return {
      style, n: g.length, fbN: fb.length,
      fit: fb.length ? fb.filter((i) => i.r.feedback === "fit").length / fb.length : null,
      fitPartly: fb.length ? fb.filter((i) => i.r.feedback !== "no").length / fb.length : null,
      evRate: claimed ? verified / claimed : null,
      cons: mean(g.map((i) => i.cons).filter(has)),
    };
  });
  const allFb = items.filter((i) => i.r.feedback);
  const claimedAll = items.reduce((a, i) => a + (i.r.evClaimed || 0), 0);
  const verifiedAll = items.reduce((a, i) => a + (i.r.evVerified || 0), 0);
  const feedback = {
    n: allFb.length,
    fit: allFb.length ? allFb.filter((i) => i.r.feedback === "fit").length / allFb.length : null,
    partly: allFb.length ? allFb.filter((i) => i.r.feedback === "partly").length / allFb.length : null,
    no: allFb.length ? allFb.filter((i) => i.r.feedback === "no").length / allFb.length : null,
    evClaimed: claimedAll, evVerified: verifiedAll, evRate: claimedAll ? verifiedAll / claimedAll : null,
    models: [...new Set(items.map((i) => i.r.annotator).filter(Boolean))],
  };

  // 7. Image stimulus agreement (AI label vs the stimulus's documented category)
  const imgRows = items.filter((i) => i.r.iAgreement);
  const image = { n: imgRows.length };
  ["full", "partial", "none"].forEach((k) => { image[k] = imgRows.length ? imgRows.filter((i) => i.r.iAgreement === k).length / imgRows.length : null; });

  // 8. Drawing process features vs self-rating (model-free signal)
  const withProc = rated.filter((i) => i.proc);
  const features = [["strokes", "Stroke count"], ["activeSec", "Drawing time (s)"], ["pathLen", "Path length (px)"], ["avgSpeed", "Mean pen speed (px/s)"], ["coverage", "Ink coverage"], ["colors", "Colours used"]];
  const process = features.map(([k, label]) => ({
    label,
    arousal: corr(withProc, (i) => i.proc[k], (i) => i.sA, true),
    valence: corr(withProc, (i) => i.proc[k], (i) => i.sV, true),
  }));
  const touchShare = withProc.length ? withProc.filter((i) => i.proc.touchUsed).length / withProc.length : null;

  // 9. WHO-5
  const byP = {};
  who5.forEach((w) => { (byP[w.pid] = byP[w.pid] || []).push(w); });
  const p5 = Object.entries(byP).map(([pid, list]) => {
    list.sort((a, b) => a.order - b.order);
    return { pid, n: list.length, first: list[0].score, last: list[list.length - 1].score, who: mean(list.map((x) => x.score)) };
  });
  const repeat = p5.filter((p) => p.n >= 2);
  const pm = (pid, key) => { const v = items.filter((i) => i.pid === pid).map((i) => i[key]).filter(has); return v.length ? mean(v) : null; };
  const bp = p5.map((p) => ({ who: p.who, self: pm(p.pid, "sV"), ai: pm(p.pid, "jV") }));
  const changes = repeat.map((p) => p.last - p.first);
  const who = {
    people: p5.length, repeat: repeat.length,
    meanFirst: mean(repeat.map((p) => p.first)), meanLast: mean(repeat.map((p) => p.last)),
    meanChange: mean(changes), sdChange: sd(changes),
    selfVsWho: pairCorr(bp, "self", "who"), aiVsWho: pairCorr(bp, "ai", "who"),
  };

  // 10. Compliance
  const per = {};
  items.forEach((i) => { per[i.pid] = (per[i.pid] || 0) + 1; });
  const counts = Object.values(per);
  const total = items.length || 1;
  const compliance = {
    perPersonMean: mean(counts), perPersonMedian: median(counts),
    allFourShare: items.filter((i) => i.nMod === 4).length / total,
    preShare: rated.length / total,
    postShare: items.filter((i) => has(i.qv)).length / total,
  };

  return { sample, valence, ablation, arousal, intensityArousal, calibration, prepost, byStyle, feedback, image, process, touchShare, who, compliance };
}

export function rowsToCSV(rows) {
  if (!rows.length) return "";
  const keys = Object.keys(rows[0]);
  const q = (v) => '"' + String(v && typeof v === "object" ? JSON.stringify(v) : v ?? "").replace(/"/g, '""') + '"';
  return [keys.join(","), ...rows.map((r) => keys.map((k) => q(r[k])).join(","))].join("\n");
}