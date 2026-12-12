'use client';
import { useEffect } from "react";
import { useSpeechRecognition } from "@/lib/useSpeechRecognition";

export default function VoiceButton({ onText, compact = false, color = "#7C3AED", bg = "#EDE9FE" }) {
  const { isListening, transcript, isSupported, startListening, stopListening, resetTranscript } = useSpeechRecognition();

  useEffect(() => {
    if (transcript) {
      onText(transcript);
      resetTranscript();
    }
  }, [transcript]);

  if (!isSupported) {
    return compact ? null : <span style={{ fontSize: "12px", color: "#9CA3AF" }}>Voice input needs Chrome or Edge</span>;
  }

  const active = isListening;
  const c = active ? "#EF4444" : color;

  return (
    <button
      type="button"
      onClick={() => (active ? stopListening() : startListening())}
      title={active ? "Tap to stop" : "Speak instead of typing"}
      style={{
        display: "flex", alignItems: "center", justifyContent: "center", gap: "6px",
        padding: compact ? "0" : "6px 14px",
        width: compact ? "44px" : "auto", height: compact ? "44px" : "auto",
        borderRadius: compact ? "12px" : "20px",
        border: "1.5px solid " + c, background: active ? "#FEF2F2" : bg, color: c,
        fontSize: "13px", fontWeight: "500", cursor: "pointer", fontFamily: "Inter, sans-serif", flexShrink: 0,
      }}
    >
      {compact ? (active ? "●" : "🎤") : active ? "● Listening... tap to stop" : "🎤 Speak instead"}
    </button>
  );
}