'use client';
import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { auth } from "@/lib/firebase";
import { onAuthStateChanged } from "firebase/auth";
import { patchEmotion, getRecords, getRole } from "@/lib/db";
import AffectSliders, { EMPTY_AFFECT, affectReady } from "@/components/AffectSliders";

function useUser() {
  const [u, setU] = useState(null);
  useEffect(() => onAuthStateChanged(auth, setU), []);
  return u;
}

const sheet = {
  position: "fixed", zIndex: 60, background: "white", borderRadius: "20px", padding: "22px",
  boxShadow: "0 12px 40px rgba(28,28,46,0.25)", border: "1.5px solid #EDE9FE", fontFamily: "Inter, sans-serif",
};

// Researcher accounts are analysis-only: send them to /research from every participant page.
const RESEARCHER_OK = ["/research", "/settings", "/privacy", "/login", "/signup"];

function RoleGuard() {
  const pathname = usePathname();
  const router = useRouter();
  const user = useUser();

  useEffect(() => {
    if (!user) return;
    let live = true;
    (async () => {
      let role = null;
      try { role = JSON.parse(sessionStorage.getItem("nc_role_" + user.uid) || "null"); } catch (e) {}
      if (!role) {
        role = await getRole();
        try { sessionStorage.setItem("nc_role_" + user.uid, JSON.stringify(role)); } catch (e) {}
      }
      const allowed = RESEARCHER_OK.some((p) => pathname === p || pathname.startsWith(p + "/"));
      if (live && role.listed && !allowed) router.replace("/research");
    })();
    return () => { live = false; };
  }, [user, pathname]);

  return null;
}

function PostCheck() {
  const pathname = usePathname();
  const user = useUser();
  const [dbId, setDbId] = useState(null);
  const [val, setVal] = useState(EMPTY_AFFECT);
  const [state, setState] = useState("hidden");

  useEffect(() => {
    if (pathname !== "/journal/foryou" || !user) { setState("hidden"); return; }
    let timer;
    try {
      const cur = JSON.parse(localStorage.getItem("neuchromatic_current_" + user.uid) || "{}");
      if (cur.dbId && !localStorage.getItem("neuchromatic_post_" + cur.dbId)) {
        setDbId(cur.dbId);
        setVal(EMPTY_AFFECT);
        timer = setTimeout(() => setState("ask"), 1500);
      }
    } catch (e) {}
    return () => clearTimeout(timer);
  }, [pathname, user]);

  const finish = async (save) => {
    try { localStorage.setItem("neuchromatic_post_" + dbId, "1"); } catch (e) {}
    if (save && affectReady(val)) {
      await patchEmotion(dbId, { selfPost: { valence: val.v, arousal: val.a, scale: "SAM-9" } });
      setState("saved");
      setTimeout(() => setState("hidden"), 2200);
    } else {
      setState("hidden");
    }
  };

  if (state === "hidden") return null;
  return (
    <div style={{ ...sheet, left: "50%", bottom: "20px", transform: "translateX(-50%)", width: "min(94vw, 520px)" }}>
      {state === "saved" ? (
        <p style={{ margin: 0, fontSize: "15px", color: "#059669", textAlign: "center" }}>Thank you. Saved. 💜</p>
      ) : (
        <>
          <AffectSliders heading="One last thing: how do you feel now?" note="The same two sliders as before, after your session." value={val} onChange={setVal} />
          <div style={{ display: "flex", gap: "10px" }}>
            <button className="btn-primary" disabled={!affectReady(val)} onClick={() => finish(true)} style={{ flex: 1, padding: "11px", fontSize: "14px", opacity: affectReady(val) ? 1 : 0.5 }}>Save</button>
            <button className="btn-secondary" onClick={() => finish(false)} style={{ padding: "11px 20px", fontSize: "14px" }}>Skip</button>
          </div>
        </>
      )}
    </div>
  );
}

function StudyPrompt() {
  const pathname = usePathname();
  const router = useRouter();
  const user = useUser();
  const [msg, setMsg] = useState(null);

  useEffect(() => {
    if (pathname !== "/dashboard" || !user) { setMsg(null); return; }
    let live = true;
    (async () => {
      try {
        if (localStorage.getItem("neuchromatic_study_dismiss_" + user.uid) === new Date().toDateString()) return;
        const consents = await getRecords("consent");
        const last = consents[consents.length - 1];
        if (!last) {
          if (live) setMsg({ title: "Join our research pilot?", text: "Optional. See exactly what it involves before deciding. Takes two minutes.", cta: "Learn more" });
          return;
        }
        if (last.data?.researchUse) {
          const w = await getRecords("who5");
          const lw = w[w.length - 1];
          const days = lw ? (Date.now() - new Date(lw.created_at).getTime()) / 86400000 : 999;
          if (days >= 7 && live) setMsg({ title: "Weekly wellbeing check", text: "Five quick questions, about a minute.", cta: "Start" });
        }
      } catch (e) {}
    })();
    return () => { live = false; };
  }, [pathname, user]);

  if (!msg) return null;
  const dismiss = () => {
    try { localStorage.setItem("neuchromatic_study_dismiss_" + user.uid, new Date().toDateString()); } catch (e) {}
    setMsg(null);
  };
  return (
    <div style={{ ...sheet, right: "20px", bottom: "20px", width: "min(92vw, 340px)" }}>
      <p style={{ fontSize: "12px", fontWeight: "700", letterSpacing: "1px", color: "#7C3AED", margin: "0 0 4px" }}>{msg.title.toUpperCase()}</p>
      <p style={{ fontSize: "14px", color: "#374151", lineHeight: 1.6, margin: "0 0 14px" }}>{msg.text}</p>
      <div style={{ display: "flex", gap: "10px", alignItems: "center" }}>
        <button className="btn-primary" style={{ padding: "9px 18px", fontSize: "13px" }} onClick={() => router.push("/study")}>{msg.cta}</button>
        <button onClick={dismiss} style={{ background: "none", border: "none", color: "#9CA3AF", cursor: "pointer", fontSize: "13px", fontFamily: "Inter, sans-serif" }}>Not now</button>
      </div>
    </div>
  );
}

export default function GlobalExtras() {
  return (<><RoleGuard /><PostCheck /><StudyPrompt /></>);
}