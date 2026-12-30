import { isStudentCharacterShown, setStudentCharacterShown } from "@/lib/studentCharacterVisibility";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { useState } from "react";
import StudentCharacter from "./StudentCharacter";
import StudyRoomCheerCelebration from "./StudyRoomCheerCelebration";
import StudyRoomActivityProvider from "./StudyRoomActivityProvider";
import { notifyCharacterAnswer, useCharacterPractice } from "@/hooks/useCharacterPractice";
import { notifyStudyTimerChanged } from "@/hooks/useStudyTimerPresence";
import { STUDY_ROOM_CHEER_RECEIVED, useJoinedStudyRoomActivity, type RoomActivity } from "@/hooks/useStudyRoomActivity";
import { setActiveStudyRoomId } from "@/lib/activeStudyRoom";
import { notifyCompanionSessionSaved, rememberStudyChapter, saveReviewCheckpoint, type CompanionReviewMode, type ReviewCheckpoint } from "@/lib/studyCompanion";
import { STUDY_SESSION_STORAGE_KEY } from "@/lib/studyTimerDisplay";

type Row = { gender: string | null; character: { variant: number; accessory?: "crown" } | null };
const backend = vi.hoisted(() => ({ row: null as Row | null, failSave: false, failRead: false, insert: vi.fn(), update: vi.fn(), channel: vi.fn(), roomActivity: null as RoomActivity | null }));

vi.mock("./UsageIntroGate", () => ({ default: () => null }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {
  rpc: async () => ({ data: backend.roomActivity, error: null }),
  channel: (topic: string) => {
    backend.channel(topic);
    const channel = { on: () => channel, subscribe: () => channel };
    return channel;
  },
  removeChannel: async () => {},
  from: () => {
    let data: Row | null = backend.row;
    let error: unknown = backend.failRead ? new Error("load rejected") : null;
    const query = {
      select: () => query,
      eq: () => query,
      is: () => query,
      or: () => query,
      upsert: (row: Row) => {
        backend.insert(row);
        if (backend.failSave) error = new Error("save rejected");
        else data = backend.row ? null : (backend.row = row);
        return query;
      },
      update: (row: Row) => {
        backend.update(row);
        data = backend.row && !backend.row.gender && !backend.row.character ? (backend.row = row) : null;
        return query;
      },
      maybeSingle: async () => ({ data, error }),
    };
    return query;
  },
} }));

function RoomView() {
  const activity = useJoinedStudyRoomActivity("room", "student");
  return activity.data ? <p>Study room is ready</p> : null;
}

function JoinedRoom() {
  const [inRoom, setInRoom] = useState(true);
  return <StudyRoomActivityProvider user="student" language="en" inSessions={inRoom}>
    <button onClick={() => setInRoom(value => !value)}>Switch screen</button>
    {inRoom ? <RoomView /> : <h1>Flashcards</h1>}
  </StudyRoomActivityProvider>;
}

function Practice({ active }: { active: boolean }) {
  useCharacterPractice(active);
  return null;
}

function open(inRoom = false, onReview?: (mode: CompanionReviewMode) => void) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  if (inRoom) setActiveStudyRoomId("room");
  return { client, ...render(<QueryClientProvider client={client}>
    <StudentCharacter userId="student" language="en" visible onNeedHelp={vi.fn()} onReview={onReview} />
    {inRoom && <JoinedRoom />}
  </QueryClientProvider>) };
}

