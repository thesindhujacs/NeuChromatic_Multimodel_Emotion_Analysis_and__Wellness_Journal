'use client';
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { auth } from "@/lib/firebase";
import { onAuthStateChanged, sendEmailVerification } from "firebase/auth";

export default function VerifyBanner() {
  const [user, setUser] = useState(null);
  const [hidden, setHidden] = useState(false);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [, force] = useState(0);
  const pathname = usePathname();

  useEffect(() => onAuthStateChanged(auth, (u) => setUser(u)), []);

  const hiddenRoutes = ["/login", "/signup", "/privacy"];
  const needsVerify =
    user && !user.emailVerified &&
    user.providerData.some((p) => p.providerId === "password");

  if (!needsVerify || hidden || hiddenRoutes.includes(pathname)) return null;

  const resend = async () => {
    setBusy(true);
    setMsg("");
    try {
      await sendEmailVerification(auth.currentUser);
      setMsg("Verification email sent. Check your inbox and spam folder.");
    } catch (e) {
      setMsg("Please wait a minute before requesting another email.");
    }
    setBusy(false);
  };

  const refresh = async () => {
    setBusy(true);
    try {
      await auth.currentUser.reload();
      force((n) => n + 1);
      setMsg(auth.currentUser.emailVerified ? "Verified, thank you!" : "Not verified yet.");
    } catch (e) {}
    setBusy(false);
  };

  const btn = {
    background: "rgba(255,255,255,0.2)", border: "none", color: "white", padding: "5px 12px",
    borderRadius: "8px", fontSize: "12px", cursor: "pointer", fontFamily: "Inter, sans-serif"
  };

  return (
    <div style={{
      background: "linear-gradient(90deg, #7C3AED, #0D9488)", color: "white",
      padding: "8px 16px", fontSize: "13px", fontFamily: "Inter, sans-serif",
      display: "flex", justifyContent: "center", alignItems: "center", gap: "12px", flexWrap: "wrap"
    }}>
      <span>{msg || "Please verify your email to keep your account secure."}</span>
      <button onClick={resend} disabled={busy} style={btn}>Resend email</button>
      <button onClick={refresh} disabled={busy} style={btn}>I have verified</button>
      <button onClick={() => setHidden(true)} style={{ ...btn, background: "none", fontSize: "16px" }}>×</button>
    </div>
  );
}