import { chat, askJSON } from "@/lib/llm";
import { verifyRequest, allow } from "@/lib/serverAuth";
import { checkText, RISK_PATTERN } from "@/lib/validate";
import { computeConsistency, summarizeForReport } from "@/lib/analytics";

export const runtime = "nodejs";

const SUPPORT = "I'm really glad you told me, and I'm taking it seriously. What you are carrying sounds heavy, and you deserve support from a real person right now. If you might act on these thoughts or feel unsafe, please call 112 (emergency) or Tele-MANAS on 14416 (free, 24/7, India), or ask someone you trust to stay with you. I'm a reflection tool, not a crisis service, but I'm here to keep listening whenever you'd like to continue.";

const fail = (error, status, code) => Response.json({ success: false, error, code }, { status });

function readContext(ctx) {
  const emo = ctx?.emotion;
  const isObj = emo && typeof emo === "object";
  return {
    emotion: (isObj ? emo.primaryEmotion : emo) || "mixed emotions",
    intensity: (isObj ? emo.intensity : null) ?? ctx?.intensity ?? 5,
    keywords: ((isObj ? emo.keywords : null) || ctx?.keywords || []).slice(0, 5),
    image: ctx?.imageReaction?.emotion?.primaryEmotion || ctx?.imageEmotion || "",
    drawing: ctx?.drawingAnalysis?.emotion || ctx?.drawingEmotion || "",
    color: ctx?.colorFill?.analysis?.emotion || ctx?.colorEmotion || "",
    excerpt: String(ctx?.journalText || "").slice(0, 200),
  };
}

const TASKS = {
  1: "Ask what sits underneath the feeling and what has been behind it today. Invite one specific moment, thought or person, not a summary.",
  2: "Ask how often they feel this way and what usually sets it off (situations, people, times of day).",
  3: "Ask whether the label '{emotion}' really fits, or whether something else sits underneath it, and how it has been affecting their days (sleep, focus, energy, relationships).",
};

function buildSystem(c, ctx, n) {
  const cons = computeConsistency(ctx || {});
  const cross = cons.level === "conflicting" ? "Their modalities disagree: " + cons.conflicts.join("; ") + "." : cons.level === "aligned" ? "Their modalities mostly agree." : "";
  const facts = [
    "- Journal: felt " + c.emotion + " (" + c.intensity + "/10)." + (c.excerpt ? ' They wrote: "' + c.excerpt + '"' : ""),
    c.keywords.length ? "- Keywords: " + c.keywords.join(", ") : "",
    c.image ? "- Image reaction: " + c.image : "",
    c.drawing ? "- Drawing: " + c.drawing : "",
    c.color ? "- Colour map: " + c.color : "",
    cross ? "- " + cross : "",
  ].filter(Boolean).join("\n");

  const stage = n === 0 || n === 1 ? 1 : n + 1;
  let task;
  if (n === 0) task = "There is no reply yet. Open by naming ONE specific thing from their session (not everything), then: " + TASKS[1];
  else if (n === 4) task = "The person has answered all three questions. Write a closing of 4-5 sentences: mention something specific they said in this conversation, name one pattern or insight, offer ONE small realistic step for the coming week, end warmly, and gently note that if feelings stay heavy, talking to someone they trust or a qualified professional can help. Always set advance to true.";
  else task = "The person's latest message replies to question " + n + ". If it is a genuine answer, ask question " + (n + 1) + ": " + TASKS[n + 1].replace("{emotion}", c.emotion) + "\nIf it is NOT a genuine answer (unclear, off-topic, very short, or a question to you), respond to it kindly first, then ask question " + n + " again more simply: " + TASKS[n].replace("{emotion}", c.emotion) + " and set advance to false.";

  return [
    "You are Neu, a warm, attentive companion for self-reflection. You are not a therapist and never diagnose or give medical advice.",
    "",
    "WHAT YOU KNOW FROM TODAY'S SESSION (tentative AI labels; the person's own words always override them):",
    facts,
    "",
    "HOW TO RESPOND",
    "1. LISTEN FIRST. If the person has replied, begin by reflecting back one specific thing they said, using a few of their own words. Never ignore, contradict or talk over them. If they correct you, accept it.",
    "2. Then do exactly the CURRENT TASK, nothing more. Ask only ONE question per message.",
    "3. Keep it to 2-4 short sentences (under 75 words, except the closing). Plain language. No lists, no markdown, no asterisks, no emojis.",
    "4. Do not pretend to know more than the data says.",
    "",
    "CURRENT TASK: " + task,
    "",
    'Respond with ONLY JSON: {"reply": "your message", "advance": true or false}',
  ].join("\n");
}