beforeEach(() => {
  vi.clearAllMocks();
  backend.row = null;
  backend.failSave = false;
  backend.failRead = false;
  backend.roomActivity = null;
  localStorage.clear();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

it.each([false, true])("saves and skips the dialog next visit (existing profile: %s)", async (hasProfile) => {
  backend.row = hasProfile ? { gender: null, character: null } : null;
  const visit = open();
  const picker = within(await screen.findByRole("dialog", { name: "Choose your character" }));
  expect(picker.getByRole("button", { name: "Use this character" })).toBeDisabled();
  fireEvent.click(picker.getByRole("button", { name: "Girl" }));
  expect(picker.queryByRole("button", { name: "Character 16" })).toBeNull();
  fireEvent.click(picker.getByRole("button", { name: "Character 4" }));
  fireEvent.click(picker.getByRole("button", { name: "Use this character" }));
  expect(await screen.findByRole("status")).toHaveTextContent("Ready to study");
  const write = hasProfile ? backend.update : backend.insert;
  expect(write).toHaveBeenCalledWith(expect.objectContaining({ gender: "female", character: expect.objectContaining({ variant: 4 }) }));
  visit.unmount();

  open();
  expect(await screen.findByRole("button", { name: "Study partner; tap for menu or drag to move" })).toBeVisible();
  expect(screen.queryByRole("dialog")).toBeNull();
});

it("only closes permanently after a confirmed save", async () => {
  backend.failSave = true;
  const visit = open();
  const picker = within(await screen.findByRole("dialog"));
  fireEvent.click(picker.getByRole("button", { name: "Character 1" }));
  fireEvent.click(picker.getByRole("button", { name: "Use this character" }));
  expect(await picker.findByRole("alert")).toHaveTextContent("Could not save your character");
  fireEvent.click(picker.getByRole("button", { name: "Later" }));
  expect(screen.queryByRole("dialog")).toBeNull();
  visit.unmount();
  open();
  expect(await screen.findByRole("dialog")).toBeVisible();
});

it.each([
  { gender: "male", character: null } as Row,
  { gender: "female", character: { variant: 16, accessory: "crown" } } as Row,
])("uses the same study animation and status for the $gender character", async (row) => {
  backend.row = row;
  const setTimer = (userId: string, state: object) => {
    act(() => {
      localStorage.setItem(STUDY_SESSION_STORAGE_KEY, JSON.stringify({ userId, subject: "physics", started: true, startedAt: Date.now() - 1000, ...state }));
      notifyStudyTimerChanged();
    });
  };
  setTimer("someone-else", { running: true });
  open();
  expect(await screen.findByRole("status")).toHaveTextContent("Ready to study");
  expect(screen.queryByRole("dialog")).toBeNull();
  const avatar = screen.getByRole("button", { name: "Study partner; tap for menu or drag to move" });
  const widget = avatar.closest("aside");
  const sprite = avatar.querySelector(".student-character__sprite");
  const book = () => avatar.querySelector<HTMLElement>(".character-avatar__book");
  expect(book()).toBeNull();
  setTimer("student", { running: true });
  expect(screen.getByRole("status")).toHaveTextContent("Studying now");
  expect(widget).toHaveAttribute("data-study-status", "studying");
  expect(sprite).toContainElement(book());
  expect(book()?.querySelector(".character-avatar__page--turning")).toBeInTheDocument();
  expect(avatar.querySelector(".student-character__sprite")).toBe(sprite);
  setTimer("student", { running: false });
  expect(screen.getByRole("status")).toHaveTextContent("Study paused");
  expect(widget).toHaveAttribute("data-study-status", "paused");
  expect(book()).toBeNull();
  setTimer("student", { pomodoro: true, phase: "rest", restEndsAt: Date.now() + 30_000 });
  expect(screen.getByRole("status")).toHaveTextContent("On a break");
  expect(book()).toBeNull();
  fireEvent.click(avatar);
  expect(avatar).toHaveAttribute("aria-expanded", "true");
  expect(screen.queryByRole("status")).toBeNull();
});

it("does not interpret a failed profile read as a missing character", async () => {
  backend.failRead = true;
  const { client } = open();
  await waitFor(() => expect(client.getQueryState(["profile-character", "student"])?.status).toBe("error"));
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(backend.insert).not.toHaveBeenCalled();
});

it("gets bored after a minute without input and wakes on activity", async () => {
  backend.row = { gender: "male", character: { variant: 1 } };
  const practice = render(<Practice active />);
  open();
  expect(await screen.findByRole("status")).toHaveTextContent("Solving questions");
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "performance"] });
  practice.rerender(<Practice active={false} />);

  act(() => vi.advanceTimersByTime(59_000));
  fireEvent.pointerMove(window);
  act(() => vi.advanceTimersByTime(59_999));
  expect(screen.getByRole("status")).toHaveTextContent("Ready to study");
  act(() => vi.advanceTimersByTime(1));
  expect(screen.getByRole("status")).toHaveTextContent("Getting a little bored");
  expect(screen.getByRole("complementary")).toHaveAttribute("data-study-status", "bored");
  expect(screen.getByText("…")).toBeInTheDocument();

  fireEvent.keyDown(window, { key: "Tab" });
  expect(screen.getByRole("status")).toHaveTextContent("Ready to study");
  act(() => vi.advanceTimersByTime(60_000));
  expect(screen.getByRole("status")).toHaveTextContent("Getting a little bored");
  practice.rerender(<Practice active />);
  expect(screen.getByRole("status")).toHaveTextContent("Solving questions");
  practice.rerender(<Practice active={false} />);
  expect(screen.getByRole("status")).toHaveTextContent("Ready to study");
});

