'use client';

export const EMPTY_AFFECT = { v: 5, a: 5, vT: false, aT: false };
export const affectReady = (x) => x.vT && x.aT;

function Row({ title, left, right, value, touched, onChange }) {
  return (
    <div style={{ marginBottom: "18px" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: "6px" }}>
        <span style={{ fontSize: "14px", fontWeight: "600", color: "#1C1C2E" }}>{title}</span>
        <span style={{ fontSize: "13px", color: touched ? "#7C3AED" : "#9CA3AF", fontWeight: touched ? "700" : "400" }}>
          {touched ? value + " / 9" : "move the slider"}
        </span>
      </div>
      <input
        type="range" min="1" max="9" step="1" value={value}
        style={{ width: "100%", accentColor: "#7C3AED" }}
        onChange={(e) => onChange(Number(e.target.value))}
        onPointerDown={() => onChange(value)}
      />
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: "12px", color: "#6B7280" }}>
        <span>{left}</span><span>{right}</span>
      </div>
    </div>
  );
}

export default function AffectSliders({ value, onChange, heading, note }) {
  const set = (patch) => onChange({ ...value, ...patch });
  return (
    <div>
      {heading && <h3 style={{ fontFamily: "'Playfair Display', serif", fontSize: "18px", color: "#1C1C2E", margin: "0 0 6px" }}>{heading}</h3>}
      {note && <p style={{ fontSize: "13px", color: "#6B7280", lineHeight: 1.6, margin: "0 0 16px" }}>{note}</p>}
      <Row title="How pleasant or unpleasant do you feel?" left="😖 Very unpleasant" right="😄 Very pleasant"
        value={value.v} touched={value.vT} onChange={(n) => set({ v: n, vT: true })} />
      <Row title="How calm or activated do you feel?" left="😴 Very calm" right="⚡ Very activated"
        value={value.a} touched={value.aT} onChange={(n) => set({ a: n, aT: true })} />
    </div>
  );
}