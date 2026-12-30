import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import SubjectsHub from "./SubjectsHub";
import { rememberStudySubjectFocus, resetStudySubjectFocus } from "@/lib/studySubjectFocus";

const test = vi.hoisted(() => ({
  fetchDue: vi.fn(),
  subscription: { isPremium: false, loading: false, userId: "test-student" },
}));
vi.mock("@/hooks/useSubscription", () => ({ useSubscription: () => test.subscription }));
vi.mock("@/lib/analytics", () => ({ trackFeature: vi.fn(), trackFeatureUnlocked: vi.fn() }));
vi.mock("@/lib/mistakes", () => ({ hasDueSubjectMistakes: test.fetchDue }));
vi.mock("@/components/StudyStartIntake", () => ({
  default: ({ subject, onStart }: { subject: string; onStart: () => void }) => <button onClick={onStart}>Start {subject}</button>,
}));

beforeEach(() => {
  localStorage.clear();
  test.subscription.isPremium = false;
  window.scrollTo = vi.fn();
  test.fetchDue.mockReset().mockResolvedValue(false);
});
afterEach(() => vi.clearAllMocks());

it("chooses from eight subjects first in Arabic, then shows only applicable tools", async () => {
  const onSelect = vi.fn();
  render(<SubjectsHub language="ar" onBack={vi.fn()} onSelect={onSelect} />);
  expect(screen.getByRole("main")).toHaveAttribute("dir", "rtl");
  expect(screen.getByRole("heading", { name: "اختَر مادة" })).toBeVisible();
  expect(within(screen.getByRole("list")).getAllByRole("button")).toHaveLength(8);
  expect(screen.queryByRole("button", { name: /اسأل متميّز/ })).not.toBeInTheDocument();

  fireEvent.click(screen.getByRole("button", { name: "الكيمياء" }));
  expect(screen.getByRole("heading", { name: "الكيمياء" })).toHaveFocus();
  const categories = screen.getByRole("group", { name: "أقسام الأدوات" });
  expect(within(categories).getAllByRole("button").map(button => button.textContent)).toEqual(["أدوات المادة", "الأدوات العامة والذكاء الاصطناعي"]);
  expect(screen.getByRole("region", { name: "أدوات المادة" })).toBeVisible();
  expect(screen.queryByRole("button", { name: /الرسم الحر بالأحياء/ })).not.toBeInTheDocument();
  fireEvent.click(within(categories).getByRole("button", { name: "الأدوات العامة والذكاء الاصطناعي" }));
  expect(screen.queryByRole("button", { name: /المعادلات الكيميائية/ })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "ورقتك تحچي" }));
  expect(onSelect).toHaveBeenCalledWith("paperReview", { subject: "chemistry" });
  fireEvent.click(screen.getByRole("button", { name: "اسأل متميّز" }));
  expect(onSelect).toHaveBeenCalledWith("mutamayiz", { subject: "chemistry" });
  fireEvent.click(screen.getByRole("button", { name: /Start chemistry/ }));
  expect(onSelect).toHaveBeenCalledWith("mcqBank");

  fireEvent.click(screen.getByRole("button", { name: "كل المواد" }));
  fireEvent.click(screen.getByRole("button", { name: "الإنجليزية" }));
  expect(screen.getByRole("button", { name: "Start english_literature" })).toBeVisible();
  expect(screen.getByRole("button", { name: /بنك أسئلة الأدب الإنكليزي/ })).toBeVisible();

  fireEvent.click(screen.getByRole("button", { name: "كل المواد" }));
  fireEvent.click(screen.getByRole("button", { name: "الرياضيات" }));
  expect(screen.getByRole("button", { name: /مبرهنات الهندسة المجسمة/ })).toBeVisible();
  expect(screen.queryByRole("button", { name: /Start / })).not.toBeInTheDocument();
});

it("opens the Arabic MCQ bank directly from the Arabic subject tools", () => {
  const onSelect = vi.fn();
  render(<SubjectsHub language="ar" onBack={vi.fn()} onSelect={onSelect} />);
  fireEvent.click(screen.getByRole("button", { name: "العربية" }));
  const tools = screen.getByRole("region", { name: "أدوات المادة" });
  fireEvent.click(within(tools).getByRole("button", { name: /بنك أسئلة MCQ/ }));
  expect(onSelect).toHaveBeenCalledWith("mcqBank", { subject: "arabic" });
});