it("shows the practice props until the last practice view closes, then returns to the running timer", async () => {
  backend.row = { gender: "female", character: { variant: 16 } };
  localStorage.setItem(STUDY_SESSION_STORAGE_KEY, JSON.stringify({ userId: "student", subject: "physics", started: true, startedAt: Date.now() - 1000, running: true }));
  open();
  expect(await screen.findByRole("status")).toHaveTextContent("Studying now");
  const practice = render(<Practice active />);
  const otherPractice = render(<Practice active />);
  const avatar = screen.getByRole("button", { name: "Study partner; tap for menu or drag to move" });
  expect(screen.getByRole("status")).toHaveTextContent("Solving questions");
  const writing = avatar.querySelector(".student-character__writing");
  expect(writing).toHaveStyle({ left: "60%", top: "70%" });
  expect(writing?.querySelector(".student-character__notepad")).toBeInTheDocument();
  expect(writing?.querySelector(".student-character__pen")).toBeInTheDocument();
  expect(within(avatar).getByText("?")).toBeInTheDocument();
  expect(avatar.querySelector(".character-avatar__book")).toBeNull();
  practice.unmount();
  expect(screen.getByRole("status")).toHaveTextContent("Solving questions");
  otherPractice.unmount();
  expect(screen.getByRole("status")).toHaveTextContent("Studying now");
  expect(avatar.querySelector(".student-character__pen")).toBeNull();
  expect(avatar.querySelector(".character-avatar__book")).toBeInTheDocument();
});

it("reacts to a new room cheer without replaying older notifications or interrupting study", async () => {
  backend.row = { gender: "female", character: { variant: 16, accessory: "crown" } };
  localStorage.setItem(STUDY_SESSION_STORAGE_KEY, JSON.stringify({ userId: "student", subject: "physics", started: true, startedAt: Date.now() - 1000, running: true }));
  const oldCheer = { sender_id: "friend", sender_name: "Friend", created_at: "2026-11-27T00:00:00.000Z" };
  const newCheer = { ...oldCheer, created_at: "2026-11-27T00:01:00.000Z", reward_points: 5 };
  const anotherCheer = { ...newCheer, sender_id: "another", sender_name: "Another friend", created_at: "2026-11-27T00:00:59.999Z" };
  const oldSender = { ...oldCheer, sender_id: "archived", sender_name: "Earlier friend", reward_points: 5 };
  const activity = { owner: false, inbox: [oldCheer, oldSender], mic: null, requests: [], speaker: null } satisfies RoomActivity;
  backend.roomActivity = activity;

  const { client } = open(true);
  const activityKey = ["study-room-activity", "room", "student"];
  const avatar = await screen.findByRole("button", { name: "Study partner; tap for menu or drag to move" });
  const badge = () => avatar.querySelector(".student-character__cheer");
  const book = avatar.querySelector(".character-avatar__book");
  expect(book).toBeInTheDocument();
  await waitFor(() => expect(client.getQueryData(activityKey)).toEqual(activity));
  expect(await screen.findByText("Study room is ready")).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Switch screen" }));
  expect(screen.getByRole("heading", { name: "Flashcards" })).toBeVisible();
  expect(backend.channel.mock.calls).toEqual([["study-room-activity:room"], ["study-room-inbox:room:student"]]);
  act(() => window.dispatchEvent(new CustomEvent(STUDY_ROOM_CHEER_RECEIVED, {
    detail: { room: "room", recipient: "someone-else", cheers: [newCheer] },
  })));
  expect(badge()).toBeNull();
  expect(screen.queryByText("+5")).toBeNull();

  act(() => { client.setQueryData(activityKey, { ...activity, inbox: [newCheer, oldSender] }); });
  const award = await screen.findByText("+5");
  expect(award.closest("[role=status]")).toHaveTextContent("Friend cheered you on!");
  expect(award.closest(".room-cheer")?.parentElement).toBe(document.body);
  await waitFor(() => expect(badge()).toBeInTheDocument());
  expect(badge()).toHaveAttribute("aria-hidden", "true");
  expect(avatar.querySelector(".character-avatar__book")).toBe(book);
  expect(screen.getByText("Studying now")).toBeVisible();

  act(() => { client.setQueryData(activityKey, { ...activity, inbox: [newCheer, anotherCheer, oldSender] }); });
  expect(await screen.findByText("+10")).toBeVisible();
  expect(screen.getByText("You got 2 cheers!")).toBeVisible();
  await waitFor(() => expect(badge()).toBeNull(), { timeout: 1500 });

  act(() => { client.setQueryData(activityKey, { ...activity, inbox: [newCheer, anotherCheer] }); });
  await act(async () => {});
  expect(badge()).toBeNull();
  expect(screen.getByText("+10")).toBeVisible();
});

