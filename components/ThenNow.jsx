'use client';
import { computeTrajectory } from "@/lib/trajectory";
import { FAMILIES } from "@/lib/analytics";

const card = { background: "white", borderRadius: "20px", padding: "28px", boxShadow: "0 2px 12px rgba(0,0,0,0.05)" };
const REGION_LABELS = { mind: "Mind", heart: "Heart", gut: "Gut feeling", hands: "Hands / Actions", feet: "Ground / Stability", outer: "Outer world" };
const fmt = (d) => (d ? new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "short" }) : "");

function Column({ title, data, accent }) {
  const fam = FAMILIES[data.domFam];
  return (
    <div style={{ flex: 1, minWidth: "220px", background: accent + "12", borderRadius: "16px", padding: "20px" }}>
      <p style={{ fontSize: "12px", fontWeight: "700", color: accent, letterSpacing: "1px", margin: "0 0 2px" }}>{title}</p>
      <p style={{ fontSize: "12px", color: "#9CA3AF", margin: "0 0 14px" }}>{fmt(data.from)} – {fmt(data.to)}</p>

      <p style={{ fontSize: "30px", fontWeight: "700", color: "#1C1C2E", margin: "0" }}>
        {data.avgIntensity === null ? "—" : data.avgIntensity.toFixed(1)}
        <span style={{ fontSize: "13px", color: "#9CA3AF", fontWeight: "400" }}> avg intensity</span>
      </p>

      <div style={{ margin: "12px 0" }}>
        <span style={{
          background: (fam ? fam.color : "#7C3AED") + "22", color: fam ? fam.color : "#7C3AED",
          padding: "4px 12px", borderRadius: "20px", fontSize: "13px", fontWeight: "600"
        }}>{fam ? fam.label : "Mixed"} mood most often</span>
      </div>

      {data.keywords.length > 0 && (
        <div style={{ display: "flex", flexWrap: "wrap", gap: "6px", marginBottom: "10px" }}>
          {data.keywords.map((k) => (
            <span key={k} style={{ background: "white", color: "#6B7280", padding: "3px 10px", borderRadius: "10px", fontSize: "12px" }}>{k}</span>
          ))}
        </div>
      )}

      <p style={{ fontSize: "13px", color: "#6B7280", margin: 0 }}>
        Cross-modal agreement: <strong>{data.avgConsistency === null ? "—" : Math.round(data.avgConsistency * 100) + "%"}</strong>
      </p>
    </div>
  );
}

export default function ThenNow({ sessions }) {
  const t = computeTrajectory(sessions);

  if (!t.ready) {
    return (
      <div style={card}>
        <h3 style={{ fontFamily: "'Playfair Display', serif", fontSize: "20px", color: "#1C1C2E", margin: "0 0 6px" }}>⏳ Then vs. Now</h3>
        <p style={{ fontSize: "14px", color: "#9CA3AF", margin: 0 }}>
          Add {t.needed} more session{t.needed === 1 ? "" : "s"} or check-in{t.needed === 1 ? "" : "s"} to compare how things have moved.
        </p>
      </div>
    );
  }

  const { earlier, recent } = t;
  const delta = earlier.avgIntensity !== null && recent.avgIntensity !== null ? recent.avgIntensity - earlier.avgIntensity : null;
  const message =
    delta === null ? "" :
    Math.abs(delta) < 0.5 ? "Your intensity has stayed about the same between these two periods." :
    delta < 0 ? "Your recent entries tend to feel less intense than your earlier ones." :
    "Your recent entries tend to feel more intense than your earlier ones. Worth noticing what has changed.";

  const changed = Object.keys(earlier.regions).filter((r) => recent.regions[r] && recent.regions[r] !== earlier.regions[r]);

  return (
    <div style={card}>
      <h3 style={{ fontFamily: "'Playfair Display', serif", fontSize: "20px", color: "#1C1C2E", margin: "0 0 4px" }}>⏳ Then vs. Now</h3>
      <p style={{ fontSize: "13px", color: "#9CA3AF", margin: "0 0 20px" }}>
        Your first {t.size} entries compared with your latest {t.size}. Neither is better. This only shows movement.
      </p>

      <div style={{ display: "flex", gap: "14px", flexWrap: "wrap", marginBottom: "16px" }}>
        <Column title="EARLIER" data={earlier} accent="#7C3AED" />
        <Column title="RECENT" data={recent} accent="#0D9488" />
      </div>

      {message && <p style={{ fontSize: "14px", color: "#374151", lineHeight: 1.7, margin: "0 0 12px" }}>{message}</p>}

      {changed.length > 0 && (
        <div style={{ marginBottom: "16px" }}>
          <p style={{ fontSize: "13px", fontWeight: "600", color: "#1C1C2E", margin: "0 0 6px" }}>Body-map shifts</p>
          {changed.map((r) => (
            <p key={r} style={{ fontSize: "13px", color: "#6B7280", margin: "2px 0" }}>
              {REGION_LABELS[r] || r}: {earlier.regions[r]} → {recent.regions[r]}
            </p>
          ))}
        </div>
      )}

      {(earlier.drawing || recent.drawing) && (
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "14px" }}>
          {[{ l: "Earlier drawing", d: earlier.drawing }, { l: "Recent drawing", d: recent.drawing }].map((x) => (
            <div key={x.l} style={{ borderRadius: "12px", overflow: "hidden", border: "1px solid #F3F4F6" }}>
              {x.d ? (
                <img src={x.d.drawing} alt={x.l} style={{ width: "100%", height: "150px", objectFit: "cover", display: "block" }} />
              ) : (
                <div style={{ height: "150px", background: "#F3F4F6", display: "flex", alignItems: "center", justifyContent: "center", color: "#9CA3AF", fontSize: "12px" }}>
                  No drawing
                </div>
              )}
              <p style={{ fontSize: "12px", color: "#6B7280", margin: 0, padding: "8px 12px", background: "#FAFAFA" }}>{x.l}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}