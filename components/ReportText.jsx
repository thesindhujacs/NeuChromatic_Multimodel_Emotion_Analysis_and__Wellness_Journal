'use client';
import { stripMarkdown, ALL_EMOTION_WORDS, getFamily, FAMILIES } from "@/lib/analytics";

export default function ReportText({ text, sessions }) {
  const clean = stripMarkdown(text);

  const sessionKeywords = [];
  (sessions || []).forEach((s) => (s.emotion?.keywords || []).forEach((k) => sessionKeywords.push(String(k).toLowerCase())));

  const words = Array.from(new Set([...ALL_EMOTION_WORDS, ...sessionKeywords]))
    .filter((w) => w && /^[a-z\- ]+$/.test(w))
    .sort((a, b) => b.length - a.length);

  const regex = words.length ? new RegExp("\\b(" + words.join("|") + ")\\b", "gi") : null;

  const renderLine = (line) => {
    if (!regex) return line;
    const parts = line.split(regex);
    return parts.map((part, i) => {
      if (i % 2 === 1) {
        const fam = FAMILIES[getFamily(part)];
        const color = fam ? fam.color : "#7C3AED";
        return (
          <span key={i} style={{
            background: color + "22", color, fontWeight: "600",
            padding: "1px 8px", borderRadius: "10px", margin: "0 1px"
          }}>{part}</span>
        );
      }
      return part;
    });
  };

  return (
    <div>
      {clean.split("\n").map((line, i) => {
        if (!line.trim()) return <div key={i} style={{ height: "12px" }} />;
        const isHeader = /^\d+\.\s+[A-Z]/.test(line) || /^[A-Z\s\-]{8,}$/.test(line.trim());
        if (isHeader) {
          return (
            <div key={i} style={{
              fontFamily: "'Playfair Display', serif", fontSize: "17px", fontWeight: "700",
              color: "#7C3AED", padding: "14px 0 6px", marginBottom: "8px",
              borderBottom: "1px solid #EDE9FE"
            }}>{line}</div>
          );
        }
        const isBullet = line.trim().startsWith("-") || line.trim().startsWith("•");
        return (
          <div key={i} style={{
            fontSize: "15px", color: "#374151", lineHeight: 1.9,
            padding: isBullet ? "3px 0 3px 16px" : "3px 0"
          }}>
            {isBullet ? <>• {renderLine(line.trim().slice(1).trim())}</> : renderLine(line)}
          </div>
        );
      })}
    </div>
  );
}