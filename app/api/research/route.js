import { createClient } from "@supabase/supabase-js";
import crypto from "crypto";
import { verifyRequest, allow } from "@/lib/serverAuth";

export const runtime = "nodejs";
export const maxDuration = 30;

const SALT = process.env.RESEARCH_SALT || "";
const ALLOWED = (process.env.RESEARCHER_EMAILS || "").split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);

const fail = (error, status) => Response.json({ success: false, error }, { status });
const num = (x) => (x === null || x === undefined || x === "" || !Number.isFinite(Number(x)) ? null : Number(x));
const str = (x) => String(x ?? "").slice(0, 40);
const PROC = ["strokes", "pathLen", "activeSec", "totalSec", "colors", "eraserStrokes", "clears", "coverage"];

const db = () => createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
const pseudonym = (uid) => crypto.createHmac("sha256", SALT).update(uid).digest("hex").slice(0, 10);

async function fetchAll(build) {
  const out = [];
  for (let from = 0; from < 20000; from += 1000) {
    const { data, error } = await build().range(from, from + 999);
    if (error) throw error;
    out.push(...data);
    if (data.length < 1000) break;
  }
  return out;
}

export async function POST(request) {
  const user = await verifyRequest(request);
  if (!user) return fail("Please sign in again.", 401);
  if (!ALLOWED.length || !SALT) return fail("Research export is not configured.", 403);
  if (!user.email || !user.emailVerified || !ALLOWED.includes(user.email)) return fail("Not authorised.", 403);
  if (!allow(user.uid, 6, 60000)) return fail("Please wait a moment.", 429);

  try {
    const supabase = db();

    // Who is currently consenting, and since when (data before consent is never exported)
    const consents = await fetchAll(() => supabase.from("study_records").select("user_id,data,created_at").eq("kind", "consent").order("created_at", { ascending: true }));
    const since = {};
    consents.forEach((c) => {
      if (c.data?.researchUse === true) { if (!since[c.user_id]) since[c.user_id] = c.created_at; }
      else since[c.user_id] = null;
    });
    const opted = Object.keys(since).filter((u) => since[u] && u !== user.uid);
    if (!opted.length) return Response.json({ success: true, data: { rows: [], who5: [], participants: 0 } });

    // Derived fields only: no journal text, drawings, chat, quotes or descriptions are selected
    const sessions = await fetchAll(() => supabase.from("sessions")
      .select("id,user_id,created_at,emotion_data,image_reaction,drawing_analysis,color_fill")
      .in("user_id", opted).order("created_at", { ascending: true }));
    const records = await fetchAll(() => supabase.from("study_records")
      .select("user_id,data,created_at").eq("kind", "who5").in("user_id", opted).order("created_at", { ascending: true }));

    const first = {};
    const order = {};
    const rows = [];
    sessions.forEach((r) => {
      if (new Date(r.created_at) < new Date(since[r.user_id])) return;
      if (!first[r.user_id]) first[r.user_id] = new Date(r.created_at);
      order[r.user_id] = (order[r.user_id] || 0) + 1;
      const e = r.emotion_data || {};
      const img = r.image_reaction || {};
      const dr = r.drawing_analysis || {};
      const col = r.color_fill || {};
      const micro = e.checkinType === "micro";
      let proc = null;
      if (dr.process && typeof dr.process === "object") {
        proc = {};
        PROC.forEach((k) => { proc[k] = num(dr.process[k]); });
        proc.touchUsed = dr.process.touchUsed === true;
      }
      rows.push({
        pid: pseudonym(r.user_id), order: order[r.user_id],
        dayIndex: Math.floor((new Date(r.created_at) - first[r.user_id]) / 86400000),
        type: micro ? "checkin" : "session",
        inputMethod: str(e.inputMethod), promptStyle: str(e.promptStyle), promptAssigned: str(e.promptAssigned),
        wordCount: num(e.wordCount),
        jEmotion: str(e.primaryEmotion), jSecondary: str(e.secondaryEmotion), jIntensity: num(e.intensity),
        kwCount: Array.isArray(e.keywords) ? e.keywords.length : null,
        evClaimed: num(e.evidenceClaimed), evVerified: num(e.evidenceVerified), annotator: str(e.annotatorModel),
        feedback: str(e.userFeedback),
        iStimulus: str(img.image), iExpected: str(img.expectedEmotion), iEmotion: str(img.emotion?.primaryEmotion),
        iIntensity: num(img.emotion?.intensity), iAgreement: str(img.agreement),
        dEmotion: str(dr.emotion), dIntensity: num(dr.intensity),
        cEmotion: str(col.analysis?.emotion),
        regions: Object.fromEntries(Object.entries(col.regions || {}).slice(0, 8).map(([k, v]) => [str(k), str(v?.name)])),
        preV: num(e.selfPre?.valence), preA: num(e.selfPre?.arousal), preSkipped: e.selfPre?.skipped === true,
        postV: num(e.selfPost?.valence), postA: num(e.selfPost?.arousal),
        checkinColor: str(e.colorChoice?.name), habitFollowup: str(e.habitFollowup),
        proc,
      });
    });

    const who5 = [];
    const wo = {};
    records.forEach((r) => {
      if (new Date(r.created_at) < new Date(since[r.user_id])) return;
      wo[r.user_id] = (wo[r.user_id] || 0) + 1;
      who5.push({ pid: pseudonym(r.user_id), order: wo[r.user_id], score: num(r.data?.score) });
    });

    return Response.json({ success: true, data: { rows, who5, participants: opted.length } });
  } catch (e) {
    console.error("research export error:", e?.message || e);
    return fail("Export failed.", 500);
  }
}