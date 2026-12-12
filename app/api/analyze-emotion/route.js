import { askJSON } from "@/lib/llm";
import { verifyRequest, allow } from "@/lib/serverAuth";
import { checkText, extractPersonText, RISK_PATTERN } from "@/lib/validate";
import { EMOTION_LABELS, normalizeLabel } from "@/lib/prompts";
import { emotionColor } from "@/lib/analytics";

export const runtime = "nodejs";

const fail = (error, status, code) => Response.json({ success: false, error, code }, { status });

export async function POST(request) {
  const user = await verifyRequest(request);
  if (!user) return fail("Please sign in again.", 401, "unauthorized");
  if (!allow(user.uid)) return fail("You are going a little fast. Please wait a moment and try again.", 429, "rate_limited");

  try {
    const { text, prompt } = await request.json();
    const raw = String(text || "").slice(0, 4000);
    const person = extractPersonText(raw);

    // Layer 2: fast heuristic gate (no AI cost)
    const problem = checkText(person, person === raw ? 4 : 3);
    if (problem) return fail(problem, 422, "invalid_input");

    const system = "You annotate emotions in short self-reflection texts for a wellness app. You are not a clinician and never diagnose. Judge ONLY what the person actually wrote. Be calibrated and tentative: the emotion is your best reading, not a fact. Respond with JSON only.";

    const userMsg = [
      prompt ? "The person was asked: " + String(prompt).slice(0, 500) : "",
      "Text (it may include a short description of an image they were shown; read emotion from the person's own words):",
      '"""', raw, '"""',
      "",
      "Return ONLY this JSON object:",
      "{",
      '  "valid": true or false. false if the person\'s own words are random characters, spam, a test string, or not a genuine attempt to express thoughts or feelings,',
      '  "reason": "if valid is false, one kind sentence asking for a genuine entry, else empty",',
      '  "primaryEmotion": exactly one of: ' + EMOTION_LABELS.join(", ") + ",",
      '  "secondaryEmotion": one label from the same list, or null,',
      '  "intensity": integer 1-10 (1-2 barely noticeable, 3-4 mild, 5-6 moderate, 7-8 strong and affecting the day, 9-10 overwhelming and only if the text clearly says they cannot cope; do not default to 7),',
      '  "emotionColor": "#hex that suits the emotion",',
      '  "keywords": 3-5 lowercase words taken from the text,',
      '  "evidence": 1-3 SHORT phrases copied exactly from the text that support your reading,',
      '  "explanation": "2 sentences, hedged (seems, may), referring to what they wrote",',
      '  "mentalHealthNote": "one gentle, specific sentence",',
      '  "safetyFlag": true only if the text suggests thoughts of self-harm or suicide, otherwise false',
      "}",
    ].filter((l) => l !== "").join("\n");

    const out = await askJSON({
      messages: [{ role: "system", content: system }, { role: "user", content: userMsg }],
      temperature: 0.3,
      max_tokens: 700,
    });
    if (!out) return fail("The analysis service is busy. Please try again in a moment.", 502);

    const d = out.data;
    // Layer 3: AI validity gate
    if (d.valid === false) {
      return fail(d.reason || "That doesn't look like a genuine entry. Try describing what you feel in your own words.", 422, "invalid_input");
    }

    const lower = raw.toLowerCase();
    const claimed = Array.isArray(d.evidence) ? d.evidence.map((e) => String(e).trim()).filter(Boolean) : [];
    const verified = claimed.filter((e) => e.length > 2 && lower.includes(e.toLowerCase())).slice(0, 3);

    const primary = normalizeLabel(d.primaryEmotion);
    const secondaryRaw = d.secondaryEmotion ? normalizeLabel(d.secondaryEmotion) : null;
    const intensity = Math.min(10, Math.max(1, Math.round(Number(d.intensity)) || 5));

    return Response.json({
      success: true,
      data: {
        primaryEmotion: primary,
        secondaryEmotion: secondaryRaw && secondaryRaw !== primary ? secondaryRaw : null,
        intensity,
        emotionColor: /^#[0-9a-f]{6}$/i.test(d.emotionColor || "") ? d.emotionColor : emotionColor(primary),
        keywords: (Array.isArray(d.keywords) ? d.keywords : []).map((k) => String(k).toLowerCase()).slice(0, 5),
        evidence: verified,
        evidenceClaimed: claimed.length,
        evidenceVerified: verified.length,
        explanation: String(d.explanation || ""),
        mentalHealthNote: String(d.mentalHealthNote || ""),
        safetyFlag: d.safetyFlag === true || RISK_PATTERN.test(person),
        annotatorModel: out.model,
      },
    });
  } catch (e) {
    console.error("analyze-emotion error:", e?.message || e);
    return fail("Something went wrong. Please try again.", 500);
  }
}