it("holds an incoming cheer until the recipient returns to the tab", () => {
  const visibility = vi.spyOn(document, "hidden", "get").mockReturnValue(true);
  try {
    render(<StudyRoomCheerCelebration user="student" language="en" />);
    act(() => window.dispatchEvent(new CustomEvent(STUDY_ROOM_CHEER_RECEIVED, {
      detail: { room: "room", recipient: "student", cheers: [
        { sender_id: "friend", sender_name: "Friend", created_at: "2026-11-27T00:01:00.000Z", reward_points: 5 },
      ] },
    })));
    expect(screen.queryByText("+5")).toBeNull();
    visibility.mockReturnValue(false);
    fireEvent(document, new Event("visibilitychange"));
    expect(screen.getByRole("status")).toHaveTextContent("Friend cheered you on!");
    expect(screen.getByText("+5")).toBeVisible();
  } finally {
    visibility.mockRestore();
  }
});


it("animates taps without replacing the saved avatar and keeps the status toggle", async () => {
  backend.row = { gender: "female", character: { variant: 16, accessory: "crown" } };
  open();
  const button = await screen.findByRole("button", { name: "Study partner; tap for menu or drag to move" });
  const sprite = button.querySelector(".student-character__sprite");
  const crown = button.querySelector('[data-avatar-accessory="crown"]');
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  fireEvent.click(button);
  expect(button).toHaveAttribute("aria-expanded", "true");
  expect(button).toHaveAttribute("data-tapped", "true");
  const first = button.querySelector(".student-character__tap-fx");
  expect(first).toBeInTheDocument();
  fireEvent.click(button);
  expect(button).toHaveAttribute("aria-expanded", "false");
  expect(button.querySelector(".student-character__tap-fx")).not.toBe(first);
  expect(button.querySelector(".student-character__sprite")).toBe(sprite);
  expect(button.querySelector('[data-avatar-accessory="crown"]')).toBe(crown);
  act(() => vi.advanceTimersByTime(850));
  expect(button.querySelector(".student-character__tap-fx")).toBeNull();
  expect(button).not.toHaveAttribute("data-tapped");
});

it("shows break and pause effects only for their matching study states", async () => {
  backend.row = { gender: "male", character: { variant: 1 } };
  open();
  const button = await screen.findByRole("button", { name: "Study partner; tap for menu or drag to move" });
  const setTimer = (state: object) => act(() => {
    localStorage.setItem(STUDY_SESSION_STORAGE_KEY, JSON.stringify({ userId: "student", subject: "physics", started: true, startedAt: Date.now() - 1000, ...state }));
    notifyStudyTimerChanged();
  });
  setTimer({ running: false });
  expect(button.querySelector(".student-character__extra--paused")).toBeInTheDocument();
  expect(button.querySelector(".student-character__extra--rest")).toBeNull();
  setTimer({ pomodoro: true, phase: "rest", restEndsAt: Date.now() + 30_000 });
  expect(button.querySelector(".student-character__extra--rest")).toBeInTheDocument();
  expect(button.querySelector(".student-character__extra--paused")).toBeNull();
  setTimer({ running: true });
  expect(button.querySelector(".student-character__focus-glint")).toBeInTheDocument();
  expect(button.querySelector(".student-character__extra--rest")).toBeNull();
  expect(button.querySelector(".character-avatar__book")).toBeInTheDocument();
});


