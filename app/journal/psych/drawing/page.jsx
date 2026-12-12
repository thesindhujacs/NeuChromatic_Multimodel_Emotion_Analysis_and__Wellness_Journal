'use client';
import { useState, useEffect, useRef } from "react";
import { auth } from "@/lib/firebase";
import { onAuthStateChanged } from "firebase/auth";
import { useRouter } from "next/navigation";
import { updateSession } from "@/lib/db";
import { compressCanvas, inkCoverage } from "@/lib/imageUtils";
import { checkText } from "@/lib/validate";
import { notify } from "@/lib/notify";
import VoiceButton from "@/components/VoiceButton";

const DRAWING_QUESTIONS = [
  "Draw how your mind feels right now: its shape, its weather, its texture.",
  "If your current emotion was a landscape, what would it look like? Draw it.",
  "Draw the weight you are carrying today.",
  "Illustrate the distance between where you are and where you want to be.",
  "Draw what home feels like to you emotionally right now.",
  "If your anxiety or joy had a physical form, draw it.",
];
const PALETTE = ["#1C1C2E", "#7C3AED", "#0D9488", "#EC4899", "#F59E0B", "#EF4444", "#3B82F6", "#10B981", "#F97316", "#FFFFFF"];
const MAX_UPLOAD = 390000;

