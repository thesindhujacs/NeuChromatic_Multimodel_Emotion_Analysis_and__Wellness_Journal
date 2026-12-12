'use client';
import Link from "next/link";
import { usePathname } from "next/navigation";

const TEAM = "NeuChromatic Team";
const CONTEXT = "Multimodal Emotion Analysis · Research Prototype";

export default function Footer() {
  const pathname = usePathname();
  if (pathname === "/login" || pathname === "/signup") return null;

  const link = { color: "rgba(255,255,255,0.75)", textDecoration: "none", fontSize: "13px" };

  return (
    <footer style={{ background: "#1C1C2E", fontFamily: "'Inter', sans-serif" }}>
      <div style={{ height: "3px", background: "linear-gradient(90deg, #7C3AED, #0D9488)" }} />
      <div style={{
        maxWidth: "1000px", margin: "0 auto", padding: "28px 24px",
        display: "flex", justifyContent: "space-between", alignItems: "center",
        flexWrap: "wrap", gap: "16px"
      }}>
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "4px" }}>
            <span style={{ fontSize: "20px" }}>🧠</span>
            <span style={{ fontFamily: "'Playfair Display', serif", fontSize: "18px", fontWeight: "700", color: "white" }}>
              NeuChromatic
            </span>
          </div>
          <p style={{ fontSize: "12px", color: "rgba(255,255,255,0.55)", margin: 0 }}>
            {CONTEXT} · Built by {TEAM}
          </p>
        </div>
        <div style={{ display: "flex", gap: "20px" }}>
          <Link href="/privacy" style={link}>Privacy Policy</Link>
          <Link href="/settings" style={link}>Account & data</Link>
          <Link href="/study" style={link}>Research pilot</Link>
        </div>
      </div>
      <p style={{
        textAlign: "center", fontSize: "11px", color: "rgba(255,255,255,0.4)",
        padding: "0 24px 20px", margin: 0
      }}>
        A self-reflection aid, not a medical device or a substitute for professional care.
      </p>
    </footer>
  );
}