it("speaks contextually above the pet and reopens a dismissed bubble when study status changes", async () => {
  backend.row = { gender: "male", character: { variant: 1 } };
  open();
  const bubble = await screen.findByRole("status");
  expect(bubble.closest(".student-character__speech-bubble")).toBeVisible();
  expect(bubble).toHaveTextContent("What shall we start with?");
  const button = screen.getByRole("button", { name: "Study partner; tap for menu or drag to move" });
  fireEvent.click(screen.getByRole("button", { name: "Dismiss chat bubble" }));
  expect(screen.queryByRole("status")).toBeNull();
  act(() => {
    localStorage.setItem(STUDY_SESSION_STORAGE_KEY, JSON.stringify({ userId: "student", subject: "physics", started: true, startedAt: Date.now() - 1000, running: true }));
    notifyStudyTimerChanged();
  });
  expect(screen.getByRole("status")).toHaveTextContent("Studying now");
  expect(button).toHaveAttribute("aria-expanded", "false");
  act(() => {
    localStorage.setItem(STUDY_SESSION_STORAGE_KEY, JSON.stringify({ userId: "student", subject: "physics", started: true, running: false }));
    notifyStudyTimerChanged();
  });
  expect(screen.getByRole("status")).toHaveTextContent("Ready when you are.");
});

it("reacts to correct and incorrect answers and resumes the existing study status", async () => {
  backend.row = { gender: "male", character: { variant: 1 } };
  open();
  const button = await screen.findByRole("button", { name: "Study partner; tap for menu or drag to move" });
  const avatar = button.querySelector(".student-character__sprite");
  const pet = button.closest("aside");
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  act(() => notifyCharacterAnswer(true));
  expect(pet).toHaveAttribute("data-answer-reaction", "correct");
  expect(screen.getByRole("status")).toHaveTextContent("Great work, keep going!");
  const first = button.querySelector(".student-character__answer-fx");
  act(() => notifyCharacterAnswer(true));
  expect(button.querySelector(".student-character__answer-fx")).not.toBe(first);
  act(() => notifyCharacterAnswer(false));
  expect(pet).toHaveAttribute("data-answer-reaction", "incorrect");
  expect(screen.getByRole("status")).toHaveTextContent("Mistakes help us learn.");
  expect(button.querySelector(".student-character__sprite")).toBe(avatar);
  act(() => vi.advanceTimersByTime(2400));
  expect(pet).not.toHaveAttribute("data-answer-reaction");
  expect(screen.getByRole("status")).toHaveTextContent("Ready to study");
});

it("hides and restores the floating character immediately without changing the saved avatar", async () => {
  backend.row = { gender: "female", character: { variant: 16, accessory: "crown" } };
  const visit = open();
  expect(await screen.findByRole("button", { name: "Study partner; tap for menu or drag to move" })).toBeVisible();
  act(() => setStudentCharacterShown("student", false));
  expect(screen.queryByRole("button", { name: "Study partner; tap for menu or drag to move" })).toBeNull();
  expect(isStudentCharacterShown("another-student")).toBe(true);
  visit.unmount();
  open();
  expect(screen.queryByRole("button", { name: "Study partner; tap for menu or drag to move" })).toBeNull();
  act(() => setStudentCharacterShown("student", true));
  expect(await screen.findByRole("button", { name: "Study partner; tap for menu or drag to move" })).toBeVisible();
  expect(backend.update).not.toHaveBeenCalled();
  expect(backend.row?.character?.variant).toBe(16);
});

