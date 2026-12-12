# NeuChromatic

**A multimodal emotion reflection platform.** People express how they feel through writing, an image reaction, a drawing and a colour body map. An AI reads each one, the app compares the readings, tracks patterns over time, and offers gentle, non-clinical feedback.

> NeuChromatic is a **self-reflection and research tool, not a medical device**. It does not diagnose, treat or replace professional care. All outputs are tentative wellness indicators.

**Live demo:** https://neu-chromatic-multimodel-emotion-an.vercel.app/

## Research question

Does combining four expressive modalities (text, image reaction, drawing, colour) let an AI read emotion more accurately than writing alone, when judged against the person's own ratings? Cross-modal disagreement is treated as a signal worth studying, not as an error.

## Features

**Full session (6 steps)**

1. **Journal entry:** five prompt styles, typed or spoken. Self-rating first, then the AI reading with evidence phrases quoted from the person's own text and a "Does this fit?" check.
2. **Image reaction:** curated stimulus bank with documented categories and valence/arousal placements (Russell's circumplex).
3. **Drawing:** HTML5 canvas, compressed storage, written description, and drawing-process summaries (strokes, time, coverage, colours).
4. **Colour body map:** six regions, ten colours.
5. **Reflection chatbot (Neu):** three questions plus a closing message. It listens, and re-asks when an answer is unclear.
6. **For You:** summary, affirmations, emotion-matched games and video searches, plus a short post-session rating.

**Also**

- **60-second check-in:** emotion chips, intensity, one line, a colour, and a micro-habit.
- **Reports:** timeline, distribution, Then vs. Now, cross-modal insights (consistency, confidence, personal baseline, modality weights), drawing gallery, and a wellness reflection report.
- **Habit support:** nudges, a guilt-free reflection rhythm (no streak resets), milestones.
- **Accounts:** email or Google sign-in, email verification, password reset, data download, account deletion, privacy policy.
- **Optional research pilot:** opt-in consent, weekly WHO-5, and a researcher-only results dashboard.

## Tech stack

- Next.js 16 (App Router, Turbopack) and React 19, hosted on Vercel
- Firebase Authentication (email/password and Google)
- Supabase PostgreSQL (server-side access only)
- Groq API for language models (`openai/gpt-oss-120b` by default, with automatic fallback; override with `GROQ_MODELS`)
- `jose` for verifying Firebase ID tokens, Recharts for charts
- Browser Web Speech API for voice input (optional Whisper route available)

## Getting started

### 1. Install

```bash
git clone https://github.com/<your-username>/<your-repo>.git
cd <your-repo>
npm install
```

### 2. Environment variables

Create `.env.local` (never commit it):

```
NEXT_PUBLIC_FIREBASE_API_KEY=
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=
NEXT_PUBLIC_FIREBASE_PROJECT_ID=

NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=        # server only

GROQ_API_KEY=                     # server only
GROQ_MODELS=                      # optional, comma separated

DATA_ENCRYPTION_KEY=              # optional, 64 hex characters
RESEARCHER_EMAILS=                # comma separated, verified emails
RESEARCH_SALT=                    # random string, keep constant for the whole study
```

Generate a salt or encryption key with:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

If you enable `DATA_ENCRYPTION_KEY`, back it up and use the same value everywhere. Losing it makes encrypted entries unreadable.

### 3. Firebase

Enable **Email/Password** and **Google** sign-in, and add your domains (including your Vercel domain) under Authentication → Settings → Authorized domains.

### 4. Supabase

Run this in the SQL editor:

```sql
create table if not exists sessions (
  id uuid default gen_random_uuid() primary key,
  user_id text not null,
  user_email text,
  user_name text,
  created_at timestamptz default timezone('utc'::text, now()),
  journal_text text,
  emotion_data jsonb,
  image_reaction jsonb,
  drawing_data text,
  drawing_description text,
  drawing_analysis jsonb,
  color_fill jsonb,
  chatbot_messages jsonb,
  for_you_data jsonb
);

create table if not exists reports (
  id uuid default gen_random_uuid() primary key,
  user_id text not null,
  created_at timestamptz default timezone('utc'::text, now()),
  report_text text,
  session_count int
);

create table if not exists study_records (
  id uuid default gen_random_uuid() primary key,
  user_id text not null,
  kind text not null check (kind in ('consent','who5')),
  data jsonb not null default '{}',
  created_at timestamptz default timezone('utc'::text, now())
);

alter table sessions enable row level security;
alter table reports enable row level security;
alter table study_records enable row level security;

revoke all on table sessions from anon, authenticated;
revoke all on table reports from anon, authenticated;
revoke all on table study_records from anon, authenticated;

create index if not exists sessions_user_idx on sessions (user_id, created_at);
create index if not exists study_records_user_idx on study_records (user_id, kind, created_at);
```

The browser never talks to Supabase directly. All access goes through `/api/db`, which verifies the Firebase login first.

### 5. Run

```bash
npm run dev      # development
npm run build    # production build
npm run start    # run the production build
```

## Project structure

```
app/
  (auth)/login, signup      sign-in pages
  dashboard                 home, nudges, rhythm
  journal/                  hub, entry, psych/{image,drawing,color}, chatbot, foryou
  checkin                   60-second check-in
  reports                   personal analytics
  settings                  account, data download, research pilot, delete account
  privacy                   privacy policy
  study                     research pilot information, consent, WHO-5
  research                  researcher-only results dashboard
  api/                      analyze-emotion, color-analysis, chatbot, db, research
components/                 shared UI (sliders, gallery, insights, avatar, guards...)
lib/                        data layer, AI calls, prompts, validation, analytics, stats
```

## How the AI is kept honest

- Three-layer input validation (client, server heuristic, AI validity gate), so gibberish is rejected before anything is saved.
- A fixed vocabulary of 22 emotion labels, so readings can be compared across modalities.
- An intensity rubric and a low temperature (0.3) for repeatable results.
- The model must quote phrases from the text. The server verifies each quote against the original, and the claimed-versus-verified rate is tracked.
- The annotator model name is saved with every result.
- A conservative safety screen shows support information (112, Tele-MANAS 14416 in India). It is not a crisis service.

## Research pilot and privacy

- Participation is opt-in, adults only, and can be withdrawn at any time from Settings, the Study page or the footer.
- Only data created after consent is exported, and only derived labels and numbers. Never names, emails, journal text, drawings, descriptions or chat messages.
- Participant ids are salted hashes. Researcher accounts can only view results, cannot create entries, and are excluded from the dataset.
- Sessions are stored against an anonymous account id. Optional application-level encryption covers journal text and drawing descriptions.
- Before collecting data from real participants, obtain approval from your institution's ethics committee. The consent text in the app is a draft.

## Deployment

1. Push to GitHub. Vercel builds on every push.
2. Add every environment variable in Vercel (Project → Settings → Environment Variables).
3. Add the Vercel domain to Firebase Authorized domains.
4. When a change tightens database permissions, deploy and test first, then run the SQL.

## Known limitations

- Drawings are analysed through the person's description, not the image itself.
- The label to valence/arousal table is approximate. Replace it with a published lexicon (for example Warriner et al. 2013 or NRC-VAD) and cite it before publication.
- Self-ratings are the best available criterion but can be rushed, skipped or inaccurate.
- Browser speech recognition accuracy varies. Language model output can vary between runs and versions.
- Small pilots give exploratory results, and pre-to-post changes have no control group, so they must not be described as causal.
- No neural or physiological data is collected. Neuroplasticity is only a theoretical motivation for repeated reflection.

## Roadmap

- Human-labelled gold set and inter-rater agreement, compared across models
- Personalisation from each person's own corrections, evaluated on held-out entries
- Direct reading of drawings with a vision model
- Published valence/arousal norms, preregistration, automated tests, stronger rate limiting

## Troubleshooting

| Problem                                    | Fix                                                                          |
| ------------------------------------------ | ---------------------------------------------------------------------------- |
| `model_not_found` / decommissioned         | Set `GROQ_MODELS` to a currently available model                             |
| Strange build errors after copying folders | Delete `.next` and `node_modules`, run `npm install` again                   |
| Google sign-in does not open               | Disable ad blockers or privacy extensions for the site, or use email sign-in |
| Hydration warning with `fdprocessedid`     | A browser autofill extension; harmless and dev-only                          |

## Disclaimer

NeuChromatic supports self-reflection and research. It does not provide medical advice, diagnosis or treatment. If you feel unsafe or may harm yourself, call local emergency services (112 in India) or Tele-MANAS (14416), or contact someone you trust.
