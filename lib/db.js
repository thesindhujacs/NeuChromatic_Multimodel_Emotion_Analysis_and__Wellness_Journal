import { auth } from "./firebase";

// All database access goes through /api/db, which verifies the Firebase login on the server.
async function call(op, payload = {}) {
  const user = auth.currentUser;
  if (!user) throw new Error("Not signed in");
  const token = await user.getIdToken();
  const res = await fetch("/api/db", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: "Bearer " + token },
    body: JSON.stringify({ op, ...payload }),
  });
  const json = await res.json();
  if (!res.ok || !json.success) throw new Error(json.error || "Request failed");
  return json.data;
}

export async function saveSession(userId, userEmail, userName, s) {
  try {
    return await call("saveSession", {
      data: {
        journal_text: s.journalText || "",
        emotion_data: s.emotion || {},
        image_reaction: s.imageReaction || {},
        drawing_data: s.drawing || "",
        drawing_description: s.drawingDescription || "",
        drawing_analysis: s.drawingAnalysis || {},
        color_fill: s.colorFill || {},
        chatbot_messages: s.chatbot || [],
        for_you_data: s.forYou || {},
      },
    });
  } catch (e) {
    console.error("saveSession error:", e);
    return null;
  }
}

export async function updateSession(sessionId, updates) {
  try {
    return await call("updateSession", { id: sessionId, updates });
  } catch (e) {
    console.error("updateSession error:", e);
    return null;
  }
}

// ---------- repair: fill gaps in database rows from this device's cache ----------
const MAX_UPLOAD = 390000;

const isEmpty = (k, v) => {
  if (k === "drawing_data") return !v || v.length < 100;
  if (v == null || v === "") return true;
  if (Array.isArray(v)) return v.length === 0;
  if (typeof v === "object") return Object.keys(v).length === 0;
  return false;
};

const LOCAL_FIELDS = [
  ["drawing_data", (l) => l.drawing],
  ["drawing_description", (l) => l.drawingDescription],
  ["drawing_analysis", (l) => l.drawingAnalysis],
  ["image_reaction", (l) => l.imageReaction],
  ["color_fill", (l) => l.colorFill],
  ["chatbot_messages", (l) => l.chatbot],
];

function readLocal(uid) {
  try { return JSON.parse(localStorage.getItem("neuchromatic_sessions_" + uid) || "[]"); } catch (e) { return []; }
}

function fillFromLocal(rows, uid) {
  const local = readLocal(uid);
  if (!local.length) return;
  const byId = {};
  local.forEach((l) => {
    if (l.dbId) byId[l.dbId] = l;
    if (l.id) byId[l.id] = l;
  });
  rows.forEach((r) => {
    const l = byId[r.id];
    if (!l) return;
    const patch = {};
    LOCAL_FIELDS.forEach(([k, pick]) => {
      const lv = pick(l);
      if (isEmpty(k, r[k]) && !isEmpty(k, lv)) {
        r[k] = lv; // show it now
        if (k !== "drawing_data" || lv.length <= MAX_UPLOAD) patch[k] = lv; // and sync it up
      }
    });
    if (Object.keys(patch).length) updateSession(r.id, patch);
  });
}

export async function getUserSessions(userId) {
  try {
    const rows = (await call("getSessions")) || [];
    try { fillFromLocal(rows, auth.currentUser.uid); } catch (e) {}
    return rows;
  } catch (e) {
    console.error("getUserSessions error:", e);
    return [];
  }
}

export async function saveReport(userId, reportText, sessionCount) {
  try {
    return await call("saveReport", { text: reportText, count: sessionCount });
  } catch (e) {
    console.error("saveReport error:", e);
    return null;
  }
}

export async function getUserReport(userId) {
  try {
    return await call("getReport");
  } catch (e) {
    console.error("getUserReport error:", e);
    return null;
  }
}

export async function deleteAllUserData() {
  return await call("deleteAll");
}

export function formatSession(s) {
  return {
    id: s.id,
    date: s.created_at,
    journalText: s.journal_text,
    emotion: s.emotion_data,
    imageReaction: s.image_reaction,
    drawing: s.drawing_data,
    drawingDescription: s.drawing_description,
    drawingAnalysis: s.drawing_analysis,
    colorFill: s.color_fill,
    chatbot: s.chatbot_messages,
    forYou: s.for_you_data,
  };
}

export async function patchEmotion(sessionId, patch) {
  try {
    return await call("patchEmotion", { id: sessionId, patch });
  } catch (e) {
    console.error("patchEmotion error:", e);
    return null;
  }
}

export async function saveRecord(kind, data) {
  return await call("saveRecord", { kind, data });
}

export async function getRecords(kind) {
  try {
    return (await call("getRecords", { kind })) || [];
  } catch (e) {
    return [];
  }
}

export async function getRole() {
  try {
    return await call("whoami");
  } catch (e) {
    return { listed: false, verified: false };
  }
}