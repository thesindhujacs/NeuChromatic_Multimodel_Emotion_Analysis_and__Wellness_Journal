// Controlled vocabulary: every analysis must pick from this list so that
// cross-modal comparison is not polluted by free-text labels.
export const EMOTION_LABELS = [
  "Joy", "Excitement", "Hope", "Gratitude", "Love", "Pride", "Contentment", "Calm", "Neutral",
  "Sadness", "Loneliness", "Grief", "Longing", "Disappointment", "Numbness",
  "Anxiety", "Stress", "Overwhelm", "Fear", "Confusion", "Frustration", "Anger",
];

const ALIASES = {
  anxious: "Anxiety", worried: "Anxiety", nervous: "Anxiety", worry: "Anxiety", happy: "Joy", happiness: "Joy",
  sad: "Sadness", depressed: "Sadness", melancholy: "Sadness", angry: "Anger", irritated: "Frustration",
  frustrated: "Frustration", afraid: "Fear", scared: "Fear", lonely: "Loneliness", stressed: "Stress",
  overwhelmed: "Overwhelm", hopeful: "Hope", optimistic: "Hope", grateful: "Gratitude", excited: "Excitement",
  confused: "Confusion", uncertainty: "Confusion", uncertain: "Confusion", content: "Contentment",
  peaceful: "Calm", relaxed: "Calm", numb: "Numbness", disappointed: "Disappointment", proud: "Pride",
  loving: "Love", passion: "Excitement", elation: "Joy", despair: "Sadness", sorrow: "Sadness",
};

export function normalizeLabel(x) {
  if (!x) return "Neutral";
  const s = String(x).toLowerCase().trim();
  const exact = EMOTION_LABELS.find((l) => l.toLowerCase() === s);
  if (exact) return exact;
  for (const token of s.split(/[^a-z]+/)) {
    if (ALIASES[token]) return ALIASES[token];
    const hit = EMOTION_LABELS.find((l) => l.toLowerCase() === token);
    if (hit) return hit;
  }
  const partial = EMOTION_LABELS.find((l) => s.includes(l.toLowerCase()));
  return partial || "Neutral";
}

// Journal prompt styles. The style used is logged, so "does prompt design change
// detection quality?" becomes a measurable research question.
export const JOURNAL_PROMPTS = [
  { id: "open", style: "Open", hint: "Write whatever comes", questions: ["How are you feeling right now, and what is behind it?"] },
  { id: "guided", style: "Guided", hint: "Three short questions", questions: ["What happened today that stayed with you?", "What did you feel, and where did you notice it in your body?", "What do you need most right now?"] },
  { id: "thought", style: "Thought check", hint: "Notice your thinking", questions: ["What situation is on your mind?", "What thoughts went through your head?", "What would you say to a friend who felt this way?"] },
  { id: "body", style: "Body check", hint: "Start from sensations", questions: ["What do you notice in your body right now (chest, stomach, shoulders, breath)?", "If that sensation had a feeling attached, what would it be?", "What might it be asking for?"] },
  { id: "bright", style: "Strengths", hint: "Notice what helped", questions: ["What was one moment today that felt even slightly okay?", "What did you do, or who was there, that helped?", "What would you like more of tomorrow?"] },
];

export const randomPromptId = () => JOURNAL_PROMPTS[Math.floor(Math.random() * JOURNAL_PROMPTS.length)].id;