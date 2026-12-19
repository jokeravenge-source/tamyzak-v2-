export const STUDY_VOICE_PAUSED: boolean = true;

export const studyVoicePausedMessage = {
  ar: "الميزات الصوتية متوقفة مؤقتاً.",
  en: "Voice features are temporarily paused.",
};

export const voiceOnlyTools = {
  podcastTutor: { ar: "المعلّم الصوتي", en: "Audio Tutor" },
  textToVideo: { ar: "النص إلى فيديو", en: "Text to Video" },
} as const;

export function isPausedVoiceTool(tool: string | null): tool is keyof typeof voiceOnlyTools {
  return STUDY_VOICE_PAUSED && tool !== null && Object.prototype.hasOwnProperty.call(voiceOnlyTools, tool);
}

const voiceEndpoints = new Set([
  "tts-speak",
  "text-to-video",
  "create-podcast-session",
  "get-session-status",
  "submit-checkpoint-answer",
  "skip-podcast-section",
  "ask-podcast-question",
  "podcast-practice-topics",
]);

export function pausedVoiceRequest(feature: string) {
  return STUDY_VOICE_PAUSED && voiceEndpoints.has(feature)
    ? { ok: false as const, status: 503, error: studyVoicePausedMessage.en }
    : null;
}