it("offers the student's chapter and resumes only this account's unfinished review", async () => {
  backend.row = { gender: "male", character: { variant: 1 } };
  const selection = { subject: "physics", chapter: "4" } as const;
  const onReview = vi.fn();
  rememberStudyChapter("student", selection);
  const checkpoint: ReviewCheckpoint = {
    language: "en", minutes: 5, phase: "review", index: 0, choice: null, answers: [], revealed: false,
    round: { selection, reason: "chapter", title: undefined, mistakes: [],
      cards: [{ q: "What is a wavelength?", a: "The distance between successive peaks.", source: "flashcard" }],
      questions: [{ id: "wave", question: "Are electromagnetic waves transverse?", choices: ["Yes", "No"],
        answer_index: 0, section: null, explanation: null, sort_order: 0, source: "practice" }],
    },
  };
  saveReviewCheckpoint("someone-else", checkpoint);
  open(false, onReview);
  expect(await screen.findByRole("status")).toHaveTextContent("Electromagnetic Waves");
  fireEvent.click(screen.getByRole("button", { name: "5-minute review" }));
  expect(onReview).toHaveBeenLastCalledWith("five");
  act(() => saveReviewCheckpoint("student", checkpoint));
  fireEvent.click(screen.getByRole("button", { name: "Resume review" }));
  expect(onReview).toHaveBeenLastCalledWith("resume");
});

it("briefly celebrates the saved duration for the current account", async () => {
  backend.row = { gender: "male", character: { variant: 1 } };
  open();
  const widget = await screen.findByRole("complementary");
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  act(() => notifyCompanionSessionSaved("someone-else", 2700));
  expect(widget).not.toHaveAttribute("data-session-saved");
  act(() => notifyCompanionSessionSaved("student", 2735));
  expect(screen.getByRole("status")).toHaveTextContent("You studied for 45 minutes and 35 seconds.");
  expect(widget).toHaveAttribute("data-session-saved");
  act(() => vi.advanceTimersByTime(4800));
  expect(widget).not.toHaveAttribute("data-session-saved");
  expect(screen.getByRole("status")).toHaveTextContent("Ready to study");
});

vi.mock("@/lib/champagneGownArt", () => ({ champagneGownArt: "/test/champagne-gown.webp" }));

it("does not offer the code-gated gown in the initial public catalog", async () => {
  open();
  const picker = within(await screen.findByRole("dialog", { name: "Choose your character" }));
  expect(picker.queryByRole("button", { name: "Champagne gown character" })).toBeNull();
  fireEvent.click(picker.getByRole("button", { name: "Girl" }));
  expect(picker.queryByRole("button", { name: "Character 16" })).toBeNull();
  expect(picker.queryByRole("button", { name: "Character 18" })).toBeNull();
  expect(picker.queryByRole("button", { name: "Champagne gown character" })).toBeNull();
  expect(picker.getByRole("button", { name: "Character 19" })).toBeVisible();
});

it("uses the floating, draggable avatar by default and keeps the study action available", async () => {
  backend.row = { gender: "female", character: { variant: 16 } };
  const onReview = vi.fn();
  open(false, onReview);
  const pet = await screen.findByRole("button", { name: "Study partner; tap for menu or drag to move" });
  const partner = pet.closest("aside");
  expect(partner).toHaveClass("fixed", "pointer-events-none");
  expect(partner).not.toHaveAttribute("data-home-docked");
  expect(pet).toHaveClass("pointer-events-auto");
  expect(pet).toHaveAttribute("aria-expanded", "false");
  fireEvent.click(pet);
  expect(pet).toHaveAttribute("aria-expanded", "true");
});

