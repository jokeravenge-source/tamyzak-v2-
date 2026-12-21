import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import MinisterialBank from "./MinisterialBank";

vi.mock("@/hooks/useFeatureUsed", () => ({ useFeatureUsed: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: { getUser: async () => ({ data: { user: null } }) },
    functions: { invoke: async () => ({ data: { similarity: 95 }, error: null }) },
  },
}));

it.each(["french", "math"])("keeps %s locked when opened from its subject shortcut", (subject) => {
  sessionStorage.setItem("ministerial_subject_focus_v1", subject);
  render(<MinisterialBank language="en" onBack={vi.fn()} />);

  expect(screen.getByRole("button", { name: "French — Coming soon" })).toBeDisabled();
  expect(screen.getByRole("button", { name: "Mathematics — Coming soon" })).toBeDisabled();
  expect(screen.getByRole("button", { name: /^Chemistry —/ })).toBeEnabled();
  expect(sessionStorage.getItem("ministerial_subject_focus_v1")).toBeNull();
});

describe("MinisterialBank exam provenance", () => {
  it("shows the current question's references and keeps them on the answer review", async () => {
    render(<MinisterialBank language="ar" initialSubject="arabic" initialChapter={2} onBack={vi.fn()} />);
    expect(screen.getByText("٢٠١٤ · الدور الثاني")).toBeInTheDocument();
    expect(screen.getByText("٢٠١٤ · التمهيدي")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "التالي" }));
    expect(screen.queryByText("٢٠١٤ · التمهيدي")).not.toBeInTheDocument();
    expect(screen.getByText("٢٠١٥ · الدور الثاني · خارج العراق")).toBeInTheDocument();

    fireEvent.change(screen.getByRole("textbox", { name: "اكتب إجابتك هنا..." }), { target: { value: "النفي" } });
    fireEvent.click(screen.getByRole("button", { name: "تحقق من الإجابة بالذكاء الاصطناعي" }));
    expect(await screen.findByRole("button", { name: "السؤال التالي" })).toBeInTheDocument();
    expect(screen.getByText("٢٠١٥ · الدور الثاني · خارج العراق")).toBeInTheDocument();
  });
});
