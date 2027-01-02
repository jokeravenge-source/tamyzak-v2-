import { act, cleanup, fireEvent, render as rtlRender, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Basics from "@/pages/Basics";
import SubjectsHub from "@/pages/SubjectsHub";
import { getStudyWeek } from "@/lib/todoSchedule";
import { takeMutamayizLaunch } from "@/lib/mutamayizLaunch";

// Home now mounts the read-only House Cup query for guests as well as signed-in students.
// Give every render the same isolated provider that the production app uses.
function render(ui: ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  return rtlRender(ui, { wrapper: ({ children }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  ) });
}

const state = vi.hoisted(() => ({
  isPremium: false, loading: false, userId: null as string | null, openInstagram: vi.fn(),
  todos: [] as { id: string; text: string; day?: string; done: boolean }[],
}));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: { getUser: vi.fn(async () => ({ data: { user: null } })) },
    rpc: vi.fn(async (name?: string) => name === "house_cup"
      ? ({ data: { member: null }, error: null })
      : ({ data: { total_points: 1840, board_rank: 12, board_total: 100 }, error: null })),
  },
}));
vi.mock("@/hooks/useSubscription", () => ({ useSubscription: () => state }));
vi.mock("@/lib/premium", async (importOriginal) => ({ ...await importOriginal<typeof import("@/lib/premium")>(), openPremiumInstagram: state.openInstagram }));
vi.mock("@/lib/analytics", () => ({ trackFeature: vi.fn(), trackFeatureUnlocked: vi.fn(), trackStreakUpdated: vi.fn() }));
vi.mock("@/lib/todoTopicProgress", () => ({ useTodos: () => state.todos }));
vi.mock("@/lib/srs", () => ({ totalDueCount: async () => 0, dueBreakdown: async () => [] }));
vi.mock("@/components/VisitCounter", () => ({ default: () => null }));
vi.mock("@/components/GiftMcqButton", () => ({ default: () => null }));
vi.mock("@/components/StreakTree", () => ({ default: ({ ownerId, compact }: { ownerId?: string; compact?: boolean }) => <div data-testid="streak-tree" data-owner={ownerId} data-compact={String(compact)} /> }));
vi.mock("@/lib/eidiytak", () => ({ useEidiytak: () => ({ data: null }) }));
vi.mock("@/components/RankStone", () => ({ default: () => null }));
vi.mock("@/components/NewFeatureAnnouncement", () => ({ default: () => null }));
vi.mock("@/components/ChapterProgressCircles", () => ({ default: () => null }));
vi.mock("@/components/TelegramLinkCard", () => ({ TelegramLinkCard: () => <section aria-label="Connect Telegram" /> }));
beforeEach(() => { localStorage.clear(); state.isPremium = false; state.loading = false; state.userId = null; state.todos = []; state.openInstagram.mockClear(); });
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});
describe("locked tool navigation", () => {
  it.each([false, true])("handles a catalog card with Premium = %s", async (premium) => {
    state.isPremium = premium;
    const onNav = vi.fn();
    await act(async () => { render(<Basics language="en" onChangeLanguage={vi.fn()} onSelect={vi.fn()} onNav={onNav} initialShowAllTools />); });
    const card = screen.queryByRole("button", { name: /MCQ Generator/ });
    if (premium) {
      expect(card).toBeVisible();
      expect(card).not.toHaveTextContent("Premium");
      fireEvent.click(card!);
      expect(onNav).toHaveBeenCalledWith("mcq");
    } else {
      expect(card).not.toBeInTheDocument();
      expect(onNav).not.toHaveBeenCalled();
    }
    expect(state.openInstagram).not.toHaveBeenCalled();
  });
  it("waits for entitlement instead of redirecting or opening a paid tool early", async () => {
    state.loading = true;
    await act(async () => { render(<Basics language="en" onChangeLanguage={vi.fn()} onSelect={vi.fn()} onNav={vi.fn()} initialShowAllTools />); });
    expect(screen.queryByRole("button", { name: /MCQ Generator/ })).not.toBeInTheDocument();
    expect(state.openInstagram).not.toHaveBeenCalled();
  });
  it.each(["en", "ar"] as const)("opens an activated subject tool in %s without an upsell", async (language) => {
    state.isPremium = true;
    localStorage.setItem("app_subject_focus_v1", "physics");
    const onSelect = vi.fn();
    await act(async () => { render(<SubjectsHub language={language} onBack={vi.fn()} onSelect={onSelect} />); });
    fireEvent.click(screen.getByRole("button", { name: language === "ar" ? "الأدوات العامة والذكاء الاصطناعي" : "General and AI tools" }));
    fireEvent.click(screen.getByRole("button", { name: new RegExp(language === "ar" ? "توليد امتحان كامل" : "Full Exam Generator") }));
    expect(state.openInstagram).not.toHaveBeenCalled();
    expect(onSelect).toHaveBeenCalledWith("examGenerator", { subject: "physics" });
  });
  it("does not turn the existing hard lock into a paid unlock", async () => {
    localStorage.setItem("app_subject_focus_v1", "physics");
    await act(async () => { render(<SubjectsHub language="en" onBack={vi.fn()} onSelect={vi.fn()} />); });
    fireEvent.click(screen.getByRole("button", { name: /Quick MCQ/ }));
    expect(state.openInstagram).not.toHaveBeenCalled();
  });
});

