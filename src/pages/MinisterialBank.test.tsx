import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import MinisterialBank from "./MinisterialBank";
import { ministerialChemCh1 } from "@/data/ministerialChemCh1";

const invoke = vi.hoisted(() => vi.fn());
const saveSolved = vi.hoisted(() => vi.fn().mockResolvedValue(true));
vi.mock("@/lib/ministerialDailyProgress", () => ({ saveMinisterialSolved: saveSolved }));
vi.mock("@/hooks/useFeatureUsed", () => ({ useFeatureUsed: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: { getUser: async () => ({ data: { user: null } }) },
    functions: { invoke },
  },
}));
beforeEach(() => { invoke.mockClear(); saveSolved.mockClear(); });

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

it("shows chapter availability and lets students jump to a question with its own draft", () => {
  render(<MinisterialBank language="en" initialSubject="physics" onBack={vi.fn()} />);

  const chapters = screen.getByRole("region", { name: "Choose a Chapter" });
  expect(within(chapters).getByRole("button", { name: /Physical Optics/ })).toBeDisabled();
  fireEvent.click(within(chapters).getByRole("button", { name: /Alternating Current.*questions/ }));

  const answer = screen.getByRole("textbox", { name: "Type your answer here..." });
  fireEvent.change(answer, { target: { value: "First question draft" } });
  const jump = screen.getByRole("combobox", { name: "Go to question" });
  fireEvent.change(jump, { target: { value: "2" } });
  expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "3");
  expect(answer).toHaveValue("");

  fireEvent.change(jump, { target: { value: "0" } });
  expect(answer).toHaveValue("First question draft");
});


it("asks for self-assessment after revealing the model, and good records the answer", async () => {
  render(<MinisterialBank language="en" initialSubject="chemistry" initialChapter={1} onBack={vi.fn()} />);
  expect(screen.queryByRole("button", { name: "Good" })).not.toBeInTheDocument();
  fireEvent.change(screen.getByRole("textbox", { name: "Type your answer here..." }), { target: { value: "A genuine attempt" } });
  fireEvent.click(screen.getByRole("button", { name: "Show model answer" }));
  expect(saveSolved).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Good" }));
  expect(await screen.findByText("Counted in your report as good.")).toBeVisible();
  expect(saveSolved).toHaveBeenCalledWith(expect.objectContaining({subject:"chemistry", chapter:1, question:ministerialChemCh1[0].q, modelAnswer:ministerialChemCh1[0].a, studentAnswer:"A genuine attempt", good:true}));
  expect(invoke).not.toHaveBeenCalled();
});

it("accepts a self-rated paper solution as a needs-review attempt", async () => {
  render(<MinisterialBank language="en" initialSubject="chemistry" initialChapter={1} onBack={vi.fn()} />);
  fireEvent.click(screen.getByRole("button", { name: "Show model answer" }));
  expect(saveSolved).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Need review" }));
  expect(await screen.findByText("Counted and added to My mistakes.")).toBeVisible();
  expect(saveSolved).toHaveBeenCalledWith(expect.objectContaining({good:false, question:ministerialChemCh1[0].q}));
  expect(invoke).not.toHaveBeenCalled();
});

it("does not record guest attempts", () => {
  render(<MinisterialBank language="en" initialSubject="chemistry" initialChapter={1} onBack={vi.fn()} onCreateAccount={vi.fn()} />);
  fireEvent.click(screen.getByRole("button", { name: "Show model answer" }));
  expect(screen.queryByRole("button", { name: "Good" })).not.toBeInTheDocument();
  expect(saveSolved).not.toHaveBeenCalled();
});
