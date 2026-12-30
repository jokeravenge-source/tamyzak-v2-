import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { STUDY_SESSION_STORAGE_KEY } from "@/lib/studyTimerDisplay";
import { COMPANION_SESSION_SAVED } from "@/lib/studyCompanion";
import { controlFloatingTimer } from "@/lib/floatingTimerControl";
import { useStudyStatus } from "@/hooks/useStudyStatus";

const backend = vi.hoisted(() => ({
  save: vi.fn(),
  start: vi.fn(),
  activity: vi.fn(),
}));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {
  auth: { getUser: async () => ({ data: { user: { id: "self" } } }) },
  rpc: async (name: string, args: unknown) => {
    if (name === "finish_study_timer") return backend.save(args);
    if (name === "start_study_timer") return backend.start(args);
    if (name === "study_activity_state") return backend.activity(args);
    if (name === "get_session_daily_ranks") return {
      data: { day: "2026-12-21", ready: true, own: { place: 12, seconds: 1200 },
        leaders: [{ username: "focus_student", place: 1, seconds: 3610 }] },
      error: null,
    };
    return { data: [], error: null };
  },
  from: () => {
    const query = {
      select: () => query, eq: () => query, in: () => query, order: () => query, limit: () => query,
      maybeSingle: async () => ({ data: { display_name: "Student" }, error: null }),
      then: (resolve: (result: unknown) => unknown) => Promise.resolve({ data: [], error: null }).then(resolve),
    };
    return query;
  },
} }));
vi.mock("@/hooks/useStudyTimerPresence", async (original) => ({
  ...await original<typeof import("@/hooks/useStudyTimerPresence")>(),
  notifyStudyTimerChanged: vi.fn(),
}));
vi.mock("@/lib/todosSync", () => ({ pushTodos: vi.fn(), pullTodos: async () => [] }));
vi.mock("@/components/SpotifyPlayerBlock", () => ({ default: () => null }));
vi.mock("@/components/PrivateStudyRooms", () => ({
  default: ({ children, timerSeconds }: { children: ReactNode; timerSeconds: number }) =>
    <section><output data-testid="private-room-clock">{timerSeconds}</output>{children}</section>,
}));
vi.mock("@/components/StudyRoom", () => ({
  default: ({ timerSeconds }: { timerSeconds: number }) => <output data-testid="subject-room-clock">{timerSeconds}</output>,
}));

vi.mock("@/features/trip/TripApp", () => ({
  TripApp: ({ onExit }: { onExit: () => void }) => <button type="button" onClick={onExit}>Exit flight</button>,
}));

vi.mock("./StudyGalaxy", () => ({
  default: ({ userId, language, onBack, onStudy }: { userId: string; language: "ar" | "en"; onBack: () => void; onStudy: () => void }) =>
    <main><h1>{language === "ar" ? "مجرة تميّزك" : "Study Galaxy"}</h1><output data-testid="galaxy-account">{userId}</output>
      <button onClick={onBack}>{language === "ar" ? "رجوع" : "Back"}</button>
      <button onClick={onStudy}>{language === "ar" ? "ابدأ جلسة دراسة" : "Start a study session"}</button></main>,
}));

import Sessions from "./Sessions";

const timerLease = { userId: "self", timerId: "00000000-0000-4000-8000-000000000001", clockOffsetMs: 0 };
const freeActivity = { flightActive: false, roomId: null, hasTimer: false, ownsTimer: false };

function StudyStatus() {
  return <output data-testid="character-status">{useStudyStatus("self")}</output>;
}

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  window.history.replaceState({}, "", "/");
  backend.save.mockReset();
  backend.start.mockReset().mockImplementation(async () => ({ data: new Date().toISOString(), error: null }));
  backend.activity.mockReset().mockResolvedValue({ data: freeActivity, error: null });
  vi.useFakeTimers();
  vi.setSystemTime(1_000_000);
  localStorage.setItem(STUDY_SESSION_STORAGE_KEY, JSON.stringify({
    ...timerLease,
    subject: "chemistry", started: true, running: true,
    accumulated: 0, startedAt: Date.now() - 20_000,
    pomodoro: true, pomodoroWorkMin: 50, pomodoroRestMin: 10,
    phase: "work", phaseStartSeconds: 0,
  }));
});
afterEach(() => { cleanup(); vi.useRealTimers(); });

