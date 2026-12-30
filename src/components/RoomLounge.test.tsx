// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import PrivateStudyRooms from "./PrivateStudyRooms";
import StudyRoom from "./StudyRoom";
import { getActiveStudyRoomId } from "@/lib/activeStudyRoom";

const { writes, liveRoom, liveMember, getRows } = vi.hoisted(() => {
  const liveRoom = { id: "room-1", code: "AB1234", name: "Focus room", is_public: false, subject: "chemistry", owner_id: "owner" };
  const liveMember = { user_id: "self", display_name: "Student" };
  const writes = vi.fn();
  return { writes, liveRoom, liveMember, getRows: (table: string) => {
    switch (table) {
      case "study_room_members": return [liveMember];
      case "study_rooms": return [liveRoom];
      case "profiles": return [{ ...liveMember, gender: "male", character: null }];
      case "active_sessions": return [{ ...liveMember, subject: "chemistry", mission: "", started_at: new Date(Date.now() - 65_000).toISOString(), last_seen_at: new Date().toISOString(), elapsed_seconds: 65, is_running: true }];
      default: return [];
    }
  }};
});
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: { getUser: async () => ({ data: { user: { id: "self" } } }) },
    rpc: async () => ({ data: false, error: null }),
    from: (table: string) => {
      const rows = getRows(table);
      let write: string | null = null;
      const query = {
        select: () => query, eq: () => query, in: () => query, gte: () => query, order: () => query, limit: () => query,
        maybeSingle: async () => ({ data: rows[0] ?? null, error: null }),
        update: () => { write = "update"; return query; },
        delete: () => { write = "delete"; return query; },
        then: (resolve: (result: unknown) => unknown, reject?: (error: unknown) => unknown) => {
          if (write) writes(table, write);
          return Promise.resolve({ data: write ? null : rows, error: null }).then(resolve, reject);
        },
      };
      return query;
    },
  },
}));
vi.mock("@/lib/realtimeVisibility", () => ({ useVisibilityGatedChannel: () => {} }));
vi.mock("@/hooks/useStudyTimerPresence", () => ({ useStudyTimerPresence: () => ({}) }));
vi.mock("@/hooks/useStudyRoomActivity", () => ({ useJoinedStudyRoomActivity: () => ({ data: null, failed: false }) }));
vi.mock("@/components/StudyRoomActivity", () => ({ default: () => null, EncourageStudyRoomMember: () => null }));
vi.mock("@/components/CharacterAvatar", () => ({ CharacterAvatar: () => <span>Avatar</span> }));
vi.mock("@/components/StudentProfileDialog", () => ({
  default: ({ userId }: { userId: string | null }) => userId ? <output>{userId}</output> : null,
}));
vi.mock("@/components/StudyLounge", () => ({
  JoinedLounge: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  LoungeScenery: () => null,
  LoungeDesk: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  LoungeStatus: ({ state }: { state: string }) => <span>{state}</span>,
}));

beforeEach(() => {
  writes.mockClear();
  localStorage.clear();
  Object.defineProperty(HTMLElement.prototype, "scrollTo", { configurable: true, value: vi.fn() });
});
afterEach(() => cleanup());

describe("study room lounge without the additional status report card", () => {
  it("restores the private room, keeps members and room controls, and can still leave", async () => {
    const onRoomMembershipChange = vi.fn();
    render(<PrivateStudyRooms language="en" activeRoomId={liveRoom.id}
      onRoomMembershipChange={onRoomMembershipChange}
      timerSeconds={65} timerStarted timerRunning timerDisplayRunning>
      <div>Session timer content</div>
    </PrivateStudyRooms>);
    const leave = await screen.findByRole("button", { name: "Leave room" });
    expect(screen.getByText("Session timer content")).toBeInTheDocument();
    expect(await screen.findByRole("button", { name: "View Student's profile" })).toHaveTextContent("00:01:05");
    expect(screen.getByRole("button", { name: "Share link" })).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Room status report" })).toBeNull();
    expect(screen.queryByRole("button", { name: /Room status report/ })).toBeNull();
    expect(getActiveStudyRoomId()).toBe(liveRoom.id);
    expect(onRoomMembershipChange).toHaveBeenCalledWith(true, liveRoom);
    await act(async () => fireEvent.click(leave));
    await waitFor(() => expect(getActiveStudyRoomId()).toBeUndefined());
    expect(writes).toHaveBeenCalledWith("study_room_members", "delete");
    expect(screen.getByRole("button", { name: "Join" })).toBeEnabled();
    expect(onRoomMembershipChange).toHaveBeenCalledWith(false, undefined);
  });

  it("keeps the subject lounge's live student timer, but no duplicated status report", async () => {
    render(<StudyRoom language="ar" subject="chemistry" currentUserId={liveMember.user_id}
      timerSeconds={65} timerStarted timerRunning timerDisplayRunning />);
    expect(await screen.findByRole("button", { name: "ملف Student" })).toHaveTextContent("00:01:05");
    expect(screen.getByText("focus")).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "تقرير حالة الغرفة" })).toBeNull();
    expect(screen.queryByRole("button", { name: /تقرير حالة الغرفة/ })).toBeNull();
  });
});
