'use client';
import { useEffect, useState } from "react";
import { auth } from "@/lib/firebase";
import { onAuthStateChanged } from "firebase/auth";
import { useRouter } from "next/navigation";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from "recharts";
import { getUserSessions, getUserReport, saveReport, formatSession } from "@/lib/db";
import { slimSessions } from "@/lib/payload";
import { isMicro } from "@/lib/analytics";
import InsightsPanel from "@/components/InsightsPanel";
import ThenNow from "@/components/ThenNow";
import ReportText from "@/components/ReportText";
import DrawingGallery from "@/components/DrawingGallery";

const card = { background: "white", borderRadius: "20px", padding: "28px", boxShadow: "0 2px 12px rgba(0,0,0,0.05)" };
const h3s = { fontFamily: "'Playfair Display', serif", fontSize: "20px", color: "#1C1C2E", margin: "0 0 20px" };
const COLORS = ["#7C3AED", "#0D9488", "#EC4899", "#F59E0B", "#3B82F6", "#10B981", "#EF4444", "#6B7280"];
const day = (d) => (d ? new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "short" }) : "");

function safeGet(key) { try { return JSON.parse(localStorage.getItem(key) || "null"); } catch (e) { return null; } }
function safeSet(key, value) { try { localStorage.setItem(key, value); } catch (e) { console.log("cache skipped"); } }

