// Cross-modal analytics for NeuChromatic.
// All outputs are WELLNESS INDICATORS for self-reflection, not clinical measures.

export const FAMILIES = {
  positive: { label: "Positive", color: "#10B981", words: ["joy", "happiness", "happy", "excitement", "hope", "love", "gratitude", "contentment", "delight", "pride", "optimism", "relief", "elation"] },
  calm:     { label: "Calm", color: "#0D9488", words: ["calm", "peace", "peaceful", "serenity", "relaxed", "neutral", "stillness", "content", "tranquil"] },
  sad:      { label: "Low mood", color: "#3B82F6", words: ["sadness", "sad", "grief", "melancholy", "loneliness", "lonely", "sorrow", "longing", "despair", "hopelessness", "disappointment", "numbness"] },
  anxious:  { label: "Tension", color: "#F59E0B", words: ["anxiety", "anxious", "fear", "worry", "dread", "panic", "overwhelm", "overwhelmed", "stress", "uncertainty", "confusion", "nervous"] },
  angry:    { label: "Anger", color: "#EF4444", words: ["anger", "angry", "frustration", "frustrated", "irritation", "rage", "resentment", "annoyance"] },
};

export const ALL_EMOTION_WORDS = Object.values(FAMILIES).flatMap((f) => f.words);

export function getFamily(label) {
  if (!label) return "other";
  const l = String(label).toLowerCase().trim();
  for (const [key, fam] of Object.entries(FAMILIES)) {
    if (fam.words.includes(l)) return key;
  }
  for (const [key, fam] of Object.entries(FAMILIES)) {
    if (fam.words.some((w) => l.includes(w))) return key;
  }
  return "other";
}

export function emotionColor(label) {
  const fam = FAMILIES[getFamily(label)];
  return fam ? fam.color : "#7C3AED";
}

function valenceOf(family) {
  if (family === "positive" || family === "calm") return "pos";
  if (family === "sad" || family === "anxious" || family === "angry") return "neg";
  return "unk";
}

