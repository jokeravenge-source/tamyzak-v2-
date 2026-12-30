import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { lastStudyChapter } from "@/lib/studyCompanion";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import McqBank from "@/pages/McqBank";
import { getFahrastTopicGroups } from "@/lib/mcqFahrastTopics";

const mocks = vi.hoisted(() => ({ rows: [] as { id: string; subject: string; language?: "ar" | "en"; chapter: number; chapter_title: string | null; question: string; choices: string[]; answer_index: number; explanation: null; section?: string; tags?: string[] }[], rpc: vi.fn(), showAward: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {
  from: () => {
    const predicates: Array<(row: (typeof mocks.rows)[number]) => boolean> = [];
    const chain = {
      select: () => chain,
      eq: (column: "language" | "subject", value: string) => {
        predicates.push(row => row[column] === undefined || row[column] === value);
        return chain;
      },
      order: () => chain,
      limit: async () => ({ data: mocks.rows.filter(row => predicates.every(matches => matches(row))) }),
    };
    return chain;
  }, rpc: mocks.rpc,
} }));
vi.mock("@/lib/physicsChapter2Mcqs", () => ({ getBuiltInPhysicsCh2: () => [] }));
vi.mock("@/lib/englishLiteratureSection1Mcqs", () => ({ getBuiltInEnglishLiteratureSection1: () => [] }));
vi.mock("@/lib/englishLiteratureSection2Mcqs", () => ({ getBuiltInEnglishLiteratureSection2: () => [] }));
vi.mock("@/lib/englishLiteratureSection3Mcqs", () => ({ getBuiltInEnglishLiteratureSection3: () => [] }));
vi.mock("@/lib/points", () => ({ awardPoints: vi.fn(), showAward: mocks.showAward }));
vi.mock("@/lib/mistakes", () => ({ recordMistake: vi.fn() }));
afterEach(() => { cleanup(); vi.restoreAllMocks(); });
beforeEach(() => {
  sessionStorage.clear();
  localStorage.clear();
  mocks.rpc.mockReset().mockResolvedValue({ data: [], error: null });
  mocks.rows = [];
  mocks.showAward.mockClear();
  vi.spyOn(window, "scrollTo").mockImplementation(() => {});
});
function row(subject: string, chapter: number, chapter_title: string | null) {
  return { id: `${subject}-${chapter}`, subject, chapter, chapter_title, question: `Question for ${subject} ${chapter}`, choices: ["A", "B", "C", "D"], answer_index: 0, explanation: null };
}