async function reflect(messages, ctx, c, n) {
  const history = (Array.isArray(messages) ? messages : [])
    .filter((m) => m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string")
    .slice(-10)
    .map((m) => ({ role: m.role, content: m.content.slice(0, 1200) }));
  const lastUser = [...history].reverse().find((m) => m.role === "user")?.content || "";

  if (n !== 0 && RISK_PATTERN.test(lastUser)) {
    return Response.json({ success: true, message: SUPPORT, advance: false, safety: true });
  }

  const unclear = n !== 0 && n !== 4 && !!checkText(lastUser, 1);
  const convo = n === 0 || history.length === 0
    ? [{ role: "user", content: "(The session is complete. Please begin.)" }]
    : history;

  const out = await askJSON({
    messages: [{ role: "system", content: buildSystem(c, ctx, n) }, ...convo],
    temperature: 0.7,
    max_tokens: n === 4 ? 500 : 350,
  });

  let reply = out?.data?.reply ? String(out.data.reply) : "";
  let advance = out?.data?.advance !== false;
  if (!reply) {
    reply = "Thank you for sharing that. Could you tell me a little more, in your own words?";
    advance = false;
  }
  if (unclear) advance = false;
  if (n === 4) advance = true;

  return Response.json({ success: true, message: reply.replace(/[*#`]/g, ""), advance });
}

async function forYou(c) {
  const fallback = {
    summary: "You spent time reflecting on feeling " + c.emotion + " today. Noticing it, rather than pushing it away, is already a meaningful step.",
    phrase: "I can notice this feeling without being ruled by it.",
    quote: "This too shall pass. (Persian proverb)",
    affirmations: ["My feelings are valid.", "I can take this one small step at a time.", "I am allowed to rest."],
    videos: [{ title: "5 minute guided breathing", reason: "A quick way to settle the body" }],
  };
  const msg = [
    "A person just reflected on feeling " + c.emotion + " at intensity " + c.intensity + "/10.",
    c.keywords.length ? "Keywords from their writing: " + c.keywords.join(", ") + "." : "",
    c.image ? "Image reaction: " + c.image + "." : "", c.drawing ? "Drawing: " + c.drawing + "." : "", c.color ? "Colour map: " + c.color + "." : "",
    "Write specific, non-generic self-care content for exactly this. Return ONLY JSON:",
    '{"summary":"4-5 warm sentences linking these results into one pattern worth reflecting on","phrase":"one short phrase","quote":"one calming quote with author","affirmations":["3 specific affirmations"],"videos":[{"title":"YouTube search term","reason":"why it helps"}]}',
  ].filter(Boolean).join("\n");
  const out = await askJSON({
    messages: [{ role: "system", content: "You are a wellness reflection assistant, not a clinician. Respond with JSON only. No markdown." }, { role: "user", content: msg }],
    temperature: 0.7, max_tokens: 900,
  });
  return Response.json({ success: true, message: JSON.stringify(out?.data || fallback) });
}

async function report(ctx) {
  const sessions = ctx?.sessions || [];
  const recent = sessions.slice(-7);
  const emotions = sessions.map((s) => s.emotion?.primaryEmotion || "unknown");
  const intensities = sessions.map((s) => Number(s.emotion?.intensity) || 5);
  const avg = intensities.length ? (intensities.reduce((a, b) => a + b, 0) / intensities.length).toFixed(1) : 5;
  const freq = emotions.reduce((acc, e) => { acc[e] = (acc[e] || 0) + 1; return acc; }, {});
  const details = JSON.stringify(recent.map((s) => ({
    date: s.date, emotion: s.emotion?.primaryEmotion, intensity: s.emotion?.intensity, keywords: s.emotion?.keywords,
    image: s.imageReaction?.emotion?.primaryEmotion, drawing: s.drawingAnalysis?.emotion, color: s.colorFill?.analysis?.emotion,
    excerpt: s.journalText?.slice(0, 100),
  })));

  const { text } = await chat({
    messages: [
      { role: "system", content: "You write supportive wellness reflection reports from self-reported data. You are NOT a clinician and never diagnose or name disorders. Plain text only: no asterisks, no markdown. Numbered sections. Warm, specific, non-alarmist." },
      { role: "user", content: "Write a wellness reflection report in plain text.\n\nData:\n- Entries: " + sessions.length + " (short check-ins are self-rated; full sessions are AI-annotated)\n- Emotions: " + emotions.join(", ") + "\n- Average intensity: " + avg + "/10\n- Frequency: " + JSON.stringify(freq) + "\n- Computed indicators:\n" + summarizeForReport(sessions) + "\n- Recent entries: " + details + "\n\nWrite exactly these 7 sections, heading on its own line:\n1. SUMMARY OF PATTERNS\n2. CROSS-MODAL OBSERVATIONS\n3. EMOTIONAL TRAJECTORY\n4. KEY OBSERVATIONS\n5. POINTS FOR SELF-REFLECTION\n6. SUGGESTED SELF-CARE PRACTICES\n7. STRENGTHS OBSERVED\n\nReference the actual emotions and indicators. End with one sentence saying this is a self-reflection aid, not a diagnosis, and that a trusted person or qualified professional can help if feelings feel heavy." },
    ],
    temperature: 0.6, max_tokens: 1500,
  });
  return Response.json({ success: true, message: text.replace(/\*/g, "") });
}

export async function POST(request) {
  const user = await verifyRequest(request);
  if (!user) return fail("Please sign in again.", 401, "unauthorized");
  if (!allow(user.uid)) return fail("You are going a little fast. Please wait a moment and try again.", 429, "rate_limited");

  try {
    const { messages = [], context = {}, questionNumber = 0 } = await request.json();
    const c = readContext(context);
    if (questionNumber === 99) return await forYou(c);
    if (questionNumber === 98) return await report(context);
    return await reflect(messages, context, c, questionNumber);
  } catch (e) {
    console.error("chatbot route error:", e?.message || e);
    return fail("Something went wrong. Please try again.", 500);
  }
}