describe("the session's one visible timer", () => {
  it("keeps the character in sync without local writes and ignores a previous account's timer", async () => {
    localStorage.setItem(STUDY_SESSION_STORAGE_KEY, JSON.stringify({ userId: "previous", subject: "chemistry", started: true, running: true }));
    const setItem = Storage.prototype.setItem;
    const storage = vi.spyOn(Storage.prototype, "setItem").mockImplementation(function (this: Storage, key, value) {
      if (key === STUDY_SESSION_STORAGE_KEY) throw new Error("Storage unavailable");
      setItem.call(this, key, value);
    });
    try {
      render(<><StudyStatus /><Sessions language="en" onBack={vi.fn()} /></>);
      await act(async () => {});
      fireEvent.click(screen.getByRole("button", { name: "Sessions" }));
      fireEvent.click(screen.getByRole("button", { name: "Room" }));
      expect(screen.queryByRole("timer")).toBeNull();
      expect(screen.getByTestId("character-status")).toHaveTextContent("ready");
      await act(async () => fireEvent.click(screen.getByRole("button", { name: "Chemistry" })));
      await act(async () => fireEvent.click(screen.getByRole("button", { name: "Start" })));
      expect(screen.getByTestId("character-status")).toHaveTextContent("studying");
      act(() => vi.advanceTimersByTime(2000));
      expect(screen.getByRole("timer")).toHaveTextContent("00:00:02");
      fireEvent.click(screen.getByRole("button", { name: "Pause" }));
      expect(screen.getByTestId("character-status")).toHaveTextContent("paused");
      fireEvent.click(screen.getByRole("button", { name: "Resume" }));
      expect(screen.getByTestId("character-status")).toHaveTextContent("studying");
    } finally {
      storage.mockRestore();
    }
  });

  it("shows the restored Arabic timer immediately and shares one clock with both rooms", async () => {
    render(<Sessions language="ar" onBack={vi.fn()} />);
    await act(async () => {});
    expect(screen.queryByRole("heading", { name: "شلون تريد تدرس اليوم؟" })).toBeNull();
    const mainClock = screen.getByRole("timer", { name: "وقت الجلسة" });
    expect(mainClock.textContent).toBe("00:49:40");
    expect(mainClock.getAttribute("dir")).toBe("ltr");
    expect(screen.queryByText(/إجمالي وقت الدراسة/)).toBeNull();
    expect(screen.getByTestId("private-room-clock").textContent).toBe("2980");
    expect(screen.getByTestId("subject-room-clock").textContent).toBe("2980");
    fireEvent.click(screen.getByRole("button", { name: "إيقاف مؤقت" }));
    act(() => vi.advanceTimersByTime(10_000));
    expect(mainClock.textContent).toBe("00:49:40");
    expect(screen.getByTestId("private-room-clock").textContent).toBe("2980");
    expect(screen.getByTestId("subject-room-clock").textContent).toBe("2980");
  });
});

