import { createClient } from "@supabase/supabase-js";
import crypto from "crypto";
import { verifyRequest } from "@/lib/serverAuth";

export const runtime = "nodejs";

const ALLOWED_UPDATE = [
  "journal_text", "emotion_data", "image_reaction", "drawing_data",
  "drawing_description", "drawing_analysis", "color_fill", "chatbot_messages", "for_you_data",
];
const MAX_DRAWING = 400000;

// Researcher accounts are for analysis only: they can never create entries or study records.
const RESEARCHERS = (process.env.RESEARCHER_EMAILS || "").split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);
const isResearcher = (u) => !!u.email && RESEARCHERS.includes(u.email);
const WRITE_OPS = new Set(["saveSession", "updateSession", "patchEmotion", "saveRecord"]);

// ---------- optional application-level encryption ----------
const KEY_HEX = process.env.DATA_ENCRYPTION_KEY || "";
const KEY = KEY_HEX.length === 64 ? Buffer.from(KEY_HEX, "hex") : null;
const PREFIX = "enc:v1:";

function enc(text) {
  if (!KEY || !text) return text || "";
  const s = String(text);
  if (s.startsWith(PREFIX)) return s;
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", KEY, iv);
  const body = Buffer.concat([cipher.update(s, "utf8"), cipher.final()]);
  return PREFIX + Buffer.concat([iv, cipher.getAuthTag(), body]).toString("base64");
}

function dec(text) {
  if (!text || !String(text).startsWith(PREFIX)) return text;
  if (!KEY) return "[encrypted]";
  try {
    const raw = Buffer.from(String(text).slice(PREFIX.length), "base64");
    const decipher = crypto.createDecipheriv("aes-256-gcm", KEY, raw.subarray(0, 12));
    decipher.setAuthTag(raw.subarray(12, 28));
    return Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]).toString("utf8");
  } catch {
    return "[unreadable]";
  }
}

const db = () =>
  createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false },
  });

const fail = (msg, status = 400) => Response.json({ success: false, error: msg }, { status });
const ok = (data) => Response.json({ success: true, data });

export async function POST(request) {
  const user = await verifyRequest(request);
  if (!user) return fail("Unauthorized", 401);

  let body;
  try { body = await request.json(); } catch { return fail("Invalid JSON"); }

  if (isResearcher(user) && WRITE_OPS.has(body.op)) {
    return fail("Researcher accounts cannot create entries. Use a separate participant account.", 403);
  }

  const supabase = db();

  try {
    switch (body.op) {
      case "whoami": {
        const listed = isResearcher(user);
        // A researcher account must never sit in the participant pool
        if (listed) await supabase.from("study_records").delete().eq("user_id", user.uid);
        return ok({ listed, verified: user.emailVerified });
      }

      case "saveSession": {
        const d = body.data || {};
        if ((d.drawing_data || "").length > MAX_DRAWING) return fail("Drawing too large");
        const { data, error } = await supabase
          .from("sessions")
          .insert([{
            user_id: user.uid,
            journal_text: enc(d.journal_text),
            emotion_data: d.emotion_data || {},
            image_reaction: d.image_reaction || {},
            drawing_data: d.drawing_data || "",
            drawing_description: enc(d.drawing_description),
            drawing_analysis: d.drawing_analysis || {},
            color_fill: d.color_fill || {},
            chatbot_messages: d.chatbot_messages || [],
            for_you_data: d.for_you_data || {},
          }])
          .select("id")
          .single();
        if (error) throw error;
        return ok({ id: data.id });
      }

      case "updateSession": {
        const clean = {};
        for (const k of ALLOWED_UPDATE) {
          if (body.updates && k in body.updates) clean[k] = body.updates[k];
        }
        if (clean.journal_text !== undefined) clean.journal_text = enc(clean.journal_text);
        if (clean.drawing_description !== undefined) clean.drawing_description = enc(clean.drawing_description);
        if (clean.drawing_data && clean.drawing_data.length > MAX_DRAWING) return fail("Drawing too large");
        const { error } = await supabase.from("sessions").update(clean).eq("id", body.id).eq("user_id", user.uid);
        if (error) throw error;
        return ok(true);
      }

      case "patchEmotion": {
        const patch = body.patch && typeof body.patch === "object" ? body.patch : {};
        if (JSON.stringify(patch).length > 20000) return fail("Too large");
        const { data: row, error: e1 } = await supabase
          .from("sessions").select("emotion_data").eq("id", body.id).eq("user_id", user.uid).single();
        if (e1) throw e1;
        const merged = { ...(row.emotion_data || {}), ...patch };
        const { error } = await supabase.from("sessions").update({ emotion_data: merged }).eq("id", body.id).eq("user_id", user.uid);
        if (error) throw error;
        return ok(true);
      }

      case "getSessions": {
        const { data, error } = await supabase
          .from("sessions").select("*").eq("user_id", user.uid).order("created_at", { ascending: true });
        if (error) throw error;
        return ok((data || []).map((r) => ({
          ...r,
          journal_text: dec(r.journal_text),
          drawing_description: dec(r.drawing_description),
        })));
      }

      case "saveReport": {
        await supabase.from("reports").delete().eq("user_id", user.uid);
        const { error } = await supabase.from("reports").insert([{
          user_id: user.uid,
          report_text: String(body.text || "").slice(0, 20000),
          session_count: Number(body.count) || 0,
        }]);
        if (error) throw error;
        return ok(true);
      }

      case "getReport": {
        const { data, error } = await supabase
          .from("reports").select("*").eq("user_id", user.uid).order("created_at", { ascending: false }).limit(1);
        if (error) throw error;
        return ok(data?.[0] || null);
      }

      case "saveRecord": {
        const d = body.data || {};
        let clean;
        if (body.kind === "consent") {
          clean = { researchUse: d.researchUse === true, adult: d.adult === true, version: String(d.version || "v1").slice(0, 10) };
          if (clean.researchUse && !clean.adult) return fail("Participation requires confirming you are 18 or older.");
        } else if (body.kind === "who5") {
          const a = Array.isArray(d.answers) ? d.answers.map(Number) : [];
          if (a.length !== 5 || a.some((x) => !Number.isInteger(x) || x < 0 || x > 5)) return fail("Invalid answers");
          const raw = a.reduce((s, x) => s + x, 0);
          clean = { answers: a, raw, score: raw * 4 };
        } else {
          return fail("Unknown record type");
        }
        const { error } = await supabase.from("study_records").insert([{ user_id: user.uid, kind: body.kind, data: clean }]);
        if (error) throw error;
        return ok(true);
      }

      case "getRecords": {
        if (!["consent", "who5"].includes(body.kind)) return fail("Unknown record type");
        const { data, error } = await supabase
          .from("study_records").select("kind,data,created_at")
          .eq("user_id", user.uid).eq("kind", body.kind).order("created_at", { ascending: true }).limit(200);
        if (error) throw error;
        return ok(data || []);
      }

      case "deleteAll": {
        const a = await supabase.from("sessions").delete().eq("user_id", user.uid);
        const b = await supabase.from("reports").delete().eq("user_id", user.uid);
        const c = await supabase.from("study_records").delete().eq("user_id", user.uid);
        if (a.error) throw a.error;
        if (b.error) throw b.error;
        if (c.error) throw c.error;
        return ok(true);
      }

      default:
        return fail("Unknown operation");
    }
  } catch (e) {
    console.error("db route error:", e?.message || e);
    return fail("Database error", 500);
  }
}