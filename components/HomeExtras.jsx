'use client';
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { auth } from "@/lib/firebase";
import { onAuthStateChanged } from "firebase/auth";
import { getUserSessions, formatSession } from "@/lib/db";
import { computeRhythm, pickNudge } from "@/lib/habits";

const card = { background: "white", borderRadius: "20px", padding: "24px", boxShadow: "0 2px 12px rgba(0,0,0,0.05)" };

export default function HomeExtras() {
  const router = useRouter();
  const [sessions, setSessions] = useState(null);
  const [uid, setUid] = useState(null);
  const [dismissed, setDismissed] = useState(false);
  const [plan, setPlan] = useState(null);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (u) => {
      if (!u) return;
      setUid(u.uid);
      try {
        const rows = await getUserSessions(u.uid);
        setSessions(rows.map(formatSession));
      } catch (e) {
        setSessions([]);
      }
      try {
        setDismissed(localStorage.getItem("neuchromatic_nudge_dismissed_" + u.uid) === new Date().toDateString());
        const p = localStorage.getItem("neuchromatic_habit_" + u.uid);
        if (p) setPlan(JSON.parse(p));
      } catch (e) {}
    });
    return () => unsub();
  }, []);

  if (sessions === null) return null;

  const rhythm = computeRhythm(sessions);
  const nudge = pickNudge(sessions);

  const dismiss = () => {
    setDismissed(true);
    try { localStorage.setItem("neuchromatic_nudge_dismissed_" + uid, new Date().toDateString()); } catch (e) {}
  };

  return (
    <div style={{ maxWidth: "900px", margin: "0 auto 32px", padding: "0 24px", display: "flex", flexDirection: "column", gap: "16px" }}>
      {nudge && !dismissed && (
        <div style={{ ...card, borderLeft: "4px solid #7C3AED", display: "flex", gap: "16px", alignItems: "center", flexWrap: "wrap" }}>
          <div style={{ flex: 1, minWidth: "240px" }}>
            <p style={{ fontSize: "12px", fontWeight: "700", letterSpacing: "1px", color: "#7C3AED", margin: "0 0 4px" }}>{nudge.title.toUpperCase()}</p>
            <p style={{ fontSize: "14px", color: "#374151", lineHeight: 1.7, margin: 0 }}>{nudge.text}</p>
          </div>
          <button className="btn-primary" style={{ padding: "10px 20px", fontSize: "14px" }} onClick={() => router.push(nudge.href)}>{nudge.cta}</button>
          <button onClick={dismiss} style={{ background: "none", border: "none", color: "#9CA3AF", cursor: "pointer", fontSize: "13px", fontFamily: "Inter, sans-serif" }}>Not now</button>
        </div>
      )}

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: "16px" }}>
        <div
          onClick={() => router.push("/checkin")}
          style={{ ...card, background: "linear-gradient(135deg, #7C3AED, #0D9488)", color: "white", cursor: "pointer" }}
        >
          <div style={{ fontSize: "32px", marginBottom: "8px" }}>⚡</div>
          <h3 style={{ fontFamily: "'Playfair Display', serif", fontSize: "22px", margin: "0 0 6px" }}>60-second check-in</h3>
          <p style={{ fontSize: "14px", opacity: 0.9, lineHeight: 1.6, margin: "0 0 14px" }}>
            Busy day? Log how you feel in under a minute. It still counts toward your patterns.
          </p>
          <span style={{ background: "rgba(255,255,255,0.2)", padding: "8px 16px", borderRadius: "10px", fontSize: "14px", fontWeight: "500" }}>Start →</span>
        </div>

        <div style={card}>
          <h3 style={{ fontFamily: "'Playfair Display', serif", fontSize: "18px", color: "#1C1C2E", margin: "0 0 12px" }}>Your reflection rhythm</h3>
          <div style={{ display: "flex", gap: "8px", marginBottom: "12px" }}>
            {rhythm.last7.map((d) => (
              <div key={d.key} style={{ textAlign: "center" }}>
                <div style={{
                  width: "28px", height: "28px", borderRadius: "50%",
                  background: d.active ? "linear-gradient(135deg, #7C3AED, #0D9488)" : "#E5E7EB",
                  outline: d.isToday ? "2px solid #7C3AED" : "none", outlineOffset: "2px"
                }} />
                <span style={{ fontSize: "10px", color: "#9CA3AF" }}>{d.label}</span>
              </div>
            ))}
          </div>
          <p style={{ fontSize: "14px", color: "#374151", margin: "0 0 4px" }}>
            <strong>{rhythm.active14}</strong> reflection day{rhythm.active14 === 1 ? "" : "s"} in the last 14
          </p>
          <p style={{ fontSize: "12px", color: "#9CA3AF", margin: 0, lineHeight: 1.6 }}>
            {rhythm.total} reflection{rhythm.total === 1 ? "" : "s"} so far
            {rhythm.nextMilestone ? " · next milestone at " + rhythm.nextMilestone : " · every milestone reached"}.
            No streaks to break: missed days never reset anything.
          </p>
        </div>
      </div>

      {plan && (
        <div style={{ ...card, background: "#EDE9FE" }}>
          <p style={{ fontSize: "12px", fontWeight: "700", color: "#7C3AED", letterSpacing: "1px", margin: "0 0 4px" }}>YOUR SMALL STEP</p>
          <p style={{ fontSize: "14px", color: "#374151", lineHeight: 1.7, margin: 0 }}>{plan.text}</p>
        </div>
      )}
    </div>
  );
}