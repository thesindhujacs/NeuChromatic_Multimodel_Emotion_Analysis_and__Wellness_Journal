'use client';
import { useState } from "react";
import {
  createUserWithEmailAndPassword, updateProfile, sendEmailVerification,
  signInWithPopup, GoogleAuthProvider
} from "firebase/auth";
import { auth } from "@/lib/firebase";
import { useRouter } from "next/navigation";
import Link from "next/link";
import GoogleButton from "@/components/GoogleButton";

const label = { fontSize: "14px", fontWeight: "500", color: "#374151", display: "block", marginBottom: "8px" };

export default function SignupPage() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [agreed, setAgreed] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  const handleSignup = async (e) => {
    e.preventDefault();
    if (!agreed) { setError("Please accept the Privacy Policy to continue."); return; }
    if (password.length < 8) { setError("Password must be at least 8 characters."); return; }
    setLoading(true);
    setError("");
    try {
      const cred = await createUserWithEmailAndPassword(auth, email, password);
      await updateProfile(cred.user, { displayName: name });
      try { await sendEmailVerification(cred.user); } catch (e) {}
      router.push("/dashboard");
    } catch (err) {
      if (err.code === "auth/email-already-in-use") setError("Email already in use. Try logging in.");
      else if (err.code === "auth/weak-password") setError("Password is too weak. Use at least 8 characters.");
      else if (err.code === "auth/invalid-email") setError("Please enter a valid email address.");
      else setError("Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleGoogle = async () => {
    if (!agreed) { setError("Please accept the Privacy Policy to continue."); return; }
    setLoading(true);
    setError("");
    try {
      await signInWithPopup(auth, new GoogleAuthProvider());
      router.push("/dashboard");
    } catch (err) {
      if (err.code !== "auth/popup-closed-by-user" && err.code !== "auth/cancelled-popup-request") {
        setError("Google sign-up failed. Please try again.");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ minHeight: "100vh", display: "flex", fontFamily: "'Inter', sans-serif" }}>
      <div style={{
        flex: 1, background: "linear-gradient(135deg, #7C3AED 0%, #0D9488 100%)",
        display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center",
        padding: "60px", color: "white"
      }}>
        <div style={{ maxWidth: "400px", textAlign: "center" }}>
          <div style={{ fontSize: "64px", marginBottom: "24px" }}>🌈</div>
          <h1 style={{ fontFamily: "'Playfair Display', serif", fontSize: "42px", fontWeight: "700", marginBottom: "16px", lineHeight: 1.2 }}>
            Begin your journey
          </h1>
          <p style={{ fontSize: "18px", opacity: 0.9, lineHeight: 1.7 }}>
            Your emotions have color, texture, and depth. Let's explore them together.
          </p>
        </div>
      </div>

      <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", padding: "60px", background: "#FDFBF7" }}>
        <div style={{ width: "100%", maxWidth: "420px" }}>
          <h2 style={{ fontFamily: "'Playfair Display', serif", fontSize: "32px", fontWeight: "700", marginBottom: "8px", color: "#1C1C2E" }}>
            Create account
          </h2>
          <p style={{ color: "#6B7280", marginBottom: "24px", fontSize: "15px" }}>Free forever. No credit card needed.</p>

          {error && <div style={{ background: "#FEE2E2", color: "#DC2626", padding: "14px 18px", borderRadius: "12px", marginBottom: "20px", fontSize: "14px" }}>{error}</div>}

          <label style={{ display: "flex", alignItems: "flex-start", gap: "10px", fontSize: "13px", color: "#6B7280", lineHeight: 1.6, marginBottom: "18px", cursor: "pointer" }}>
            <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} style={{ marginTop: "3px" }} />
            <span>
              I have read the{" "}
              <Link href="/privacy" target="_blank" style={{ color: "#7C3AED" }}>Privacy Policy</Link>{" "}
              and understand this is a self-reflection tool, not medical advice.
            </span>
          </label>

          <GoogleButton onClick={handleGoogle} loading={loading} label="Sign up with Google" />

          <div style={{ display: "flex", alignItems: "center", gap: "12px", margin: "22px 0" }}>
            <div style={{ flex: 1, height: "1px", background: "#E5E7EB" }} />
            <span style={{ fontSize: "13px", color: "#9CA3AF" }}>or with email</span>
            <div style={{ flex: 1, height: "1px", background: "#E5E7EB" }} />
          </div>

          <form onSubmit={handleSignup} style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
            <div>
              <label style={label}>Your name</label>
              <input type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder="What should we call you?" required className="input-field" />
            </div>
            <div>
              <label style={label}>Email address</label>
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" required className="input-field" />
            </div>
            <div>
              <label style={label}>Password</label>
              <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="At least 8 characters" required className="input-field" />
            </div>
            <button type="submit" className="btn-primary" disabled={loading} style={{ width: "100%", fontSize: "16px", padding: "15px" }}>
              {loading ? "Creating account..." : "Create account →"}
            </button>
          </form>

          <p style={{ textAlign: "center", marginTop: "24px", color: "#6B7280", fontSize: "15px" }}>
            Already have an account?{" "}
            <Link href="/login" style={{ color: "#7C3AED", fontWeight: "500", textDecoration: "none" }}>Sign in</Link>
          </p>
        </div>
      </div>
    </div>
  );
}