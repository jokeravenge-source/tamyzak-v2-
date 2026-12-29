import { act, cleanup, fireEvent, render as renderPage, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactElement } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import MalazamLibrary from "./MalazamLibrary";

const mocks = vi.hoisted(() => ({ directory: vi.fn(), result: vi.fn(), range: vi.fn(), or: vi.fn(), eq: vi.fn(), session: vi.fn(), authChange: vi.fn(), invoke: vi.fn(), fetchPdf: vi.fn(), directDownload: vi.fn(), download: vi.fn(), validate: vi.fn(), list: vi.fn(), save: vi.fn(), read: vi.fn(), remove: vi.fn() }));
const render = (page: ReactElement) => renderPage(page, {
  wrapper: ({ children }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>,
});
let client: QueryClient;
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: { getSession: mocks.session, onAuthStateChange: (callback: unknown) => { mocks.authChange(callback); return { data: { subscription: { unsubscribe: vi.fn() } } }; } },
    from: () => {
      let directory = false;
      const query = {
        select: (fields: string) => { directory = !fields.includes("cover_path"); return query; }, order: () => query, abortSignal: () => query,
        eq: (column: string, value: unknown) => { mocks.eq(column, value); return query; },
        or: (expression: string) => { mocks.or(expression); return query; },
        range: (from: number, to: number) => { if (!directory) mocks.range(from, to); return query; },
        maybeSingle: () => mocks.result(),
        then: (resolve: (value: unknown) => unknown, reject: (reason: unknown) => unknown) => (directory ? mocks.directory() : mocks.result()).then(resolve, reject),
      };
      return query;
    },
    storage: { from: () => ({ getPublicUrl: (path: string) => ({ data: { publicUrl: `https://example.test/${path}` } }) }) },
  },
}));
vi.mock("@/components/SeoHead", () => ({ default: () => null }));
vi.mock("react-helmet-async", () => ({ Helmet: () => null }));
vi.mock("@/lib/telegramStart", () => ({ invokeTelegramStart: vi.fn() }));
vi.mock("@/lib/malazamDownload", () => ({ invokeMalazamDownload: async (id: string) => ({ userId: "student-1", ...await mocks.invoke(id) }) }));
vi.mock("@/lib/malazamPdf", () => ({ fetchMalzamaPdf: mocks.fetchPdf, startMalzamaDownload: mocks.directDownload, downloadMalzamaPdf: mocks.download, validateMalzamaPdf: mocks.validate }));
vi.mock("@/lib/savedMalazam", () => ({ listSavedMalazam: mocks.list, saveMalzama: mocks.save, getSavedMalzama: mocks.read, removeSavedMalzama: mocks.remove, saveMalzamaPage: vi.fn() }));
vi.mock("@/components/MalzamaReader", () => ({ default: ({ name, initialPage }: { name: string; initialPage: number }) => <div role="dialog" aria-label={`قارئ ${name}`}>PDF reader — صفحة {initialPage}</div> }));

const book = {
  id: "12345678-1234-4123-8123-123456789abc", subject: "physics", topic: "الفصل الأول",
  name: "ملزمة تجريبية", cover_path: "physics/cover.png", is_published: true, sort_order: 0,
  library_section: "malazam",
  created_at: "2026-11-07T00:00:00Z",
};

beforeEach(() => {
  client = new QueryClient();
  window.history.replaceState({}, "", "/malazam/");
  mocks.directory.mockReset().mockResolvedValue({ data: [], error: null });
  mocks.result.mockReset(); mocks.range.mockClear(); mocks.or.mockClear(); mocks.eq.mockClear();
  mocks.session.mockReset().mockResolvedValue({ data: { session: null } });
  mocks.list.mockReset().mockResolvedValue([]);
  mocks.invoke.mockReset().mockResolvedValue({ signedOut: true }); mocks.fetchPdf.mockReset(); mocks.directDownload.mockReset(); mocks.download.mockReset(); mocks.save.mockReset(); mocks.read.mockReset(); mocks.remove.mockReset();
  mocks.authChange.mockClear(); mocks.validate.mockReset();
});

