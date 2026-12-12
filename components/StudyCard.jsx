'use client';
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { getRecords, saveRecord, getRole } from "@/lib/db";

const card = { background: "white", borderRadius: "20px", padding: "28px", boxShadow: "0 2px 12px rgba(0,0,0,0.05)" };

export default function StudyCard() {
  const router = useRouter();
  const [state, setState] = useState("loading");
  const [since, setSince] = useState(null);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const load = async () => {
    const role = await getRole();
    if (role.listed) { setState("hidden"); return; }
    const c = await getRecords("consent");
    const last = c[c.length - 1];
    if (last?.data?.researchUse) { setState("in"); setSince(last.created_at); }
    else setState("out");
  };
  useEffect(() => { load(); }, []);

  const withdraw = async () => {
    setBusy(true); setErr("");
    try {
      await saveRecord("consent", { researchUse: false, adult: true, version: "v1" });
      setConfirm(false);
      await load();
    } catch (e) { setErr("Could not save your choice. Please try again."); }
    setBusy(false);
  };

  if (state === "loading" || state === "hidden") return null;

  return (
    <div style={card}>
      <h3 style={{ fontFamily: "'Playfair Display', serif", fontSize: "20px", color: "#1C1C2E", margin: "0 0 6px" }}>Research pilot</h3>
      {state === "in" ? (
        <>
          <p style={{ fontSize: "14px", color: "#6B7280", margin: "0 0 16px", lineHeight: 1.6 }}>
            You are taking part (since {new Date(since).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}). Only labels and numbers are shared, never your text, drawings or identity. You can leave at any time. Nothing new is shared afterwards.
          </p>
          {err && <p style={{ color: "#DC2626", fontSize: "13px" }}>{err}</p>}
          {!confirm ? (
            <button onClick={() => setConfirm(true)} style={{ background: "#FEF2F2", border: "1.5px solid #FCA5A5", color: "#DC2626", padding: "10px 22px", borderRadius: "10px", cursor: "pointer", fontSize: "14px", fontFamily: "Inter, sans-serif" }}>Leave the research pilot</button>
          ) : (
            <div style={{ display: "flex", gap: "10px", alignItems: "center", flexWrap: "wrap" }}>
              <span style={{ fontSize: "14px", color: "#374151" }}>Stop sharing data for research?</span>
              <button onClick={withdraw} disabled={busy} style={{ background: "#DC2626", color: "white", border: "none", padding: "9px 20px", borderRadius: "10px", cursor: "pointer", fontSize: "14px", fontFamily: "Inter, sans-serif" }}>{busy ? "Saving..." : "Yes, leave"}</button>
              <button onClick={() => setConfirm(false)} className="btn-secondary" style={{ padding: "9px 20px", fontSize: "14px" }}>Keep taking part</button>
            </div>
          )}
        </>
      ) : (
        <>
          <p style={{ fontSize: "14px", color: "#6B7280", margin: "0 0 16px", lineHeight: 1.6 }}>You are not taking part. It is optional, and you can read what it involves before deciding.</p>
          <button className="btn-secondary" style={{ padding: "10px 22px", fontSize: "14px" }} onClick={() => router.push("/study")}>Learn more</button>
        </>
      )}
    </div>
  );
}