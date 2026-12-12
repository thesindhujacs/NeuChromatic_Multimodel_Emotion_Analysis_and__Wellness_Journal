import Link from "next/link";

const CONTACT_EMAIL = "lefred0101@example.com";

function Section({ title, children }) {
  return (
    <section style={{ marginBottom: "32px" }}>
      <h2 style={{ fontFamily: "'Playfair Display', serif", fontSize: "22px", color: "#7C3AED", marginBottom: "10px" }}>
        {title}
      </h2>
      <div style={{ fontSize: "15px", color: "#374151", lineHeight: 1.8 }}>{children}</div>
    </section>
  );
}

export const metadata = { title: "Privacy Policy · NeuChromatic" };

export default function PrivacyPage() {
  return (
    <div style={{ minHeight: "100vh", background: "#FDFBF7", fontFamily: "'Inter', sans-serif" }}>
      <nav style={{
        display: "flex", justifyContent: "space-between", alignItems: "center",
        padding: "20px 48px", background: "white", borderBottom: "1px solid #F3F4F6"
      }}>
        <Link href="/dashboard" style={{ textDecoration: "none", display: "flex", alignItems: "center", gap: "10px" }}>
          <span style={{ fontSize: "24px" }}>🧠</span>
          <span style={{
            fontFamily: "'Playfair Display', serif", fontSize: "20px", fontWeight: "700",
            background: "linear-gradient(135deg, #7C3AED, #0D9488)",
            WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent"
          }}>NeuChromatic</span>
        </Link>
        <Link href="/login" style={{ color: "#6B7280", fontSize: "14px", textDecoration: "none" }}>← Back</Link>
      </nav>

      <div style={{ maxWidth: "760px", margin: "0 auto", padding: "56px 24px" }}>
        <h1 style={{ fontFamily: "'Playfair Display', serif", fontSize: "40px", color: "#1C1C2E", marginBottom: "8px" }}>
          Privacy Policy
        </h1>
        <p style={{ color: "#9CA3AF", fontSize: "14px", marginBottom: "40px" }}>Last updated: December 2026</p>

        <Section title="1. What NeuChromatic is, and is not">
          NeuChromatic is a self-reflection and research tool. It helps you notice emotional patterns across writing, an image reaction, a drawing and a color exercise. It is <strong>not</strong> a medical device, does not diagnose anything, and is not a substitute for professional care. Its outputs are wellness indicators, not clinical results.
        </Section>

        <Section title="2. What we collect">
          <ul style={{ paddingLeft: "20px" }}>
            <li>Account details: your email address and display name (handled by Firebase Authentication), or your Google account basics if you sign in with Google.</li>
            <li>Session content: journal text, your written reactions to an image, your drawing (stored as a small compressed image) and its description, your color choices, and your chatbot messages.</li>
            <li>AI-derived labels: detected emotions, intensity scores, keywords, consistency and confidence indicators, and generated reports.</li>
            <li>Voice input: if you use the microphone button, speech recognition is performed by your browser. In Chrome and Edge this audio may be processed by the browser vendor's speech service. NeuChromatic never receives or stores your audio, only the resulting text.</li>
          </ul>
        </Section>

        <Section title="3. How your data is processed">
          Text from your entries and chat (never your name or email) is sent from our server to Groq, a third-party AI inference provider, to generate emotion analysis, chatbot replies and reports. Drawing images are not sent to the AI; only your written description is. Groq's own terms govern how it handles that text. Please avoid including real names or identifying details in your entries.
        </Section>

        <Section title="4. Where your data is stored">
          <ul style={{ paddingLeft: "20px" }}>
            <li>Supabase (PostgreSQL): your sessions and reports, linked to an anonymous account ID rather than your email or name.</li>
            <li>Your browser: a local cache (localStorage) on your own device for speed. Signing out on a shared device is recommended.</li>
            <li>Firebase Authentication: your login credentials.</li>
          </ul>
        </Section>

        <Section title="5. How we protect it">
          <ul style={{ paddingLeft: "20px" }}>
            <li>All traffic uses HTTPS/TLS.</li>
            <li>Your browser cannot read the database directly. Every request goes through our server, which verifies your login and returns only your own data. Row Level Security is enabled in Supabase so direct public access is blocked.</li>
            <li>AI and database keys are held on the server and never sent to your browser.</li>
            <li>Journal text and drawing descriptions are additionally encrypted before storage (AES-256-GCM).</li>
          </ul>
          No system is perfectly secure, and we cannot guarantee absolute security.
        </Section>

        <Section title="6. Research use">
          If you take part in a study, de-identified and aggregated results (for example, how often different input types agree) may be used in academic work. Participation is voluntary, and you can delete your data at any time.
        </Section>

        <Section title="7. Your controls">
          From <Link href="/settings" style={{ color: "#7C3AED" }}>Account & data</Link> you can download everything we hold about you, request a password reset, and permanently delete your account together with all sessions and reports.
        </Section>
        <Section title="Research pilot (optional)">
          If you choose to join the research pilot on the <Link href="/study" style={{ color: "#7C3AED" }}>Study page</Link>, researchers receive only derived labels and numbers (emotion labels, intensities, your slider ratings, drawing-activity counts such as stroke count and time, and wellbeing scores), linked to a scrambled code. They never receive your name, email, journal text, drawings, chat messages or descriptions. You can withdraw at any time; nothing new is shared after that. Results already included in an analysis or publication cannot be removed, though they contain no identifying information. Researchers cannot see who you are and cannot respond if you are struggling.
        </Section>

        <Section title="8. If you are struggling">
          If you feel unsafe or are thinking about harming yourself, please contact local emergency services (112 in India) or a trusted person right away. In India you can also reach Tele-MANAS, the government mental health helpline, on 14416. Please check the number is current for your region. NeuChromatic cannot respond to emergencies.
        </Section>

        <Section title="9. Contact">
          Questions or requests: <strong>{CONTACT_EMAIL}</strong>
        </Section>
      </div>
    </div>
  );
}