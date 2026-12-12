'use client';
import { useState, useEffect } from "react";
import { auth } from "@/lib/firebase";
import { onAuthStateChanged } from "firebase/auth";
import { useRouter } from "next/navigation";
import { saveSession, updateSession } from "@/lib/db";
import { getFamily } from "@/lib/analytics";
import { CHECKIN_EMOTIONS, CHECKIN_COLORS, pickHabit, REFRAME } from "@/lib/habits";
import VoiceButton from "@/components/VoiceButton";

const card = { background: "white", borderRadius: "20px", padding: "24px", boxShadow: "0 2px 12px rgba(0,0,0,0.05)", marginBottom: "16px" };
const heading = { fontFamily: "'Playfair Display', serif", fontSize: "18px", color: "#1C1C2E", margin: "0 0 12px" };

export default function CheckInPage() {
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [emotion, setEmotion] = useState("");
  const [intensity, setIntensity] = useState(5);
  const [note, setNote] = useState("");
  const [color, setColor] = useState(null);
  const [usedVoice, setUsedVoice] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const [done, setDone] = useState(false);
  const [savedId, setSavedId] = useState(null);
  const [savedEmotion, setSavedEmotion] = useState(null);

  const [prevPlan, setPrevPlan] = useState(null);
  const [followup, setFollowup] = useState(null);

  const [habit, setHabit] = useState("");
  const [committed, setCommitted] = useState(false);
  const [loopOpen, setLoopOpen] = useState(false);
  const [loop, setLoop] = useState({ cue: "", routine: "", alternative: "" });
  const [loopSaved, setLoopSaved] = useState(false);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      if (!u) { router.push("/login"); return; }
      setUser(u);
      try {
        const p = localStorage.getItem("neuchromatic_habit_" + u.uid);
        if (p) setPrevPlan(JSON.parse(p));
      } catch (e) {}
    });
    return () => unsub();
  }, []);

  const handleSave = async () => {
    if (!emotion) return;
    setSaving(true);
    setError("");

    const emotionData = {
      primaryEmotion: emotion,
      intensity,
      keywords: [],
      inputMethod: note.trim() ? (usedVoice ? "voice" : "typed") : "none",
      checkinType: "micro",
      source: "self_report",
      colorChoice: color ? { name: color.name, hex: color.hex } : null,
      habitFollowup: prevPlan ? followup : null,
      habitFollowupOf: prevPlan ? prevPlan.text : null,
    };

    const row = await saveSession(user.uid, user.email, user.displayName || "", {
      journalText: note.trim(),
      emotion: emotionData,
    });

    if (!row?.id) {
      setError("Could not save your check-in. Please check your connection and try again.");
      setSaving(false);
      return;
    }

    if (prevPlan) {
      try { localStorage.removeItem("neuchromatic_habit_" + user.uid); } catch (e) {}
    }
    setSavedId(row.id);
    setSavedEmotion(emotionData);
    setHabit(pickHabit(getFamily(emotion)));
    setDone(true);
    setSaving(false);
  };

  const mergeEmotion = async (extra) => {
    const merged = { ...savedEmotion, ...extra };
    setSavedEmotion(merged);
    if (savedId) await updateSession(savedId, { emotion_data: merged });
  };

  const commitHabit = async () => {
    try {
      localStorage.setItem("neuchromatic_habit_" + user.uid, JSON.stringify({ text: habit, date: new Date().toISOString() }));
    } catch (e) {}
    setCommitted(true);
    await mergeEmotion({ habitPlanned: habit });
  };

  const saveLoop = async () => {
    await mergeEmotion({ habitLoop: loop });
    setLoopSaved(true);
  };

  const intensityWord = intensity <= 3 ? "Mild" : intensity <= 6 ? "Moderate" : "Strong";
  const family = getFamily(emotion);
  const chosen = CHECKIN_EMOTIONS.find((e) => e.label === emotion);

  const input = { width: "100%", padding: "12px 14px", border: "1.5px solid #E5E7EB", borderRadius: "10px", fontSize: "14px", fontFamily: "Inter, sans-serif", outline: "none" };

  return (
    <div style={{ minHeight: "100vh", background: "#FDFBF7", fontFamily: "'Inter', sans-serif" }}>
      <nav style={{
        display: "flex", justifyContent: "space-between", alignItems: "center",
        padding: "20px 48px", background: "white", borderBottom: "1px solid #F3F4F6"
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: "10px", cursor: "pointer" }} onClick={() => router.push("/dashboard")}>
          <span style={{ fontSize: "24px" }}>🧠</span>
          <span style={{
            fontFamily: "'Playfair Display', serif", fontSize: "20px", fontWeight: "700",
            background: "linear-gradient(135deg, #7C3AED, #0D9488)",
            WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent"
          }}>NeuChromatic</span>
        </div>
        <button onClick={() => router.push("/dashboard")} style={{
          background: "none", border: "1.5px solid #E5E7EB", borderRadius: "10px", padding: "8px 18px",
          cursor: "pointer", fontSize: "14px", color: "#6B7280", fontFamily: "Inter, sans-serif"
        }}>← Back</button>
      </nav>

      <div style={{ maxWidth: "640px", margin: "0 auto", padding: "48px 24px" }}>
        {!done ? (
          <>
            <div style={{ textAlign: "center", marginBottom: "32px" }}>
              <p style={{ fontSize: "13px", fontWeight: "600", letterSpacing: "2px", color: "#7C3AED", textTransform: "uppercase", marginBottom: "10px" }}>
                60-second check-in
              </p>
              <h1 style={{ fontFamily: "'Playfair Display', serif", fontSize: "34px", color: "#1C1C2E", marginBottom: "8px" }}>
                How are you, right now?
              </h1>
              <p style={{ color: "#6B7280", fontSize: "15px" }}>Pick what fits best. No need to overthink it.</p>
            </div>

            {prevPlan && (
              <div style={{ ...card, background: "#EDE9FE" }}>
                <p style={{ fontSize: "13px", color: "#7C3AED", fontWeight: "600", margin: "0 0 6px" }}>Last time you planned a small step</p>
                <p style={{ fontSize: "14px", color: "#374151", lineHeight: 1.6, margin: "0 0 12px" }}>"{prevPlan.text}"</p>
                <p style={{ fontSize: "13px", color: "#6B7280", margin: "0 0 8px" }}>Did you get to try it? Any answer is fine.</p>
                <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                  {[["yes", "Yes"], ["somewhat", "A little"], ["no", "Not this time"]].map(([v, l]) => (
                    <button key={v} onClick={() => setFollowup(v)} style={{
                      padding: "8px 16px", borderRadius: "20px", cursor: "pointer", fontSize: "13px", fontFamily: "Inter, sans-serif",
                      border: "1.5px solid " + (followup === v ? "#7C3AED" : "#D1D5DB"),
                      background: followup === v ? "#7C3AED" : "white", color: followup === v ? "white" : "#374151"
                    }}>{l}</button>
                  ))}
                </div>
              </div>
            )}

            <div style={card}>
              <h3 style={heading}>What is closest to how you feel?</h3>
              <div style={{ display: "flex", flexWrap: "wrap", gap: "10px" }}>
                {CHECKIN_EMOTIONS.map((e) => (
                  <button key={e.label} onClick={() => setEmotion(e.label)} style={{
                    padding: "10px 16px", borderRadius: "24px", cursor: "pointer", fontSize: "14px", fontFamily: "Inter, sans-serif",
                    border: "1.5px solid " + (emotion === e.label ? "#7C3AED" : "#E5E7EB"),
                    background: emotion === e.label ? "#EDE9FE" : "white",
                    color: emotion === e.label ? "#7C3AED" : "#374151", fontWeight: emotion === e.label ? "600" : "400"
                  }}>{e.emoji} {e.label}</button>
                ))}
              </div>
            </div>

            <div style={card}>
              <h3 style={heading}>How strong is it?</h3>
              <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
                <input type="range" min="1" max="10" value={intensity} onChange={(e) => setIntensity(Number(e.target.value))} style={{ flex: 1 }} />
                <div style={{ minWidth: "90px", textAlign: "center" }}>
                  <span style={{ fontSize: "28px", fontWeight: "700", color: "#7C3AED" }}>{intensity}</span>
                  <span style={{ fontSize: "13px", color: "#9CA3AF" }}>/10</span>
                  <p style={{ fontSize: "12px", color: "#6B7280", margin: 0 }}>{intensityWord}</p>
                </div>
              </div>
            </div>

            <div style={card}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "10px" }}>
                <h3 style={{ ...heading, margin: 0 }}>One line, if you like <span style={{ fontSize: "12px", color: "#9CA3AF", fontWeight: "400" }}>(optional)</span></h3>
                <VoiceButton onText={(t) => { setNote((p) => (p ? p.replace(/\s+$/, "") + " " : "") + t); setUsedVoice(true); }} />
              </div>
              <input
                style={input} maxLength={280} value={note} onChange={(e) => setNote(e.target.value)}
                placeholder="What is on your mind?"
              />
            </div>

            <div style={card}>
              <h3 style={heading}>A color for this moment <span style={{ fontSize: "12px", color: "#9CA3AF", fontWeight: "400" }}>(optional)</span></h3>
              <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
                {CHECKIN_COLORS.map((c) => (
                  <div key={c.name} onClick={() => setColor(color?.name === c.name ? null : c)} title={c.name} style={{
                    width: "36px", height: "36px", borderRadius: "50%", background: c.hex, cursor: "pointer",
                    border: color?.name === c.name ? "3px solid #1C1C2E" : "2px solid #E5E7EB",
                    transform: color?.name === c.name ? "scale(1.15)" : "scale(1)", transition: "transform 0.15s"
                  }} />
                ))}
              </div>
            </div>

            {error && <div style={{ background: "#FEE2E2", color: "#DC2626", padding: "12px 16px", borderRadius: "12px", marginBottom: "16px", fontSize: "14px" }}>{error}</div>}

            <button
              className="btn-primary"
              onClick={handleSave}
              disabled={!emotion || saving}
              style={{ width: "100%", fontSize: "16px", padding: "16px", opacity: emotion ? 1 : 0.6 }}
            >
              {saving ? "Saving..." : "Save check-in →"}
            </button>
          </>
        ) : (
          <>
            <div style={{ textAlign: "center", marginBottom: "28px" }}>
              <div style={{ fontSize: "56px", marginBottom: "8px" }}>{chosen?.emoji || "✅"}</div>
              <h1 style={{ fontFamily: "'Playfair Display', serif", fontSize: "30px", color: "#1C1C2E", marginBottom: "6px" }}>Check-in saved</h1>
              <p style={{ color: "#6B7280", fontSize: "15px" }}>{emotion} · {intensity}/10. Thank you for taking a minute.</p>
            </div>

            <div style={{ ...card, background: "linear-gradient(135deg, #EDE9FE, #CCFBF1)" }}>
              <p style={{ fontSize: "12px", fontWeight: "700", color: "#7C3AED", letterSpacing: "1px", margin: "0 0 6px" }}>ONE SMALL STEP BEFORE YOUR NEXT CHECK-IN</p>
              <p style={{ fontSize: "16px", color: "#1C1C2E", lineHeight: 1.7, margin: "0 0 14px" }}>{habit}</p>
              {!committed ? (
                <button className="btn-primary" style={{ padding: "10px 20px", fontSize: "14px" }} onClick={commitHabit}>I will try this</button>
              ) : (
                <p style={{ fontSize: "14px", color: "#059669", margin: 0 }}>Lovely. I will ask how it went next time. No pressure either way.</p>
              )}
            </div>

            <div style={card}>
              <div onClick={() => setLoopOpen(!loopOpen)} style={{ display: "flex", justifyContent: "space-between", cursor: "pointer" }}>
                <h3 style={{ ...heading, margin: 0 }}>🧩 Habit-loop reflection <span style={{ fontSize: "12px", color: "#9CA3AF", fontWeight: "400" }}>(optional)</span></h3>
                <span style={{ color: "#9CA3AF" }}>{loopOpen ? "−" : "+"}</span>
              </div>
              {loopOpen && (
                <div style={{ marginTop: "14px", display: "flex", flexDirection: "column", gap: "12px" }}>
                  <p style={{ fontSize: "13px", color: "#6B7280", lineHeight: 1.7, margin: 0 }}>
                    Small responses repeated over time are how habits gradually change, a bit like wearing in a new path. This is a
                    metaphor for habit-building, not a brain measurement or a clinical claim.
                  </p>
                  <input style={input} placeholder="What set this feeling off? (the cue)" value={loop.cue} onChange={(e) => setLoop({ ...loop, cue: e.target.value })} />
                  <input style={input} placeholder="What did you automatically do or think? (the usual response)" value={loop.routine} onChange={(e) => setLoop({ ...loop, routine: e.target.value })} />
                  <input style={input} placeholder={"A small different response to try. " + (REFRAME[family] || REFRAME.other)} value={loop.alternative} onChange={(e) => setLoop({ ...loop, alternative: e.target.value })} />
                  {!loopSaved ? (
                    <button className="btn-secondary" style={{ padding: "10px 20px", fontSize: "14px", alignSelf: "flex-start" }} onClick={saveLoop}>Save reflection</button>
                  ) : (
                    <p style={{ fontSize: "14px", color: "#059669", margin: 0 }}>Saved.</p>
                  )}
                </div>
              )}
            </div>

            <div style={{ display: "flex", gap: "12px", flexWrap: "wrap" }}>
              <button className="btn-primary" style={{ flex: 1, padding: "14px", fontSize: "15px" }} onClick={() => router.push("/journal")}>Do a full session</button>
              <button className="btn-secondary" style={{ flex: 1, padding: "14px", fontSize: "15px" }} onClick={() => router.push("/reports")}>View reports</button>
              <button className="btn-secondary" style={{ flex: 1, padding: "14px", fontSize: "15px" }} onClick={() => router.push("/dashboard")}>Dashboard</button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}