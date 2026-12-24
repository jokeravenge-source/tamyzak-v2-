import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import CourseExamPlanner from "./CourseExamPlanner";

const backend = vi.hoisted(() => ({
  saved: null as any, linked: true, supportsModes: true, upsert: vi.fn(), completions: [] as any[],
  items: [
    { id: "p1", source: "pdf", subject: "physics", chapter: "phys-1", curriculum: "ar", title: "Capacitors paper", createdAt: "2026-12-01T00:00:00Z" },
    { id: "p2", source: "pdf", subject: "physics", chapter: "phys-1", curriculum: "ar", title: "Capacitors second paper", createdAt: "2026-12-02T00:00:00Z" },
    { id: "p3", source: "pdf", subject: "physics", chapter: "phys-3", curriculum: "ar", title: "Alternating current paper", createdAt: "2026-12-03T00:00:00Z" },
    { id: "p4", source: "pdf", subject: "physics", chapter: "phys-3", curriculum: "en", title: "English only", createdAt: "2026-12-04T00:00:00Z" },
  ],
}));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: { getUser: async () => ({ data: { user: { id: "student-a" } } }) },
    rpc: async (name: string, args: any) => {
      if (name === "set_course_exam_mode") {
        backend.saved = { ...(backend.saved ?? { user_id: "student-a", subjects: [], start_date: "2026-12-20", custom_exams: null }),
          exam_mode: args.p_mode, free_curriculum: args.p_curriculum ?? backend.saved?.free_curriculum ?? null };
        return { error: null };
      }
      if (name === "complete_course_pack") {
        backend.completions.push({ id: args.p_pack_id, source: "pdf", subject: "physics", completedAt: new Date().toISOString() });
        return { error: null };
      }
      throw new Error("Unexpected RPC " + name);
    },
    from: (table: string) => ({
      select: (fields: string) => ({ eq: () => ({ maybeSingle: async () =>
        table === "course_exam_plans" && fields.includes("exam_mode") && !backend.supportsModes
          ? { data: null, error: {code:"42703",message:"column exam_mode does not exist"} }
          : { data: table === "telegram_verifications" ? { verified: backend.linked } : backend.saved } }) }),
      upsert: backend.upsert.mockImplementation(async row => { backend.saved = { ...backend.saved, ...row }; return { error: null }; }),
    }),
  },
}));
vi.mock("@/lib/courseProgressData", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/courseProgressData")>();
  return { ...actual, fetchCourseProgress: async (_user: string, all: boolean) => ({
    items: backend.items.filter(item => all || item.chapter === "phys-3"), completions: [...backend.completions],
  }) };
});
vi.mock("@/components/TelegramLinkCard", () => ({
  TelegramLinkCard: ({ onConnected }: { onConnected: () => void }) => (
    <button onClick={() => { backend.linked = true; onConnected(); }}>Finish linking in Telegram</button>
  ),
}));

function openPlanner() {
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <CourseExamPlanner language="en" userId="student-a" onBack={() => {}} onCourseExams={() => {}} />
  </QueryClientProvider>);
}

beforeEach(() => {
  backend.saved = null;
  backend.completions = [];
  backend.supportsModes = true;
  backend.linked = true;
  backend.upsert.mockClear();
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-19T21:01:00Z"));
});
afterEach(() => vi.useRealTimers());

