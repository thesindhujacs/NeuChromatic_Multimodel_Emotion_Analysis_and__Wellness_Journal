'use client';
import { useEffect, useMemo, useState } from "react";
import { auth } from "@/lib/firebase";
import { onAuthStateChanged, signOut } from "firebase/auth";
import { useRouter } from "next/navigation";
import { analyze, rowsToCSV } from "@/lib/research";

const f = (x, d = 2) => (x === null || x === undefined || Number.isNaN(x) ? "—" : Number(x).toFixed(d));
const ci = (c) => (c ? "[" + f(c[0]) + ", " + f(c[1]) + "]" : "—");
const pct = (x) => (x === null || x === undefined ? "—" : Math.round(x * 100) + "%");
const card = { background: "white", borderRadius: "20px", padding: "24px", boxShadow: "0 2px 12px rgba(0,0,0,0.05)", marginBottom: "20px" };
const h3 = { fontFamily: "'Playfair Display', serif", fontSize: "19px", color: "#1C1C2E", margin: "0 0 4px" };
const note = { fontSize: "12px", color: "#9CA3AF", margin: "0 0 14px", lineHeight: 1.6 };

function T({ head, rows }) {
  return (
    <div style={{ overflowX: "auto" }}>
      <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "13px" }}>
        <thead>
          <tr>
            {head.map((h, i) => (
              <th key={i} style={{ textAlign: "left", padding: "8px 10px", borderBottom: "2px solid #EDE9FE", color: "#7C3AED", fontWeight: "600", whiteSpace: "nowrap" }}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>
              {r.map((c, j) => (
                <td key={j} style={{ padding: "8px 10px", borderBottom: "1px solid #F3F4F6", color: "#374151", fontWeight: j === 0 ? "600" : "400" }}>{c}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function download(name, text, type) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement("a");
  a.href = url; a.download = name; a.click();
  URL.revokeObjectURL(url);
}

export default function ResearchPage() {
  const router = useRouter();
  const [status, setStatus] = useState("loading");
  const [data, setData] = useState(null);
  const [email, setEmail] = useState("");

  const logout = async () => {
    try { sessionStorage.clear(); } catch (e) {}
    await signOut(auth);
    router.push("/login");
  };

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (u) => {
      if (!u) { router.push("/login"); return; }
      setEmail(u.email || "");
      try {
        const token = await u.getIdToken();
        const res = await fetch("/api/research", { method: "POST", headers: { Authorization: "Bearer " + token } });
        const j = await res.json();
        if (res.status === 403) { setStatus("denied"); return; }
        if (!j.success) { setStatus("error"); return; }
        setData(j.data); setStatus("ok");
      } catch (e) { setStatus("error"); }
    });
    return () => unsub();
  }, []);

  const R = useMemo(() => (data ? analyze(data.rows, data.who5) : null), [data]);

  const accountButtons = (
    <div style={{ display: "flex", gap: "10px", alignItems: "center", flexWrap: "wrap" }}>
      {email && <span style={{ fontSize: "12px", color: "#9CA3AF" }}>{email}</span>}
      <button className="btn-secondary" style={{ padding: "9px 16px", fontSize: "13px" }} onClick={() => router.push("/settings")}>Account</button>
      <button className="btn-secondary" style={{ padding: "9px 16px", fontSize: "13px" }} onClick={logout}>Sign out</button>
    </div>
  );

  const shell = (children) => (
    <div style={{ minHeight: "100vh", background: "#FDFBF7", fontFamily: "'Inter', sans-serif" }}>
      <div style={{ maxWidth: "1000px", margin: "0 auto", padding: "40px 24px" }}>{children}</div>
    </div>
  );

  if (status === "loading") return shell(<p style={{ color: "#6B7280" }}>Loading study data...</p>);

  if (status === "denied") {
    return shell(
      <>
        <p style={{ color: "#6B7280", lineHeight: 1.7, marginBottom: "16px" }}>
          This page is for researcher accounts only. Your email must be verified and listed in RESEARCHER_EMAILS.
        </p>
        {accountButtons}
      </>
    );
  }

  if (status === "error" || !R) {
    return shell(
      <>
        <p style={{ color: "#DC2626", marginBottom: "16px" }}>Could not load the study data.</p>
        {accountButtons}
      </>
    );
  }

  const s = R.sample;
  const warn = [];
  if (s.ratedPeople < 10) warn.push("Fewer than 10 participants with self-ratings: treat every interval as exploratory.");
  if (s.complete < 30) warn.push("Fewer than 30 complete four-modality sessions: the ablation comparison is underpowered.");
  if (R.prepost.n && !R.prepost.ci) warn.push("Not enough pre/post pairs from enough people for an interval yet.");

  return shell(
    <>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: "12px", marginBottom: "20px" }}>
        <div>
          <h1 style={{ fontFamily: "'Playfair Display', serif", fontSize: "34px", color: "#1C1C2E", margin: 0 }}>Study results</h1>
          <p style={{ color: "#6B7280", fontSize: "13px", margin: "6px 0 0" }}>Pseudonymised, consenting participants only, derived fields only. Intervals are 95% cluster bootstraps over participants.</p>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: "10px", alignItems: "flex-end" }}>
          {accountButtons}
          <div style={{ display: "flex", gap: "10px" }}>
            <button className="btn-secondary" style={{ padding: "9px 16px", fontSize: "13px" }} onClick={() => download("neuchromatic_dataset.csv", rowsToCSV(data.rows), "text/csv")}>⬇️ Dataset CSV</button>
            <button className="btn-secondary" style={{ padding: "9px 16px", fontSize: "13px" }} onClick={() => download("neuchromatic_results.json", JSON.stringify(R, null, 2), "application/json")}>⬇️ Results JSON</button>
          </div>
        </div>
      </div>

      {warn.length > 0 && <div style={{ ...card, background: "#FEF3C7", boxShadow: "none" }}>{warn.map((w, i) => <p key={i} style={{ margin: "2px 0", fontSize: "13px", color: "#92400E" }}>⚠️ {w}</p>)}</div>}

      <div style={card}>
        <h3 style={h3}>Sample</h3>
        <T head={["Participants", "Full sessions", "Check-ins", "Self-rated sessions", "Self-rated: people", "Complete (all 4 modalities)", "Complete: people"]}
          rows={[[s.participants, s.sessions, s.checkins, s.rated, s.ratedPeople, s.complete, s.completePeople]]} />
      </div>

      <div style={card}>
        <h3 style={h3}>1. Valence: AI reading vs the person's own rating</h3>
        <p style={note}>r = Pearson (95% CI). MAE on a −1…1 scale. Acc = agreement on negative/neutral/positive. Label→valence uses the approximate table in lib/affect.js.</p>
        <T head={["Modality", "n", "people", "r", "95% CI", "ρ", "MAE", "Acc"]}
          rows={R.valence.map((x) => [x.label, x.n, x.people, f(x.r), ci(x.ci), f(x.rho), f(x.mae), pct(x.acc)])} />
      </div>

      <div style={card}>
        <h3 style={h3}>2. Does fusing modalities help? (ablation, complete-case)</h3>
        <p style={note}>Every row uses the same sessions, so rows are directly comparable. This answers your core research question.</p>
        <T head={["Condition", "n", "people", "r", "95% CI", "ρ", "MAE", "Acc"]}
          rows={R.ablation.map((x) => [x.label, x.n, x.people, f(x.r), ci(x.ci), f(x.rho), f(x.mae), pct(x.acc)])} />
      </div>

      <div style={card}>
        <h3 style={h3}>3. Arousal</h3>
        <T head={["Source", "n", "people", "r", "95% CI", "ρ", "MAE"]}
          rows={[...R.arousal.map((x) => [x.label + " label", x.n, x.people, f(x.r), ci(x.ci), f(x.rho), f(x.mae)]),
            ["Journal intensity (1–10)", R.intensityArousal.n, R.intensityArousal.people, f(R.intensityArousal.r), ci(R.intensityArousal.ci), "—", "—"]]} />
      </div>

      <div style={card}>
        <h3 style={h3}>4. Does cross-modal consistency predict where the AI is wrong?</h3>
        <p style={note}>If consistency is meaningful, error should be lower when modalities are aligned, and the correlations below should be negative.</p>
        <T head={["Consistency level", "n", "Mean abs error", "Mean self valence (−1…1)", "Mean self arousal (0…1)"]}
          rows={R.calibration.byLevel.map((x) => [x.level, x.n, f(x.mae), f(x.selfV), f(x.selfA)])} />
        <p style={{ fontSize: "13px", color: "#374151", margin: "14px 0 0", lineHeight: 1.8 }}>
          ρ(consistency, error) = <strong>{f(R.calibration.consVsErr.r)}</strong> {ci(R.calibration.consVsErr.ci)} (n={R.calibration.consVsErr.n}) ·
          ρ(confidence %, error) = <strong>{f(R.calibration.confVsErr.r)}</strong> {ci(R.calibration.confVsErr.ci)} (n={R.calibration.confVsErr.n})
        </p>
      </div>

      <div style={card}>
        <h3 style={h3}>5. Within-session change (pre → post, 1–9 points)</h3>
        <p style={note}>No control group, and regression to the mean and demand effects are possible. Report as descriptive, never causal.</p>
        <T head={["Measure", "n", "people", "Mean Δ", "SD", "dz", "95% CI"]}
          rows={[["Valence", R.prepost.n, R.prepost.people, f(R.prepost.valence.mean), f(R.prepost.valence.sd), f(R.prepost.valence.dz), ci(R.prepost.valence.ci)],
            ["Arousal", R.prepost.n, R.prepost.people, f(R.prepost.arousal.mean), f(R.prepost.arousal.sd), f(R.prepost.arousal.dz), ci(R.prepost.arousal.ci)]]} />
      </div>

      <div style={card}>
        <h3 style={h3}>6. User feedback, hallucination guard, prompt style</h3>
        <p style={{ fontSize: "13px", color: "#374151", margin: "0 0 14px", lineHeight: 1.8 }}>
          “Does this fit?” (n={R.feedback.n}): fit {pct(R.feedback.fit)} · partly {pct(R.feedback.partly)} · no {pct(R.feedback.no)}.
          Evidence quotes verified in the text: <strong>{R.feedback.evVerified}/{R.feedback.evClaimed}</strong> ({pct(R.feedback.evRate)}).
          Annotator model(s): {R.feedback.models.join(", ") || "—"}.
        </p>
        <T head={["Prompt style", "Sessions", "Feedback n", "Fit", "Fit + partly", "Evidence verified", "Mean consistency"]}
          rows={R.byStyle.map((x) => [x.style, x.n, x.fbN, pct(x.fit), pct(x.fitPartly), pct(x.evRate), f(x.cons)])} />
      </div>

      <div style={card}>
        <h3 style={h3}>7. Image stimulus validation</h3>
        <p style={{ fontSize: "13px", color: "#374151", margin: 0 }}>n={R.image.n}: full agreement {pct(R.image.full)} · partial {pct(R.image.partial)} · none {pct(R.image.none)}</p>
      </div>

      <div style={card}>
        <h3 style={h3}>8. Drawing process vs self-rating (Spearman)</h3>
        <p style={note}>Model-free signals. Touch and mouse differ a lot in speed; {R.touchShare === null ? "touch share unknown" : pct(R.touchShare) + " of these drawings used touch"}. Consider stratifying.</p>
        <T head={["Feature", "n", "ρ with arousal", "Arousal 95% CI", "ρ with valence", "Valence 95% CI"]}
          rows={R.process.map((x) => [x.label, x.arousal.n, f(x.arousal.r), ci(x.arousal.ci), f(x.valence.r), ci(x.valence.ci)])} />
      </div>

      <div style={card}>
        <h3 style={h3}>9. WHO-5 wellbeing (0–100)</h3>
        <p style={{ fontSize: "13px", color: "#374151", margin: 0, lineHeight: 1.8 }}>
          {R.who.people} people answered; {R.who.repeat} answered ≥2 times. First → last (repeaters): {f(R.who.meanFirst, 1)} → {f(R.who.meanLast, 1)} (mean change {f(R.who.meanChange, 1)}, SD {f(R.who.sdChange, 1)}).<br />
          Between people: r(mean self valence, WHO-5) = {f(R.who.selfVsWho.r)} (n={R.who.selfVsWho.n}) · r(mean AI journal valence, WHO-5) = {f(R.who.aiVsWho.r)} (n={R.who.aiVsWho.n}). Needs n ≥ 5 people to show.
        </p>
      </div>

      <div style={card}>
        <h3 style={h3}>10. Compliance</h3>
        <p style={{ fontSize: "13px", color: "#374151", margin: 0, lineHeight: 1.8 }}>
          Sessions per person: mean {f(R.compliance.perPersonMean, 1)}, median {f(R.compliance.perPersonMedian, 1)} · all four modalities {pct(R.compliance.allFourShare)} · pre-rating {pct(R.compliance.preShare)} · post-rating {pct(R.compliance.postShare)}
        </p>
      </div>
    </>
  );
}