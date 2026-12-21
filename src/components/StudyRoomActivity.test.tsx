import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { RoomActivity, useStudyRoomActivity } from "@/hooks/useStudyRoomActivity";
import StudyRoomActivity from "./StudyRoomActivity";

const mocks = vi.hoisted(() => ({ paused: true, rpc: vi.fn(), voice: vi.fn() }));
vi.mock("../../supabase/functions/_shared/studyVoice", async (importOriginal) => ({
  ...await importOriginal<typeof import("../../supabase/functions/_shared/studyVoice")>(),
  get STUDY_VOICE_PAUSED() { return mocks.paused; },
}));
vi.mock("@/hooks/useStudyRoomActivity", () => ({ setStudyRoomMic: vi.fn() }));
vi.mock("@/hooks/useStudyRoomVoice", () => ({ useStudyRoomVoice: mocks.voice }));
vi.mock("@/lib/studyRoomActivityRpc", () => ({ studyRoomActivityRpc: mocks.rpc }));

const data: RoomActivity = { owner: true, inbox: [], mic: null, requests: [], speaker: null };
const activity = (value: RoomActivity): ReturnType<typeof useStudyRoomActivity> => ({
  data: value, failed: false, refresh: vi.fn(async () => value),
  voiceReady: true, voiceListener: { current: null },
});
const room = (value: RoomActivity = data, language: "ar" | "en" = "ar") =>
  <StudyRoomActivity room="room" user="student" members="student" language={language} activity={activity(value)} />;

beforeEach(() => {
  mocks.paused = true;
  mocks.rpc.mockReset().mockResolvedValue({ error: null });
  mocks.voice.mockReset().mockReturnValue({ audio: { current: null } });
});
afterEach(cleanup);

describe("study room with voice paused", () => {
  it("renders no repeated notices or blank panel even after repeated room snapshots", () => {
    const { container, rerender } = render(<>{room()}{room(data, "en")}</>);
    expect(container).toBeEmptyDOMElement();
    for (let i = 0; i < 20; i++) rerender(<>{room({ ...data })}{room({ ...data }, "en")}</>);
    expect(container).toBeEmptyDOMElement();
    expect(mocks.voice.mock.calls.every(([options]) => options.ready === false)).toBe(true);
  });

  it("keeps incoming cheers visible and dismissible without a voice notice", async () => {
    const received = { ...data, inbox: [{ sender_id: "friend", sender_name: "Ali", created_at: "2026-12-21T10:00:00Z", reward_points: 1 }] };
    render(room(received, "en"));
    expect(screen.getByText("Ali")).toBeVisible();
    expect(screen.queryByText("Voice features are temporarily paused.")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Dismiss notifications" }));
    await waitFor(() => expect(mocks.rpc).toHaveBeenCalledWith("dismiss_study_room_encouragements", { _room: "room", _through: received.inbox[0].created_at }));
  });

  it("preserves the voice controls when the existing pause flag is lifted", () => {
    mocks.paused = false;
    render(room(data, "en"));
    expect(screen.getByRole("heading", { name: "Room audio" })).toBeVisible();
    expect(screen.getByRole("button", { name: "Turn on mic" })).toBeVisible();
    expect(mocks.voice).toHaveBeenCalledWith(expect.objectContaining({ ready: true }));
  });
});