export default function ReportsPage() {
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [all, setAll] = useState([]);
  const [report, setReport] = useState(null);
  const [generating, setGenerating] = useState(false);
  const [reportError, setReportError] = useState("");
  const [loadingData, setLoadingData] = useState(true);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (u) => {
      if (!u) { router.push("/login"); return; }
      setUser(u);
      setLoadingData(true);

      const fromDb = (await getUserSessions(u.uid)).map(formatSession);
      const dbIds = new Set(fromDb.map((s) => String(s.id)));
      const local = safeGet("neuchromatic_sessions_" + u.uid) || [];
      const localOnly = local.filter((s) => !dbIds.has(String(s.dbId || s.id)));
      const merged = [...fromDb, ...localOnly].sort((a, b) => new Date(a.date || 0) - new Date(b.date || 0));
      setAll(merged);

      const saved = await getUserReport(u.uid);
      if (saved?.report_text) setReport(saved.report_text);
      else {
        const lr = safeGet("neuchromatic_report_" + u.uid);
        if (lr?.report) setReport(lr.report);
      }
      setLoadingData(false);
    });
    return () => unsub();
  }, []);

  const full = all.filter((s) => !isMicro(s));
  const checkins = all.filter(isMicro);
  const intensities = all.map((s) => Number(s.emotion?.intensity)).filter((n) => n > 0);
  const avgIntensity = intensities.length ? (intensities.reduce((a, b) => a + b, 0) / intensities.length).toFixed(1) : "—";
  const counts = {};
  all.forEach((s) => { const e = s.emotion?.primaryEmotion || "Unknown"; counts[e] = (counts[e] || 0) + 1; });
  const top = Object.entries(counts).sort((a, b) => b[1] - a[1])[0]?.[0] || "—";
  const pieData = Object.entries(counts).map(([name, value]) => ({ name, value }));
  const timeline = all
    .map((s, i) => ({ name: "#" + (i + 1), date: s.date, intensity: Number(s.emotion?.intensity) || null, emotion: s.emotion?.primaryEmotion, kind: isMicro(s) ? "check-in" : "session" }))
    .filter((d) => d.intensity);

  const generateReport = async () => {
    setGenerating(true);
    setReportError("");
    try {
      const res = await fetch("/api/chatbot", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: [], context: { sessions: slimSessions(all) }, questionNumber: 98 }),
      });
      const data = await res.json();
      if (!data.success || !data.message) throw new Error("no report");
      setReport(data.message);
      await saveReport(user.uid, data.message, all.length);
      safeSet("neuchromatic_report_" + user.uid, JSON.stringify({ report: data.message, generatedAt: new Date().toISOString(), sessionCount: all.length }));
    } catch (e) {
      setReportError("Could not generate the report right now. Please try again in a moment.");
    } finally {
      setGenerating(false);
    }
  };

  if (loadingData) {
    return (
      <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", background: "#FDFBF7", flexDirection: "column", gap: "16px" }}>
        <div style={{ width: "48px", height: "48px", border: "3px solid #EDE9FE", borderTop: "3px solid #7C3AED", borderRadius: "50%", animation: "spin 1s linear infinite" }} />
        <style>{"@keyframes spin { to { transform: rotate(360deg); } }"}</style>
        <p style={{ color: "#6B7280", fontFamily: "Inter, sans-serif" }}>Loading your data...</p>
      </div>
    );
  }

  return (
    <div style={{ minHeight: "100vh", background: "#FDFBF7", fontFamily: "'Inter', sans-serif" }}>
      <nav style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "20px 48px", background: "white", borderBottom: "1px solid #F3F4F6" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "10px", cursor: "pointer" }} onClick={() => router.push("/dashboard")}>
          <span style={{ fontSize: "24px" }}>🧠</span>
          <span style={{ fontFamily: "'Playfair Display', serif", fontSize: "20px", fontWeight: "700", background: "linear-gradient(135deg, #7C3AED, #0D9488)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}>NeuChromatic</span>
        </div>
        <button onClick={() => router.push("/dashboard")} style={{ background: "none", border: "1.5px solid #E5E7EB", borderRadius: "10px", padding: "8px 18px", cursor: "pointer", fontSize: "14px", color: "#6B7280", fontFamily: "Inter, sans-serif" }}>← Back</button>
      </nav>

      <div style={{ maxWidth: "1000px", margin: "0 auto", padding: "56px 24px" }}>
        <div style={{ textAlign: "center", marginBottom: "40px" }}>
          <p style={{ fontSize: "13px", fontWeight: "600", letterSpacing: "2px", color: "#7C3AED", textTransform: "uppercase", marginBottom: "12px" }}>Mental wellness</p>
          <h1 style={{ fontFamily: "'Playfair Display', serif", fontSize: "40px", fontWeight: "700", color: "#1C1C2E", marginBottom: "10px" }}>Your Wellness Report</h1>
          <p style={{ color: "#6B7280", fontSize: "16px" }}>
            {all.length === 0 ? "Complete a session or a quick check-in to see your report here." : full.length + " full session" + (full.length === 1 ? "" : "s") + " and " + checkins.length + " quick check-in" + (checkins.length === 1 ? "" : "s")}
          </p>
        </div>

        {all.length === 0 ? (
          <div style={{ ...card, textAlign: "center", padding: "72px 40px" }}>
            <div style={{ fontSize: "60px", marginBottom: "20px" }}>📊</div>
            <h2 style={{ fontFamily: "'Playfair Display', serif", fontSize: "24px", color: "#1C1C2E", marginBottom: "10px" }}>Nothing here yet</h2>
            <p style={{ color: "#6B7280", marginBottom: "28px" }}>Start with a full session, or take a 60-second check-in.</p>
            <div style={{ display: "flex", gap: "12px", justifyContent: "center", flexWrap: "wrap" }}>
              <button onClick={() => router.push("/journal")} className="btn-primary">Start journaling →</button>
              <button onClick={() => router.push("/checkin")} className="btn-secondary">Quick check-in</button>
            </div>
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: "28px" }}>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "16px" }}>
              {[
                { l: "Full sessions", v: full.length, i: "📔", c: "#7C3AED" },
                { l: "Quick check-ins", v: checkins.length, i: "⚡", c: "#0D9488" },
                { l: "Avg intensity", v: avgIntensity === "—" ? "—" : avgIntensity + "/10", i: "📈", c: "#F59E0B" },
                { l: "Most frequent", v: top, i: "💫", c: "#EC4899" },
              ].map((s) => (
                <div key={s.l} style={{ ...card, padding: "22px", textAlign: "center" }}>
                  <div style={{ fontSize: "28px", marginBottom: "6px" }}>{s.i}</div>
                  <div style={{ fontSize: "22px", fontWeight: "700", color: s.c, marginBottom: "2px" }}>{s.v}</div>
                  <div style={{ fontSize: "12px", color: "#6B7280" }}>{s.l}</div>
                </div>
              ))}
            </div>

            <ThenNow sessions={all} />
            <InsightsPanel sessions={all} />

            {full.length > 0 && (
              <div style={card}>
                <h3 style={h3s}>Session history</h3>
                <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                  {full.map((s, i) => (
                    <div key={i} style={{ display: "flex", alignItems: "center", gap: "16px", padding: "14px 18px", borderRadius: "12px", background: "#FAFAFA", border: "1px solid #F3F4F6" }}>
                      <div style={{ width: "36px", height: "36px", borderRadius: "50%", background: "linear-gradient(135deg, #7C3AED, #0D9488)", display: "flex", alignItems: "center", justifyContent: "center", color: "white", fontSize: "13px", fontWeight: "700", flexShrink: 0 }}>S{i + 1}</div>
                      <div style={{ flex: 1 }}>
                        <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "4px", flexWrap: "wrap" }}>
                          <span style={{ fontWeight: "600", fontSize: "15px", color: "#1C1C2E", textTransform: "capitalize" }}>{s.emotion?.primaryEmotion || "Unknown"}</span>
                          <span style={{ fontSize: "12px", background: "#EDE9FE", color: "#7C3AED", padding: "2px 10px", borderRadius: "20px" }}>Intensity {s.emotion?.intensity || "?"}/10</span>
                          {s.imageReaction?.emotion?.primaryEmotion && <span style={{ fontSize: "12px", background: "#FCE7F3", color: "#EC4899", padding: "2px 10px", borderRadius: "20px" }}>Image: {s.imageReaction.emotion.primaryEmotion}</span>}
                          {s.drawingAnalysis?.emotion && <span style={{ fontSize: "12px", background: "#FEF3C7", color: "#D97706", padding: "2px 10px", borderRadius: "20px" }}>Drawing: {s.drawingAnalysis.emotion}</span>}
                          {s.colorFill?.analysis?.emotion && <span style={{ fontSize: "12px", background: "#CCFBF1", color: "#0D9488", padding: "2px 10px", borderRadius: "20px" }}>Color: {s.colorFill.analysis.emotion}</span>}
                        </div>
                        {s.emotion?.keywords?.length > 0 && (
                          <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                            {s.emotion.keywords.map((kw, j) => <span key={j} style={{ fontSize: "11px", color: "#9CA3AF", background: "#F3F4F6", padding: "2px 8px", borderRadius: "10px" }}>{kw}</span>)}
                          </div>
                        )}
                      </div>
                      <span style={{ fontSize: "12px", color: "#9CA3AF", flexShrink: 0 }}>{day(s.date)}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {checkins.length > 0 && (
              <div style={card}>
                <h3 style={h3s}>⚡ Quick check-ins <span style={{ fontSize: "13px", color: "#9CA3AF", fontWeight: "400" }}>(latest {Math.min(8, checkins.length)} · self-rated)</span></h3>
                <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                  {checkins.slice(-8).reverse().map((s, i) => (
                    <div key={i} style={{ display: "flex", alignItems: "center", gap: "12px", padding: "12px 16px", borderRadius: "12px", background: "#FAFAFA", border: "1px solid #F3F4F6" }}>
                      <span style={{ width: "14px", height: "14px", borderRadius: "50%", background: s.emotion?.colorChoice?.hex || "#E5E7EB", flexShrink: 0 }} />
                      <span style={{ fontWeight: "600", fontSize: "14px", color: "#1C1C2E" }}>{s.emotion?.primaryEmotion}</span>
                      <span style={{ fontSize: "12px", background: "#CCFBF1", color: "#0D9488", padding: "2px 10px", borderRadius: "20px" }}>{s.emotion?.intensity}/10</span>
                      {s.journalText && <span style={{ fontSize: "12px", color: "#9CA3AF", flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>"{s.journalText}"</span>}
                      <span style={{ fontSize: "12px", color: "#9CA3AF", marginLeft: "auto" }}>{day(s.date)}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div style={card}>
              <h3 style={{ ...h3s, margin: "0 0 4px" }}>Mood intensity timeline</h3>
              <p style={{ fontSize: "12px", color: "#9CA3AF", margin: "0 0 20px" }}>
                <span style={{ color: "#7C3AED" }}>●</span> full session (AI-scored) · <span style={{ color: "#0D9488" }}>●</span> check-in (self-rated)
              </p>
              <ResponsiveContainer width="100%" height={240}>
                <LineChart data={timeline}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#F3F4F6" />
                  <XAxis dataKey="name" tick={{ fontSize: 12, fill: "#6B7280" }} />
                  <YAxis domain={[1, 10]} tick={{ fontSize: 12, fill: "#6B7280" }} />
                  <Tooltip
                    contentStyle={{ borderRadius: "12px", border: "none", boxShadow: "0 4px 20px rgba(0,0,0,0.1)" }}
                    formatter={(v) => [v + "/10", "Intensity"]}
                    labelFormatter={(l, p) => { const d = p?.[0]?.payload; return d ? (d.emotion || "") + " · " + d.kind + " · " + day(d.date) : l; }}
                  />
                  <Line type="monotone" dataKey="intensity" stroke="#C4B5FD" strokeWidth={2}
                    dot={(p) => <circle key={"d" + p.index} cx={p.cx} cy={p.cy} r={6} fill={p.payload.kind === "check-in" ? "#0D9488" : "#7C3AED"} stroke="white" strokeWidth={2} />}
                    activeDot={{ r: 8 }} />
                </LineChart>
              </ResponsiveContainer>
            </div>

            <div style={card}>
              <h3 style={h3s}>Emotion distribution</h3>
              <ResponsiveContainer width="100%" height={280}>
                <PieChart>
                  <Pie data={pieData} cx="50%" cy="50%" outerRadius={100} dataKey="value" label={({ name, percent }) => name + " " + (percent * 100).toFixed(0) + "%"}>
                    {pieData.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                  </Pie>
                  <Tooltip formatter={(v) => [v + " entr" + (v > 1 ? "ies" : "y"), "Count"]} />
                </PieChart>
              </ResponsiveContainer>
            </div>

            {full.length > 0 && (
              <div style={card}>
                <h3 style={{ ...h3s, margin: "0 0 4px" }}>Multimodal emotion comparison</h3>
                <p style={{ color: "#9CA3AF", fontSize: "13px", margin: "0 0 20px" }}>How each way of expressing yourself read in every full session</p>
                <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
                  {full.map((s, i) => (
                    <div key={i} style={{ padding: "16px", borderRadius: "12px", background: "#FAFAFA", border: "1px solid #F3F4F6" }}>
                      <p style={{ fontSize: "13px", fontWeight: "600", color: "#6B7280", margin: "0 0 10px" }}>Session {i + 1} · {day(s.date)}</p>
                      <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "10px" }}>
                        {[
                          { l: "✍️ Journal", v: s.emotion?.primaryEmotion, bg: "#EDE9FE", t: "#7C3AED" },
                          { l: "🖼️ Image", v: s.imageReaction?.emotion?.primaryEmotion, bg: "#FCE7F3", t: "#EC4899" },
                          { l: "🎨 Drawing", v: s.drawingAnalysis?.emotion, bg: "#FEF3C7", t: "#D97706" },
                          { l: "🌈 Color", v: s.colorFill?.analysis?.emotion, bg: "#CCFBF1", t: "#0D9488" },
                        ].map((m) => (
                          <div key={m.l} style={{ background: m.bg, borderRadius: "10px", padding: "10px 12px", textAlign: "center" }}>
                            <p style={{ fontSize: "11px", color: m.t, fontWeight: "600", margin: "0 0 4px" }}>{m.l}</p>
                            <p style={{ fontSize: "13px", color: m.t, fontWeight: "700", margin: 0, textTransform: "capitalize" }}>{m.v || "—"}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <DrawingGallery sessions={all} />

            <div style={card}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "20px", gap: "12px", flexWrap: "wrap" }}>
                <div>
                  <h3 style={{ fontFamily: "'Playfair Display', serif", fontSize: "20px", color: "#1C1C2E", margin: "0 0 4px" }}>🧠 Wellness Reflection Report</h3>
                  <p style={{ fontSize: "13px", color: "#9CA3AF", margin: 0 }}>AI-generated reflection on your patterns (not a diagnosis)</p>
                </div>
                {report && (
                  <button onClick={generateReport} disabled={generating} style={{ background: "none", border: "1.5px solid #7C3AED", borderRadius: "10px", padding: "8px 16px", cursor: "pointer", fontSize: "13px", color: "#7C3AED", fontFamily: "Inter, sans-serif" }}>
                    {generating ? "Regenerating..." : "↺ Regenerate"}
                  </button>
                )}
              </div>
              {reportError && <div style={{ background: "#FEE2E2", color: "#DC2626", padding: "12px 16px", borderRadius: "12px", marginBottom: "16px", fontSize: "14px" }}>{reportError}</div>}
              {report ? (
                <div style={{ background: "#FAFAFA", borderRadius: "14px", padding: "24px 28px", border: "1px solid #F3F4F6" }}>
                  <ReportText text={report} sessions={all} />
                </div>
              ) : (
                <div style={{ textAlign: "center", padding: "28px 20px" }}>
                  <div style={{ fontSize: "44px", marginBottom: "12px" }}>🔬</div>
                  <p style={{ color: "#6B7280", margin: "0 0 20px", fontSize: "15px" }}>Generate a reflection on everything you have logged so far.</p>
                  <button onClick={generateReport} disabled={generating} className="btn-primary" style={{ fontSize: "15px", padding: "14px 32px" }}>
                    {generating ? "⏳ Writing your report..." : "✨ Generate wellness report"}
                  </button>
                </div>
              )}
            </div>

            <div style={{ textAlign: "center", paddingBottom: "16px" }}>
              <button onClick={() => window.print()} className="btn-secondary">🖨️ Print / Save as PDF</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}