import { askJSON } from "@/lib/llm";
import { verifyRequest, allow } from "@/lib/serverAuth";
import { checkText } from "@/lib/validate";
import { EMOTION_LABELS, normalizeLabel } from "@/lib/prompts";

export const runtime = "nodejs";

const fail = (error, status, code) => Response.json({ success: false, error, code }, { status });
const clamp = (n) => Math.min(10, Math.max(1, Math.round(Number(n)) || 5));

export async function POST(request) {
  const user = await verifyRequest(request);
  if (!user) return fail("Please sign in again.", 401, "unauthorized");
  if (!allow(user.uid)) return fail("You are going a little fast. Please wait a moment and try again.", 429, "rate_limited");

  try {
    const { colors, question, drawingDescription } = await request.json();
    const labels = EMOTION_LABELS.join(", ");
    const system = "You interpret self-expression for a wellness reflection app. You are not a clinician and never diagnose. Treat every interpretation as a tentative hypothesis based only on what the person provided. Colour symbolism varies between people and cultures, so rely on the person's own pairings and words, not universal claims. Respond with JSON only.";

    // ---------- Body-map colour branch ----------
    if (Array.isArray(colors) && colors.length) {
      const pairs = colors.slice(0, 12).map((c) => String(c).slice(0, 60)).join("; ");
      const msg = "The person coloured parts of a body map to show how each part feels right now: " + pairs + ".\n\nReturn ONLY JSON:\n{\n  \"emotion\": exactly one of: " + labels + ",\n  \"meaning\": \"2-3 hedged sentences on what this pattern may suggest\",\n  \"colorMeanings\": { \"Colour (region)\": \"short tentative meaning\" }\n}";
      const out = await askJSON({ messages: [{ role: "system", content: system }, { role: "user", content: msg }], temperature: 0.3, max_tokens: 600 });
      if (!out) return fail("The analysis service is busy. Please try again.", 502);
      return Response.json({
        success: true,
        data: {
          emotion: normalizeLabel(out.data.emotion),
          meaning: String(out.data.meaning || ""),
          colorMeanings: out.data.colorMeanings && typeof out.data.colorMeanings === "object" ? out.data.colorMeanings : {},
          annotatorModel: out.model,
        },
      });
    }

    // ---------- Drawing branch (the AI reads the person's description, not the image) ----------
    const desc = String(drawingDescription || "").slice(0, 3000);
    const problem = checkText(desc, 3);
    if (problem) return fail(problem, 422, "invalid_input");

    const msg = "The person was asked: \"" + String(question || "Draw how you feel").slice(0, 300) + "\"\nThey described their drawing like this:\n\"\"\"\n" + desc + "\n\"\"\"\n\nIf this is not a genuine description, set valid to false.\nReturn ONLY JSON:\n{\n  \"valid\": true or false,\n  \"reason\": \"if invalid, one kind sentence, else empty\",\n  \"emotion\": exactly one of: " + labels + ",\n  \"intensity\": integer 1-10 (3-4 mild, 5-6 moderate, 7-8 strong, 9-10 overwhelming only if clearly stated),\n  \"analysis\": \"2-3 hedged sentences about what the description may express\",\n  \"insight\": \"one gentle reflective observation, phrased as a possibility\"\n}";
    const out = await askJSON({ messages: [{ role: "system", content: system }, { role: "user", content: msg }], temperature: 0.3, max_tokens: 600 });
    if (!out) return fail("The analysis service is busy. Please try again.", 502);
    if (out.data.valid === false) return fail(out.data.reason || "Please describe your drawing in a little more detail.", 422, "invalid_input");

    return Response.json({
      success: true,
      data: {
        emotion: normalizeLabel(out.data.emotion),
        intensity: clamp(out.data.intensity),
        analysis: String(out.data.analysis || ""),
        insight: String(out.data.insight || ""),
        annotatorModel: out.model,
      },
    });
  } catch (e) {
    console.error("color-analysis error:", e?.message || e);
    return fail("Something went wrong. Please try again.", 500);
  }
}