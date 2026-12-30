import type { StudyChallenge } from "./studyChallenges";

// Presentation only. Financial events describe confirmed changes and must never
// enter POINT_AWARD, which also drives gifts, ranks and progress.
export const STUDY_FEEDBACK = "tamayzak:study-feedback";
export type ClockAction = "start" | "pause" | "resume" | "break" | "back" | "checkIn" | "discard";
export type PointAction = "spent" | "held" | "refund" | "lost" | "won" | "deduction";
export type Feedback =
  | { kind: ClockAction | "correct" | "incorrect" | "completed" | "created" | "reopened" | "joined" | "challenge" | "saved" }
  | { kind: PointAction; points: number };
export type FeedbackEvent = CustomEvent<{ userId?: string; feedback: Feedback }>;

export function signalStudy(feedback: Feedback, userId?: string | null) {
  if (typeof window === "undefined" || userId === null || userId === "") return;
  if ("points" in feedback && (!Number.isSafeInteger(feedback.points) || feedback.points <= 0)) return;
  window.dispatchEvent(new CustomEvent(STUDY_FEEDBACK, { detail: { feedback, userId } }));
}

type Task = { id: string; done: boolean };
export function taskFeedback(before: Task[], after: Task[]) {
  const previous = new Map(before.map(item => [item.id, item.done]));
  for (const item of after) {
    if (!previous.has(item.id)) return signalStudy({ kind: "created" });
    if (previous.get(item.id) !== item.done) return signalStudy({ kind: item.done ? "completed" : "reopened" });
  }
}

// A reservation isn't a loss. Only a server-settled round with an explicit
// winner counts. Keep the last observed state across navigation in this tab.
export function challengeFeedback(userId: string, rooms: StudyChallenge[], watched: Set<string>) {
  for (const room of rooms) {
    if (room.challengeType !== "all_or_nothing" || room.myStatus !== "accepted") continue;
    const id = userId + ":" + room.id;
    if (room.roomState === "running" || room.roomState === "lobby") {
      watched.add(id);
    } else if (room.roomState === "settled" && room.winnerId && watched.delete(id)) {
      const won = room.winnerId === userId;
      signalStudy({ kind: won ? "won" : "lost", points: (won ? room.potPoints : room.wagerPoints) ?? 0 }, userId);
    } else if (room.roomState === "cancelled") {
      watched.delete(id);
    }
  }
}