export function stripMarkdown(text) {
  if (!text) return "";
  return text
    .replace(/\*\*/g, "")
    .replace(/\*/g, "")
    .replace(/^#+\s*/gm, "")
    .replace(/`/g, "");
}

// The four modalities present in a session
export function getModalities(s) {
  const out = [];
  if (s?.emotion?.primaryEmotion) {
    out.push({ key: "journal", label: "Journal", emotion: s.emotion.primaryEmotion, intensity: Number(s.emotion.intensity) || null });
  }
  if (s?.imageReaction?.emotion?.primaryEmotion) {
    out.push({ key: "image", label: "Image", emotion: s.imageReaction.emotion.primaryEmotion, intensity: Number(s.imageReaction.emotion.intensity) || null });
  }
  if (s?.drawingAnalysis?.emotion) {
    out.push({ key: "drawing", label: "Drawing", emotion: s.drawingAnalysis.emotion, intensity: Number(s.drawingAnalysis.intensity) || null });
  }
  if (s?.colorFill?.analysis?.emotion) {
    out.push({ key: "color", label: "Color", emotion: s.colorFill.analysis.emotion, intensity: null });
  }
  return out;
}

function majorityFamily(mods) {
  const counts = {};
  mods.forEach((m) => {
    const f = getFamily(m.emotion);
    counts[f] = (counts[f] || 0) + 1;
  });
  const entries = Object.entries(counts).sort((a, b) => b[1] - a[1]);
  return { family: entries[0]?.[0], top: entries[0]?.[1] || 0 };
}

// 1. Cross-modal consistency
export function computeConsistency(s) {
  const mods = getModalities(s);
  if (mods.length < 2) {
    return { score: null, level: "insufficient", conflicts: [], modalities: mods };
  }
  const { top } = majorityFamily(mods);
  const score = top / mods.length;
  const val = mods.map((m) => valenceOf(getFamily(m.emotion)));

  const conflicts = [];
  for (let i = 0; i < mods.length; i++) {
    for (let j = i + 1; j < mods.length; j++) {
      if (val[i] !== "unk" && val[j] !== "unk" && val[i] !== val[j]) {
        conflicts.push(mods[i].label + " (" + mods[i].emotion + ") vs " + mods[j].label + " (" + mods[j].emotion + ")");
      }
    }
  }

  let level = "mixed";
  if (conflicts.length > 0) level = "conflicting";
  else if (score >= 0.75) level = "aligned";

  return { score, level, conflicts, modalities: mods };
}

// 2. Confidence score (coverage + agreement + text richness)
export function computeConfidence(s) {
  const mods = getModalities(s);
  const coverage = mods.length / 4;
  const cons = computeConsistency(s);
  const agreement = cons.score === null ? 0.5 : cons.score;
  const words = (s?.journalText || "").trim().split(/\s+/).filter(Boolean).length;
  const richness = Math.min(words / 50, 1);
  const pct = Math.round((0.35 * coverage + 0.4 * agreement + 0.25 * richness) * 100);
  const level = pct >= 75 ? "High" : pct >= 50 ? "Moderate" : "Low";
  return { pct, level, coverage, agreement, richness };
}

// 3. Personal baseline and deviation
export function computeBaseline(sessions) {
  const vals = (sessions || []).map((s) => Number(s.emotion?.intensity)).filter((n) => !isNaN(n) && n > 0);
  if (vals.length < 4) return { ready: false, needed: 4 - vals.length };

  const latest = vals[vals.length - 1];
  const window = vals.slice(0, -1).slice(-7);
  const mean = window.reduce((a, b) => a + b, 0) / window.length;
  const variance = window.reduce((a, b) => a + (b - mean) ** 2, 0) / window.length;
  const sd = Math.sqrt(variance);
  const z = sd > 0 ? (latest - mean) / sd : latest - mean;
  const flag = z >= 1 ? "above" : z <= -1 ? "below" : "typical";

  const kw = {};
  sessions.forEach((s) => (s.emotion?.keywords || []).forEach((k) => {
    const key = String(k).toLowerCase();
    kw[key] = (kw[key] || 0) + 1;
  }));
  const themes = Object.entries(kw).filter(([, c]) => c > 1).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([k]) => k);

  return { ready: true, latest, mean, sd, z, flag, themes };
}

// 4. Per-user modality reliability weights
export function computeReliability(allSessions) {
  const sessions = (allSessions || []).filter((s) => !isMicro(s));
  const total = sessions.length;
  const keys = ["journal", "image", "drawing", "color"];
  const labels = { journal: "Journal", image: "Image", drawing: "Drawing", color: "Color" };
  const stats = {};
  keys.forEach((k) => (stats[k] = { present: 0, agree: 0, comparable: 0 }));

  (sessions || []).forEach((s) => {
    const mods = getModalities(s);
    const maj = mods.length >= 2 ? majorityFamily(mods).family : null;
    mods.forEach((m) => {
      stats[m.key].present += 1;
      if (maj) {
        stats[m.key].comparable += 1;
        if (getFamily(m.emotion) === maj) stats[m.key].agree += 1;
      }
    });
  });

  const rows = keys.map((k) => {
    const completion = total ? stats[k].present / total : 0;
    const alignment = stats[k].comparable ? stats[k].agree / stats[k].comparable : 0.5;
    return { key: k, label: labels[k], completion, alignment, raw: 0.5 * completion + 0.5 * alignment };
  });
  const sum = rows.reduce((a, r) => a + r.raw, 0) || 1;
  return rows.map((r) => ({ ...r, weight: r.raw / sum }));
}

// Compact text summary fed to the report prompt (keeps tokens low)
export function summarizeForReport(sessions) {
  const cons = (sessions || []).map(computeConsistency).filter((c) => c.score !== null);
  const avgCons = cons.length ? cons.reduce((a, c) => a + c.score, 0) / cons.length : null;
  const conflictSessions = cons.filter((c) => c.level === "conflicting").length;
  const base = computeBaseline(sessions || []);
  const rel = computeReliability(sessions || []);
  const lines = [];
  lines.push("Average cross-modal consistency: " + (avgCons === null ? "n/a" : Math.round(avgCons * 100) + "%"));
  lines.push("Sessions with cross-modal conflict: " + conflictSessions + " of " + cons.length);
  if (base.ready) {
    lines.push("Latest intensity " + base.latest + " vs personal baseline " + base.mean.toFixed(1) + " (" + base.flag + " typical range)");
    if (base.themes.length) lines.push("Recurring themes: " + base.themes.join(", "));
  }
  lines.push("Modality reliability weights: " + rel.map((r) => r.label + " " + Math.round(r.weight * 100) + "%").join(", "));
  return lines.join("\n");
}

// Research export
export function exportCSV(sessions) {
  const q = (v) => '"' + String(v ?? "").replace(/"/g, '""') + '"';
  const header = ["entry", "date", "entry_type", "input_method", "prompt_style", "prompt_assigned", "journal_emotion", "journal_secondary", "journal_intensity", "evidence_claimed", "evidence_verified", "annotator_model", "user_feedback", "user_label", "image_expected", "image_emotion", "image_agreement", "drawing_emotion", "drawing_intensity", "color_emotion", "modalities_present", "consistency", "consistency_level", "confidence_pct"];
  const rows = (sessions || []).map((s, i) => {
    const c = computeConsistency(s);
    const conf = computeConfidence(s);
    const e = s.emotion || {};
    return [
      i + 1, s.date || "", isMicro(s) ? "checkin" : "session", e.inputMethod || "", e.promptStyle || "", e.promptAssigned || "",
      e.primaryEmotion || "", e.secondaryEmotion || "", e.intensity || "", e.evidenceClaimed ?? "", e.evidenceVerified ?? "",
      e.annotatorModel || "", e.userFeedback || "", e.userLabel || "",
      s.imageReaction?.expectedEmotion || "", s.imageReaction?.emotion?.primaryEmotion || "", s.imageReaction?.agreement || "",
      s.drawingAnalysis?.emotion || "", s.drawingAnalysis?.intensity || "", s.colorFill?.analysis?.emotion || "",
      c.modalities.length, c.score === null ? "" : c.score.toFixed(2), c.level, conf.pct,
    ].map(q).join(",");
  });
  return [header.join(","), ...rows].join("\n");
}
export function isMicro(s) {
  return s?.emotion?.checkinType === "micro";
}