describe("MCQ bank flashcard divisions", () => {
  it("surfaces five points on a correct retry, and no reward on another repeat", async () => {
    mocks.rows = [row("physics", 1, "Capacitors")];
    let attempts = 0;
    mocks.rpc.mockImplementation(async (method: string) => method === "answer_mcq_bank"
      ? { data: { correct: true, answer_index: 0, points: attempts++ === 0 ? 5 : 0, first_attempt: false }, error: null }
      : { data: [], error: null });
    render(<McqBank language="en" userId="student" onBack={vi.fn()} />);
    fireEvent.click(await screen.findByRole("button", { name: /Physics/ }));
    fireEvent.click(screen.getByRole("button", { name: /Capacitors/ }));
    fireEvent.click(screen.getByRole("button", { name: /^All chapter questions/ }));
    fireEvent.click(screen.getByRole("button", { name: "A A" }));
    await waitFor(() => expect(mocks.showAward).toHaveBeenCalledWith("mcq", 5, { userId: "student" }));
    fireEvent.click(screen.getByRole("button", { name: /Restart/ }));
    fireEvent.click(screen.getByRole("button", { name: "A A" }));
    await waitFor(() => expect(attempts).toBe(2));
    expect(mocks.showAward).toHaveBeenCalledTimes(1);
  });
  it("offers a chapter flashcard after a wrong answer without leaving the question", async () => {
    const question = { ...row("physics", 1, "Capacitors"), question: "What is the Dielectric Constant (k)?", section: "phys-1-4" };
    mocks.rows = [question];
    mocks.rpc.mockImplementation(async (method: string) => method === "answer_mcq_bank"
      ? { data: { correct: false, answer_index: 0, points: 0 }, error: null }
      : { data: [], error: null });
    render(<QueryClientProvider client={new QueryClient()}>
      <McqBank language="en" userId="student" onBack={vi.fn()} />
    </QueryClientProvider>);
    fireEvent.click(await screen.findByRole("button", { name: /Physics/ }));
    fireEvent.click(screen.getByRole("button", { name: /Capacitors/ }));
    fireEvent.click(screen.getByRole("button", { name: /^All chapter questions/ }));
    expect(lastStudyChapter("student")).toEqual({ subject: "physics", chapter: "1" });
    expect(screen.queryByRole("button", { name: "Review the idea" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "B B" }));
    fireEvent.click(await screen.findByRole("button", { name: "Review the idea" }));
    await waitFor(() => expect(screen.getByText(/The ratio of capacitance with a dielectric/)).toBeVisible());
    expect(screen.getByText("Question 1 of 1")).toBeVisible();
  });

  it("opens all supplied Biology Chapter 2 questions from the built-in bank", async () => {
    render(<McqBank language="en" onBack={vi.fn()} />);
    fireEvent.click(await screen.findByRole("button", { name: /Biology/ }));
    fireEvent.click(screen.getByRole("button", { name: /Tissues/ }));
    fireEvent.click(screen.getByRole("button", { name: /^All chapter questions/ }));
    expect(screen.getByText("Question 1 of 50")).toBeInTheDocument();
    expect(screen.getByText("The science concerned with the study of tissues is called:")).toBeInTheDocument();
  });
  it("opens all 45 supplied Alternating Current questions under English Physics", async () => {
    render(<McqBank language="en" onBack={vi.fn()} />);
    fireEvent.click(await screen.findByRole("button", { name: /Physics/ }));
    fireEvent.click(screen.getByRole("button", { name: /Alternating Current/ }));
    fireEvent.click(screen.getByRole("button", { name: /^All chapter questions/ }));
    expect(screen.getByText("Question 1 of 45")).toBeInTheDocument();
    expect(screen.getByText("Direct current (DC) is the current that:")).toBeInTheDocument();
    expect(screen.getByText("Flows in one direction and is generated by batteries")).toBeInTheDocument();
  });
  it("opens the 57 supplied Arabic Alternating Current questions", async () => {
    render(<McqBank language="ar" onBack={vi.fn()} />);
    fireEvent.click(await screen.findByRole("button", { name: /الفيزياء/ }));
    fireEvent.click(screen.getByRole("button", { name: /التيار المتناوب/ }));
    fireEvent.click(screen.getByRole("button", { name: /^كل أسئلة الفصل/ }));
    expect(screen.getByText("السؤال 1 من 57")).toBeInTheDocument();
    expect(screen.getByText("ترسل القدرة الكهربائية بفولطية عالية وتيار واطئ لغرض:")).toBeInTheDocument();
    expect(screen.getByText("تقليل خسائر القدرة الحرارية في الأسلاك الناقلة")).toBeInTheDocument();
  });
  it("opens all 77 supplied Electromagnetic Waves questions under English Physics", async () => {
    render(<McqBank language="en" onBack={vi.fn()} />);
    fireEvent.click(await screen.findByRole("button", { name: /Physics/ }));
    fireEvent.click(screen.getByRole("button", { name: /Electromagnetic Waves/ }));
    fireEvent.click(screen.getByRole("button", { name: /^All chapter questions/ }));
    expect(screen.getByText("Question 1 of 77")).toBeInTheDocument();
    expect(screen.getByText("A static point charge generates:")).toBeInTheDocument();
    expect(screen.getByText("an electric field only")).toBeInTheDocument();
  });
  it("opens all 70 supplied Arabic Physical Optics questions", async () => {
    render(<McqBank language="ar" onBack={vi.fn()} />);
    fireEvent.click(await screen.findByRole("button", { name: /الفيزياء/ }));
    fireEvent.click(screen.getByRole("button", { name: /البصريات الفيزيائية/ }));
    fireEvent.click(screen.getByRole("button", { name: /^كل أسئلة الفصل/ }));
    expect(screen.getByText("السؤال 1 من 70")).toBeInTheDocument();
    expect(screen.getByText("في التداخل البناء تكون سعة الموجة الناتجة:")).toBeInTheDocument();
    expect(screen.getByText("مساوية لضعف سعة أي من الموجتين الأصليتين")).toBeInTheDocument();
  });
  it("opens all 61 supplied Physical Optics questions under English Physics", async () => {
    render(<McqBank language="en" onBack={vi.fn()} />);
    fireEvent.click(await screen.findByRole("button", { name: /Physics/ }));
    fireEvent.click(screen.getByRole("button", { name: /Physical Optics/ }));
    fireEvent.click(screen.getByRole("button", { name: /^All chapter questions/ }));
    expect(screen.getByText("Question 1 of 61")).toBeInTheDocument();
    expect(screen.getByText("When two waves of equal amplitude meet in phase, the resulting amplitude is:")).toBeInTheDocument();
    expect(screen.getByText("Twice the amplitude of one wave")).toBeInTheDocument();
  });
  it("opens the subject selected in Subjects instead of asking for it twice", async () => {
    mocks.rows = [row("physics", 1, "Capacitors")];
    sessionStorage.setItem("mcq_subject_focus_v1", "physics");
    const onBack = vi.fn();
    render(<McqBank language="en" onBack={onBack} />);
    expect(await screen.findByRole("button", { name: /Capacitors/ })).toBeInTheDocument();
    expect(sessionStorage.getItem("mcq_subject_focus_v1")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /Back/ }));
    expect(onBack).toHaveBeenCalledOnce();
  });
  it("shows matching chapter titles, disables empty chapters, and opens only that chapter", async () => {
    mocks.rows = [row("physics", 1, "Capacitors"), row("physics", 2, "Electromagnetic Induction")];
    render(<McqBank language="en" onBack={vi.fn()} />);
    fireEvent.click(await screen.findByRole("button", { name: /Physics/ }));
    expect(screen.getByRole("button", { name: /Modern Physics/ })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: /Capacitors/ }));
    fireEvent.click(screen.getByRole("button", { name: /^All chapter questions/ }));
    expect(screen.getByRole("heading", { name: "Physics · Capacitors" })).toBeInTheDocument();
    expect(screen.getByText("Question for physics 1")).toBeInTheDocument();
    expect(screen.queryByText("Question for physics 2")).not.toBeInTheDocument();
  });
  it("keeps unclassified bank questions accessible without assigning a guessed chapter", async () => {
    mocks.rows = [row("physics", 99, "Unknown")];
    render(<McqBank language="en" onBack={vi.fn()} />);
    fireEvent.click(await screen.findByRole("button", { name: /Physics/ }));
    fireEvent.click(screen.getByRole("button", { name: /Unclassified/ }));
    expect(screen.getByText("Question for physics 99")).toBeInTheDocument();
  });
  it("opens the Arabic bank and shows Negation alongside the existing grammar chapters", async () => {
    mocks.rows = [
      row("arabic", 6, "الاستفهام"),
      row("arabic", 4, "التقديم والتأخير"),
      row("arabic", 8, "النفي"),
    ];
    render(<McqBank language="ar" onBack={vi.fn()} />);
    fireEvent.click(await screen.findByRole("button", { name: /العربية/ }));
    expect(screen.getByRole("main")).toHaveAttribute("dir", "rtl");
    expect(screen.getByRole("button", { name: /الاستفهام/ })).toBeEnabled();
    expect(screen.getByRole("button", { name: /التقديم والتاخير/ })).toBeEnabled();
    fireEvent.click(screen.getByRole("button", { name: /النفي/ }));
    expect(screen.getByText("Question for arabic 8")).toBeInTheDocument();
  });
  it.each([false, true])("loads Arabic grammar in the English interface (subject already selected: %s)", async focused => {
    mocks.rows = [{ ...row("physics", 1, "Capacitors"), language: "en" }];
    const chapters = [
      { chapter: 4, title: "التقديم والتأخير", prompt: "ما الترتيب الأصلي لركني الجملة الاسمية؟" },
      { chapter: 6, title: "الاستفهام", prompt: "أي سؤال يُطلب فيه تصديق مضمون الجملة؟" },
      { chapter: 8, title: "النفي", prompt: "ما الأثر المعنوي لليس؟" },
    ];
    for (const { chapter, title, prompt } of chapters) {
      for (let i = 0; i < 40; i++) {
        mocks.rows.push({ ...row("arabic", chapter, title), id: `arabic-${chapter}-${i}`, language: "ar", question: `${prompt} ${i + 1}` });
      }
    }
    if (focused) sessionStorage.setItem("mcq_subject_focus_v1", "arabic");
    render(<McqBank language="en" onBack={vi.fn()} />);
    if (!focused) fireEvent.click(await screen.findByRole("button", { name: /^Arabic 120 questions/ }));
    expect(await screen.findByRole("button", { name: /Istifham.*40 Q/ })).toBeEnabled();
    expect(screen.getByRole("button", { name: /Negation.*40 Q/ })).toBeEnabled();
    fireEvent.click(screen.getByRole("button", { name: /Taqdim.*40 Q/ }));
    expect(screen.getByText("Question 1 of 40")).toBeInTheDocument();
    expect(screen.getByText(`${chapters[0].prompt} 1`)).toHaveAttribute("dir", "auto");
  });
  it("preserves the existing English literature section navigation", async () => {
    mocks.rows = [row("english_literature", 2, "Section 2"), row("english_literature", 3, "Section 3")];
    render(<McqBank language="en" onBack={vi.fn()} />);
    fireEvent.click(await screen.findByRole("button", { name: /English Literature/ }));
    fireEvent.click(screen.getByRole("button", { name: /Section 2/ }));
    fireEvent.click(screen.getByRole("button", { name: /^All chapter questions/ }));
    expect(screen.getByText("Question for english_literature 2")).toBeInTheDocument();
  });
  it("opens English literature Section 3 independently", async () => {
    mocks.rows = [row("english_literature", 2, "Section 2"), row("english_literature", 3, "Section 3")];
    render(<McqBank language="en" onBack={vi.fn()} />);
    fireEvent.click(await screen.findByRole("button", { name: /English Literature/ }));
    fireEvent.click(screen.getByRole("button", { name: /Section 3/ }));
    fireEvent.click(screen.getByRole("button", { name: /^All chapter questions/ }));
    expect(screen.getByText("Question for english_literature 3")).toBeInTheDocument();
    expect(screen.queryByText("Question for english_literature 2")).not.toBeInTheDocument();
  });

  it("offers Fahrast topics, opens only matching questions and returns to the topic list", async () => {
    mocks.rows = [
      { ...row("physics", 1, "Capacitors"), id: "dielectric-q", question: "A dielectric slab is inserted into a capacitor. What changes?", section: "phys-1-4" },
      { ...row("physics", 1, "Electric Capacitance"), id: "circuit-q", question: "Which expression gives the time constant?", section: "R-C Circuits" },
      { ...row("physics", 1, "Capacitors"), id: "general-q", question: "Which statement is correct?" },
    ];
    mocks.rpc.mockImplementation(async (method: string) => method === "answer_mcq_bank"
      ? { data: { correct: true, answer_index: 0, points: 1 }, error: null }
      : { data: [], error: null });
    render(<McqBank language="en" onBack={vi.fn()} />);
    fireEvent.click(await screen.findByRole("button", { name: /Physics/ }));
    fireEvent.click(screen.getByRole("button", { name: /Capacitors/ }));
    expect(screen.getByRole("heading", { name: "Fahrast topics" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /1-2 Parallel-plate capacitor/ })).toBeDisabled();
    expect(screen.getByRole("button", { name: /1-9 RC-circuit 1 question/ })).toBeEnabled();
    expect(screen.getByRole("button", { name: /General chapter questions 1 question/ })).toBeEnabled();
    fireEvent.click(screen.getByRole("button", { name: /1-4 Dielectric 1 question/ }));
    expect(screen.getByRole("heading", { name: "Physics · 1-4 Dielectric" })).toBeInTheDocument();
    expect(screen.getByText("Question 1 of 1")).toBeInTheDocument();
    expect(screen.getByText(mocks.rows[0].question)).toBeInTheDocument();
    expect(screen.queryByText(mocks.rows[1].question)).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "A A" }));
    await waitFor(() => expect(mocks.rpc).toHaveBeenCalledWith("answer_mcq_bank", { _question_id: "dielectric-q", _choice_index: 0 }));
    fireEvent.click(await screen.findByRole("button", { name: "Chapter topics" }));
    expect(screen.getByRole("heading", { name: "Fahrast topics" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /^All chapter questions/ }));
    expect(screen.getByText("Question 1 of 3")).toBeInTheDocument();
  });

  it("uses the original grammar and reading topics from the same English unit", () => {
    const groups = getFahrastTopicGroups("english", { key: "chapter:2", chapter: 2 }, [
      { id: "grammar", question: "We use this form for a polite request.", choices: ["Would you", "must", "need to"], answer_index: 0 },
      { id: "reading", question: "What is a radar speed gun?" },
      { id: "distractor", question: "Select the correct item.", choices: ["Radar speed gun", "Officer"], answer_index: 1 },
    ], "en");
    expect(groups.find(topic => topic.key === "eng-g2-2")).toMatchObject({ section: "Grammar — Unit 2", questionIds: ["grammar"] });
    expect(groups.find(topic => topic.key === "eng-r2-4")).toMatchObject({ section: "Reading — Unit 2", questionIds: ["reading"] });
    expect(groups.find(topic => topic.key === "general")?.questionIds).toEqual(["distractor"]);
  });
});

