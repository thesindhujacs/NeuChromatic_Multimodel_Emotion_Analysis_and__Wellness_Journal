'use client';
import { useState, useEffect } from "react";
import { auth } from "@/lib/firebase";
import { onAuthStateChanged } from "firebase/auth";
import { useRouter } from "next/navigation";
import { saveSession, patchEmotion } from "@/lib/db";
import VoiceButton from "@/components/VoiceButton";
import AffectSliders, { EMPTY_AFFECT, affectReady } from "@/components/AffectSliders";
import { checkText } from "@/lib/validate";
import { JOURNAL_PROMPTS, EMOTION_LABELS, randomPromptId } from "@/lib/prompts";

const EMOJI = { joy: "😊", excitement: "🎉", hope: "🌟", gratitude: "🙏", love: "❤️", pride: "😌", contentment: "🙂", calm: "😌", neutral: "😐", sadness: "😢", loneliness: "🥺", grief: "💔", longing: "💭", disappointment: "😞", numbness: "😶", anxiety: "😰", stress: "😣", overwhelm: "😵", fear: "😨", confusion: "😕", frustration: "😤", anger: "😠" };
const card = { background: "white", borderRadius: "20px", padding: "28px", boxShadow: "0 4px 20px rgba(0,0,0,0.06)", marginBottom: "20px" };
const h3 = { fontFamily: "'Playfair Display', serif", fontSize: "18px", color: "#1C1C2E", margin: "0 0 14px" };