describe("simplified home navigation", () => {
  it.each(["ar", "en"] as const)("opens the earning guide from the first highlight card in %s and returns", async (language) => {
    const ar = language === "ar", title = ar ? "شلون تحصل نقاط؟" : "How do you earn points?";
    await act(async () => { render(<Basics language={language} onChangeLanguage={vi.fn()} onSelect={vi.fn()} onNav={vi.fn()} />); });
    const card = screen.getByRole("button", { name: title });
    expect(screen.getByRole("group", { name: ar ? "مختارات تميّزك" : "Tamayzak highlights" }).firstElementChild).toBe(card);
    expect(screen.getAllByRole("button", { name: title })).toHaveLength(1);
    expect(card).toHaveAttribute("dir", ar ? "rtl" : "ltr");
    fireEvent.click(card);
    expect(screen.getByRole("heading", { name: title })).toBeVisible();
    const rules = screen.getByRole("region", { name: ar ? "طرق جمع النقاط" : "Ways to earn points" });
    expect(rules).toHaveTextContent(ar ? "أول إجابة صحيحة لكل سؤال" : "first correct answer to each question");
    expect(rules).toHaveTextContent(ar ? "جلسة بطاقات" : "Flashcard session");
    expect(screen.getByRole("region", { name: ar ? "نقاط مسابقة البيوت" : "House Cup points" })).toHaveTextContent(ar ? "بعد القرعة" : "after the draw");
    fireEvent.click(screen.getByRole("button", { name: ar ? "العودة للرئيسية" : "Back to home" }));
    expect(screen.getByRole("button", { name: title })).toBeVisible();
    expect(screen.queryByRole("button", { name: ar ? "شتسوي بالنقاط ؟" : "What can you do with points?" })).not.toBeInTheDocument();
  });

  it("routes the welcome action and compact home shortcuts", async () => {
    const onSelect = vi.fn();
    const onNav = vi.fn();
    await act(async () => { render(<Basics language="en" onChangeLanguage={vi.fn()} onSelect={onSelect} onNav={onNav} />); });

    const continueButton = screen.getByRole("button", { name: "Start studying" });

    localStorage.setItem("app_subject_focus_v1", "chemistry");
    fireEvent.click(continueButton);
    expect(onSelect).not.toHaveBeenCalled();
    expect(onNav).toHaveBeenCalledWith("subjectsHub");
    expect(localStorage.getItem("app_subject_focus_v1")).toBeNull();
    expect(screen.queryByRole("button", { name: /Recommended flashcards/ })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "My Daily Report" }));
    expect(onNav).toHaveBeenCalledWith("report");
    expect(screen.queryByRole("button", { name: "Subjects" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Review mistakes/ }));
    expect(onNav).toHaveBeenCalledWith("mistakes");
    fireEvent.click(screen.getByRole("button", { name: /All tools/ }));
    expect(screen.getByRole("heading", { name: "All study tools" })).toBeInTheDocument();
  });

  it.each(["en", "ar"] as const)("shows exactly one Tesla card before the tree and pauses the Year recap in %s", async (language) => {
    state.userId = "home-student";
    const onNav = vi.fn();
    // Signed-in Home now mounts a read-only House Cup query; keep the test
    // entirely isolated with its existing mocked Supabase client.
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
    await act(async () => { render(
      <QueryClientProvider client={queryClient}>
        <Basics language={language} onChangeLanguage={vi.fn()} onSelect={vi.fn()} onNav={onNav} />
      </QueryClientProvider>,
    ); });
    const ar = language === "ar";
    expect(screen.queryByRole("button", { name: ar ? "رحلتك مع تميّزك 2026" : "Your Tamayzak year 2026" })).not.toBeInTheDocument();
    expect(document.querySelector('[data-home-tone="recap-home"]')).toBeNull();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    const store = screen.getByRole("link", { name: ar ? "تيسلا ستور" : "Tesla Store" });
    expect(screen.getAllByRole("link", { name: ar ? "تيسلا ستور" : "Tesla Store" })).toHaveLength(1);
    expect(store).toHaveAttribute("href", "https://tesla-trove-order-track.lovable.app/");
    expect(store).toHaveAttribute("dir", ar ? "rtl" : "ltr");
    expect(store).toHaveAttribute("rel", "noopener noreferrer");
    const tree = within(screen.getByRole("region", { name: ar ? "شجرة المثابرة" : "Study streak tree" })).getByTestId("streak-tree");
    expect(store.compareDocumentPosition(tree) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(tree).toHaveAttribute("data-owner", "home-student");
    expect(tree).toHaveAttribute("data-compact", "true");
    expect(onNav).not.toHaveBeenCalledWith("yearRecap");
    expect(screen.queryByRole("region", { name: ar ? "تحدياتك وإنجازاتك" : "Your challenges and achievements" })).not.toBeInTheDocument();
  });

  it("supports the same simplified actions in Arabic RTL", async () => {
    await act(async () => { render(<Basics language="ar" onChangeLanguage={vi.fn()} onSelect={vi.fn()} onNav={vi.fn()} />); });
    expect(screen.getByRole("button", { name: "ابدأ دراستك" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "المواد" })).not.toBeInTheDocument();
    const guide = screen.getByRole("button", { name: "اسأل متميّز" });
    expect(screen.getByRole("button", { name: "ابدأ دراستك" }).closest("section")).toContainElement(guide);
    fireEvent.click(guide);
    expect(takeMutamayizLaunch()).toEqual({ kind: "study-guide" });
    expect(screen.getByRole("button", { name: "تقريري اليومي" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /راجع أخطاءك/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /كل الأدوات/ })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /مسابقة الأستاذ محمد النداوي/ })).not.toBeInTheDocument();
  });

  it.each([
    ["en", "Leaderboard position #12", /^View study progress/, "My progress and rank"],
    ["ar", "ترتيب الطلاب، مركزك #١٢", /^عرض تقدّمك/, "تقدمي ورتبتي"],
  ] as const)("opens the leaderboard and progress from the compact header in %s", async (language, position, points, progressHeading) => {
    const onNav = vi.fn();
    await act(async () => { render(<Basics language={language} onChangeLanguage={vi.fn()} onSelect={vi.fn()} onNav={onNav} />); });

    fireEvent.click(screen.getByRole("button", { name: position }));
    expect(onNav).toHaveBeenNthCalledWith(1, "leaderboard");

    fireEvent.click(screen.getByRole("button", { name: points }));
    expect(screen.getByRole("heading", { name: progressHeading })).toBeInTheDocument();
    const meter = screen.getByRole("progressbar", { name: language === "ar" ? "التقدّم إلى الرتبة التالية" : "Progress to the next rank" });
    expect(meter).toHaveAttribute("aria-valuenow", "68");
    expect(meter).toHaveAttribute("aria-valuemax", "100");

  });

  it.each(["en", "ar"] as const)("keeps the full brand and every header control available in %s", async (language) => {
    const ar = language === "ar";
    const onNav = vi.fn();
    const onSearch = vi.fn();
    localStorage.setItem("app_display_name_v1", ar ? "اسم طالب طويل جداً" : "An extra long signed-in student name");
    window.addEventListener("app:open-search", onSearch);
    try {
      await act(async () => { render(<Basics language={language} onChangeLanguage={vi.fn()} onSelect={vi.fn()} onNav={onNav} />); });
      const header = within(screen.getByRole("banner", { name: ar ? "شريط تميّزك" : "Tamayzak header" }));
      const brand = header.getByText(ar ? "تميّزك" : "Tamayzak", { exact: true });
      expect(brand).toBeVisible();
      expect(brand.className).not.toContain("truncate");
      expect(brand.className).not.toContain("sr-only");
      expect(header.getByText(ar ? "اسم طالب طويل جداً" : "An extra long signed-in student name")).toBeVisible();
      const stats = within(header.getByRole("group", { name: ar ? "نقاطك وترتيبك" : "Points and rank" }));
      expect(stats.getAllByRole("button")).toHaveLength(2);
      expect(stats.getByText(ar ? "نقاطك" : "Your points")).toBeVisible();
      expect(stats.getByText(ar ? "ترتيبك" : "Your rank")).toBeVisible();
      fireEvent.click(header.getByRole("button", { name: ar ? "بحث" : "Search" }));
      expect(onSearch).toHaveBeenCalledOnce();
      fireEvent.click(header.getByRole("button", { name: ar ? "الإعدادات" : "Settings" }));
      expect(onNav).toHaveBeenCalledWith("account");
    } finally {
      window.removeEventListener("app:open-search", onSearch);
    }
  });

  it("keeps highlights below the welcome card and excludes planner tasks from home", async () => {
    const week = getStudyWeek();
    const today = week.find((day) => day.isToday)!;
    const other = week.find((day) => !day.isToday)!;
    state.todos = [
      { id: "other", text: "Other-day task", day: other.key, done: false },
      { id: "one", text: "Read chemistry", day: today.ar, done: true },
      { id: "two", text: "Solve physics question", day: today.key, done: false },
      { id: "backlog", text: "Unscheduled task", done: false },
    ];
    localStorage.setItem("app_display_name_v1", "An extra long signed-in student name");
    const onSelect = vi.fn();
    await act(async () => { render(<Basics language="en" onChangeLanguage={vi.fn()} onSelect={onSelect} onNav={vi.fn()} />); });

    expect(screen.getByRole("heading", { name: /An extra long signed-in student name/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "View study progress, 1,840 points" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Leaderboard position #12" })).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Today's plan" })).not.toBeInTheDocument();
    expect(screen.queryByText("Solve physics question")).not.toBeInTheDocument();
    expect(screen.queryByText("Other-day task")).not.toBeInTheDocument();
    expect(screen.queryByText("Unscheduled task")).not.toBeInTheDocument();

    const highlights = screen.getByRole("group", { name: "Tamayzak highlights" });
    expect(within(highlights).queryByRole("button", { name: "Premium subscription" })).not.toBeInTheDocument();
    const points = within(highlights).getByRole("button", { name: "How do you earn points?" });
    expect(within(highlights).queryByRole("button", { name: "What can you do with points?" })).not.toBeInTheDocument();
    expect(highlights.firstElementChild).toHaveAttribute("id", "earnPoints-details-trigger");
    expect(highlights.children[1]).toHaveAttribute("data-home-tone", "schedule");
    expect(within(highlights).queryByRole("link", { name: /Ahmad Haider/ })).not.toBeInTheDocument();
    expect(within(highlights).queryByRole("button", { name: "Noura Al-Daini’s competition" })).not.toBeInTheDocument();
    expect(within(highlights).queryByRole("button", { name: "Excellence League" })).not.toBeInTheDocument();
    expect(highlights.lastElementChild).toBe(within(highlights).getByRole("button", { name: "My Daily Report" }));
    const store = screen.getByRole("link", { name: "Tesla Store" });
    expect(store).toHaveTextContent("Explore the store");
    expect(store).not.toHaveTextContent("30,000 IQD");
    expect(screen.queryByRole("link", { name: "Follow Tamayzak on Instagram" })).not.toBeInTheDocument();
    expect(store).toHaveAttribute("href", "https://tesla-trove-order-track.lovable.app/");
    expect(store).toHaveAttribute("target", "_blank");
    expect(store).toHaveAttribute("data-home-tone", "tesla");
    expect(highlights).not.toContainElement(store);
    expect(highlights.compareDocumentPosition(store) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(points).toHaveAttribute("data-home-tone", "points");
    expect(within(highlights).getAllByRole("button")).toHaveLength(3);
    expect(within(highlights).queryByRole("button", { name: "Join the challenge" })).not.toBeInTheDocument();
    expect(within(highlights).queryByRole("link", { name: "Buy from Houdini" })).not.toBeInTheDocument();
    expect(within(highlights).queryByRole("region", { name: "Connect Telegram" })).not.toBeInTheDocument();
    const cardPicker = screen.getByRole("group", { name: "Choose a highlight card" });
    expect(within(cardPicker).getAllByRole("button")).toHaveLength(3);
    expect(within(cardPicker).getByRole("button", { name: "Show card 1 of 3" })).toHaveAttribute("aria-current", "true");
    expect(within(cardPicker).getByRole("button", { name: "Show card 3 of 3" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Start studying" }).compareDocumentPosition(highlights) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(highlights.compareDocumentPosition(screen.getByRole("region", { name: "Quick access" })) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.queryByRole("heading", { name: "What will you finish today?" })).not.toBeInTheDocument();
  });

  it("shows Arabic highlights without subscription offers", async () => {
    const onNav = vi.fn();
    await act(async () => { render(<Basics language="ar" onChangeLanguage={vi.fn()} onSelect={vi.fn()} onNav={onNav} />); });
    const highlights = screen.getByRole("group", { name: "مختارات تميّزك" });
    expect(within(highlights).queryByRole("button", { name: "اشتراك بريميوم" })).not.toBeInTheDocument();
    expect(highlights.firstElementChild).toHaveAttribute("id", "earnPoints-details-trigger");
    expect(highlights.children[1]).toHaveAttribute("data-home-tone", "schedule");
    expect(within(highlights).queryByRole("link", { name: /أحمد حيدر/ })).not.toBeInTheDocument();
    expect(within(highlights).queryByRole("button", { name: "مسابقة نورا الدايني" })).not.toBeInTheDocument();
    expect(within(highlights).queryByRole("button", { name: "دوري المتميزين" })).not.toBeInTheDocument();
    expect(within(screen.getByRole("region", { name: "وصول سريع" })).getByRole("button", { name: "عندي ١٥ دقيقة" })).toBeInTheDocument();
    expect(within(highlights).getByRole("button", { name: "تقريري اليومي" })).toBeInTheDocument();
    const store = screen.getByRole("link", { name: "تيسلا ستور" });
    expect(store).toHaveTextContent("تصفّح المتجر");
    expect(store).not.toHaveTextContent("٣٠٬٠٠٠ د.ع");
    expect(store).toHaveAttribute("href", "https://tesla-trove-order-track.lovable.app/");
    expect(screen.queryByRole("link", { name: "تابع تميّزك على إنستغرام" })).not.toBeInTheDocument();
    expect(highlights.compareDocumentPosition(store) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(within(highlights).getAllByRole("button")).toHaveLength(3);
    const cardPicker = screen.getByRole("group", { name: "اختيار بطاقة" });
    expect(within(cardPicker).getAllByRole("button")).toHaveLength(3);
    expect(within(cardPicker).getByRole("button", { name: "عرض البطاقة 1 من 3" })).toHaveAttribute("aria-current", "true");
  });

  it.each([
    ["ar", "وصول سريع", "عندي ١٥ دقيقة", "عندي ١٥ دقيقة", "المادة", "العودة للرئيسية"],
    ["en", "Quick access", "15-min review", "I have 15 minutes", "Subject", "Back to home"],
  ] as const)("opens quick study from its shortcut and restores focus in %s", async (language, group, shortcut, title, subject, back) => {
    vi.spyOn(window, "scrollTo").mockImplementation(() => {});
    const queryClient = new QueryClient();
    await act(async () => { render(
      <QueryClientProvider client={queryClient}>
        <Basics language={language} onChangeLanguage={vi.fn()} onSelect={vi.fn()} onNav={vi.fn()} />
      </QueryClientProvider>,
    ); });
    const highlight = () => within(screen.getByRole("region", { name: group })).getByRole("button", { name: shortcut });
    expect(screen.getAllByRole("button", { name: shortcut })).toEqual([highlight()]);
    expect(highlight()).toHaveAttribute("id", "quickStudy-details-trigger");

    fireEvent.click(highlight());
    const detail = within(screen.getByRole("main"));
    expect(detail.getByRole("heading", { name: title })).toBeVisible();
    expect(detail.getByLabelText(subject)).toBeVisible();
    fireEvent.click(detail.getByRole("button", { name: back }));
    await waitFor(() => expect(highlight()).toHaveFocus());
  });

  it.each(["ar", "en"] as const)("shows the points cards in %s without a subscription offer", async (language) => {
    vi.spyOn(window, "scrollTo").mockImplementation(() => {});
    const isAr = language === "ar";
    const title = isAr ? "شتسوي بالنقاط ؟" : "What can you do with points?";
    const onNav = vi.fn();
    await act(async () => { render(<Basics language={language} onChangeLanguage={vi.fn()} onSelect={vi.fn()} onNav={onNav} />); });
    const earnTitle = isAr ? "شلون تحصل نقاط؟" : "How do you earn points?";
    expect(screen.queryByRole("button", { name: title })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: earnTitle }));
    fireEvent.click(screen.getByRole("button", { name: title }));
    const guide = within(screen.getByRole("main"));
    expect(guide.getByRole("heading", { name: title })).toBeVisible();
    const cards = within(guide.getByRole("list", { name: isAr ? "خيارات النقاط" : "Ways to use points" })).getAllByRole("listitem");
    expect(cards).toHaveLength(3);

    const tesla = within(cards[0]).getByRole("link", { name: isAr ? "متجر تيسلا" : "Tesla Store" });
    expect(tesla).toHaveAttribute("href", "https://www.instagram.com/tesl_astore/?utm_source=ig_web_button_share_sheet");
    expect(tesla).toHaveTextContent(isAr ? "خصم على التوصيل لكل ١٬٠٠٠ نقطة." : "Get a delivery discount for every 1,000 points.");
    expect(tesla.querySelector("img")).toHaveAttribute("src", expect.stringContaining("points-guide-lightning.webp"));

    expect(screen.getByRole("main")).not.toHaveTextContent(/Premium|بريميوم/);
    expect(within(cards[1]).getByRole("link", { name: isAr ? "هوديني" : "Houdini" })).toHaveAttribute("href", "https://www.instagram.com/houdini_st0re/");

    const leaderboard = within(cards[2]).getByRole("button", { name: isAr ? "لوحة المتصدرين" : "Leaderboard" });
    expect(leaderboard).toHaveTextContent(isAr ? "مركزك الحالي · #١٢" : "Your current position · #12");
    fireEvent.click(leaderboard);
    expect(onNav).toHaveBeenNthCalledWith(1, "leaderboard");

    fireEvent.click(guide.getByRole("button", { name: isAr ? "العودة للرئيسية" : "Back to home" }));
    await waitFor(() => expect(screen.getByRole("button", { name: earnTitle })).toHaveFocus());
  });

  it("keeps the schedule tool accessible after removing the home plan card", async () => {
    const onSelect = vi.fn();
    await act(async () => { render(<Basics language="en" onChangeLanguage={vi.fn()} onSelect={onSelect} onNav={vi.fn()} />); });
    expect(screen.queryByRole("region", { name: "Today's plan" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "All tools" }));
    fireEvent.click(screen.getByRole("button", { name: /To-Do List/ }));
    expect(onSelect).toHaveBeenCalledWith("todo");
  });
});

describe("compact home layout", () => {
  it.each(["ar", "en"] as const)("removes the two extra home sections and keeps the mistakes entry in %s", async language => {
    const ar = language === "ar";
    const onNav = vi.fn();
    await act(async () => { render(<Basics language={language} onChangeLanguage={vi.fn()} onSelect={vi.fn()} onNav={onNav} />); });
    expect(screen.queryByRole("heading", { name: ar ? "تحدياتك وإنجازاتك" : "Challenges & achievements" })).not.toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: ar ? "ركّز بمراجعتك" : "Focus your review" })).not.toBeInTheDocument();
    const quick = screen.getByRole("region", { name: ar ? "وصول سريع" : "Quick access" });
    expect(within(quick).queryByRole("button", { name: ar ? "المواد" : "Subjects" })).not.toBeInTheDocument();
    fireEvent.click(within(quick).getByRole("button", { name: ar ? /راجع أخطاءك/ : /Review mistakes/ }));
    expect(onNav).toHaveBeenCalledWith("mistakes");
  });
});
