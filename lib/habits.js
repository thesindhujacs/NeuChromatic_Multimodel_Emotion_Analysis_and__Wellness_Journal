import { computeBaseline, computeConsistency, isMicro } from "@/lib/analytics";

export const CHECKIN_EMOTIONS = [
  { label: "Joy", emoji: "😊" }, { label: "Calm", emoji: "😌" },
  { label: "Hope", emoji: "🌟" }, { label: "Gratitude", emoji: "🙏" },
  { label: "Sadness", emoji: "😢" }, { label: "Loneliness", emoji: "🥺" },
  { label: "Anxiety", emoji: "😰" }, { label: "Overwhelm", emoji: "😵" },
  { label: "Frustration", emoji: "😤" }, { label: "Anger", emoji: "😠" },
  { label: "Confusion", emoji: "😕" }, { label: "Stress", emoji: "😣" },
];

export const CHECKIN_COLORS = [
  { name: "Red", hex: "#EF4444" }, { name: "Orange", hex: "#F97316" },
  { name: "Yellow", hex: "#F59E0B" }, { name: "Green", hex: "#10B981" },
  { name: "Blue", hex: "#3B82F6" }, { name: "Purple", hex: "#7C3AED" },
  { name: "Pink", hex: "#EC4899" }, { name: "Gray", hex: "#6B7280" },
];

export const MICRO_HABITS = {
  positive: [
    "Take 60 seconds to savour this feeling and notice where you feel it in your body.",
    "Tell one person about what is going well today.",
    "Write one sentence about what you did that helped you feel this way.",
  ],
  calm: [
    "Notice what helped you feel settled, and do a little more of it today.",
    "Take three slow breaths and enjoy the quiet for a minute.",
    "Jot down one thing that made today feel steady.",
  ],
  sad: [
    "Step outside or sit by a window for two minutes of daylight.",
    "Send one short message to someone you trust, even just 'thinking of you'.",
    "Do one tiny kind thing for yourself: water, a stretch, or a favourite song.",
  ],
  anxious: [
    "Try slow breathing: in for 4 counts, out for 6, five times.",
    "Name 5 things you can see and 4 things you can hear to ground yourself.",
    "Write the worry in one line, then one small step that is within your control.",
  ],
  angry: [
    "Pause before reacting: take 10 slow breaths or a short walk.",
    "Write the message you want to send, then close it without sending.",
    "Ask yourself what need sits under the anger: respect, rest, or fairness?",
  ],
  other: [
    "Take one slow breath and name what you feel in a single word.",
    "Drink some water and stretch for a minute.",
    "Write one sentence about what today asked of you.",
  ],
};

export const REFRAME = {
  positive: "e.g. I could make a little more room for this on busy days.",
  calm: "e.g. I could protect a few quiet minutes in my day.",
  sad: "e.g. I could reach out to one person instead of withdrawing.",
  anxious: "e.g. I could pause and breathe before I start imagining outcomes.",
  angry: "e.g. I could take a short break before I respond.",
  other: "e.g. I could pause for a breath and name the feeling first.",
};

export function pickHabit(family) {
  const list = MICRO_HABITS[family] || MICRO_HABITS.other;
  return list[new Date().getDate() % list.length];
}

export function dayKey(d) {
  const x = new Date(d);
  return x.getFullYear() + "-" + String(x.getMonth() + 1).padStart(2, "0") + "-" + String(x.getDate()).padStart(2, "0");
}

export function daysBetween(a, b) {
  const start = (d) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x.getTime(); };
  return Math.round((start(b) - start(a)) / 86400000);
}

// Guilt-free rhythm: counts active days, never resets
export function computeRhythm(sessions) {
  const list = (sessions || []).filter((s) => s.date);
  const days = new Set(list.map((s) => dayKey(s.date)));
  const today = new Date();
  const letters = ["S", "M", "T", "W", "T", "F", "S"];

  const last7 = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(today.getDate() - i);
    last7.push({ key: dayKey(d), label: letters[d.getDay()], active: days.has(dayKey(d)), isToday: i === 0 });
  }
  const countBack = (n) => {
    let c = 0;
    for (let i = 0; i < n; i++) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      if (days.has(dayKey(d))) c++;
    }
    return c;
  };

  const total = list.length;
  const ladder = [1, 5, 10, 25, 50, 100];
  return {
    last7,
    active7: countBack(7),
    active14: countBack(14),
    active30: countBack(30),
    total,
    totalDays: days.size,
    nextMilestone: ladder.find((n) => total < n) || null,
  };
}

// Picks ONE gentle, context-aware nudge (or null)
export function pickNudge(sessions) {
  const list = sessions || [];
  if (list.length === 0) {
    return { title: "Start small", text: "A 60-second check-in is enough to begin. There are no wrong answers.", cta: "Quick check-in", href: "/checkin" };
  }
  const last = list[list.length - 1];
  const gap = last.date ? daysBetween(last.date, new Date()) : 0;

  const counts = {};
  list.slice(-5).forEach((s) =>
    new Set((s.emotion?.keywords || []).map((k) => String(k).toLowerCase())).forEach((k) => { counts[k] = (counts[k] || 0) + 1; })
  );
  const theme = Object.entries(counts).filter(([, c]) => c >= 3).sort((a, b) => b[1] - a[1])[0]?.[0];

  if (gap >= 3) {
    return {
      title: "Welcome back",
      text: "It has been " + gap + " days. No catching up needed. A 60-second check-in is a good way to land." +
        (theme ? " \"" + theme + "\" has been showing up lately, if you want to look at it." : ""),
      cta: "Quick check-in", href: "/checkin",
    };
  }

  const base = computeBaseline(list);
  if (base.ready && base.flag === "above") {
    return { title: "A notable moment", text: "Your latest entry was more intense than your usual range. A quick check-in later can show whether it is easing.", cta: "Quick check-in", href: "/checkin" };
  }

  const lastFull = [...list].reverse().find((s) => !isMicro(s));
  if (lastFull && lastFull.date && daysBetween(lastFull.date, new Date()) <= 3 && computeConsistency(lastFull).level === "conflicting") {
    return { title: "Mixed signals", text: "Your last session showed different feelings across journal, image, drawing and color. That can be worth a short reflection.", cta: "Quick check-in", href: "/checkin" };
  }

  if (theme) {
    return { title: "A recurring theme", text: "\"" + theme + "\" has come up in several recent sessions. Want to look at what is behind it?", cta: "Full session", href: "/journal" };
  }
  return null;
}