it("routes actual due mistakes directly and starts fresh on a new Study tab entry", async () => {
  test.fetchDue.mockImplementation(async subject => subject === "physics");
  rememberStudySubjectFocus("physics");
  const onSelect = vi.fn();
  render(<SubjectsHub language="en" onBack={vi.fn()} onSelect={onSelect} />);
  fireEvent.click(await screen.findByRole("button", { name: "Review due mistakes" }));
  expect(test.fetchDue).toHaveBeenCalledWith("physics");
  expect(onSelect).toHaveBeenCalledWith("mistakes", { subject: "physics", startReview: true });
  fireEvent.click(screen.getByRole("button", { name: /MCQ Bank/ }));
  expect(onSelect).toHaveBeenCalledWith("mcqBank", { subject: "physics" });

  // The bottom tab uses this explicit fresh-entry action even when already on Study.
  act(() => resetStudySubjectFocus());
  await waitFor(() => expect(screen.getByRole("heading", { name: "Choose a subject" })).toBeVisible());
  fireEvent.click(screen.getByRole("button", { name: "Chemistry" }));
  await waitFor(() => expect(test.fetchDue).toHaveBeenCalledWith("chemistry"));
  expect(screen.queryByRole("button", { name: "Review due mistakes" })).not.toBeInTheDocument();
});


it("shows the same general and AI catalog for every subject", async () => {
  test.subscription.userId = "";
  const onSelect = vi.fn();
  render(<SubjectsHub language="en" onBack={vi.fn()} onSelect={onSelect} />);
  let baseline: string[] | undefined;
  for (const subject of ["Physics", "Chemistry", "Biology", "Mathematics", "English", "French", "Arabic", "Islamic"]) {
    fireEvent.click(screen.getByRole("button", { name: subject }));
    fireEvent.click(screen.getByRole("button", { name: "General and AI tools" }));
    const tools = within(screen.getByRole("region", { name: "General and AI tools" })).getAllByRole("button");
    const labels = tools.map(tool => tool.textContent ?? "");
    if (baseline === undefined) baseline = labels;
    expect(labels).toEqual(baseline);
    expect(labels.join(" ")).toContain("Paper Review");
    expect(labels.join(" ")).not.toContain("Audio Tutor");
    expect(labels.join(" ")).not.toContain("Physics Problem Solver");
    expect(labels.join(" ")).not.toContain("Physics Problem Generator");
    fireEvent.click(screen.getByRole("button", { name: "All Subjects" }));
  }
  test.subscription.userId = "test-student";
});


it("groups subject and AI tools in two-column Bento cards without changing availability", () => {
  rememberStudySubjectFocus("physics");
  const onSelect = vi.fn();
  render(<SubjectsHub language="en" onBack={vi.fn()} onSelect={onSelect} />);
  const subject = screen.getByRole("region", { name: "Subject tools" });
  expect(within(subject).getByRole("heading", { name: "Essential study tools" })).toBeVisible();
  expect(within(subject).getByRole("heading", { name: "Explore Physics" })).toBeVisible();
  const flashcards = within(subject).getByRole("button", { name: "Flashcards" });
  const mcq = within(subject).getByRole("button", { name: "MCQ Bank" });
  expect(flashcards.getAttribute("data-study-tone")).not.toBe(mcq.getAttribute("data-study-tone"));
  expect(flashcards.closest("ul")).toHaveClass("grid-cols-2");
  expect(within(subject).getByRole("button", { name: "Quick MCQ" })).toBeDisabled();
  fireEvent.click(flashcards);
  expect(onSelect).toHaveBeenCalledWith("flashcards", { subject: "physics" });

  fireEvent.click(screen.getByRole("button", { name: "General and AI tools" }));
  const general = screen.getByRole("region", { name: "General and AI tools" });
  const assistant = within(general).getByRole("button", { name: "Ask Mutamayiz" });
  expect(assistant).toHaveAttribute("data-featured", "true");
  expect(assistant.closest("li")).toHaveClass("col-span-full");
  expect(within(general).getByRole("heading", { name: "Practice & exams" })).toBeVisible();
  expect(within(general).queryByRole("heading", { name: "Learn & understand" })).not.toBeInTheDocument();
  expect(within(general).getByRole("heading", { name: "Personal workspace" })).toBeVisible();
  expect(within(general).getByRole("heading", { name: "Study resources" })).toBeVisible();
  expect(within(general).queryByRole("button", { name: "MCQ Generator" })).not.toBeInTheDocument();
});

