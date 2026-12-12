// Strips heavy fields (drawings, chat history, long text) before sending to AI routes.
export function slimSession(s) {
  if (!s) return {};
  const out = { date: s.date, journalText: (s.journalText || "").slice(0, 200) };

  if (s.emotion) {
    out.emotion = {
      primaryEmotion: s.emotion.primaryEmotion,
      intensity: s.emotion.intensity,
      keywords: (s.emotion.keywords || []).slice(0, 5),
      inputMethod: s.emotion.inputMethod,
    };
  }
  if (s.imageReaction?.emotion) {
    out.imageReaction = {
      expectedEmotion: s.imageReaction.expectedEmotion,
      agreement: s.imageReaction.agreement,
      emotion: {
        primaryEmotion: s.imageReaction.emotion.primaryEmotion,
        intensity: s.imageReaction.emotion.intensity,
      },
    };
  }
  if (s.drawingAnalysis?.emotion) {
    out.drawingAnalysis = { emotion: s.drawingAnalysis.emotion, intensity: s.drawingAnalysis.intensity };
  }
  if (s.colorFill?.analysis?.emotion) {
    out.colorFill = { analysis: { emotion: s.colorFill.analysis.emotion } };
  }
  return out;
}

export const slimSessions = (sessions, max = 20) => (sessions || []).slice(-max).map(slimSession);
export const slimContext = (ctx) => slimSession(ctx);