it.each([
  {language:"ar" as const,width:360,petLabel:"رفيق الدراسة؛ اضغط للقائمة أو اسحب لتغيير المكان",quietLabel:"التنبيهات",resetLabel:"إعادة المكان"},
  {language:"en" as const,width:390,petLabel:"Study partner; tap for menu or drag to move",quietLabel:"Prompts",resetLabel:"Reset position"},
])("keeps a visible reserved dock off the $width px $language Home controls, including after returning with a saved drag",async ({language,width,petLabel,quietLabel,resetLabel})=>{
  backend.row={gender:"male",character:{variant:1}};
  const savedPosition=JSON.stringify({x:.85,y:.4});
  localStorage.setItem("tmz-partner-position:student",savedPosition);
  const makeRect=(left:number,top:number,right:number,bottom:number):DOMRect=>({x:left,y:top,left,top,right,bottom,width:right-left,height:bottom-top,toJSON:()=>({left,top,right,bottom})} as DOMRect);
  const originalRect=HTMLElement.prototype.getBoundingClientRect;
  const originalClientRects=HTMLElement.prototype.getClientRects;
  vi.stubGlobal("innerWidth",width);
  vi.stubGlobal("innerHeight",800);
  const geom=vi.spyOn(HTMLElement.prototype,"getBoundingClientRect").mockImplementation(function(this:HTMLElement) {
    switch(this.dataset.testGeometry) {
      case "home": case "dashboard":return makeRect(0,0,width,800);
      case "header":return makeRect(0,0,width,116);
      case "brand":return document.querySelector("[data-companion-dock-active]")?makeRect(0,0,width-56,116):makeRect(0,0,width,116);
      case "dock":return this.hasAttribute("data-companion-dock-active")?makeRect(width-50,10,width-2,58):makeRect(0,0,0,0);
      case "continue":return makeRect(0,116,width,260);
      case "mistakes":return makeRect(0,260,width,445);
      case "tools":return makeRect(0,445,width,720);
      case "nav":return makeRect(0,720,width,800);
    }
    return originalRect.call(this);
  });
  const clientRects=vi.spyOn(HTMLElement.prototype,"getClientRects").mockImplementation(function(this:HTMLElement){
    if(!this.dataset.testGeometry)return originalClientRects.call(this);
    const r=this.getBoundingClientRect();
    const list=r.width&&r.height?[r]:[];
    return Object.assign(list,{item:(i:number)=>list[i]??null}) as unknown as DOMRectList;
  });
  const actions=[vi.fn(),vi.fn(),vi.fn()];
  const client=new QueryClient({defaultOptions:{queries:{retry:false}}});
  const fixture=()=> <QueryClientProvider client={client}>
    <div className="tmz-home" data-test-geometry="home">
      <header data-test-geometry="header"><h1 data-test-geometry="brand">Tamayzak</h1><span data-student-companion-home-dock data-test-geometry="dock" aria-hidden="true"/></header>
      <div className="home-dashboard" data-test-geometry="dashboard">
        <button onClick={actions[0]} data-test-geometry="continue">Continue</button>
        <button onClick={actions[1]} data-test-geometry="mistakes">Review Mistakes</button>
        <button onClick={actions[2]} data-test-geometry="tools">All Tools</button>
      </div>
    </div>
    <nav aria-label={language==="ar"?"التنقل الرئيسي":"Main navigation"} data-test-geometry="nav">Home</nav>
    <StudentCharacter userId="student" language={language} visible onAction={vi.fn()} />
  </QueryClientProvider>;
  try {
    const visit=render(fixture());
    const pet=await screen.findByRole("button",{name:petLabel});
    const partner=pet.closest("aside")!;
    await waitFor(()=>expect(partner).toHaveAttribute("data-safe-home","dock"));
    expect(partner).toHaveAttribute("data-bubble-suppressed","true");
    const left=parseFloat(partner.style.getPropertyValue("--partner-left")),top=parseFloat(partner.style.top);
    const placement=makeRect(left,top,left+48,top+48);
    for(let i=0;i<3;i++){
      const button=screen.getByRole("button",{name:["Continue","Review Mistakes","All Tools"][i]});
      const hit=button.getBoundingClientRect();
      expect(placement.right<=hit.left||placement.left>=hit.right||placement.bottom<=hit.top||placement.top>=hit.bottom).toBe(true);
      fireEvent.click(button);expect(actions[i]).toHaveBeenCalledTimes(1);
    }
    expect(localStorage.getItem("tmz-partner-position:student")).toBe(savedPosition);
    fireEvent.click(pet);
    expect(screen.getByRole("button",{name:quietLabel})).toBeVisible();
    expect(screen.getByRole("button",{name:resetLabel})).toBeVisible();
    expect(screen.getByRole("status")).toBeVisible();
    fireEvent.keyDown(window,{key:"Escape"});
    expect(pet).toHaveAttribute("aria-expanded","false");
    expect(localStorage.getItem("tmz-partner-position:student")).toBe(savedPosition);
    visit.unmount();
    // Returning state exercises the same preference again, not a rewritten dock coordinate.
    render(fixture());
    const returned=await screen.findByRole("button",{name:petLabel});
    await waitFor(()=>expect(returned.closest("aside")).toHaveAttribute("data-safe-home","dock"));
    expect(localStorage.getItem("tmz-partner-position:student")).toBe(savedPosition);
  } finally {
    cleanup();geom.mockRestore();clientRects.mockRestore();vi.unstubAllGlobals();
  }
});