describe("Chapter boss", () => {
  it("uses one chapter, grades each hit once, and remembers the win for this student", async () => {
    mocks.rows = Array.from({ length: 12 }, (_,i) => ({
      ...row("physics", 1, "Capacitors"), id: "cap-" + i, question: "Capacitor question " + i,
    }));
    mocks.rpc.mockImplementation(async (name: string) => name === "answer_mcq_bank"
      ? { data: { correct: true, answer_index: 0, points: 5 }, error: null }
      : { data: [], error: null });
    sessionStorage.setItem("mcq_subject_focus_v1", "physics");
    render(<McqBank language="en" userId="owner" onBack={vi.fn()} />);
    fireEvent.click(await screen.findByRole("button", {name: "Start battle"}));
    for (let i = 0; i < 8; i++) {
      expect(screen.getByRole("meter")).toHaveAttribute("aria-valuenow", String(8-i));
      const correct = screen.getByRole("button", {name:"A A"});
      fireEvent.click(correct);
      fireEvent.click(correct);
      fireEvent.click(await screen.findByRole("button", {name:i === 7 ? "See result" : "Next question"}));
    }
    const ids = mocks.rpc.mock.calls.filter(([name]) => name === "answer_mcq_bank").map(([,q]) => q._question_id);
    expect(ids).toHaveLength(8);
    expect(new Set(ids).size).toBe(8);
    expect(ids.every(id => id.startsWith("cap-"))).toBe(true);
    expect(mocks.showAward).toHaveBeenCalledTimes(8);
    expect(screen.getByText("Dragon defeated!")).toBeVisible();
    fireEvent.click(screen.getByText("Back to bank"));
    expect(screen.getByText("Cleared")).toBeVisible();
    expect(localStorage.getItem("tmz:boss:v1:other:en:physics:chapter:1")).toBeNull();
  });

  it("uses the local key when offline and starts a clean round after defeat", async () => {
    mocks.rows = Array.from({ length: 10 }, (_,i) => ({
      ...row("physics", 1, "Capacitors"), id: "cap-" + i, question: "Capacitor question " + i,
    }));
    mocks.rpc.mockImplementation(async (name: string) => {
      if (name === "answer_mcq_bank") throw new Error("offline");
      return {data:[],error:null};
    });
    sessionStorage.setItem("mcq_subject_focus_v1", "physics");
    render(<McqBank language="ar" userId="owner" onBack={vi.fn()} />);
    fireEvent.click(await screen.findByRole("button", {name:/المتسعات/}));
    fireEvent.click(screen.getByRole("button", {name:"ابدأ المواجهة"}));
    for(let i = 0; i < 3; i++){
      fireEvent.click(screen.getByRole("button", {name:"B B"}));
      const next = await screen.findByRole("button", {name:i === 2 ? "شوف النتيجة" : "السؤال التالي"});
      expect(screen.getByRole("img", {name:`قلوبك ${2-i}/3`})).toBeVisible();
      fireEvent.click(next);
    }
    expect(screen.getByText("خلصت قلوبك")).toBeVisible();
    expect(screen.getByText("راجع أخطاءك")).toBeVisible();
    expect(mocks.showAward).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText("واجهه مرة ثانية"));
    expect(screen.getByRole("meter")).toHaveAttribute("aria-valuenow","8");
    expect(screen.getByRole("img", { name:"قلوبك 3/3" })).toBeVisible();
    fireEvent.click(screen.getByRole("button",{name:"رجوع"}));
    expect(screen.getByText("كل أسئلة الفصل")).toBeVisible();
  });
});