export default function JournalEntryPage() {
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [assigned, setAssigned] = useState(null);
  const [promptId, setPromptId] = useState(null);
  const [text, setText] = useState("");
  const [usedVoice, setUsedVoice] = useState(false);
  const [self, setSelf] = useState(EMPTY_AFFECT);
  const [skipSelf, setSkipSelf] = useState(false);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [savedId, setSavedId] = useState(null);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState(null);

  useEffect(() => {
    const id = randomPromptId();
    setAssigned(id);
    setPromptId(id);
    const unsub = onAuthStateChanged(auth, (u) => {
      if (!u) router.push("/login");
      else setUser(u);
    });
    return () => unsub();
  }, []);

  const prompt = JOURNAL_PROMPTS.find((p) => p.id === promptId) || JOURNAL_PROMPTS[0];
  const wordCount = text.trim().split(/\s+/).filter(Boolean).length;
  const canGo = text.trim().length >= 10 && (affectReady(self) || skipSelf);

  const handleAnalyze = async () => {
    const problem = checkText(text, 4);
    if (problem) { setError(problem); return; }
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/analyze-emotion", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text, prompt: prompt.questions.join(" | ") }),
      });
      const data = await res.json();
      if (!data.success) {
        if (!data.code) setError("The analysis is unavailable right now. Please try again in a moment.");
        return;
      }
      // The self-rating was made BEFORE this result existed, and the AI never sees it.
      const selfPre = skipSelf || !affectReady(self)
        ? { skipped: true }
        : { valence: self.v, arousal: self.a, skipped: false, scale: "SAM-9" };
      const emotion = {
        ...data.data, inputMethod: usedVoice ? "voice" : "typed",
        promptId: prompt.id, promptStyle: prompt.style, promptAssigned: assigned,
        wordCount, selfPre,
      };
      setResult(emotion);

      const row = await saveSession(user.uid, user.email, user.displayName || "", { journalText: text, emotion });
      setSavedId(row?.id || null);
      const session = { id: row?.id || Date.now(), dbId: row?.id || null, date: new Date().toISOString(), journalText: text, emotion };
      try {
        const key = "neuchromatic_sessions_" + user.uid;
        const list = JSON.parse(localStorage.getItem(key) || "[]");
        list.push(session);
        localStorage.setItem(key, JSON.stringify(list));
        localStorage.setItem("neuchromatic_current_" + user.uid, JSON.stringify(session));
      } catch (e) { console.log("cache skipped"); }
    } catch (e) {
      setError("Something went wrong. Please check your connection and try again.");
    } finally {
      setLoading(false);
    }
  };

  const sendFeedback = async (fit, label = null) => {
    setFeedback({ fit, label });
    if (savedId) await patchEmotion(savedId, { userFeedback: fit, userLabel: label });
  };

  const emoji = (e) => EMOJI[String(e || "").toLowerCase()] || "💭";

  return (
    <div style={{ minHeight: "100vh", background: "#FDFBF7", fontFamily: "'Inter', sans-serif" }}>
      <nav style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "20px 48px", background: "white", borderBottom: "1px solid #F3F4F6" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "10px", cursor: "pointer" }} onClick={() => router.push("/dashboard")}>
          <span style={{ fontSize: "24px" }}>🧠</span>
          <span style={{ fontFamily: "'Playfair Display', serif", fontSize: "20px", fontWeight: "700", background: "linear-gradient(135deg, #7C3AED, #0D9488)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}>NeuChromatic</span>
        </div>
        <button onClick={() => router.push("/journal")} style={{ background: "none", border: "1.5px solid #E5E7EB", borderRadius: "10px", padding: "8px 18px", cursor: "pointer", fontSize: "14px", color: "#6B7280", fontFamily: "Inter, sans-serif" }}>← Back to Journal</button>
      </nav>

      <div style={{ maxWidth: "760px", margin: "0 auto", padding: "56px 24px" }}>
        {!result ? (
          <>
            <div style={{ textAlign: "center", marginBottom: "32px" }}>
              <p style={{ fontSize: "13px", fontWeight: "600", letterSpacing: "2px", color: "#7C3AED", textTransform: "uppercase", marginBottom: "12px" }}>Step 1 of 6</p>
              <h1 style={{ fontFamily: "'Playfair Display', serif", fontSize: "38px", fontWeight: "700", color: "#1C1C2E", marginBottom: "12px" }}>How are you feeling today?</h1>
              <p style={{ color: "#6B7280", fontSize: "16px", lineHeight: 1.7 }}>Answer in your own words, typed or spoken. Honest and messy is fine.</p>
            </div>

            <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", justifyContent: "center", marginBottom: "16px" }}>
              {JOURNAL_PROMPTS.map((p) => (
                <button key={p.id} onClick={() => setPromptId(p.id)} title={p.hint} style={{
                  padding: "7px 16px", borderRadius: "20px", cursor: "pointer", fontSize: "13px", fontFamily: "Inter, sans-serif",
                  border: "1.5px solid " + (promptId === p.id ? "#7C3AED" : "#E5E7EB"),
                  background: promptId === p.id ? "#EDE9FE" : "white", color: promptId === p.id ? "#7C3AED" : "#6B7280",
                }}>{p.style}</button>
              ))}
            </div>

            <div style={{ ...card, background: "linear-gradient(135deg, #EDE9FE, #CCFBF1)", boxShadow: "none" }}>
              <p style={{ fontSize: "12px", fontWeight: "700", letterSpacing: "1px", color: "#7C3AED", margin: "0 0 8px" }}>{prompt.style.toUpperCase()} · {prompt.hint}</p>
              {prompt.questions.map((q, i) => (
                <p key={i} style={{ fontSize: "15px", color: "#1C1C2E", lineHeight: 1.7, margin: "4px 0" }}>{prompt.questions.length > 1 ? (i + 1) + ". " : ""}{q}</p>
              ))}
            </div>

            <div style={card}>
              <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: "12px" }}>
                <VoiceButton onText={(t) => { setText((p) => (p ? p.replace(/\s+$/, "") + " " : "") + t); setUsedVoice(true); }} />
              </div>
              <textarea value={text} onChange={(e) => setText(e.target.value)} rows={9} className="input-field"
                placeholder="Write or speak your answers here..." style={{ fontSize: "16px", lineHeight: "1.8", minHeight: "220px" }} />
              <p style={{ fontSize: "13px", color: "#9CA3AF", margin: "12px 0 0" }}>{wordCount} words{usedVoice ? " · 🎤 includes voice input" : ""}</p>
            </div>

            <div style={card}>
              <AffectSliders
                heading="Before the AI reads your entry"
                note="Rate how you feel right now. Your own rating is saved first, and the AI never sees it, so the result can't influence you."
                value={self} onChange={setSelf}
              />
              <button onClick={() => setSkipSelf(!skipSelf)} style={{ background: "none", border: "none", color: skipSelf ? "#059669" : "#9CA3AF", cursor: "pointer", fontSize: "13px", fontFamily: "Inter, sans-serif", padding: 0 }}>
                {skipSelf ? "✓ Skipping the self-rating (tap to undo)" : "Skip the self-rating"}
              </button>
            </div>

            {error && <div style={{ background: "#FEE2E2", color: "#DC2626", padding: "14px 18px", borderRadius: "12px", marginBottom: "20px", fontSize: "14px" }}>{error}</div>}

            <button onClick={handleAnalyze} disabled={loading || !canGo} className="btn-primary"
              style={{ width: "100%", fontSize: "16px", padding: "16px", opacity: canGo ? 1 : 0.6 }}>
              {loading ? "✨ Reading your entry..." : canGo ? "Analyze my emotions →" : "Write a little and move both sliders to continue"}
            </button>
          </>
        ) : (
          <>
            <div style={{ textAlign: "center", marginBottom: "32px" }}>
              <h1 style={{ fontFamily: "'Playfair Display', serif", fontSize: "34px", fontWeight: "700", color: "#1C1C2E", marginBottom: "6px" }}>Your Emotional Analysis</h1>
              <p style={{ color: "#6B7280" }}>A tentative reading of your words{result.inputMethod === "voice" ? " (captured by voice 🎤)" : ""}</p>
            </div>

            {result.safetyFlag && (
              <div style={{ ...card, background: "#FEF3C7", border: "1.5px solid #F59E0B", boxShadow: "none" }}>
                <p style={{ fontSize: "15px", color: "#92400E", lineHeight: 1.8, margin: 0 }}>
                  💛 Some of what you wrote sounds very heavy. You deserve support from a real person. If you might act on these thoughts or feel unsafe, please call <strong>112</strong> (emergency) or <strong>Tele-MANAS 14416</strong> (free, 24/7, India), or ask someone you trust to be with you. This app is a reflection tool, not a crisis service.
                </p>
              </div>
            )}

            <div style={{ background: result.emotionColor || "#7C3AED", borderRadius: "24px", padding: "44px", textAlign: "center", marginBottom: "20px", boxShadow: "0 12px 40px " + (result.emotionColor || "#7C3AED") + "44" }}>
              <div style={{ fontSize: "68px", marginBottom: "12px" }}>{emoji(result.primaryEmotion)}</div>
              <h2 style={{ fontFamily: "'Playfair Display', serif", fontSize: "40px", fontWeight: "700", color: "white", marginBottom: "8px" }}>{result.primaryEmotion}</h2>
              {result.secondaryEmotion && <p style={{ color: "rgba(255,255,255,0.85)", fontSize: "14px", margin: "0 0 12px" }}>with a hint of {result.secondaryEmotion.toLowerCase()}</p>}
              <div style={{ background: "rgba(255,255,255,0.2)", borderRadius: "20px", padding: "6px 20px", display: "inline-block", color: "white", fontSize: "15px", marginBottom: "20px" }}>Intensity: {result.intensity}/10</div>
              <p style={{ color: "rgba(255,255,255,0.92)", fontSize: "16px", lineHeight: 1.8, maxWidth: "520px", margin: "0 auto" }}>{result.explanation}</p>
            </div>

            {result.evidence?.length > 0 && (
              <div style={card}>
                <h3 style={h3}>Why this reading</h3>
                <p style={{ fontSize: "13px", color: "#9CA3AF", margin: "0 0 12px" }}>Phrases from your own writing that point this way:</p>
                <div style={{ display: "flex", flexWrap: "wrap", gap: "10px" }}>
                  {result.evidence.map((e, i) => (
                    <span key={i} style={{ background: "#FEF3C7", color: "#92400E", padding: "8px 16px", borderRadius: "14px", fontSize: "14px", fontStyle: "italic" }}>"{e}"</span>
                  ))}
                </div>
              </div>
            )}

            <div style={card}>
              <h3 style={h3}>Does this fit?</h3>
              {!feedback ? (
                <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
                  {[["fit", "Yes, that fits"], ["partly", "Partly"], ["no", "Not really"]].map(([v, l]) => (
                    <button key={v} className="btn-secondary" style={{ padding: "10px 20px", fontSize: "14px" }} onClick={() => (v === "fit" ? sendFeedback("fit") : setFeedback({ fit: v, label: null, picking: true }))}>{l}</button>
                  ))}
                </div>
              ) : feedback.picking ? (
                <>
                  <p style={{ fontSize: "14px", color: "#6B7280", margin: "0 0 12px" }}>Which word is closer? (optional)</p>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
                    {EMOTION_LABELS.map((l) => (
                      <button key={l} onClick={() => sendFeedback(feedback.fit, l)} style={{ padding: "6px 14px", borderRadius: "20px", border: "1.5px solid #E5E7EB", background: "white", cursor: "pointer", fontSize: "13px", fontFamily: "Inter, sans-serif", color: "#374151" }}>{l}</button>
                    ))}
                  </div>
                  <button onClick={() => sendFeedback(feedback.fit)} style={{ marginTop: "12px", background: "none", border: "none", color: "#9CA3AF", cursor: "pointer", fontSize: "13px", fontFamily: "Inter, sans-serif" }}>Skip</button>
                </>
              ) : (
                <p style={{ fontSize: "14px", color: "#059669", margin: 0 }}>Thank you. Your feedback helps measure how accurate these readings are.</p>
              )}
            </div>

            <div style={card}>
              <h3 style={h3}>Emotional keywords</h3>
              <div style={{ display: "flex", flexWrap: "wrap", gap: "10px" }}>
                {(result.keywords || []).map((kw, i) => <span key={i} style={{ background: "#EDE9FE", color: "#7C3AED", padding: "8px 18px", borderRadius: "20px", fontSize: "14px", fontWeight: "500" }}>{kw}</span>)}
              </div>
            </div>

            <div style={{ ...card, background: "linear-gradient(135deg, #CCFBF1, #EDE9FE)", boxShadow: "none" }}>
              <h3 style={h3}>💚 Wellness note</h3>
              <p style={{ color: "#374151", fontSize: "16px", lineHeight: 1.7, margin: 0 }}>{result.mentalHealthNote}</p>
            </div>

            <button onClick={() => router.push("/journal/psych/image")} className="btn-primary" style={{ width: "100%", fontSize: "16px", padding: "16px" }}>Continue to Image Reaction →</button>
          </>
        )}
      </div>
    </div>
  );
}