it("starts with the curriculum, saves the selected subjects and then opens only chapter three", async () => {
  openPlanner();
  fireEvent.click(await screen.findByRole("button", { name: /Exams with schedule/ }));
  const arabic = await screen.findByRole("button", { name: "المنهج العربي" });
  expect(screen.queryByRole("button", { name: "Physics" })).not.toBeInTheDocument();
  fireEvent.click(arabic);
  expect(screen.queryByRole("button", { name: "French" })).not.toBeInTheDocument();
  const physics = screen.getByRole("button", { name: "Physics" });
  fireEvent.click(physics);
  expect(physics).toHaveAttribute("aria-pressed", "true");
  expect(screen.queryByRole("heading", { name: /Chapter 1.*Capacitors/i })).not.toBeInTheDocument();
  expect(screen.getByLabelText("Date")).toHaveAttribute("min", "2026-12-21");
  expect(screen.getByLabelText("Date")).toHaveValue("2026-12-21");
  fireEvent.change(screen.getByLabelText("Date"), { target: { value: "2026-12-20" } });
  fireEvent.click(screen.getByRole("button", { name: "Confirm exam plan" }));
  expect(backend.upsert).not.toHaveBeenCalled();
  fireEvent.change(screen.getByLabelText("Date"), { target: { value: "2027-01-14" } });
  fireEvent.change(screen.getByLabelText("Time"), { target: { value: "18:40" } });
  fireEvent.click(screen.getByRole("button", { name: "Confirm exam plan" }));
  await waitFor(() => expect(backend.upsert).toHaveBeenCalledWith({
    user_id: "student-a", start_date: "2027-01-14", subjects: [],
    custom_exams: [{ subject: "physics", chapter: "phys-3", curriculum: "ar", date: "2027-01-14", time: "18:40" }],
  }));
  const selected = await screen.findByRole("heading", { name: "My selected subjects" });
  const list = within(selected.closest("section")!);
  expect(list.queryByRole("button", { name: "Chemistry" })).not.toBeInTheDocument();
  fireEvent.click(list.getByRole("button", { name: /Physics/ }));
  const capacitors = screen.getByRole("heading", { name: /Chapter 1.*Capacitors/i }).closest("article")!;
  expect(within(capacitors).getByText("Coming soon")).toBeVisible();
  const third = screen.getByRole("heading", { name: /Chapter 3.*Alternating Current/i }).closest("article")!;
  expect(within(third).getByRole("button", { name: "View exams" })).toBeEnabled();
});