export default function DrawingPage() {
  const router = useRouter();
  const canvasRef = useRef(null);
  const lastPos = useRef(null);
  const capturedRef = useRef("");
  // Drawing-process summary only (counts and times). The pen path itself is never stored.
  const procRef = useRef({ strokes: 0, pathLen: 0, activeMs: 0, eraser: 0, clears: 0, colors: new Set(), firstAt: null, lastAt: null, strokeStart: null, touch: false });
  const procSnapRef = useRef(null);

  const [user, setUser] = useState(null);
  const [question, setQuestion] = useState("");
  const [isDrawing, setIsDrawing] = useState(false);
  const [color, setColor] = useState("#7C3AED");
  const [brushSize, setBrushSize] = useState(4);
  const [tool, setTool] = useState("pen");
  const [step, setStep] = useState("draw");
  const [description, setDescription] = useState("");
  const [captured, setCaptured] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);

  useEffect(() => {
    setQuestion(DRAWING_QUESTIONS[Math.floor(Math.random() * DRAWING_QUESTIONS.length)]);
    const unsub = onAuthStateChanged(auth, (u) => {
      if (!u) router.push("/login");
      else setUser(u);
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    if (step !== "draw") return;
    const t = setTimeout(() => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext("2d");
      ctx.fillStyle = "#FFFFFF";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      if (capturedRef.current) {
        const img = new Image();
        img.onload = () => ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        img.src = capturedRef.current;
      }
    }, 120);
    return () => clearTimeout(t);
  }, [step]);

  const getPos = (e, canvas) => {
    const rect = canvas.getBoundingClientRect();
    const sx = canvas.width / rect.width;
    const sy = canvas.height / rect.height;
    const p = e.touches ? e.touches[0] : e;
    return { x: (p.clientX - rect.left) * sx, y: (p.clientY - rect.top) * sy };
  };

  const startDraw = (e) => {
    e.preventDefault();
    if (!canvasRef.current) return;
    setIsDrawing(true);
    lastPos.current = getPos(e, canvasRef.current);
    const p = procRef.current;
    p.strokes += 1;
    p.strokeStart = performance.now();
    if (!p.firstAt) p.firstAt = p.strokeStart;
    if (e.touches) p.touch = true;
    if (tool === "eraser") p.eraser += 1; else p.colors.add(color);
  };

  const draw = (e) => {
    e.preventDefault();
    if (!isDrawing || !canvasRef.current || !lastPos.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    const pos = getPos(e, canvas);
    ctx.beginPath();
    ctx.moveTo(lastPos.current.x, lastPos.current.y);
    ctx.lineTo(pos.x, pos.y);
    ctx.strokeStyle = tool === "eraser" ? "#FFFFFF" : color;
    ctx.lineWidth = tool === "eraser" ? brushSize * 4 : brushSize;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.stroke();
    procRef.current.pathLen += Math.hypot(pos.x - lastPos.current.x, pos.y - lastPos.current.y);
    lastPos.current = pos;
  };

  const stopDraw = () => {
    setIsDrawing(false);
    const p = procRef.current;
    if (p.strokeStart !== null) {
      const now = performance.now();
      p.activeMs += now - p.strokeStart;
      p.lastAt = now;
      p.strokeStart = null;
    }
  };

  const clearCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    capturedRef.current = "";
    procRef.current.clears += 1;
    setCaptured("");
  };

  const snapshotProcess = (canvas) => {
    const p = procRef.current;
    let coverage = 0;
    try { coverage = inkCoverage(canvas); } catch (e) {}
    return {
      strokes: p.strokes,
      pathLen: Math.round(p.pathLen),
      activeSec: Math.round(p.activeMs / 100) / 10,
      totalSec: p.firstAt && p.lastAt ? Math.round((p.lastAt - p.firstAt) / 100) / 10 : 0,
      colors: p.colors.size,
      eraserStrokes: p.eraser,
      clears: p.clears,
      coverage: Math.round(coverage * 1000) / 1000,
      touchUsed: p.touch,
    };
  };

  const goDescribe = () => {
    const canvas = canvasRef.current;
    if (canvas) {
      try {
        const data = compressCanvas(canvas);
        capturedRef.current = data;
        setCaptured(data);
        procSnapRef.current = snapshotProcess(canvas);
      } catch (e) { console.log("capture failed"); }
    }
    setStep("describe");
  };

  const handleAnalyze = async () => {
    const problem = checkText(description, 3);
    if (problem) { setError(problem); return; }
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/color-analysis", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question, drawingDescription: description, colors: null }),
      });
      const data = await res.json();
      if (!data.success) {
        if (!data.code) setError("The analysis is unavailable right now. Please try again in a moment.");
        return;
      }
      setResult(data.data);

      const drawing = capturedRef.current || "";
      const analysis = { ...data.data, process: drawing ? procSnapRef.current : null };
      let dbId = null;
      try {
        const key = "neuchromatic_current_" + user.uid;
        const cur = JSON.parse(localStorage.getItem(key) || "{}");
        dbId = cur.dbId || null;
        cur.drawing = drawing;
        cur.drawingDescription = description;
        cur.drawingAnalysis = analysis;
        localStorage.setItem(key, JSON.stringify(cur));

        const sk = "neuchromatic_sessions_" + user.uid;
        const list = JSON.parse(localStorage.getItem(sk) || "[]");
        const found = dbId ? list.findIndex((x) => x.dbId === dbId) : -1;
        const idx = found >= 0 ? found : list.length - 1;
        if (idx >= 0) {
          list[idx].drawing = drawing;
          list[idx].drawingDescription = description;
          list[idx].drawingAnalysis = analysis;
          localStorage.setItem(sk, JSON.stringify(list));
        }
      } catch (e) { console.log("cache skipped"); }

      if (dbId) {
        const saved = await updateSession(dbId, {
          drawing_data: drawing.length <= MAX_UPLOAD ? drawing : "",
          drawing_description: description,
          drawing_analysis: analysis,
        });
        if (!saved) notify("Saved on this device. It will sync to your account the next time you open Reports.");
      }
    } catch (e) {
      setError("Something went wrong. Please check your connection and try again.");
    } finally {
      setLoading(false);
    }
  };

  const hasImg = captured && captured.length > 100;

  return (
    <div style={{ minHeight: "100vh", background: "#FDFBF7", fontFamily: "'Inter', sans-serif" }}>
      <nav style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "20px 48px", background: "white", borderBottom: "1px solid #F3F4F6" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "10px", cursor: "pointer" }} onClick={() => router.push("/dashboard")}>
          <span style={{ fontSize: "24px" }}>🧠</span>
          <span style={{ fontFamily: "'Playfair Display', serif", fontSize: "20px", fontWeight: "700", background: "linear-gradient(135deg, #7C3AED, #0D9488)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}>NeuChromatic</span>
        </div>
        <button onClick={() => router.push("/journal/psych/image")} style={{ background: "none", border: "1.5px solid #E5E7EB", borderRadius: "10px", padding: "8px 18px", cursor: "pointer", fontSize: "14px", color: "#6B7280", fontFamily: "Inter, sans-serif" }}>← Back</button>
      </nav>

      <div style={{ maxWidth: "820px", margin: "0 auto", padding: "56px 24px" }}>
        {!result ? (
          <>
            <div style={{ textAlign: "center", marginBottom: "32px" }}>
              <p style={{ fontSize: "13px", fontWeight: "600", letterSpacing: "2px", color: "#F59E0B", textTransform: "uppercase", marginBottom: "12px" }}>Step 3 of 6</p>
              <h1 style={{ fontFamily: "'Playfair Display', serif", fontSize: "36px", fontWeight: "700", color: "#1C1C2E", marginBottom: "16px" }}>Express through drawing</h1>
              {question && (
                <div style={{ background: "linear-gradient(135deg, #FEF3C7, #FFFBEB)", border: "2px solid #F59E0B", borderRadius: "16px", padding: "20px 28px", fontSize: "17px", color: "#92400E", fontStyle: "italic", lineHeight: 1.7, maxWidth: "600px", margin: "0 auto" }}>
                  "{question}"
                </div>
              )}
            </div>

            <div style={{ display: "flex", gap: "12px", marginBottom: "24px", justifyContent: "center" }}>
              {[{ id: "draw", label: "1. Draw it" }, { id: "describe", label: "2. Describe it" }].map((t) => (
                <div key={t.id}
                  onClick={() => (t.id === "describe" && step === "draw" ? goDescribe() : setStep(t.id))}
                  style={{ padding: "8px 24px", borderRadius: "20px", fontSize: "14px", fontWeight: "500", cursor: "pointer", background: step === t.id ? "#7C3AED" : "#E5E7EB", color: step === t.id ? "white" : "#6B7280" }}>
                  {t.label}
                </div>
              ))}
            </div>

            {step === "draw" && (
              <>
                <div style={{ background: "white", borderRadius: "16px", padding: "16px 20px", marginBottom: "16px", boxShadow: "0 2px 12px rgba(0,0,0,0.06)", display: "flex", alignItems: "center", gap: "16px", flexWrap: "wrap" }}>
                  <div style={{ display: "flex", gap: "8px" }}>
                    {PALETTE.map((c) => (
                      <div key={c} onClick={() => { setColor(c); setTool("pen"); }} style={{
                        width: "28px", height: "28px", borderRadius: "50%", background: c, cursor: "pointer",
                        border: color === c && tool === "pen" ? "3px solid #7C3AED" : "2px solid #E5E7EB",
                        transform: color === c && tool === "pen" ? "scale(1.2)" : "scale(1)", transition: "transform 0.15s"
                      }} />
                    ))}
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                    <span style={{ fontSize: "13px", color: "#6B7280" }}>Size</span>
                    <input type="range" min="1" max="20" value={brushSize} onChange={(e) => setBrushSize(Number(e.target.value))} style={{ width: "80px" }} />
                    <span style={{ fontSize: "13px", color: "#6B7280" }}>{brushSize}px</span>
                  </div>
                  <div style={{ display: "flex", gap: "8px" }}>
                    {[["pen", "✏️ Pen"], ["eraser", "⬜ Eraser"]].map(([id, label]) => (
                      <button key={id} onClick={() => setTool(id)} style={{
                        padding: "6px 14px", borderRadius: "8px", cursor: "pointer", border: "1.5px solid", fontFamily: "Inter, sans-serif", fontSize: "13px",
                        borderColor: tool === id ? "#7C3AED" : "#E5E7EB", background: tool === id ? "#EDE9FE" : "white", color: tool === id ? "#7C3AED" : "#6B7280"
                      }}>{label}</button>
                    ))}
                    <button onClick={clearCanvas} style={{ padding: "6px 14px", borderRadius: "8px", cursor: "pointer", border: "1.5px solid #FCA5A5", background: "#FEF2F2", color: "#EF4444", fontSize: "13px", fontFamily: "Inter, sans-serif" }}>🗑️ Clear</button>
                  </div>
                </div>

                <div style={{ borderRadius: "20px", overflow: "hidden", boxShadow: "0 8px 32px rgba(0,0,0,0.1)", marginBottom: "16px", border: "2px solid #E5E7EB", cursor: tool === "eraser" ? "cell" : "crosshair", background: "white" }}>
                  <canvas
                    ref={canvasRef} width={760} height={380}
                    style={{ display: "block", width: "100%", height: "auto", touchAction: "none" }}
                    onMouseDown={startDraw} onMouseMove={draw} onMouseUp={stopDraw} onMouseLeave={stopDraw}
                    onTouchStart={startDraw} onTouchMove={draw} onTouchEnd={stopDraw}
                  />
                </div>

                <button onClick={goDescribe} className="btn-primary" style={{ width: "100%", fontSize: "16px", padding: "16px" }}>Done drawing, describe it →</button>
              </>
            )}

            {step === "describe" && (
              <>
                <div style={{ background: "white", borderRadius: "16px", padding: "16px", marginBottom: "20px", boxShadow: "0 2px 12px rgba(0,0,0,0.06)" }}>
                  {hasImg ? (
                    <>
                      <p style={{ fontSize: "13px", color: "#6B7280", margin: "0 0 10px", fontWeight: "500" }}>Your drawing</p>
                      <img src={captured} alt="Your drawing" style={{ width: "100%", height: "190px", objectFit: "cover", borderRadius: "10px", border: "1px solid #E5E7EB" }} />
                    </>
                  ) : (
                    <p style={{ fontSize: "13px", color: "#9CA3AF", margin: 0, lineHeight: 1.6 }}>
                      No drawing was detected on the canvas. That is okay: describe what you pictured. Nothing will be added to your drawing gallery for this session.
                    </p>
                  )}
                </div>

                <div style={{ background: "white", borderRadius: "20px", padding: "28px", boxShadow: "0 4px 20px rgba(0,0,0,0.06)", marginBottom: "20px" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "12px", marginBottom: "8px", flexWrap: "wrap" }}>
                    <label style={{ fontSize: "16px", fontWeight: "500", color: "#374151" }}>Describe what you drew and what it means to you</label>
                    <VoiceButton onText={(t) => setDescription((p) => (p ? p.replace(/\s+$/, "") + " " : "") + t)} />
                  </div>
                  <p style={{ fontSize: "14px", color: "#9CA3AF", margin: "0 0 16px" }}>What shapes, colors or symbols did you use? What were you trying to express?</p>
                  <textarea value={description} onChange={(e) => setDescription(e.target.value)}
                    placeholder="I drew... The shapes represent... The colors mean... I was trying to show..."
                    rows={6} className="input-field" style={{ fontSize: "15px", lineHeight: "1.8" }} />
                  <p style={{ fontSize: "13px", color: "#9CA3AF", margin: "8px 0 0" }}>{description.trim().split(/\s+/).filter(Boolean).length} words</p>
                </div>

                {error && <div style={{ background: "#FEE2E2", color: "#DC2626", padding: "14px 18px", borderRadius: "12px", marginBottom: "16px", fontSize: "14px" }}>{error}</div>}

                <button onClick={handleAnalyze} disabled={loading || description.trim().length < 10} className="btn-primary"
                  style={{ width: "100%", fontSize: "16px", padding: "16px", opacity: description.trim().length < 10 ? 0.6 : 1 }}>
                  {loading ? "Reading your description..." : "Analyze my drawing →"}
                </button>
                <button onClick={() => setStep("draw")} className="btn-secondary" style={{ width: "100%", fontSize: "15px", padding: "14px", marginTop: "12px" }}>← Back to drawing</button>
              </>
            )}
          </>
        ) : (
          <>
            <div style={{ textAlign: "center", marginBottom: "28px" }}>
              <h1 style={{ fontFamily: "'Playfair Display', serif", fontSize: "36px", fontWeight: "700", color: "#1C1C2E", marginBottom: "8px" }}>Your Drawing Analysis</h1>
              <p style={{ color: "#6B7280" }}>A tentative reading of what you described</p>
            </div>

            {hasImg && (
              <div style={{ background: "white", borderRadius: "20px", padding: "20px", marginBottom: "24px", boxShadow: "0 4px 20px rgba(0,0,0,0.06)" }}>
                <img src={captured} alt="Your drawing" style={{ width: "100%", height: "230px", objectFit: "cover", borderRadius: "12px", border: "1px solid #E5E7EB" }} />
              </div>
            )}

            <div style={{ background: "#1C1C2E", borderRadius: "24px", padding: "40px", textAlign: "center", marginBottom: "24px" }}>
              <div style={{ fontSize: "52px", marginBottom: "10px" }}>🎨</div>
              <h2 style={{ fontFamily: "'Playfair Display', serif", fontSize: "32px", fontWeight: "700", color: "white", margin: "0 0 8px" }}>{result.emotion}</h2>
              {result.intensity && <div style={{ background: "rgba(255,255,255,0.15)", borderRadius: "20px", padding: "6px 20px", display: "inline-block", color: "white", fontSize: "14px", marginBottom: "20px" }}>Intensity: {result.intensity}/10</div>}
              <p style={{ color: "rgba(255,255,255,0.85)", fontSize: "16px", lineHeight: 1.7, margin: 0 }}>{result.analysis}</p>
            </div>

            {result.insight && (
              <div style={{ background: "linear-gradient(135deg, #FEF3C7, #EDE9FE)", borderRadius: "20px", padding: "24px", marginBottom: "24px" }}>
                <h3 style={{ fontFamily: "'Playfair Display', serif", fontSize: "17px", color: "#1C1C2E", margin: "0 0 8px" }}>💡 Something to reflect on</h3>
                <p style={{ color: "#374151", fontSize: "15px", lineHeight: 1.7, margin: 0 }}>{result.insight}</p>
              </div>
            )}

            <button onClick={() => router.push("/journal/psych/color")} className="btn-primary" style={{ width: "100%", fontSize: "16px", padding: "16px" }}>Continue to Color Fill →</button>
          </>
        )}
      </div>
    </div>
  );
}