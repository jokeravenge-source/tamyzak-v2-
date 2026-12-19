import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import CourseExamPlanner from "./CourseExamPlanner";

const backend = vi.hoisted(() => ({ saved: null as unknown, upsert: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: { getUser: async () => ({ data: { user: { id: "student-a" } } }) },
    from: (table: string) => ({
      select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: table === "telegram_verifications" ? { verified: true } : backend.saved }) }) }),
      upsert: backend.upsert.mockImplementation(async row => { backend.saved = row; return { error: null }; }),
    }),
  },
}));

function openPlanner() {
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <CourseExamPlanner language="en" userId="student-a" onBack={() => {}} onCourseExams={() => {}} />
  </QueryClientProvider>);
}

beforeEach(() => {
  backend.saved = null;
  backend.upsert.mockClear();
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-19T21:01:00Z"));
});
afterEach(() => vi.useRealTimers());

it("starts with the curriculum, saves the selected subjects and then opens only chapter three", async () => {
  openPlanner();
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
  expect(screen.queryByRole("button", { name: "Physics" })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Edit plan" }));
  fireEvent.click(screen.getByRole("button", { name: "المنهج العربي" }));
  expect(screen.getByLabelText("Date")).toHaveValue("2027-01-14");
  expect(screen.getByLabelText("Time")).toHaveValue("18:40");
});
