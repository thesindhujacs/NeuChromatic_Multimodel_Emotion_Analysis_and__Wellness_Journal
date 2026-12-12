'use client';
import { useEffect, useState } from "react";
import { auth } from "@/lib/firebase";
import {
  onAuthStateChanged, sendEmailVerification, sendPasswordResetEmail, signOut, deleteUser,
  reauthenticateWithCredential, reauthenticateWithPopup, EmailAuthProvider, GoogleAuthProvider
} from "firebase/auth";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { getUserSessions, formatSession, deleteAllUserData } from "@/lib/db";
import StudyCard from "@/components/StudyCard";

const card = { background: "white", borderRadius: "20px", padding: "28px", boxShadow: "0 2px 12px rgba(0,0,0,0.05)" };
const h3 = { fontFamily: "'Playfair Display', serif", fontSize: "20px", color: "#1C1C2E", margin: "0 0 6px" };
const sub = { fontSize: "14px", color: "#6B7280", margin: "0 0 16px", lineHeight: 1.6 };

export default function SettingsPage() {
  const [user, setUser] = useState(null);
  const [info, setInfo] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [showDelete, setShowDelete] = useState(false);
  const [confirmText, setConfirmText] = useState("");
  const [password, setPassword] = useState("");
  const router = useRouter();

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      if (!u) router.push("/login");
      else setUser(u);
    });
    return () => unsub();
  }, []);

  if (!user) return null;

  const isPasswordUser = user.providerData.some((p) => p.providerId === "password");

  const flash = (message, isError = false) => {
    setInfo(isError ? "" : message);
    setErr(isError ? message : "");
  };

  const resendVerification = async () => {
    try { await sendEmailVerification(auth.currentUser); flash("Verification email sent."); }
    catch (e) { flash("Please wait a minute before trying again.", true); }
  };

  const sendReset = async () => {
    try { await sendPasswordResetEmail(auth, user.email); flash("Password reset email sent to " + user.email + "."); }
    catch (e) { flash("Could not send the reset email. Try again shortly.", true); }
  };

  const exportData = async () => {
    setBusy(true);
    try {
      const rows = await getUserSessions(user.uid);
      const data = {
        exportedAt: new Date().toISOString(),
        account: { email: user.email, name: user.displayName },
        sessions: rows.map(formatSession),
      };
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "neuchromatic_my_data.json";
      a.click();
      URL.revokeObjectURL(url);
      flash("Your data has been downloaded.");
    } catch (e) {
      flash("Could not export your data.", true);
    }
    setBusy(false);
  };

  const handleSignOut = async () => {
    await signOut(auth);
    router.push("/login");
  };

  const handleDelete = async () => {
    if (confirmText !== "DELETE") return;
    setBusy(true);
    setErr("");
    try {
      const u = auth.currentUser;
      const uid = u.uid;

      // 1. Re-authenticate (Firebase requires a recent login for deletion)
      if (isPasswordUser) {
        if (!password) { flash("Please enter your password to confirm.", true); setBusy(false); return; }
        await reauthenticateWithCredential(u, EmailAuthProvider.credential(u.email, password));
      } else {
        await reauthenticateWithPopup(u, new GoogleAuthProvider());
      }

      // 2. Delete cloud data (sessions + reports)
      await deleteAllUserData();

      // 3. Clear this device's cache
      Object.keys(localStorage).forEach((k) => { if (k.includes(uid)) localStorage.removeItem(k); });

      // 4. Delete the login itself
      await deleteUser(u);
      router.push("/login");
    } catch (e) {
      if (e.code === "auth/wrong-password" || e.code === "auth/invalid-credential") flash("Incorrect password.", true);
      else if (e.code === "auth/popup-closed-by-user") flash("Confirmation cancelled.", true);
      else flash("Something went wrong. If your data was already removed, try again to finish deleting the account.", true);
    }
    setBusy(false);
  };

  return (
    <div style={{ minHeight: "100vh", background: "#FDFBF7", fontFamily: "'Inter', sans-serif" }}>
      <nav style={{
        display: "flex", justifyContent: "space-between", alignItems: "center",
        padding: "20px 48px", background: "white", borderBottom: "1px solid #F3F4F6"
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: "10px", cursor: "pointer" }} onClick={() => router.push("/dashboard")}>
          <span style={{ fontSize: "24px" }}>🧠</span>
          <span style={{
            fontFamily: "'Playfair Display', serif", fontSize: "20px", fontWeight: "700",
            background: "linear-gradient(135deg, #7C3AED, #0D9488)",
            WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent"
          }}>NeuChromatic</span>
        </div>
        <button onClick={() => router.push("/dashboard")} style={{
          background: "none", border: "1.5px solid #E5E7EB", borderRadius: "10px", padding: "8px 18px",
          cursor: "pointer", fontSize: "14px", color: "#6B7280", fontFamily: "Inter, sans-serif"
        }}>← Back</button>
      </nav>

      <div style={{ maxWidth: "680px", margin: "0 auto", padding: "56px 24px" }}>
        <h1 style={{ fontFamily: "'Playfair Display', serif", fontSize: "38px", color: "#1C1C2E", marginBottom: "28px" }}>
          Account & data
        </h1>

        {info && <div style={{ background: "#D1FAE5", color: "#059669", padding: "12px 16px", borderRadius: "12px", marginBottom: "16px", fontSize: "14px" }}>{info}</div>}
        {err && <div style={{ background: "#FEE2E2", color: "#DC2626", padding: "12px 16px", borderRadius: "12px", marginBottom: "16px", fontSize: "14px" }}>{err}</div>}

        <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
          <div style={card}>
            <h3 style={h3}>Your account</h3>
            <p style={sub}>
              {user.displayName || "—"} · {user.email}<br />
              Email status: <strong>{user.emailVerified ? "Verified ✓" : "Not verified"}</strong>
            </p>
            <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
              {!user.emailVerified && isPasswordUser && (
                <button className="btn-secondary" style={{ padding: "10px 18px", fontSize: "13px" }} onClick={resendVerification}>Resend verification email</button>
              )}
              {isPasswordUser && (
                <button className="btn-secondary" style={{ padding: "10px 18px", fontSize: "13px" }} onClick={sendReset}>Send password reset email</button>
              )}
              <button className="btn-secondary" style={{ padding: "10px 18px", fontSize: "13px" }} onClick={handleSignOut}>Sign out</button>
            </div>
          </div>

          <div style={card}>
            <h3 style={h3}>Your data</h3>
            <p style={sub}>
              Download everything stored about you as a JSON file. Read how it is handled in the{" "}
              <Link href="/privacy" style={{ color: "#7C3AED" }}>Privacy Policy</Link>.
            </p>
            <button className="btn-primary" style={{ padding: "10px 22px", fontSize: "14px" }} onClick={exportData} disabled={busy}>
              ⬇️ Download my data
            </button>
          </div>
          
          <StudyCard />

          <div style={{ ...card, border: "1.5px solid #FCA5A5" }}>
            <h3 style={{ ...h3, color: "#DC2626" }}>Delete account</h3>
            <p style={sub}>
              This permanently deletes your login, all journal sessions, drawings, chat history and reports. It cannot be undone.
            </p>
            {!showDelete ? (
              <button onClick={() => setShowDelete(true)} style={{
                background: "#FEF2F2", border: "1.5px solid #FCA5A5", color: "#DC2626", padding: "10px 22px",
                borderRadius: "10px", cursor: "pointer", fontSize: "14px", fontFamily: "Inter, sans-serif"
              }}>Delete my account…</button>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                <input className="input-field" placeholder="Type DELETE to confirm" value={confirmText} onChange={(e) => setConfirmText(e.target.value)} />
                {isPasswordUser && (
                  <input className="input-field" type="password" placeholder="Your password" value={password} onChange={(e) => setPassword(e.target.value)} />
                )}
                {!isPasswordUser && <p style={{ fontSize: "13px", color: "#6B7280", margin: 0 }}>You will be asked to confirm with Google.</p>}
                <div style={{ display: "flex", gap: "10px" }}>
                  <button onClick={handleDelete} disabled={busy || confirmText !== "DELETE"} style={{
                    background: confirmText === "DELETE" ? "#DC2626" : "#E5E7EB", color: "white", border: "none",
                    padding: "10px 22px", borderRadius: "10px", cursor: confirmText === "DELETE" ? "pointer" : "not-allowed",
                    fontSize: "14px", fontFamily: "Inter, sans-serif"
                  }}>{busy ? "Deleting..." : "Permanently delete"}</button>
                  <button onClick={() => { setShowDelete(false); setConfirmText(""); setPassword(""); }} className="btn-secondary" style={{ padding: "10px 22px", fontSize: "14px" }}>Cancel</button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}