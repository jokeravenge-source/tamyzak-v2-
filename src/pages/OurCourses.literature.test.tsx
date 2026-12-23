import { cleanup, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";
import OurCourses from "./OurCourses";

vi.mock("@/components/CourseExamPlanner", () => ({
  default: () => <h1>Current course exam planner</h1>,
}));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: { auth: { getUser: async () => ({ data: { user: null } }) } },
}));

afterEach(cleanup);

describe("Our Courses entry", () => {
  it("opens the current exam planner instead of the removed legacy course cards", async () => {
    render(
      <QueryClientProvider client={new QueryClient()}>
        <OurCourses language="ar" onBack={() => {}} />
      </QueryClientProvider>,
    );

    expect(await screen.findByRole("heading", { name: "Current course exam planner" })).toBeInTheDocument();
    expect(screen.queryByText("اللغة العربية")).not.toBeInTheDocument();
  });
});
