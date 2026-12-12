import Groq from "groq-sdk";

const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });

// First model is preferred. If Groq retires it, the next one is tried automatically.
// To change models without editing code, set GROQ_MODELS in .env.local and Vercel.
const MODELS = (process.env.GROQ_MODELS || "openai/gpt-oss-120b,openai/gpt-oss-20b")
  .split(",").map((s) => s.trim()).filter(Boolean);

function retired(e) {
  const code = e?.error?.error?.code || e?.error?.code;
  return e?.status === 404 || code === "model_not_found" || code === "model_decommissioned";
}

export async function chat({ messages, temperature = 0.6, max_tokens = 600 }) {
  let last;
  for (const model of MODELS) {
    try {
      const params = { model, messages, temperature, max_tokens };
      if (model.includes("gpt-oss")) {
        params.reasoning_effort = "low";
        params.max_tokens = max_tokens + 500; // reasoning tokens share the budget
      }
      const res = await groq.chat.completions.create(params);
      return { text: res.choices?.[0]?.message?.content || "", model };
    } catch (e) {
      last = e;
      if (!retired(e)) throw e;
    }
  }
  throw last;
}

export function parseJSON(text) {
  if (!text) return null;
  const m = String(text).replace(/```json|```/g, "").match(/\{[\s\S]*\}/);
  if (!m) return null;
  const cleaned = m[0].replace(/[\u0000-\u001F]+/g, " ").replace(/,\s*([}\]])/g, "$1");
  try { return JSON.parse(cleaned); } catch { return null; }
}

export async function askJSON(opts) {
  const { text, model } = await chat(opts);
  const data = parseJSON(text);
  return data ? { data, model } : null;
}