const KEYBOARD = ["asdf", "sdfg", "dfgh", "fghj", "ghjk", "hjkl", "qwer", "zxcv", "xcvb", "cvbn", "vbnm", "uiop"];
const ALLOWED = new Set(["hmm", "hmmm", "shhh", "grrr", "pfft", "psst", "brrr"]);

// Conservative keyword screen. It triggers support resources, not alarm.
export const RISK_PATTERN = /\b(suicid\w*|kill myself|killing myself|end my life|ending my life|want to die|wanna die|don'?t want to (?:live|be here|exist|wake up)|self[- ]?harm\w*|hurt myself|harm myself|cut myself|no reason to live|better off dead)\b/i;

// The image page wraps the person's words in a sentence; judge only their words.
export function extractPersonText(text) {
  const m = String(text || "").match(/the person said: "([\s\S]*)"\.\s*Analyze/i);
  return m ? m[1] : String(text || "");
}

function plausible(word) {
  const w = word.toLowerCase();
  if (!/^[a-z']+$/.test(w)) return true; // other scripts: don't judge
  if (ALLOWED.has(w)) return true;
  if (w.length > 18) return false;
  if (w.length >= 4 && !/[aeiouy]/.test(w)) return false;
  if (/(.)\1{3,}/.test(w)) return false;
  if (/[^aeiouy']{6,}/.test(w)) return false;
  if (w.length >= 4 && KEYBOARD.some((k) => w.includes(k))) return false;
  return true;
}

// Returns null if the text looks genuine, otherwise a friendly message.
export function checkText(raw, minWords = 3) {
  const text = String(raw || "").trim();
  const words = text.split(/\s+/).filter(Boolean);
  if (words.length < minWords) {
    return "Please write a little more (at least " + minWords + " words) so the analysis has something real to work with.";
  }
  const letters = (text.match(/[\p{L}\p{M}]/gu) || []).length;
  const visible = text.replace(/\s/g, "").length;
  if (!visible || letters / visible < 0.6) {
    return "That looks mostly like numbers or symbols. Try describing what you feel in your own words.";
  }
  const cleaned = words.map((w) => w.replace(/[^\p{L}']/gu, "")).filter(Boolean);
  const bad = cleaned.filter((w) => !plausible(w)).length;
  if (cleaned.length && (bad / cleaned.length > 0.4 || (cleaned.length <= 3 && bad > 0))) {
    return "That doesn't look like a real sentence. Try describing what you feel in your own words, even if it comes out messy.";
  }
  if (cleaned.length >= 6 && new Set(cleaned.map((w) => w.toLowerCase())).size / cleaned.length < 0.3) {
    return "That looks very repetitive. Try putting it a different way.";
  }
  return null;
}