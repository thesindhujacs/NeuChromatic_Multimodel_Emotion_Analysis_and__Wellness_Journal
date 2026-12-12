'use client';
import { useState } from "react";
import { emotionColor, isMicro } from "@/lib/analytics";

const short = (t, n) => (t.length > n ? t.slice(0, n) + "…" : t);
const hasDrawing = (s) => typeof s.drawing === "string" && s.drawing.startsWith("data:image") && s.drawing.length > 100;

function hash(str) {
  let h = 5381;
  for (let i = 0; i < str.length; i++) h = ((h << 5) + h + str.charCodeAt(i)) | 0;
  return Math.abs(h) || 1;
}

function rng(seed) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Generated from the session's emotion, intensity and body-map colours. Not a drawing.
function MoodPortrait({ s, uid }) {
  const emo = s.drawingAnalysis?.emotion || s.emotion?.primaryEmotion || "Neutral";
  const intensity = Math.min(10, Math.max(1, Number(s.drawingAnalysis?.intensity || s.emotion?.intensity) || 5));
  const base = emotionColor(emo);
  const mapColors = Object.values(s.colorFill?.regions || {}).map((c) => c && c.hex).filter(Boolean);
  const palette = mapColors.length >= 2 ? [base, ...mapColors.slice(0, 5)] : [base, "#7C3AED", "#0D9488", base];
  const rand = rng(hash(String(s.id || s.date || "x") + emo));
  const count = 4 + Math.round(intensity / 2.5);
  const blobs = Array.from({ length: count }, (_, i) => ({
    cx: 15 + rand() * 170,
    cy: 12 + rand() * 96,
    r: 12 + rand() * (8 + intensity * 3.2),
    fill: palette[i % palette.length],
    op: 0.3 + rand() * 0.35 + intensity * 0.012,
  }));

  return (
    <svg viewBox="0 0 200 120" preserveAspectRatio="xMidYMid slice" style={{ width: "100%", height: "160px", display: "block" }}>
      <defs>
        <linearGradient id={"pg" + uid} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={base} stopOpacity="0.12" />
          <stop offset="1" stopColor={base} stopOpacity="0.38" />
        </linearGradient>
        <filter id={"pb" + uid} x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="5" />
        </filter>
      </defs>
      <rect width="200" height="120" fill={"url(#pg" + uid + ")"} />
      <g filter={"url(#pb" + uid + ")"}>
        {blobs.map((b, i) => <circle key={i} cx={b.cx} cy={b.cy} r={b.r} fill={b.fill} opacity={Math.min(b.op, 0.85)} />)}
      </g>
    </svg>
  );
}

export default function DrawingGallery({ sessions }) {
  const [open, setOpen] = useState(null);
  const full = (sessions || []).filter((s) => !isMicro(s));
  if (full.length === 0) return null;
  const real = full.filter(hasDrawing).length;

  return (
    <div style={{ background: "white", borderRadius: "20px", padding: "28px", boxShadow: "0 2px 12px rgba(0,0,0,0.05)" }}>
      <h3 style={{ fontFamily: "'Playfair Display', serif", fontSize: "20px", color: "#1C1C2E", margin: "0 0 4px" }}>🎨 Your Drawing Gallery</h3>
      <p style={{ fontSize: "13px", color: "#9CA3AF", margin: "0 0 20px", lineHeight: 1.6 }}>
        {real} drawing{real === 1 ? "" : "s"} saved. {full.length - real > 0 ? "Where no drawing was saved, a mood portrait is generated from that session's emotion, intensity and colours. It is not a drawing and is not used in any analysis." : ""}
      </p>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "16px" }}>
        {full.map((s, i) => {
          const emo = s.drawingAnalysis?.emotion || s.emotion?.primaryEmotion || "—";
          const c = emotionColor(emo);
          const has = hasDrawing(s);
          return (
            <div key={i} style={{ borderRadius: "14px", overflow: "hidden", border: "1px solid #F3F4F6" }}>
              <div
                onClick={() => has && setOpen(s.drawing)}
                style={{ position: "relative", cursor: has ? "zoom-in" : "default", background: "white" }}
              >
                {has ? (
                  <img src={s.drawing} alt={"Drawing " + (i + 1)} style={{ width: "100%", height: "160px", objectFit: "cover", display: "block" }} />
                ) : (
                  <>
                    <MoodPortrait s={s} uid={"p" + i} />
                    <span style={{
                      position: "absolute", top: "8px", left: "8px", background: "rgba(255,255,255,0.88)",
                      fontSize: "10px", color: "#6B7280", padding: "2px 8px", borderRadius: "10px"
                    }}>✨ mood portrait</span>
                  </>
                )}
              </div>
              <div style={{ padding: "10px 14px", background: "#FAFAFA" }}>
                <p style={{ fontSize: "12px", color: "#6B7280", margin: "0 0 4px" }}>
                  {"Session " + (i + 1)}{s.date ? " · " + new Date(s.date).toLocaleDateString("en-IN", { day: "numeric", month: "short" }) : ""}
                </p>
                <span style={{ background: c + "22", color: c, padding: "2px 10px", borderRadius: "20px", fontSize: "12px", fontWeight: "600", textTransform: "capitalize" }}>{emo}</span>
                {s.drawingDescription && (
                  <p style={{ fontSize: "11px", color: "#9CA3AF", fontStyle: "italic", lineHeight: 1.4, margin: "6px 0 0" }}>"{short(s.drawingDescription, 70)}"</p>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {open && (
        <div onClick={() => setOpen(null)} style={{
          position: "fixed", inset: 0, background: "rgba(28,28,46,0.85)", zIndex: 9998,
          display: "flex", alignItems: "center", justifyContent: "center", padding: "24px", cursor: "zoom-out"
        }}>
          <img src={open} alt="Your drawing" style={{ maxWidth: "min(92vw, 900px)", maxHeight: "86vh", borderRadius: "16px", background: "white" }} />
        </div>
      )}
    </div>
  );
}