describe("the two-hour study check-in", () => {
  const title = "Two hours completed!";
  const storedSession = () => JSON.parse(localStorage.getItem(STUDY_SESSION_STORAGE_KEY)!);

  async function openStudyRooms() {
    const view = render(<Sessions language="en" onBack={vi.fn()} />);
    await act(async () => {});
    const sessions = screen.queryByRole("button", { name: "Sessions" });
    if (sessions) {
      fireEvent.click(sessions);
      fireEvent.click(screen.getByRole("button", { name: "Room" }));
    }
    return view;
  }

  it("keeps a pending check-in across reloads and waits another two hours after continuing", async () => {
    localStorage.setItem(STUDY_SESSION_STORAGE_KEY, JSON.stringify({
      ...timerLease,
      subject: "chemistry", started: true, running: true,
      accumulated: 7_198, startedAt: Date.now(), pomodoro: false,
    }));
    const initial = await openStudyRooms();
    act(() => vi.advanceTimersByTime(1000));
    expect(screen.queryByRole("alertdialog")).toBeNull();
    act(() => vi.advanceTimersByTime(1000));
    expect(screen.getByRole("alertdialog", { name: title })).toBeTruthy();
    expect(storedSession()).toMatchObject({ running: false, accumulated: 7_200, lastCheckInSeconds: 0 });

    initial.unmount();
    const pending = await openStudyRooms();
    act(() => vi.advanceTimersByTime(5 * 60_000));
    expect(storedSession()).toMatchObject({ running: false, accumulated: 7_200 });
    fireEvent.click(screen.getByRole("button", { name: "Continue session" }));
    expect(storedSession()).toMatchObject({ running: true, lastCheckInSeconds: 7_200 });
    pending.unmount();

    await openStudyRooms();
    act(() => vi.advanceTimersByTime(5 * 60_000));
    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(screen.getByRole("timer").textContent).toBe("02:05:00");

    act(() => {
      vi.setSystemTime(Date.now() + 115 * 60_000 - 2000);
      vi.advanceTimersByTime(1000);
    });
    expect(screen.getByRole("timer").textContent).toBe("03:59:59");
    act(() => vi.advanceTimersByTime(1000));
    expect(screen.getAllByRole("alertdialog")).toHaveLength(1);
    expect(screen.getByRole("alertdialog", { name: title })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Continue session" }));
    act(() => vi.advanceTimersByTime(5 * 60_000));
    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(screen.getByRole("timer").textContent).toBe("04:05:00");
  });

  it("keeps only the first two hours when reopening late and requires an explicit check-in", async () => {
    const startedAt = Date.now();
    localStorage.setItem(STUDY_SESSION_STORAGE_KEY, JSON.stringify({
      ...timerLease,
      subject: "chemistry", started: true, running: true,
      accumulated: 0, startedAt, pomodoro: false, lastCheckInSeconds: 0,
    }));
    vi.setSystemTime(startedAt + 6 * 60 * 60_000);
    await openStudyRooms();
    expect(storedSession()).toMatchObject({ running: false, accumulated: 7_200, focusPeriods: [[startedAt, startedAt + 7_200_000]] });
    expect(controlFloatingTimer("self", "resume")).toBe(false);
    fireEvent.click(screen.getByRole("button", { name: "Continue session" }));
    act(() => vi.advanceTimersByTime(5 * 60_000));
    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(screen.getByRole("timer").textContent).toBe("02:05:00");
  });

  it("runs past the first hour and freezes at two hours after sleep", async () => {
    const startedAt = Date.now();
    localStorage.setItem(STUDY_SESSION_STORAGE_KEY, JSON.stringify({
      ...timerLease, subject: "chemistry", started: true, running: true,
      accumulated: 0, startedAt, pomodoro: false, lastCheckInSeconds: 0,
    }));
    await openStudyRooms();
    act(() => {
      vi.setSystemTime(startedAt + 3600_000 - 1000);
      vi.advanceTimersByTime(1000);
    });
    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(screen.getByRole("timer")).toHaveTextContent("01:00:00");
    expect(screen.getByText("Next check-in after 2 hours")).toBeVisible();
    act(() => {
      vi.setSystemTime(startedAt + 6 * 60 * 60_000);
      vi.advanceTimersByTime(1000);
    });
    expect(screen.getByRole("alertdialog", { name: title })).toBeTruthy();
    expect(storedSession()).toMatchObject({ running: false, accumulated: 7_200, focusPeriods: [[startedAt, startedAt + 7_200_000]] });
  });

  it("starts a Pomodoro break after the check-in when both are due together", async () => {
    localStorage.setItem(STUDY_SESSION_STORAGE_KEY, JSON.stringify({
      ...storedSession(), accumulated: 7_199, startedAt: Date.now(),
      pomodoroWorkMin: 60, pomodoroRestMin: 15, phaseStartSeconds: 3600,
    }));
    await openStudyRooms();
    act(() => vi.advanceTimersByTime(1000));
    expect(screen.getByRole("alertdialog", { name: title })).toBeTruthy();
    expect(storedSession()).toMatchObject({ running: false, accumulated: 7_200, phase: "work" });
    fireEvent.click(screen.getByRole("button", { name: "Continue session" }));
    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(screen.getByRole("timer").textContent).toBe("00:15:00");
    expect(storedSession()).toMatchObject({ running: false, accumulated: 7_200, phase: "rest", lastCheckInSeconds: 7_200 });
  });
});

it.each([true, false])("announces the adjusted focus duration only after a successful save (%s)", async saved => {
  localStorage.setItem(STUDY_SESSION_STORAGE_KEY, JSON.stringify({
    ...timerLease, subject: "chemistry", started: true, running: false, accumulated: 200,
  }));
  backend.save.mockResolvedValue(saved ? { data: { id: timerLease.timerId, durationSeconds: 140, points: 0 }, error: null } : { data: null, error: { message: "Save rejected" } });
  const notify = vi.fn();
  window.addEventListener(COMPANION_SESSION_SAVED, notify);
  try {
    render(<Sessions language="en" onBack={vi.fn()} currentUserId="self" />);
    await act(async () => {});
    fireEvent.click(screen.getByRole("button", { name: "Stop & save" }));
    fireEvent.click(screen.getByRole("button", { name: "Yes, edit time" }));
    fireEvent.change(screen.getByRole("spinbutton"), { target: { value: "1" } });
    fireEvent.click(screen.getByRole("button", { name: "Save adjusted session" }));
    await act(async () => {});
    expect(backend.save).toHaveBeenCalledWith(expect.objectContaining({ _timer_id: timerLease.timerId, _duration_seconds: 140 }));
    if (saved) expect(notify).toHaveBeenCalledWith(expect.objectContaining({ detail: { userId: "self", durationSeconds: 140 } }));
    else expect(notify).not.toHaveBeenCalled();
  } finally {
    window.removeEventListener(COMPANION_SESSION_SAVED, notify);
  }
});

describe("account-wide study activity", () => {
  beforeEach(() => { localStorage.removeItem(STUDY_SESSION_STORAGE_KEY); });

  it("keeps the room entry locked while the account is on a flight", async () => {
    backend.activity.mockResolvedValue({ data: { ...freeActivity, flightActive: true }, error: null });
    render(<Sessions language="en" onBack={vi.fn()} currentUserId="self" />);
    await act(async () => {});
    fireEvent.click(screen.getByRole("button", { name: "Sessions" }));
    expect(screen.getByRole("button", { name: "Room" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Flight" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Flight" })).toHaveTextContent("Resume your current flight");
  });

  it("keeps flight entry locked while joined to a room on another device", async () => {
    backend.activity.mockResolvedValue({ data: { ...freeActivity, roomId: "other-device-room" }, error: null });
    render(<Sessions language="en" onBack={vi.fn()} currentUserId="self" />);
    await act(async () => {});
    fireEvent.click(screen.getByRole("button", { name: "Sessions" }));
    const flight = screen.getByRole("button", { name: "Flight" });
    expect(flight).toBeDisabled();
    expect(flight).toHaveTextContent("Leave your study room before starting a flight.");
  });

  it("leaves the local timer stopped when another device starts just before it", async () => {
    backend.start.mockImplementation(async () => {
      backend.activity.mockResolvedValue({ data: { ...freeActivity, hasTimer: true }, error: null });
      return { data: null, error: { message: "study_timer_active" } };
    });
    render(<Sessions language="en" onBack={vi.fn()} currentUserId="self" />);
    await act(async () => {});
    fireEvent.click(screen.getByRole("button", { name: "Sessions" }));
    fireEvent.click(screen.getByRole("button", { name: "Room" }));
    fireEvent.click(screen.getByRole("button", { name: "Chemistry" }));
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Start" })));
    expect(screen.getByRole("button", { name: "Start" })).toBeDisabled();
    expect(screen.getByRole("timer")).toHaveTextContent("00:00:00");
    expect(screen.getByText(/Your timer is active on another device/)).toBeVisible();
    expect(localStorage.getItem(STUDY_SESSION_STORAGE_KEY)).toBeNull();
  });
});

describe("the Sessions entry", () => {
  it("opens the signed-in student's Galaxy from either Sessions menu without creating a timer", async () => {
    localStorage.removeItem(STUDY_SESSION_STORAGE_KEY);
    vi.useRealTimers();
    const onBack = vi.fn();
    render(<Sessions language="en" onBack={onBack} currentUserId="self" />);
    await act(async () => {});
    const card = () => screen.getByRole("button", { name: "Study Galaxy" });
    fireEvent.click(card());
    await screen.findByRole("heading", { name: "Study Galaxy" });
    expect(screen.getByTestId("galaxy-account")).toHaveTextContent("self");
    fireEvent.click(screen.getByRole("button", { name: "Back" }));
    expect(screen.getByRole("heading", { name: "How do you want to study today?" })).toBeInTheDocument();
    expect(onBack).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Sessions" }));
    fireEvent.click(card());
    await screen.findByRole("heading", { name: "Study Galaxy" });
    fireEvent.click(screen.getByRole("button", { name: "Back" }));
    expect(screen.getByRole("button", { name: "Room" })).toBeInTheDocument();
    fireEvent.click(card());
    await screen.findByRole("heading", { name: "Study Galaxy" });
    fireEvent.click(screen.getByRole("button", { name: "Start a study session" }));
    expect(screen.getByRole("button", { name: "Room" })).toBeEnabled();
    expect(backend.start).not.toHaveBeenCalled();
    expect(backend.save).not.toHaveBeenCalled();
    expect(localStorage.getItem(STUDY_SESSION_STORAGE_KEY)).toBeNull();
  });

  it("offers the Galaxy entry in Arabic with the existing timer entry intact", async () => {
    localStorage.removeItem(STUDY_SESSION_STORAGE_KEY);
    const view = render(<Sessions language="ar" onBack={vi.fn()} currentUserId="self" />);
    await act(async () => {});
    expect(screen.getByRole("button", { name: "مجرة تميّزك" })).toHaveAttribute("dir", "rtl");
    fireEvent.click(screen.getByRole("button", { name: "سشنات" }));
    expect(screen.getByRole("button", { name: "مجرة تميّزك" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "الغرفة" })).toBeEnabled();
    view.unmount();
  });

  it("shows the daily leaderboard from the student Sessions menu without starting a timer", async () => {
    localStorage.removeItem(STUDY_SESSION_STORAGE_KEY);
    render(<Sessions language="en" onBack={vi.fn()} />);
    await act(async () => {});
    const label = "Daily session rankings";
    expect(screen.queryByText(label)).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Sessions" }));
    const disclosure = screen.getByText(label).closest("details")!;
    await act(async () => {
      disclosure.open = true;
      fireEvent(disclosure, new Event("toggle"));
    });
    expect(screen.getByText("@focus_student")).toBeInTheDocument();
    expect(screen.getByText(/Your rank/)).toHaveTextContent("12");
    expect(screen.getByRole("button", { name: "Room" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Flight" })).toBeInTheDocument();
    expect(backend.start).not.toHaveBeenCalled();
  });

  it("shows the three Arabic entry cards, and Room and Flight go back to Sessions", async () => {
    localStorage.removeItem(STUDY_SESSION_STORAGE_KEY);
    const onBack = vi.fn();
    render(<Sessions language="ar" onBack={onBack} />);
    await act(async () => {});
    const entry = screen.getByRole("region", { name: "شلون تريد تدرس اليوم؟" });
    expect(entry.closest("main")).toHaveAttribute("dir", "rtl");
    expect(within(entry).getAllByRole("button")).toHaveLength(3);
    expect(within(entry).getByRole("button", { name: "تقريري" })).toBeInTheDocument();
    fireEvent.click(within(entry).getByRole("button", { name: "سشنات" }));
    const sessions = () => screen.getByRole("region", { name: "سشنات" });
    expect(within(sessions()).getAllByRole("button")).toHaveLength(2);
    fireEvent.click(within(sessions()).getByRole("button", { name: "الغرفة" }));
    expect(screen.getByTestId("private-room-clock")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "رجوع" }));
    fireEvent.click(within(sessions()).getByRole("button", { name: "الطيارة" }));
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Exit flight" })));
    expect(sessions()).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "رجوع" }));
    expect(screen.getByRole("button", { name: "تحديات" })).toBeInTheDocument();
    expect(onBack).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "رجوع" }));
    expect(onBack).toHaveBeenCalledOnce();
  });

  it("preserves the public and friends hub, the separate All or Nothing hub, and both Back paths", async () => {
    localStorage.removeItem(STUDY_SESSION_STORAGE_KEY);
    render(<Sessions language="en" onBack={vi.fn()} />);
    await act(async () => {});
    fireEvent.click(screen.getByRole("button", { name: "Challenges" }));
    const choices = () => screen.getByRole("region", { name: "Challenges" });
    expect(within(choices()).getAllByRole("button")).toHaveLength(2);
    await act(async () => fireEvent.click(within(choices()).getByRole("button", { name: "Public challenges" })));
    expect(screen.getAllByRole("button", { name: "Create challenge" }).length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole("button", { name: "Back" }));
    await act(async () => fireEvent.click(within(choices()).getByRole("button", { name: "All or Nothing" })));
    expect(screen.getByRole("heading", { name: "All or Nothing" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Back" }));
    expect(choices()).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Back" }));
    expect(screen.getByRole("button", { name: "Sessions" })).toBeInTheDocument();
  });

  it("keeps a direct challenge entry and a room code link direct", async () => {
    localStorage.removeItem(STUDY_SESSION_STORAGE_KEY);
    sessionStorage.setItem("tmz:sessions-entry", "challenge");
    const direct = render(<Sessions language="en" onBack={vi.fn()} />);
    await act(async () => {});
    expect(screen.getAllByRole("button", { name: "Create challenge" }).length).toBeGreaterThan(0);
    expect(sessionStorage.getItem("tmz:sessions-entry")).toBeNull();
    direct.unmount();
    window.history.replaceState({}, "", "/room?code=ABC123");
    render(<Sessions language="en" onBack={vi.fn()} />);
    await act(async () => {});
    expect(screen.getByTestId("private-room-clock")).toBeInTheDocument();
  });
});