it("shows enabled study tools after the account gains access without showing an upgrade badge", () => {
  const onSelect = vi.fn();
  test.subscription.isPremium = true;
  rememberStudySubjectFocus("physics");
  render(<SubjectsHub language="en" onBack={vi.fn()} onSelect={onSelect} />);
  fireEvent.click(screen.getByRole("button", { name: "General and AI tools" }));
  const generator = screen.getByRole("button", { name: "MCQ Generator" });
  expect(generator).toBeEnabled();
  expect(generator).not.toHaveTextContent(/premium|upgrade/i);
  fireEvent.click(generator);
  expect(onSelect).toHaveBeenCalledWith("mcq", { subject: "physics" });
});

it.each(["en", "ar"] as const)("keeps physics-specific AI tools in Physics subject tools only (%s)", (language) => {
  test.subscription.isPremium = true;
  const onSelect = vi.fn();
  render(<SubjectsHub language={language} onBack={vi.fn()} onSelect={onSelect} />);
  const rtl = language === "ar";
  const subjects = rtl
    ? ["الفيزياء", "الكيمياء", "الأحياء", "الرياضيات", "الإنجليزية", "الفرنسية", "العربية", "التربية الإسلامية"]
    : ["Physics", "Chemistry", "Biology", "Mathematics", "English", "French", "Arabic", "Islamic"];
  const subjectTools = rtl ? "أدوات المادة" : "Subject tools";
  const generalTools = rtl ? "الأدوات العامة والذكاء الاصطناعي" : "General and AI tools";
  const solverName = rtl ? "حل مسائل الفيزياء" : "Physics Problem Solver";
  const generatorName = rtl ? "مولّد مسائل الفيزياء" : "Physics Problem Generator";
  for (const [index, name] of subjects.entries()) {
    fireEvent.click(screen.getByRole("button", { name, exact: true }));
    const subject = within(screen.getByRole("region", { name: subjectTools }));
    if (index === 0) {
      fireEvent.click(subject.getByRole("button", { name: solverName }));
      expect(onSelect).toHaveBeenLastCalledWith("physicsProblemSolver");
      fireEvent.click(subject.getByRole("button", { name: generatorName }));
      expect(onSelect).toHaveBeenLastCalledWith("problemGenerator");
    } else {
      expect(subject.queryByRole("button", { name: solverName })).not.toBeInTheDocument();
      expect(subject.queryByRole("button", { name: generatorName })).not.toBeInTheDocument();
    }
    fireEvent.click(screen.getByRole("button", { name: generalTools }));
    const general = within(screen.getByRole("region", { name: generalTools }));
    expect(general.queryByRole("button", { name: solverName })).not.toBeInTheDocument();
    expect(general.queryByRole("button", { name: generatorName })).not.toBeInTheDocument();
    expect(general.getByRole("button", { name: rtl ? "اسأل متميّز" : "Ask Mutamayiz" })).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: rtl ? "كل المواد" : "All Subjects" }));
  }
});

it("preserves the physics AI tools' existing access restrictions", () => {
  rememberStudySubjectFocus("physics");
  render(<SubjectsHub language="en" onBack={vi.fn()} onSelect={vi.fn()} />);
  const subject = within(screen.getByRole("region", { name: "Subject tools" }));
  expect(subject.queryByRole("button", { name: "Physics Problem Solver" })).not.toBeInTheDocument();
  expect(subject.queryByRole("button", { name: "Physics Problem Generator" })).not.toBeInTheDocument();
});
