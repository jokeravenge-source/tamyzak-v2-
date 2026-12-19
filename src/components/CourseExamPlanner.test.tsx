import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { expect, it, vi } from "vitest";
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

it("opens only the permitted chapters and saves the user's chosen exam date and time", async () => {
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <CourseExamPlanner language="en" onBack={() => {}} onCourseExams={() => {}} />
  </QueryClientProvider>);
  await screen.findByText(/7 AM Baghdad/);
  expect(screen.queryByRole("button", { name: "French" })).not.toBeInTheDocument();
  const capacitors = screen.getByRole("heading", { name: /Chapter 1.*Capacitors/i }).closest("article")!;
  expect(within(capacitors).getByText("Coming soon")).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "المنهج العربي" }));
  fireEvent.click(within(capacitors).getByRole("button", { name: "Add to plan" }));
  fireEvent.change(screen.getByLabelText("Date"), { target: { value: "2027-01-14" } });
  fireEvent.change(screen.getByLabelText("Time"), { target: { value: "18:40" } });
  fireEvent.click(screen.getByRole("button", { name: "Confirm exam plan" }));
  await waitFor(() => expect(backend.upsert).toHaveBeenCalledWith({
    user_id: "student-a", start_date: "2027-01-14", subjects: [],
    custom_exams: [{ subject: "physics", chapter: "phys-1", curriculum: "ar", date: "2027-01-14", time: "18:40" }],
  }));
});