it("shows the saved subjects when returning and keeps previous dates when editing the plan", async () => {
  backend.saved = { user_id: "student-a", subjects: [], start_date: "2027-01-14",
    custom_exams: [{ subject: "biology", chapter: "bio-3", curriculum: "en", date: "2027-01-14", time: "18:40" }] };
  openPlanner();
  expect(await screen.findByRole("button", { name: /Biology/ })).toBeEnabled();
  expect(screen.getByRole("status")).toHaveTextContent("Telegram connected");
  expect(screen.getByText(/one private message with that day’s exams.*7 AM Baghdad time/)).toBeVisible();
  expect(screen.queryByRole("button", { name: "Physics" })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Edit plan" }));
  fireEvent.click(screen.getByRole("button", { name: "المنهج العربي" }));
  expect(screen.getByLabelText("Date")).toHaveValue("2027-01-14");
  expect(screen.getByLabelText("Time")).toHaveValue("18:40");
});

it("lets a student link Telegram directly from a confirmed plan and updates the reminder status", async () => {
  backend.linked = false;
  backend.saved = { user_id: "student-a", subjects: [], start_date: "2027-01-14",
    custom_exams: [{ subject: "physics", chapter: "phys-3", curriculum: "en", date: "2027-01-14", time: "18:40" }] };
  openPlanner();
  const linkTelegram = await screen.findByRole("button", { name: "Link Telegram" });
  expect(linkTelegram).toHaveAttribute("aria-expanded", "false");
  fireEvent.click(linkTelegram);
  expect(linkTelegram).toHaveAttribute("aria-expanded", "true");
  fireEvent.click(screen.getByRole("button", { name: "Finish linking in Telegram" }));
  expect(await screen.findByRole("status")).toHaveTextContent("Telegram connected");
  expect(screen.getByRole("button", { name: /Physics/ })).toBeEnabled();
  expect(screen.queryByRole("button", { name: "Link Telegram" })).not.toBeInTheDocument();
});

it("opens every published paper in the selected curriculum without schedule or cooldown", async () => {
  openPlanner();
  fireEvent.click(await screen.findByRole("button", { name: /Exams without schedule/ }));
  fireEvent.click(await screen.findByRole("button", { name: "المنهج العربي" }));
  fireEvent.click(await screen.findByRole("button", { name: "Physics" }));
  const ch1 = (await screen.findByRole("heading", { name: /Chapter 1.*Capacitors/i })).closest("article")!;
  fireEvent.click(within(ch1).getByRole("button", { name: "View exams" }));
  expect(screen.getByText("Capacitors paper")).toBeVisible();
  expect(screen.getByText("Capacitors second paper")).toBeVisible();
  const paper = screen.getByText("Capacitors paper").closest("article")!;
  const later = screen.getByText("Capacitors second paper").closest("article")!;
  expect(within(paper).getByRole("button", { name: "Exam paper" })).toBeEnabled();
  expect(within(later).getByRole("button", { name: "I've completed the exam" })).toBeEnabled();
  const confirmed = vi.spyOn(window, "confirm").mockReturnValue(true);
  fireEvent.click(within(paper).getByRole("button", { name: "I've completed the exam" }));
  expect(await within(paper).findByRole("button", { name: "Answer key" })).toBeEnabled();
  expect(within(later).getByRole("button", { name: "Exam paper" })).toBeEnabled();
  expect(confirmed.mock.calls[0][0]).not.toMatch(/48 hours/);
  confirmed.mockRestore();
  expect(screen.queryByText(/Telegram exam reminders/)).not.toBeInTheDocument();
  expect(screen.queryByText("Missed exams")).not.toBeInTheDocument();
  const ch3 = screen.getByRole("heading", {name: /Chapter 3.*Alternating Current/i}).closest("article")!;
  fireEvent.click(within(ch3).getByRole("button", {name:"View exams"}));
  expect(screen.getByText("Alternating current paper")).toBeVisible();
  expect(screen.queryByText("English only")).not.toBeInTheDocument();
});

it("preserves an existing schedule and completion through changing modes", async () => {
  const saved = [{ subject: "physics", chapter: "phys-3", curriculum: "ar", date: "2027-01-14", time: "18:40" }];
  backend.saved = { user_id: "student-a", subjects: [], start_date: "2027-01-14", custom_exams: saved, exam_mode: "scheduled" };
  backend.completions = [{ id: "p1", source:"pdf",subject:"physics", completedAt:"2026-12-19T20:00:00Z" }];
  openPlanner();
  await screen.findByRole("heading", {name:"My selected subjects"});
  fireEvent.click(screen.getByRole("button",{name:/Exams without schedule/}));
  fireEvent.click(await screen.findByRole("button",{name:"المنهج العربي"}));
  fireEvent.click(await screen.findByRole("button",{name:"Physics"}));
  fireEvent.click(within((await screen.findByRole("heading",{name:/Chapter 1.*Capacitors/i})).closest("article")!).getByRole("button",{name:"View exams"}));
  expect(await screen.findByRole("button",{name:"Answer key"})).toBeEnabled();
  fireEvent.click(screen.getByRole("button",{name:/Exams with schedule/}));
  await screen.findByRole("heading",{name:"My selected subjects"});
  expect(backend.saved.custom_exams).toEqual(saved);
  expect(backend.completions).toHaveLength(1);
  expect(screen.getByText("2027-01-14 · 18:40")).toBeVisible();
  expect(screen.queryByRole("button",{name:"Chemistry"})).not.toBeInTheDocument();
});

it("keeps scheduled exams working if the new database migration is still pending", async () => {
  backend.supportsModes = false;
  backend.saved = {user_id:"student-a",subjects:[],start_date:"2027-01-14",
    custom_exams:[{subject:"physics", chapter:"phys-3", curriculum:"ar",date:"2027-01-14",time:"18:40"}]};
  openPlanner();
  expect(await screen.findByRole("button",{name:/Exams without schedule/})).toBeDisabled();
  expect(await screen.findByRole("heading",{name:"My selected subjects"})).toBeVisible();
  expect(screen.getByRole("button",{name:/Physics/})).toBeEnabled();
});