describe("Malazam reader and saved copies", () => {
  const signedIn = () => mocks.session.mockResolvedValue({ data: { session: { user: { id: "student-1" } } } });
  it("requires authentication before saving or fetching a PDF", async () => {
    mocks.result.mockResolvedValue({ data: [book], error: null });
    render(<MalazamLibrary />);
    fireEvent.click(await screen.findByRole("button", { name: "حفظ الملزمة" }));
    expect(await screen.findByRole("heading", { name: "سجّل دخولك أولاً" })).toBeInTheDocument();
    expect(mocks.fetchPdf).not.toHaveBeenCalled(); expect(mocks.save).not.toHaveBeenCalled();
  });
  it("starts the protected browser download as soon as the link arrives", async () => {
    signedIn();
    mocks.result.mockResolvedValue({ data: [book], error: null });
    mocks.invoke.mockResolvedValue({ data: { downloadUrl: "https://example.test/signed" } });
    render(<MalazamLibrary />);
    fireEvent.click(await screen.findByRole("button", { name: "تحميل الملزمة" }));
    await waitFor(() => expect(mocks.directDownload).toHaveBeenCalledWith("https://example.test/signed"));
    expect(mocks.fetchPdf).not.toHaveBeenCalled();
    expect(screen.queryByRole("dialog", { name: `قارئ ${book.name}` })).not.toBeInTheDocument();
    expect(mocks.save).not.toHaveBeenCalled();
    expect(screen.queryByText(/تيليجرام|تلغرام|Telegram/i)).not.toBeInTheDocument();
  });
  it("does not ask students to join Telegram when an older download deployment rejects access", async () => {
    signedIn(); mocks.result.mockResolvedValue({ data: [book], error: null });
    mocks.invoke.mockResolvedValue({ data: { error: "not_joined", missingChannels: ["@sad6ths"] } });
    render(<MalazamLibrary />);
    fireEvent.click(await screen.findByRole("button", { name: "حفظ الملزمة" }));
    expect(await screen.findByRole("heading", { name: "تعذّر إكمال الطلب" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /انضم|تلغرام|تيليجرام/ })).not.toBeInTheDocument();
    expect(mocks.fetchPdf).not.toHaveBeenCalled(); expect(mocks.save).not.toHaveBeenCalled();
  });
  it("stores the actual verified PDF for the current user", async () => {
    signedIn(); const blob = new Blob(["%PDF-1.7"]);
    mocks.result.mockResolvedValue({ data: [book], error: null });
    mocks.invoke.mockResolvedValue({ data: { downloadUrl: "https://example.test/signed" } });
    mocks.fetchPdf.mockResolvedValue(blob);
    render(<MalazamLibrary />);
    fireEvent.click(await screen.findByRole("button", { name: "حفظ الملزمة" }));
    expect(await screen.findByRole("dialog", { name: `قارئ ${book.name}` })).toBeInTheDocument();
    expect(mocks.save).toHaveBeenCalledWith("student-1", book, blob);
  });
  it("opens a saved copy even when the online catalog fails", async () => {
    signedIn(); mocks.result.mockResolvedValue({ data: null, error: { message: "Offline" } });
    mocks.list.mockResolvedValue([{ ...book, key: "student-1:" + book.id, owner: "student-1", page: 4, savedAt: 1 }]);
    mocks.read.mockResolvedValue(new Blob(["%PDF-1.7"]));
    render(<MalazamLibrary />);
    fireEvent.click(await screen.findByRole("button", { name: /المحفوظة \(1\)/ }));
    fireEvent.click(await screen.findByRole("button", { name: "قراءة داخل تميّزك" }));
    expect(await screen.findByRole("dialog", { name: `قارئ ${book.name}` })).toBeInTheDocument();
    expect(mocks.invoke).not.toHaveBeenCalled(); expect(mocks.fetchPdf).not.toHaveBeenCalled();
    expect(screen.getByRole("dialog")).toHaveTextContent("صفحة 4");
    const notify = mocks.authChange.mock.calls[0][0];
    act(() => notify("TOKEN_REFRESHED", { user: { id: "student-1" } }));
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    act(() => notify("SIGNED_OUT", null));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /المحفوظة \(0\)/ })).toBeInTheDocument();
  });
  it("opens an already downloaded PDF selected from the device", async () => {
    mocks.result.mockResolvedValue({ data: [], error: null });
    const file = new File(["%PDF-1.7"], "My-book.pdf", { type: "application/pdf" });
    mocks.validate.mockResolvedValue(file);
    render(<MalazamLibrary />);
    fireEvent.change(screen.getByLabelText("فتح PDF من جهازي"), { target: { files: [file] } });
    expect(await screen.findByRole("dialog", { name: "قارئ My-book" })).toBeInTheDocument();
    expect(mocks.invoke).not.toHaveBeenCalled();
  });
  it("does not reopen a previous account's cached PDF if sign-out happens while reading storage", async () => {
    signedIn(); mocks.result.mockResolvedValue({ data: [book], error: null });
    mocks.list.mockResolvedValue([{ ...book, key: "student-1:" + book.id, owner: "student-1", page: 4, savedAt: 1 }]);
    let resolveFile: (value: Blob) => void;
    mocks.read.mockReturnValue(new Promise<Blob>((resolve) => { resolveFile = resolve; }));
    render(<MalazamLibrary />);
    await screen.findByRole("button", { name: /المحفوظة \(1\)/ });
    fireEvent.click(screen.getByRole("button", { name: "قراءة داخل تميّزك" }));
    await waitFor(() => expect(mocks.read).toHaveBeenCalled());
    act(() => mocks.authChange.mock.calls[0][0]("SIGNED_OUT", null));
    await act(async () => resolveFile(new Blob(["%PDF"])));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
  it("reports failed storage without claiming the PDF was saved", async () => {
    signedIn(); mocks.result.mockResolvedValue({ data: [book], error: null });
    mocks.invoke.mockResolvedValue({ data: { downloadUrl: "https://example.test/signed" } });
    mocks.fetchPdf.mockResolvedValue(new Blob(["%PDF"]));
    mocks.save.mockRejectedValue(new Error("مساحة الجهاز غير كافية"));
    render(<MalazamLibrary />);
    fireEvent.click(await screen.findByRole("button", { name: "حفظ الملزمة" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("مساحة الجهاز غير كافية");
    expect(screen.queryByRole("button", { name: "إزالة الحفظ" })).not.toBeInTheDocument();
  });
});
afterEach(() => { cleanup(); client.clear(); vi.restoreAllMocks(); });

describe("Malazam library loading", () => {
  it("does not describe an actual permission error as an empty library", async () => {
    mocks.result.mockResolvedValue({ data: null, error: { code: "42501", message: "permission denied for function has_role" } });
    render(<MalazamLibrary />);
    expect(await screen.findByRole("alert")).toHaveTextContent("تعذّر تحميل الملازم");
    expect(screen.queryByText(/ماكو ملازم/)).not.toBeInTheDocument();
  });

  it("retries a failed catalog request and displays the published book", async () => {
    mocks.result.mockResolvedValueOnce({ data: null, error: { message: "Network failure" } })
      .mockResolvedValue({ data: [book], error: null });
    render(<MalazamLibrary />);
    fireEvent.click(await screen.findByRole("button", { name: "إعادة المحاولة" }));
    expect(await screen.findByRole("link", { name: book.name })).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "تحميل الملزمة" })).toBeInTheDocument();
  });

  it("only shows the empty state after a successful empty response", async () => {
    mocks.result.mockResolvedValue({ data: [], error: null });
    render(<MalazamLibrary />);
    expect(await screen.findByText("ماكو ملازم منشورة بهذا القسم حالياً")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("shows the marked-books section empty until an admin uploads books", async () => {
    mocks.result.mockResolvedValue({ data: [], error: null });
    render(<MalazamLibrary />);
    fireEvent.click(await screen.findByRole("tab", { name: /الكتب المؤشّرة بتميّزك/ }));
    expect(await screen.findByText("ماكو كتب مؤشّرة مضافة حالياً")).toBeInTheDocument();
    expect(screen.getByText(/راح تظهر الكتب هنا من ترفعها الإدارة/)).toBeInTheDocument();
  });

  it("keeps curriculum books in their own browsable section with the subject and search controls", async () => {
    window.history.replaceState({}, "", "/malazam/physics/");
    const curriculumBook = { ...book, name: "كتاب الفيزياء للسادس العلمي", library_section: "curriculum_book" };
    mocks.result.mockResolvedValueOnce({ data: [], error: null }).mockResolvedValue({ data: [curriculumBook], error: null });
    render(<MalazamLibrary />);
    await screen.findByText("ماكو ملازم منشورة بهذا القسم حالياً");
    fireEvent.click(screen.getByRole("tab", { name: "كتب المنهج" }));
    expect(await screen.findByRole("link", { name: curriculumBook.name })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "كتب المنهج" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("searchbox", { name: "البحث في كتب المنهج" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "تحميل الكتاب" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "الكيمياء" })).toHaveAttribute("href", "/malazam/chemistry/?section=curriculum-books");
    expect(window.location.search).toBe("?section=curriculum-books");
    expect(mocks.eq).toHaveBeenCalledWith("library_section", "curriculum_book");
    expect(mocks.eq).toHaveBeenCalledWith("subject", "physics");
  });

  it("keeps missing detail links distinct from empty subject catalogs", async () => {
    window.history.replaceState({}, "", `/malazam/file/${book.id}/missing/`);
    mocks.result.mockResolvedValue({ data: null, error: null });
    render(<MalazamLibrary />);
    expect(await screen.findByText("الملزمة غير متاحة حالياً")).toBeInTheDocument();
    expect(screen.queryByText(/ماكو ملازم/)).not.toBeInTheDocument();
  });

  it("loads additional catalog pages on demand and keeps the first page visible", async () => {
    const rows = Array.from({ length: 20 }, (_, index) => ({ ...book, id: `${book.id.slice(0, -2)}${index}`, name: `ملزمة رقم ${index + 1}` }));
    mocks.result.mockResolvedValueOnce({ data: rows.slice(0, 19), error: null }).mockResolvedValue({ data: rows.slice(18), error: null });
    render(<MalazamLibrary />);
    expect(await screen.findByRole("link", { name: "ملزمة رقم 18" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "ملزمة رقم 19" })).not.toBeInTheDocument();
    expect(mocks.range).toHaveBeenCalledWith(0, 18);
    fireEvent.click(screen.getByRole("button", { name: "عرض المزيد" }));
    expect(await screen.findByRole("link", { name: "ملزمة رقم 20" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "ملزمة رقم 1" })).toBeInTheDocument();
    expect(mocks.range).toHaveBeenLastCalledWith(18, 36);
  });

  it("switches subjects in place and reuses a recently loaded catalog", async () => {
    vi.spyOn(window, "scrollTo").mockImplementation(() => undefined);
    mocks.result.mockResolvedValueOnce({ data: [book], error: null }).mockResolvedValue({ data: [], error: null });
    render(<MalazamLibrary />);
    await screen.findByRole("link", { name: book.name });
    fireEvent.click(screen.getByRole("link", { name: "الفيزياء" }));
    await screen.findByText("ماكو ملازم منشورة بهذا القسم حالياً");
    expect(window.location.pathname).toBe("/malazam/physics/");
    fireEvent.click(screen.getByRole("link", { name: "الكل" }));
    expect(await screen.findByRole("link", { name: book.name })).toBeInTheDocument();
    expect(mocks.result).toHaveBeenCalledTimes(2);
  });
});

describe("Malazam catalog search", () => {
  const deepBook = { ...book, id: "22345678-1234-4123-8123-123456789abc", name: "مسائل دلير الخالدي 2027", topic: "البصريات الفيزيائية" };

  it("filters the published subject catalog on the server before paging and clears back to the cached list", async () => {
    window.history.replaceState({}, "", "/malazam/physics/");
    mocks.result.mockResolvedValueOnce({ data: [book], error: null })
      .mockResolvedValueOnce({ data: [deepBook], error: null });
    render(<MalazamLibrary />);
    await screen.findByRole("link", { name: book.name });
    const searchBox = screen.getByRole("searchbox", { name: "البحث في الملازم" });
    fireEvent.change(searchBox, { target: { value: "دَلير، البصريات" } });
    expect(await screen.findByRole("link", { name: deepBook.name })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: book.name })).not.toBeInTheDocument();
    expect(mocks.or).toHaveBeenCalledTimes(2);
    expect(mocks.or).toHaveBeenCalledWith('name.imatch."د[ـً-ٰٟ]*ل[ـً-ٰٟ]*[يىئ][ـً-ٰٟ]*ر[ـً-ٰٟ]*",topic.imatch."د[ـً-ٰٟ]*ل[ـً-ٰٟ]*[يىئ][ـً-ٰٟ]*ر[ـً-ٰٟ]*"');
    expect(mocks.eq).toHaveBeenCalledWith("is_published", true);
    expect(mocks.eq).toHaveBeenCalledWith("subject", "physics");
    expect(mocks.range).toHaveBeenLastCalledWith(0, 18);

    fireEvent.click(screen.getByRole("button", { name: "مسح البحث" }));
    expect(await screen.findByRole("link", { name: book.name })).toBeInTheDocument();
    expect(searchBox).toHaveFocus();
    expect(mocks.result).toHaveBeenCalledTimes(2);
  });

  it("finds saved titles and topics offline with Arabic letters and digits in either form", async () => {
    mocks.session.mockResolvedValue({ data: { session: { user: { id: "student-1" } } } });
    mocks.result.mockResolvedValue({ data: null, error: { message: "Offline" } });
    mocks.list.mockResolvedValue([{ ...deepBook, key: `student-1:${deepBook.id}`, owner: "student-1", page: 4 }]);
    render(<MalazamLibrary />);
    fireEvent.click(await screen.findByRole("button", { name: /المحفوظة \(1\)/ }));
    const searchBox = screen.getByRole("searchbox", { name: "البحث في الملازم" });
    fireEvent.change(searchBox, { target: { value: "الفيزيائيه ٢٠٢٧" } });
    expect(screen.getByRole("link", { name: deepBook.name })).toBeInTheDocument();
    expect(mocks.or).not.toHaveBeenCalled();
    fireEvent.change(searchBox, { target: { value: "كيمياء" } });
    expect(screen.getByRole("heading", { name: "ما لكينا نتائج للبحث" })).toBeInTheDocument();
  });
});

describe("public teacher pages", () => {
  const first = { ...book, name: "الفصل الأول محمد زياد 2027" };
  const second = { ...book, id: "32345678-1234-4123-8123-123456789abc", name: "الفصل الثاني محمد زياد 2027", topic: "الفصل الثاني" };
  it("opens only the chosen teacher’s files and links to the sibling chapter", async () => {
    vi.spyOn(window, "scrollTo").mockImplementation(() => undefined);
    window.history.replaceState({}, "", "/malazam/teacher/physics-محمد-زياد/");
    mocks.directory.mockResolvedValue({ data: [second, { ...book, name: "دلير الخالدي" }, first] });
    mocks.result.mockResolvedValue({ data: first });
    render(<MalazamLibrary />);
    expect(await screen.findByRole("heading", { name: /ملازم محمد زياد في الفيزياء/ })).toBeInTheDocument();
    expect(screen.getByRole("navigation", { name: "ملفات الأستاذ" }).querySelectorAll("a")).toHaveLength(2);
    fireEvent.click(screen.getByRole("link", { name: /الفصل الأول محمد زياد/ }));
    expect(await screen.findByRole("link", { name: /كل ملازم محمد زياد/ })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: second.name })).toHaveAttribute("href", expect.stringContaining(second.id));
    expect(mocks.invoke).not.toHaveBeenCalled();
  });
  it("does not substitute the full catalog for an absent teacher", async () => {
    window.history.replaceState({}, "", "/malazam/teacher/invalid/");
    mocks.directory.mockResolvedValue({ data: [first, second] });
    render(<MalazamLibrary />);
    expect(await screen.findByText("مجموعة غير متاحة")).toBeInTheDocument();
    expect(screen.queryByText(first.name)).not.toBeInTheDocument();
  });
});
