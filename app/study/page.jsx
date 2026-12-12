'use client';
import { useEffect, useState } from "react";
import { auth } from "@/lib/firebase";
import { onAuthStateChanged } from "firebase/auth";
import { useRouter } from "next/navigation";
import { getRecords, saveRecord } from "@/lib/db";

const card = { background: "white", borderRadius: "20px", padding: "28px", boxShadow: "0 2px 12px rgba(0,0,0,0.05)", marginBottom: "20px" };
const h2 = { fontFamily: "'Playfair Display', serif", fontSize: "22px", color: "#1C1C2E", margin: "0 0 12px" };
const li = { fontSize: "14px", color: "#374151", lineHeight: 1.8 };

const ITEMS = [
  "I have felt cheerful and in good spirits",
  "I have felt calm and relaxed",
  "I have felt active and vigorous",
  "I woke up feeling fresh and rested",
  "My daily life has been filled with things that interest me",
];
const OPTIONS = [[5, "All of the time"], [4, "Most of the time"], [3, "More than half"], [2, "Less than half"], [1, "Some of the time"], [0, "At no time"]];

export default function StudyPage() {
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [consent, setConsent] = useState(null);
  const [who, setWho] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [adult, setAdult] = useState(false);
  const [understand, setUnderstand] = useState(false);
  const [answers, setAnswers] = useState([null, null, null, null, null]);
  const [lastScore, setLastScore] = useState(null);
  const [err, setErr] = useState("");

  const load = async () => {
    const c = await getRecords("consent");
    setConsent(c[c.length - 1] || null);
    setWho(await getRecords("who5"));
    setLoading(false);
  };

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      if (!u) router.push("/login");
      else { setUser(u); load(); }
    });
    return () => unsub();
  }, []);

  const joined = consent?.data?.researchUse === true;

  const setParticipation = async (on) => {
    setBusy(true); setErr("");
    try {
      await saveRecord("consent", { researchUse: on, adult: true, version: "v1" });
      await load();
    } catch (e) { setErr("Could not save your choice. Please try again."); }
    setBusy(false);
  };

  const submitWho = async () => {
    setBusy(true); setErr("");
    try {
      await saveRecord("who5", { answers });
      setLastScore(answers.reduce((s, x) => s + x, 0) * 4);
      setAnswers([null, null, null, null, null]);
      await load();
    } catch (e) { setErr("Could not save your answers. Please try again."); }
    setBusy(false);
  };

  if (!user || loading) return null;
  const lw = who[who.length - 1];
  const daysSince = lw ? Math.floor((Date.now() - new Date(lw.created_at).getTime()) / 86400000) : null;

  return (
    <div style={{ minHeight: "100vh", background: "#FDFBF7", fontFamily: "'Inter', sans-serif" }}>
      <nav style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "20px 48px", background: "white", borderBottom: "1px solid #F3F4F6" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "10px", cursor: "pointer" }} onClick={() => router.push("/dashboard")}>
          <span style={{ fontSize: "24px" }}>🧠</span>
          <span style={{ fontFamily: "'Playfair Display', serif", fontSize: "20px", fontWeight: "700", background: "linear-gradient(135deg, #7C3AED, #0D9488)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}>NeuChromatic</span>
        </div>
        <button onClick={() => router.push("/dashboard")} style={{ background: "none", border: "1.5px solid #E5E7EB", borderRadius: "10px", padding: "8px 18px", cursor: "pointer", fontSize: "14px", color: "#6B7280", fontFamily: "Inter, sans-serif" }}>← Back</button>
      </nav>

      <div style={{ maxWidth: "720px", margin: "0 auto", padding: "48px 24px" }}>
        <h1 style={{ fontFamily: "'Playfair Display', serif", fontSize: "36px", color: "#1C1C2E", marginBottom: "8px" }}>Research pilot</h1>
        <p style={{ color: "#6B7280", marginBottom: "28px", lineHeight: 1.7 }}>Optional. You can use NeuChromatic fully without taking part.</p>

        {err && <div style={{ background: "#FEE2E2", color: "#DC2626", padding: "12px 16px", borderRadius: "12px", marginBottom: "16px", fontSize: "14px" }}>{err}</div>}

        <div style={card}>
          <h2 style={h2}>What this study is about</h2>
          <p style={li}>We are studying whether combining four ways of expressing feelings (writing, an image reaction, a drawing and a colour exercise) lets an AI read emotion more accurately than writing alone, using your own ratings as the reference. It is a student research project, not a clinical trial.</p>
          <ul style={{ ...li, paddingLeft: "20px", marginTop: "10px" }}>
            <li><strong>What you do:</strong> use the app as you normally would for a few weeks, rate how you feel with two sliders before and after sessions, and answer a 5-question wellbeing check about once a week.</li>
            <li><strong>What researchers receive:</strong> only labels and numbers (emotion labels, intensities, slider ratings, drawing-activity counts such as stroke count and time, wellbeing scores), linked to a scrambled code. <strong>Never</strong> your name, email, journal text, drawings, chat messages or descriptions.</li>
            <li><strong>Voluntary:</strong> you can withdraw at any time below. After withdrawal, nothing new is shared. Results already included in an analysis or publication cannot be pulled back, though they contain no identifying information.</li>
            <li><strong>Risks:</strong> reflecting on feelings can sometimes be uncomfortable. This is a self-reflection tool, not therapy or medical advice.</li>
            <li><strong>Important:</strong> researchers cannot see who you are and <strong>cannot respond if you are struggling</strong>. If you feel unsafe, call 112 or Tele-MANAS (14416, free, 24/7, India), or talk to someone you trust.</li>
            <li><strong>Who can take part:</strong> adults (18+) only.</li>
          </ul>
          <p style={{ ...li, marginTop: "10px", color: "#9CA3AF", fontSize: "12px" }}>Draft information sheet v1. Contact and ethics-approval details to be added by the research team.</p>
        </div>

        {!joined ? (
          <div style={card}>
            <h2 style={h2}>Take part?</h2>
            {consent && <p style={{ ...li, color: "#6B7280" }}>You are currently not taking part. You can join at any time.</p>}
            <label style={{ display: "flex", gap: "10px", alignItems: "flex-start", margin: "12px 0", cursor: "pointer", ...li }}>
              <input type="checkbox" checked={adult} onChange={(e) => setAdult(e.target.checked)} style={{ marginTop: "5px" }} />
              <span>I am 18 years old or older.</span>
            </label>
            <label style={{ display: "flex", gap: "10px", alignItems: "flex-start", margin: "12px 0 18px", cursor: "pointer", ...li }}>
              <input type="checkbox" checked={understand} onChange={(e) => setUnderstand(e.target.checked)} style={{ marginTop: "5px" }} />
              <span>I have read the information above, I understand what data is shared, and I agree to take part voluntarily.</span>
            </label>
            <button className="btn-primary" disabled={!adult || !understand || busy} onClick={() => setParticipation(true)} style={{ padding: "12px 28px", opacity: adult && understand ? 1 : 0.5 }}>
              {busy ? "Saving..." : "Join the research pilot"}
            </button>
          </div>
        ) : (
          <>
            <div style={card}>
              <h2 style={h2}>You are taking part 💜</h2>
              <p style={li}>Since {new Date(consent.created_at).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" })}. Only data from after that date is included.</p>
              <button onClick={() => setParticipation(false)} disabled={busy} style={{ marginTop: "12px", background: "#FEF2F2", border: "1.5px solid #FCA5A5", color: "#DC2626", padding: "9px 20px", borderRadius: "10px", cursor: "pointer", fontSize: "14px", fontFamily: "Inter, sans-serif" }}>
                Withdraw from the study
              </button>
            </div>

            <div style={card}>
              <h2 style={h2}>Weekly wellbeing check (WHO-5)</h2>
              <p style={{ ...li, color: "#6B7280" }}>
                {daysSince === null ? "No check yet." : "Last completed " + (daysSince === 0 ? "today" : daysSince + " day" + (daysSince === 1 ? "" : "s") + " ago") + "."} Over the <strong>last two weeks</strong>:
              </p>
              {lastScore !== null && (
                <div style={{ background: "#EDE9FE", borderRadius: "12px", padding: "14px 18px", margin: "12px 0" }}>
                  <p style={{ margin: 0, fontSize: "14px", color: "#374151", lineHeight: 1.7 }}>
                    Thank you. Your score is <strong>{lastScore}/100</strong>. Higher means better recent wellbeing.
                    {lastScore < 50 && " This is on the lower side. This check cannot say why, but talking to someone you trust or a qualified professional can help. Tele-MANAS: 14416 (free, 24/7, India)."}
                  </p>
                </div>
              )}
              {ITEMS.map((text, i) => (
                <div key={i} style={{ margin: "16px 0" }}>
                  <p style={{ fontSize: "14px", fontWeight: "600", color: "#1C1C2E", margin: "0 0 8px" }}>{i + 1}. {text}</p>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: "6px" }}>
                    {OPTIONS.map(([v, label]) => (
                      <button key={v} onClick={() => setAnswers((a) => a.map((x, j) => (j === i ? v : x)))} style={{
                        padding: "6px 12px", borderRadius: "20px", cursor: "pointer", fontSize: "12px", fontFamily: "Inter, sans-serif",
                        border: "1.5px solid " + (answers[i] === v ? "#7C3AED" : "#E5E7EB"),
                        background: answers[i] === v ? "#EDE9FE" : "white", color: answers[i] === v ? "#7C3AED" : "#6B7280",
                      }}>{label}</button>
                    ))}
                  </div>
                </div>
              ))}
              <button className="btn-primary" disabled={answers.some((a) => a === null) || busy} onClick={submitWho}
                style={{ padding: "12px 28px", opacity: answers.some((a) => a === null) ? 0.5 : 1 }}>
                {busy ? "Saving..." : "Submit"}
              </button>
              <p style={{ fontSize: "11px", color: "#9CA3AF", marginTop: "14px" }}>WHO-5 Well-Being Index, World Health Organization (1998). A wellbeing measure, not a diagnostic test.</p>
            </div>
          </>
        )}
      </div>
    </div>
  );
}