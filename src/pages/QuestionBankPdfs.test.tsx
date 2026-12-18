import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import AdminQuestionBankPdfs from "@/components/AdminQuestionBankPdfs";
import QuestionBankPdfs from "./QuestionBankPdfs";
import { missionsData } from "@/data/missions";
import { getQuestionBankPdfUrl, listQuestionBankSets, setQuestionBankChapter, type QuestionBankSet } from "@/lib/questionBankPdfs";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
vi.mock("@/lib/questionBankPdfs", async importOriginal => ({
  ...await importOriginal<typeof import("@/lib/questionBankPdfs")>(),
  getQuestionBankPdfUrl: vi.fn(),
  listQuestionBankSets: vi.fn(),
  setQuestionBankChapter: vi.fn(),
}));

const rows: QuestionBankSet[] = [
  { id: "first", title: "مراجعة المتسعات", subject: "physics", chapter_key: "phys-1", is_published: true },
  { id: "second", title: "مراجعة الحث", subject: "physics", chapter_key: "phys-2", is_published: true },
  { id: "legacy", title: "اختبار شامل", subject: "physics", chapter_key: null, is_published: true },
  { id: "biology", title: "مراجعة الخلية", subject: "biology", chapter_key: "bio-1", is_published: true },
];

function mount(component: React.ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}>{component}</QueryClientProvider>);
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(window, "scrollTo").mockImplementation(() => {});
  vi.mocked(listQuestionBankSets).mockResolvedValue(rows);
  vi.mocked(getQuestionBankPdfUrl).mockResolvedValue("https://example.com/file.pdf");
  vi.mocked(setQuestionBankChapter).mockResolvedValue(undefined);
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

it("opens the exact Fahrast chapters, keeps question sets within a chapter, and preserves untagged uploads", async () => {
  mount(<QuestionBankPdfs language="ar" onBack={vi.fn()} />);
  fireEvent.click(screen.getByRole("button", { name: "الفيزياء" }));
  for (const chapter of missionsData.physics.chapters) {
    expect(screen.getByRole("button", { name: chapter.ar })).toBeInTheDocument();
  }
  fireEvent.click(screen.getByRole("button", { name: missionsData.physics.chapters[0].ar }));
  expect(await screen.findByRole("heading", { name: "مراجعة المتسعات" })).toBeInTheDocument();
  expect(screen.queryByText("مراجعة الحث")).not.toBeInTheDocument();
  expect(screen.queryByText("مراجعة الخلية")).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "ملف الأجوبة" }));
  await screen.findByRole("link", { name: "افتح الـPDF" });
  expect(getQuestionBankPdfUrl).toHaveBeenCalledWith("first", "answers");
  fireEvent.keyDown(document, { key: "Escape" });
  fireEvent.click(screen.getByRole("button", { name: "رجوع" }));
  fireEvent.click(screen.getByRole("button", { name: "عام للمادة" }));
  expect(screen.getByRole("heading", { name: "اختبار شامل" })).toBeInTheDocument();
});

it("refreshes upload chapters on subject change and moves a saved set without uploading its files again", async () => {
  mount(<AdminQuestionBankPdfs language="en" />);
  const subject = screen.getByRole("combobox", { name: "Subject" });
  fireEvent.change(subject, { target: { value: "english" } });
  const english = screen.getByRole("combobox", { name: "Chapter or unit" });
  expect(within(english).getByRole("option", { name: missionsData.english.chapters[0].en })).toBeInTheDocument();
  fireEvent.change(english, { target: { value: missionsData.english.chapters[0].key } });
  fireEvent.change(subject, { target: { value: "islamic" } });
  const islamic = screen.getByRole("combobox", { name: "Chapter or unit" });
  expect(islamic).toHaveValue("");
  expect(within(islamic).getByRole("option", { name: "Unit 5" })).toBeInTheDocument();
  expect(within(islamic).queryByRole("option", { name: missionsData.english.chapters[0].en })).not.toBeInTheDocument();

  const previous = within((await screen.findByText("اختبار شامل")).closest("li")!);
  fireEvent.click(previous.getByRole("button", { name: "Change chapter" }));
  fireEvent.change(previous.getByRole("combobox", { name: "Chapter or unit" }), { target: { value: "phys-1" } });
  fireEvent.click(previous.getByRole("button", { name: "Save chapter" }));
  await waitFor(() => expect(setQuestionBankChapter).toHaveBeenCalledWith("legacy", "phys-1"));
});
