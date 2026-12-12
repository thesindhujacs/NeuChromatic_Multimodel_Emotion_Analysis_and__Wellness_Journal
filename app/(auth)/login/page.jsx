'use client';
import { useState } from "react";
import { signInWithEmailAndPassword, signInWithPopup, GoogleAuthProvider, sendPasswordResetEmail } from "firebase/auth";
import { auth } from "@/lib/firebase";
import { useRouter } from "next/navigation";
import Link from "next/link";
import GoogleButton from "@/components/GoogleButton";

const label = { fontSize: "14px", fontWeight: "500", color: "#374151", display: "block", marginBottom: "8px" };

export default function LoginPage() {
  const [mode, setMode] = useState("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      await signInWithEmailAndPassword(auth, email, password);
      router.push("/dashboard");
    } catch (err) {
      if (err.code === "auth/too-many-requests") setError("Too many attempts. Please wait a few minutes or reset your password.");
      else setError("Invalid email or password. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleGoogle = async () => {
    setLoading(true);
    setError("");
    try {
      await signInWithPopup(auth, new GoogleAuthProvider());
      router.push("/dashboard");
    } catch (err) {
      if (err.code !== "auth/popup-closed-by-user" && err.code !== "auth/cancelled-popup-request") {
        setError("Google sign-in failed. Please try again.");
      }
    } finally {
      setLoading(false);
    }
  };

  const handleReset = async (e) => {
    e.preventDefault();
    setError("");
    setNotice("");
    setLoading(true);
    try {
      await sendPasswordResetEmail(auth, email);
    } catch (err) {
      if (err.code === "auth/invalid-email") {
        setError("Please enter a valid email address.");
        setLoading(false);
        return;
      }
    }
    setNotice("If an account exists for that email, a reset link is on its way. Check your spam folder too.");
    setLoading(false);
  };

  return (
    <div style={{ minHeight: "100vh", display: "flex", fontFamily: "'Inter', sans-serif" }}>
      <div style={{
        flex: 1, background: "linear-gradient(135deg, #7C3AED 0%, #0D9488 100%)",
        display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center",
        padding: "60px", color: "white"
      }}>
        <div style={{ maxWidth: "400px", textAlign: "center" }}>
          <div style={{ fontSize: "64px", marginBottom: "24px" }}>🧠</div>
          <h1 style={{ fontFamily: "'Playfair Display', serif", fontSize: "42px", fontWeight: "700", marginBottom: "16px", lineHeight: 1.2 }}>
            NeuChromatic
          </h1>
          <p style={{ fontSize: "18px", opacity: 0.9, lineHeight: 1.7, marginBottom: "40px" }}>
            Understand your emotions through art, color, and the written word.
          </p>
          <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
            {["🎨 Express through color & drawing", "🤖 AI-powered emotion analysis", "📊 Track your mental wellness"].map((item, i) => (
              <div key={i} style={{
                background: "rgba(255,255,255,0.15)", borderRadius: "12px", padding: "14px 20px",
                fontSize: "15px", textAlign: "left", backdropFilter: "blur(10px)"
              }}>{item}</div>
            ))}
          </div>
        </div>
      </div>

      <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", padding: "60px", background: "#FDFBF7" }}>
        <div style={{ width: "100%", maxWidth: "420px" }}>
          <h2 style={{ fontFamily: "'Playfair Display', serif", fontSize: "32px", fontWeight: "700", marginBottom: "8px", color: "#1C1C2E" }}>
            {mode === "login" ? "Welcome back" : "Reset password"}
          </h2>
          <p style={{ color: "#6B7280", marginBottom: "28px", fontSize: "15px" }}>
            {mode === "login" ? "Sign in to continue your journey" : "Enter your email and we will send you a reset link"}
          </p>

          {error && <div style={{ background: "#FEE2E2", color: "#DC2626", padding: "14px 18px", borderRadius: "12px", marginBottom: "20px", fontSize: "14px" }}>{error}</div>}
          {notice && <div style={{ background: "#D1FAE5", color: "#059669", padding: "14px 18px", borderRadius: "12px", marginBottom: "20px", fontSize: "14px" }}>{notice}</div>}

          {mode === "login" ? (
            <>
              <GoogleButton onClick={handleGoogle} loading={loading} />
              <div style={{ display: "flex", alignItems: "center", gap: "12px", margin: "22px 0" }}>
                <div style={{ flex: 1, height: "1px", background: "#E5E7EB" }} />
                <span style={{ fontSize: "13px", color: "#9CA3AF" }}>or with email</span>
                <div style={{ flex: 1, height: "1px", background: "#E5E7EB" }} />
              </div>

              <form onSubmit={handleLogin} style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
                <div>
                  <label style={label}>Email address</label>
                  <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" required className="input-field" />
                </div>
                <div>
                  <label style={label}>Password</label>
                  <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" required className="input-field" />
                  <div style={{ textAlign: "right", marginTop: "8px" }}>
                    <button type="button" onClick={() => { setMode("reset"); setError(""); setNotice(""); }} style={{
                      background: "none", border: "none", color: "#7C3AED", fontSize: "13px", cursor: "pointer", fontFamily: "Inter, sans-serif"
                    }}>Forgot password?</button>
                  </div>
                </div>
                <button type="submit" className="btn-primary" disabled={loading} style={{ width: "100%", fontSize: "16px", padding: "15px" }}>
                  {loading ? "Signing in..." : "Sign in →"}
                </button>
              </form>

              <p style={{ textAlign: "center", marginTop: "28px", color: "#6B7280", fontSize: "15px" }}>
                Don't have an account?{" "}
                <Link href="/signup" style={{ color: "#7C3AED", fontWeight: "500", textDecoration: "none" }}>Create one free</Link>
              </p>
            </>
          ) : (
            <>
              <form onSubmit={handleReset} style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
                <div>
                  <label style={label}>Email address</label>
                  <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" required className="input-field" />
                </div>
                <button type="submit" className="btn-primary" disabled={loading} style={{ width: "100%", fontSize: "16px", padding: "15px" }}>
                  {loading ? "Sending..." : "Send reset link"}
                </button>
              </form>
              <p style={{ textAlign: "center", marginTop: "28px", fontSize: "15px" }}>
                <button onClick={() => { setMode("login"); setError(""); setNotice(""); }} style={{
                  background: "none", border: "none", color: "#7C3AED", fontWeight: "500", cursor: "pointer", fontSize: "15px", fontFamily: "Inter, sans-serif"
                }}>← Back to sign in</button>
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}