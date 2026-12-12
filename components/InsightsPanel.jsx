'use client';
import {
  computeConsistency, computeConfidence, computeBaseline,
  computeReliability, exportCSV, emotionColor, isMicro
} from "@/lib/analytics";

const card = { background: "white", borderRadius: "20px", padding: "28px", boxShadow: "0 2px 12px rgba(0,0,0,0.05)" };

const levelStyle = {
  aligned: { bg: "#D1FAE5", text: "#059669", label: "Aligned" },
  mixed: { bg: "#FEF3C7", text: "#D97706", label: "Mixed" },
  conflicting: { bg: "#FEE2E2", text: "#DC2626", label: "Conflicting signals" },
  insufficient: { bg: "#F3F4F6", text: "#6B7280", label: "Not enough modalities" },
};

export default function InsightsPanel({ sessions }) {
  if (!sessions || sessions.length === 0) return null;

  const latest = [...sessions].reverse().find((s) => !isMicro(s)) || sessions[sessions.length - 1];
  const consistency = computeConsistency(latest);
  const confidence = computeConfidence(latest);
  const baseline = computeBaseline(sessions);
  const reliability = computeReliability(sessions);

  const allCons = sessions.map(computeConsistency).filter((c) => c.score !== null);
  const avgCons = allCons.length ? Math.round((allCons.reduce((a, c) => a + c.score, 0) / allCons.length) * 100) : null;
  const ls = levelStyle[consistency.level];

  const handleDownload = () => {
    const blob = new Blob([exportCSV(sessions)], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "neuchromatic_sessions.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const baselineMsg = {
    above: "Your latest intensity is higher than your usual range. Worth noticing what was different.",
    below: "Your latest intensity is lower than your usual range. Worth noticing what helped.",
    typical: "Your latest intensity sits within your usual range.",
  };

  return (
    <div style={card}>
      <h3 style={{ fontFamily: "'Playfair Display', serif", fontSize: "20px", color: "#1C1C2E", margin: "0 0 4px" }}>
        🔬 Cross-Modal Insights
      </h3>
      <p style={{ fontSize: "13px", color: "#9CA3AF", margin: "0 0 24px" }}>
        Wellness indicators for self-reflection. Not a clinical assessment.
      </p>

      {/* Top stats */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "14px", marginBottom: "20px" }}>
        <div style={{ background: ls.bg, borderRadius: "14px", padding: "16px", textAlign: "center" }}>
          <p style={{ fontSize: "11px", color: ls.text, fontWeight: "600", marginBottom: "6px" }}>LATEST SESSION</p>
          <p style={{ fontSize: "16px", fontWeight: "700", color: ls.text }}>{ls.label}</p>
          {consistency.score !== null && (
            <p style={{ fontSize: "12px", color: ls.text, marginTop: "4px" }}>{Math.round(consistency.score * 100)}% agreement</p>
          )}
        </div>
        <div style={{ background: "#EDE9FE", borderRadius: "14px", padding: "16px", textAlign: "center" }}>
          <p style={{ fontSize: "11px", color: "#7C3AED", fontWeight: "600", marginBottom: "6px" }}>CONFIDENCE</p>
          <p style={{ fontSize: "22px", fontWeight: "700", color: "#7C3AED" }}>{confidence.pct}%</p>
          <p style={{ fontSize: "12px", color: "#7C3AED" }}>{confidence.level}</p>
        </div>
        <div style={{ background: "#CCFBF1", borderRadius: "14px", padding: "16px", textAlign: "center" }}>
          <p style={{ fontSize: "11px", color: "#0D9488", fontWeight: "600", marginBottom: "6px" }}>AVG CONSISTENCY</p>
          <p style={{ fontSize: "22px", fontWeight: "700", color: "#0D9488" }}>{avgCons === null ? "—" : avgCons + "%"}</p>
          <p style={{ fontSize: "12px", color: "#0D9488" }}>across {allCons.length} session{allCons.length === 1 ? "" : "s"}</p>
        </div>
      </div>

      {/* Modality chips */}
      <div style={{ display: "flex", flexWrap: "wrap", gap: "10px", marginBottom: "16px" }}>
        {consistency.modalities.map((m) => (
          <span key={m.key} style={{
            background: emotionColor(m.emotion) + "22", color: emotionColor(m.emotion),
            padding: "6px 14px", borderRadius: "20px", fontSize: "13px", fontWeight: "600", textTransform: "capitalize"
          }}>{m.label}: {m.emotion}</span>
        ))}
      </div>

      {consistency.conflicts.length > 0 && (
        <div style={{ background: "#FEF2F2", borderRadius: "12px", padding: "14px 18px", marginBottom: "20px" }}>
          <p style={{ fontSize: "13px", fontWeight: "600", color: "#DC2626", marginBottom: "6px" }}>Where your modalities disagree</p>
          {consistency.conflicts.map((c, i) => (
            <p key={i} style={{ fontSize: "13px", color: "#7F1D1D", margin: "2px 0" }}>• {c}</p>
          ))}
          <p style={{ fontSize: "12px", color: "#9CA3AF", marginTop: "8px" }}>
            Different ways of expressing yourself can reveal different layers. This is a cue to reflect, not a problem.
          </p>
        </div>
      )}

      {/* Baseline */}
      <div style={{ borderTop: "1px solid #F3F4F6", paddingTop: "20px", marginBottom: "20px" }}>
        <h4 style={{ fontSize: "15px", fontWeight: "600", color: "#1C1C2E", marginBottom: "10px" }}>Your personal baseline</h4>
        {baseline.ready ? (
          <>
            <p style={{ fontSize: "14px", color: "#374151", lineHeight: 1.7 }}>
              Usual intensity: <strong>{baseline.mean.toFixed(1)}</strong> (± {baseline.sd.toFixed(1)}).
              Latest: <strong>{baseline.latest}</strong>. {baselineMsg[baseline.flag]}
            </p>
            {baseline.themes.length > 0 && (
              <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", marginTop: "10px" }}>
                <span style={{ fontSize: "12px", color: "#9CA3AF", alignSelf: "center" }}>Recurring themes:</span>
                {baseline.themes.map((t) => (
                  <span key={t} style={{ background: "#EDE9FE", color: "#7C3AED", padding: "4px 12px", borderRadius: "20px", fontSize: "12px" }}>{t}</span>
                ))}
              </div>
            )}
          </>
        ) : (
          <p style={{ fontSize: "14px", color: "#9CA3AF" }}>
            Complete {baseline.needed} more session{baseline.needed === 1 ? "" : "s"} to unlock your personal baseline.
          </p>
        )}
      </div>

      {/* Reliability */}
      <div style={{ borderTop: "1px solid #F3F4F6", paddingTop: "20px", marginBottom: "20px" }}>
        <h4 style={{ fontSize: "15px", fontWeight: "600", color: "#1C1C2E", marginBottom: "4px" }}>Modality weighting</h4>
        <p style={{ fontSize: "12px", color: "#9CA3AF", marginBottom: "14px" }}>
          Based on how often you complete each step and how well it agrees with your other responses.
        </p>
        {reliability.map((r) => (
          <div key={r.key} style={{ marginBottom: "10px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: "13px", color: "#374151", marginBottom: "4px" }}>
              <span>{r.label}</span>
              <span>{Math.round(r.weight * 100)}% weight · {Math.round(r.completion * 100)}% completed</span>
            </div>
            <div style={{ background: "#F3F4F6", borderRadius: "10px", height: "8px", overflow: "hidden" }}>
              <div style={{ width: Math.round(r.weight * 100) + "%", height: "100%", background: "linear-gradient(90deg, #7C3AED, #0D9488)" }} />
            </div>
          </div>
        ))}
      </div>

      <div style={{ textAlign: "right" }}>
        <button onClick={handleDownload} className="btn-secondary" style={{ fontSize: "13px", padding: "10px 20px" }}>
          ⬇️ Download research data (CSV)
        </button>
      </div>
    </div>
  );
}