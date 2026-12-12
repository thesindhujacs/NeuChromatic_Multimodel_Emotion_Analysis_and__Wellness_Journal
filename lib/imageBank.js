// Curated affective image stimuli bank.
// Each image is tagged with a ground-truth emotion category and
// Valence-Arousal coordinates based on Russell's (1980) Circumplex
// Model of Affect, used here as the basis for an emotion-detection
// validation experiment (detected emotion vs. expected emotion).

export const IMAGE_BANK = [
  // JOY (high valence, moderate arousal)
  { id: "j1", url: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=800", title: "Golden light", tags: "warm, hopeful, radiant", category: "Joy", valence: 0.8, arousal: 0.5 },
  { id: "j2", url: "https://images.unsplash.com/photo-1490750967868-88df5691cc37?w=800", title: "Spring blooming", tags: "growth, renewal, vibrant", category: "Joy", valence: 0.7, arousal: 0.4 },
  { id: "j3", url: "https://images.unsplash.com/photo-1495567720989-cebdbdd97913?w=800", title: "Cascading waterfall", tags: "awe, freedom, energy", category: "Joy", valence: 0.6, arousal: 0.7 },

  // SADNESS (negative valence, low arousal)
  { id: "s1", url: "https://images.unsplash.com/photo-1516912481808-3406841bd33c?w=800", title: "Winter silence", tags: "cold, lonely, still", category: "Sadness", valence: -0.6, arousal: 0.2 },
  { id: "s2", url: "https://images.unsplash.com/photo-1518895949257-7621c3c786d7?w=800", title: "Forest fog", tags: "muted, isolated, heavy", category: "Sadness", valence: -0.5, arousal: 0.25 },
  { id: "s3", url: "https://images.unsplash.com/photo-1419242902214-272b3f66ee7a?w=800", title: "Starry night", tags: "vast, melancholic, quiet", category: "Sadness", valence: -0.3, arousal: 0.2 },

  // FEAR / ANXIETY (negative valence, high arousal)
  { id: "f1", url: "https://images.unsplash.com/photo-1518020382113-a7e8fc38eac9?w=800", title: "Alone in the storm", tags: "dark, threatening, solitary", category: "Fear", valence: -0.7, arousal: 0.8 },
  { id: "f2", url: "https://images.unsplash.com/photo-1500534314209-a25ddb2bd429?w=800", title: "Ocean waves", tags: "overwhelming, powerful, uncontrollable", category: "Fear", valence: -0.4, arousal: 0.85 },
  { id: "f3", url: "https://images.unsplash.com/photo-1511497584788-876760111969?w=800", title: "Deep forest", tags: "mysterious, disorienting, unknown", category: "Fear", valence: -0.5, arousal: 0.6 },

  // ANGER / TENSION (negative valence, high arousal, distinct from fear)
  { id: "a1", url: "https://images.unsplash.com/photo-1518837695005-2083093ee35b?w=800", title: "Red sunset", tags: "intense, fiery, charged", category: "Anger", valence: -0.2, arousal: 0.75 },
  { id: "a2", url: "https://images.unsplash.com/photo-1505142468610-359e7d316be0?w=800", title: "Lightning strike", tags: "explosive, sudden, forceful", category: "Anger", valence: -0.5, arousal: 0.9 },

  // CALM / NEUTRAL (near-zero valence, low arousal)
  { id: "c1", url: "https://images.unsplash.com/photo-1428908728789-d2de25dbd4e2?w=800", title: "Mountain landscape", tags: "stable, grounded, peaceful", category: "Calm", valence: 0.3, arousal: 0.15 },
  { id: "c2", url: "https://images.unsplash.com/photo-1474540412665-1cdae210ae6b?w=800", title: "Empty road ahead", tags: "open, uncertain, contemplative", category: "Calm", valence: 0.0, arousal: 0.3 },
  { id: "c3", url: "https://images.unsplash.com/photo-1500964757637-c85e8a162699?w=800", title: "Misty mountains", tags: "tranquil, soft, reflective", category: "Calm", valence: 0.2, arousal: 0.2 },
];

// Synonym mapping — LLMs often return finer-grained labels than our
// 5 ground-truth categories (e.g. "Anxiety" instead of "Fear").
export const EMOTION_SYNONYMS = {
  Joy: ["joy", "happiness", "happy", "excitement", "delight", "elation", "hope", "contentment"],
  Sadness: ["sadness", "sad", "grief", "melancholy", "loneliness", "sorrow", "longing", "despair"],
  Fear: ["fear", "anxiety", "anxious", "afraid", "worry", "dread", "panic", "overwhelm", "overwhelmed"],
  Anger: ["anger", "angry", "frustration", "frustrated", "irritation", "rage", "resentment"],
  Calm: ["calm", "peace", "peaceful", "neutral", "relaxed", "serenity", "stillness", "confusion", "uncertainty"]
};

export function getRandomImage() {
  return IMAGE_BANK[Math.floor(Math.random() * IMAGE_BANK.length)];
}

// Returns "full" | "partial" | "none" — the core metric for your
// validation experiment (detected emotion vs ground truth category).
export function computeAgreement(expectedCategory, detectedEmotion) {
  if (!detectedEmotion) return "none";
  const detected = detectedEmotion.toLowerCase().trim();
  const synonyms = EMOTION_SYNONYMS[expectedCategory] || [];

  if (detected === expectedCategory.toLowerCase()) return "full";
  if (synonyms.includes(detected)) return "full";

  const negativeHighArousal = ["Fear", "Anger"];
  const negativeLowArousal = ["Sadness", "Calm"];

  if (negativeHighArousal.includes(expectedCategory)) {
    for (const cat of negativeHighArousal) {
      if ((EMOTION_SYNONYMS[cat] || []).includes(detected)) return "partial";
    }
  }
  if (negativeLowArousal.includes(expectedCategory)) {
    for (const cat of negativeLowArousal) {
      if ((EMOTION_SYNONYMS[cat] || []).includes(detected)) return "partial";
    }
  }

  return "none";
}