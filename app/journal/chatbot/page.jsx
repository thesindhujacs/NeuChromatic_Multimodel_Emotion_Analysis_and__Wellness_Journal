'use client';
import { useState, useEffect, useRef } from "react";
import { auth } from "@/lib/firebase";
import { onAuthStateChanged } from "firebase/auth";
import { useRouter } from "next/navigation";
import { updateSession } from "@/lib/db";
import { slimContext } from "@/lib/payload";
import NeuAvatar from "@/components/NeuAvatar";
import VoiceButton from "@/components/VoiceButton";

function Typed({ text, onDone, onTick }) {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches) setN(text.length);
  }, [text]);
  useEffect(() => {
    if (n >= text.length) { onDone && onDone(); return; }
    const t = setTimeout(() => { setN((v) => Math.min(v + 2, text.length)); onTick && onTick(); }, 18);
    return () => clearTimeout(t);
  }, [n, text]);
  return <>{text.slice(0, n)}</>;
}

export default function ChatbotPage() {
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [session, setSession] = useState(null);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [asked, setAsked] = useState(0);
  const [done, setDone] = useState(false);
  const [typingIdx, setTypingIdx] = useState(-1);
  const bottomRef = useRef(null);
  const started = useRef(false);

  const scrollDown = () => bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  useEffect(() => { scrollDown(); }, [messages, busy]);

  const callBot = async (history, n, s) => {
    try {
      const res = await fetch("/api/chatbot", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: history.slice(-10).map(({ role, content }) => ({ role, content })),
          context: slimContext(s),
          questionNumber: n,
        }),
      });
      const data = await res.json();
      if (data.success && data.message) return data;
    } catch (e) {}
    return { message: "I'm having a little trouble connecting. Could you say that again in a moment?", advance: false, failed: true };
  };

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (u) => {
      if (!u) { router.push("/login"); return; }
      setUser(u);
      let s = {};
      try { s = JSON.parse(localStorage.getItem("neuchromatic_current_" + u.uid) || "{}"); } catch (e) {}
      if (!s.emotion?.primaryEmotion) { router.push("/journal"); return; }
      setSession(s);
      if (started.current) return;
      started.current = true;
      setBusy(true);
      const data = await callBot([], 0, s);
      setMessages([{ role: "assistant", content: data.message }]);
      setTypingIdx(0);
      setAsked(1);
      setBusy(false);
    });
    return () => unsub();
  }, []);

  const persist = async (finalMessages) => {
    let dbId = session?.dbId;
    try {
      const key = "neuchromatic_current_" + user.uid;
      const cur = JSON.parse(localStorage.getItem(key) || "{}");
      cur.chatbot = finalMessages;
      dbId = cur.dbId || dbId;
      localStorage.setItem(key, JSON.stringify(cur));
      const sk = "neuchromatic_sessions_" + user.uid;
      const list = JSON.parse(localStorage.getItem(sk) || "[]");
      const i = dbId ? list.findIndex((x) => x.dbId === dbId) : -1;
      const idx = i >= 0 ? i : list.length - 1;
      if (idx >= 0) { list[idx].chatbot = finalMessages; localStorage.setItem(sk, JSON.stringify(list)); }
    } catch (e) { console.log("cache skipped"); }
    try {
      if (dbId) await updateSession(dbId, { chatbot_messages: finalMessages });
    } catch (e) {}
  };

  const send = async () => {
    const text = input.trim();
    if (!text || busy || done || typingIdx >= 0) return;
    const history = [...messages, { role: "user", content: text }];
    setMessages(history);
    setInput("");
    setBusy(true);

    const n = asked >= 3 ? 4 : asked;
    const data = await callBot(history, n, session);
    const next = [...history, { role: "assistant", content: data.message }];
    setMessages(next);
    setTypingIdx(next.length - 1);
    setBusy(false);

    if (n === 4 && !data.failed) { setDone(true); await persist(next); }
    else if (data.advance !== false) setAsked((a) => a + 1);
  };

  const avatarState = busy ? "thinking" : typingIdx >= 0 ? "speaking" : "idle";

  return (
    <div style={{ minHeight: "100vh", background: "#FDFBF7", fontFamily: "'Inter', sans-serif", display: "flex", flexDirection: "column" }}>
      <nav style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "16px 48px", background: "white", borderBottom: "1px solid #F3F4F6" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "10px", cursor: "pointer" }} onClick={() => router.push("/dashboard")}>
          <span style={{ fontSize: "24px" }}>🧠</span>
          <span style={{ fontFamily: "'Playfair Display', serif", fontSize: "20px", fontWeight: "700", background: "linear-gradient(135deg, #7C3AED, #0D9488)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}>NeuChromatic</span>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
          <span style={{ background: "#EDE9FE", borderRadius: "20px", padding: "6px 16px", fontSize: "13px", color: "#7C3AED", fontWeight: "500" }}>
            Step 5 of 6 · {done ? "Complete" : "Question " + Math.min(Math.max(asked, 1), 3) + " of 3"}
          </span>
          <button onClick={() => router.push("/journal/psych/color")} style={{ background: "none", border: "1.5px solid #E5E7EB", borderRadius: "10px", padding: "8px 18px", cursor: "pointer", fontSize: "14px", color: "#6B7280", fontFamily: "Inter, sans-serif" }}>← Back</button>
        </div>
      </nav>

      <div style={{ background: "linear-gradient(135deg, #7C3AED, #0D9488)", padding: "22px 48px", color: "white" }}>
        <div style={{ maxWidth: "760px", margin: "0 auto", display: "flex", alignItems: "center", gap: "16px" }}>
          <NeuAvatar state={avatarState} size={56} />
          <div>
            <h2 style={{ fontFamily: "'Playfair Display', serif", fontSize: "20px", fontWeight: "700", margin: 0 }}>Neu, your reflection companion</h2>
            <p style={{ fontSize: "13px", opacity: 0.85, margin: "4px 0 0" }}>
              {busy ? "Thinking..." : typingIdx >= 0 ? "Speaking..." : "Listening. Take your time."}
            </p>
          </div>
        </div>
      </div>

      <div style={{ flex: 1, overflowY: "auto", padding: "28px 24px", maxWidth: "760px", width: "100%", margin: "0 auto" }}>
        {messages.map((m, i) => (
          <div key={i} style={{ display: "flex", justifyContent: m.role === "user" ? "flex-end" : "flex-start", marginBottom: "18px", gap: "10px" }}>
            {m.role === "assistant" && <div style={{ marginTop: "2px" }}><NeuAvatar size={34} /></div>}
            <div style={{
              maxWidth: "75%", padding: "14px 18px", fontSize: "15px", lineHeight: 1.7, whiteSpace: "pre-wrap",
              background: m.role === "user" ? "linear-gradient(135deg, #7C3AED, #0D9488)" : "white",
              color: m.role === "user" ? "white" : "#1C1C2E",
              borderRadius: m.role === "user" ? "20px 20px 4px 20px" : "20px 20px 20px 4px",
              boxShadow: m.role === "user" ? "0 4px 16px rgba(124,58,237,0.25)" : "0 2px 12px rgba(0,0,0,0.06)",
            }}>
              {i === typingIdx ? <Typed text={m.content} onDone={() => setTypingIdx(-1)} onTick={scrollDown} /> : m.content}
            </div>
          </div>
        ))}

        {busy && (
          <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "18px" }}>
            <NeuAvatar size={34} state="thinking" />
            <div style={{ background: "white", borderRadius: "20px 20px 20px 4px", padding: "14px 18px", boxShadow: "0 2px 12px rgba(0,0,0,0.06)", display: "flex", gap: "6px" }}>
              {[0, 1, 2].map((i) => <span key={i} style={{ width: "8px", height: "8px", borderRadius: "50%", background: "#7C3AED", animation: "ncBounce 1.2s ease-in-out " + i * 0.2 + "s infinite" }} />)}
            </div>
          </div>
        )}

        {done && typingIdx === -1 && (
          <div style={{ textAlign: "center", padding: "28px", background: "linear-gradient(135deg, #EDE9FE, #CCFBF1)", borderRadius: "20px", marginTop: "12px" }}>
            <div style={{ fontSize: "44px", marginBottom: "8px" }}>✨</div>
            <h3 style={{ fontFamily: "'Playfair Display', serif", fontSize: "22px", color: "#1C1C2E", marginBottom: "6px" }}>Session complete</h3>
            <p style={{ color: "#6B7280", marginBottom: "20px" }}>You did something brave today: you looked inward.</p>
            <button onClick={() => router.push("/journal/foryou")} className="btn-primary" style={{ fontSize: "16px", padding: "14px 32px" }}>See your personalized recommendations →</button>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {!done && (
        <div style={{ background: "white", borderTop: "1px solid #F3F4F6", padding: "16px 24px" }}>
          <div style={{ maxWidth: "760px", margin: "0 auto", display: "flex", gap: "10px", alignItems: "flex-end" }}>
            <textarea value={input} onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } }}
              placeholder="Type or speak your reply... (Enter to send)" rows={2} className="input-field"
              style={{ flex: 1, resize: "none", fontSize: "15px", lineHeight: 1.6 }} />
            <VoiceButton compact onText={(t) => setInput((p) => (p ? p.replace(/\s+$/, "") + " " : "") + t)} />
            <button onClick={send} disabled={busy || !input.trim() || typingIdx >= 0} style={{
              width: "44px", height: "44px", borderRadius: "12px", border: "none", flexShrink: 0, fontSize: "20px", color: "white",
              background: input.trim() ? "linear-gradient(135deg, #7C3AED, #0D9488)" : "#E5E7EB",
              cursor: input.trim() ? "pointer" : "not-allowed",
            }}>→</button>
          </div>
        </div>
      )}
    </div>
  );
}