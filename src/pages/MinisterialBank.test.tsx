import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import MinisterialBank from "./MinisterialBank";
import { ministerialChemCh1 } from "@/data/ministerialChemCh1";

const invoke = vi.hoisted(() => vi.fn());
vi.mock("@/hooks/useFeatureUsed", () => ({ useFeatureUsed: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: { getUser: async () => ({ data: { user: null } }) },
    functions: { invoke },
  },
}));
beforeEach(() => invoke.mockClear());

it.each(["french", "math"])("keeps %s locked when opened from its subject shortcut", (subject) => {
  sessionStorage.setItem("ministerial_subject_focus_v1", subject);
  render(<MinisterialBank language="en" onBack={vi.fn()} />);

  expect(screen.getByRole("button", { name: "French — Coming soon" })).toBeDisabled();
  expect(screen.getByRole("button", { name: "Mathematics — Coming soon" })).toBeDisabled();
  expect(screen.getByRole("button", { name: /^Chemistry —/ })).toBeEnabled();
  expect(sessionStorage.getItem("ministerial_subject_focus_v1")).toBeNull();
});

describe("MinisterialBank exam provenance", () => {
  it("shows the stored answer and preserves the question's sources and the student's draft", () => {
    render(<MinisterialBank language="ar" initialSubject="arabic" initialChapter={2} onBack={vi.fn()} />);
    expect(screen.getByText("٢٠١٤ · الدور الثاني")).toBeInTheDocument();
    expect(screen.getByText("٢٠١٤ · التمهيدي")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "التالي" }));
    expect(screen.queryByText("٢٠١٤ · التمهيدي")).not.toBeInTheDocument();
    expect(screen.getByText("٢٠١٥ · الدور الثاني · خارج العراق")).toBeInTheDocument();

    fireEvent.change(screen.getByRole("textbox", { name: "اكتب إجابتك هنا..." }), { target: { value: "النفي" } });
    expect(screen.queryByText("خرج إلى معنى مجازي وهو النفي")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "عرض الجواب النموذجي" }));
    expect(screen.getByText("خرج إلى معنى مجازي وهو النفي")).toBeVisible();
    expect(screen.getByText("٢٠١٥ · الدور الثاني · خارج العراق")).toBeInTheDocument();
    expect(screen.getByText("النفي", { exact: true })).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "العودة إلى السؤال" }));
    expect(screen.getByRole("textbox", { name: "اكتب إجابتك هنا..." })).toHaveValue("النفي");
    fireEvent.click(screen.getByRole("button", { name: "عرض الجواب النموذجي" }));
    fireEvent.click(screen.getByRole("button", { name: "السؤال التالي" }));
    expect(screen.queryByText("خرج إلى معنى مجازي وهو النفي")).not.toBeInTheDocument();
    expect(invoke).not.toHaveBeenCalled();
  });

  it("lets a guest reveal the English model answer without writing a response", () => {
    const onCreateAccount = vi.fn();
    render(<MinisterialBank language="en" initialSubject="chemistry" initialChapter={1} onBack={vi.fn()} onCreateAccount={onCreateAccount} />);
    fireEvent.click(screen.getByRole("button", { name: "Show model answer" }));
    expect(screen.getByRole("region", { name: "Model answer" }).textContent).toContain(ministerialChemCh1[0].a);
    expect(onCreateAccount).not.toHaveBeenCalled();
    expect(invoke).not.toHaveBeenCalled();
  });
});

it.each([3, 4])("does not offer AI exam generation in Physics chapter %i", (initialChapter) => {
  render(<MinisterialBank language="en" initialSubject="physics" initialChapter={initialChapter} onBack={vi.fn()} />);

  expect(screen.queryByRole("button", { name: /Generate Full Exam|Take a new AI-generated exam/i })).not.toBeInTheDocument();
  if (initialChapter === 3) {
    expect(screen.getByRole("button", { name: "Show model answer" })).toBeEnabled();
  } else {
    expect(screen.getByRole("heading", { name: "Questions coming soon" })).toBeVisible();
  }
  expect(invoke).not.toHaveBeenCalled();
});
