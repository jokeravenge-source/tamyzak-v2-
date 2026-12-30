import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Basics from "@/pages/Basics";
import SubjectsHub from "@/pages/SubjectsHub";
import { getStudyWeek } from "@/lib/todoSchedule";
import { takeMutamayizLaunch } from "@/lib/mutamayizLaunch";

const state = vi.hoisted(() => ({
  isPremium: false, loading: false, openInstagram: vi.fn(),
  todos: [] as { id: string; text: string; day?: string; done: boolean }[],
}));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: { getUser: vi.fn(async () => ({ data: { user: null } })) },
    rpc: vi.fn(async () => ({ data: { total_points: 1840, board_rank: 12, board_total: 100 }, error: null })),
  },
}));
vi.mock("@/hooks/useSubscription", () => ({ useSubscription: () => state }));
vi.mock("@/lib/premium", async (importOriginal) => ({ ...await importOriginal<typeof import("@/lib/premium")>(), openPremiumInstagram: state.openInstagram }));
vi.mock("@/lib/analytics", () => ({ trackFeature: vi.fn(), trackFeatureUnlocked: vi.fn(), trackStreakUpdated: vi.fn() }));
vi.mock("@/lib/todoTopicProgress", () => ({ useTodos: () => state.todos }));
vi.mock("@/lib/srs", () => ({ totalDueCount: async () => 0, dueBreakdown: async () => [] }));
vi.mock("@/components/VisitCounter", () => ({ default: () => null }));
vi.mock("@/components/GiftMcqButton", () => ({ default: () => null }));
vi.mock("@/components/StreakTree", () => ({ default: () => null }));
vi.mock("@/components/RankStone", () => ({ default: () => null }));
vi.mock("@/components/NewFeatureAnnouncement", () => ({ default: () => null }));
vi.mock("@/components/ChapterProgressCircles", () => ({ default: () => null }));
vi.mock("@/components/TelegramLinkCard", () => ({ TelegramLinkCard: () => <section aria-label="Connect Telegram" /> }));
beforeEach(() => { localStorage.clear(); state.isPremium = false; state.loading = false; state.todos = []; state.openInstagram.mockClear(); });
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
  it("shows four primary actions and routes each one", async () => {
    const onSelect = vi.fn();
    const onNav = vi.fn();
    await act(async () => { render(<Basics language="en" onChangeLanguage={vi.fn()} onSelect={onSelect} onNav={onNav} />); });

    const continueButton = screen.getByRole("button", { name: /Continue studying/ });

    localStorage.setItem("app_subject_focus_v1", "chemistry");
    fireEvent.click(continueButton);
    expect(onSelect).not.toHaveBeenCalled();
    expect(onNav).toHaveBeenCalledWith("subjectsHub");
    expect(localStorage.getItem("app_subject_focus_v1")).toBeNull();
    expect(screen.queryByRole("button", { name: /Recommended flashcards/ })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "My Daily Report" }));
    expect(onNav).toHaveBeenCalledWith("report");
    fireEvent.click(screen.getByRole("button", { name: /Choose a subject/ }));
    expect(onNav).toHaveBeenCalledWith("subjectsHub");
    fireEvent.click(screen.getByRole("button", { name: /Review mistakes/ }));
    expect(onNav).toHaveBeenCalledWith("mistakes");
    fireEvent.click(screen.getByRole("button", { name: /All tools/ }));
    expect(screen.getByRole("heading", { name: "All study tools" })).toBeInTheDocument();
  });

  it("supports the same simplified actions in Arabic RTL", async () => {
    await act(async () => { render(<Basics language="ar" onChangeLanguage={vi.fn()} onSelect={vi.fn()} onNav={vi.fn()} />); });
    expect(screen.getByRole("button", { name: /كمّل دراستك/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /اختَر مادة/ })).toBeInTheDocument();
    const guide = screen.getByRole("button", { name: "اسأل متميّز" });
    expect(guide).toHaveAccessibleDescription("محتار منين تبدي؟");
    expect(screen.getByRole("button", { name: "كمّل دراستك" }).closest(".home-illustrated-card")).toContainElement(guide);
    fireEvent.click(guide);
    expect(takeMutamayizLaunch()).toEqual({ kind: "study-guide" });
    expect(screen.getByRole("button", { name: "تقريري اليومي" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /راجع أخطاءك/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /كل الأدوات/ })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /مسابقة الأستاذ محمد النداوي/ })).not.toBeInTheDocument();
  });

  it.each([
    ["en", "Open leaderboard, Gold rank", "Leaderboard position #12", /^View study progress/, "My progress and rank"],
    ["ar", "افتح ترتيب الطلاب، رتبتك ذهبي", "مركزك بالترتيب #١٢", /^عرض تقدّمك/, "تقدمي ورتبتي"],
  ] as const)("opens the leaderboard from either rank control in %s", async (language, stone, position, points, progressHeading) => {
    const onNav = vi.fn();
    await act(async () => { render(<Basics language={language} onChangeLanguage={vi.fn()} onSelect={vi.fn()} onNav={onNav} />); });

    fireEvent.click(screen.getByRole("button", { name: stone }));
    expect(onNav).toHaveBeenNthCalledWith(1, "leaderboard");
    fireEvent.click(screen.getByRole("button", { name: position }));
    expect(onNav).toHaveBeenNthCalledWith(2, "leaderboard");

    fireEvent.click(screen.getByRole("button", { name: points }));
    expect(screen.getByRole("heading", { name: progressHeading })).toBeInTheDocument();
  });

  it("places today's actual planner tasks and the highlight cards above study actions", async () => {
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

    expect(screen.getByRole("heading", { name: "An extra long signed-in student name" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "View study progress, 1,840 points" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Leaderboard position #12" })).toBeInTheDocument();
    const plan = screen.getByRole("region", { name: "Today's plan" });
    expect(within(plan).getByRole("progressbar")).toHaveAttribute("aria-valuenow", "50");
    expect(within(plan).getByText("Solve physics question")).toBeInTheDocument();
    expect(within(plan).queryByText("Other-day task")).not.toBeInTheDocument();
    expect(within(plan).queryByText("Unscheduled task")).not.toBeInTheDocument();
    fireEvent.click(within(plan).getByRole("button", { name: "Open my schedule" }));
    expect(onSelect).toHaveBeenCalledWith("todo");

    const highlights = screen.getByRole("group", { name: "Tamayzak highlights" });
    expect(within(highlights).queryByRole("button", { name: "Premium subscription" })).not.toBeInTheDocument();
    const points = within(highlights).getByRole("button", { name: "What can you do with points?" });
    expect(highlights.firstElementChild).toHaveAttribute("data-home-tone", "points");
    expect(within(highlights).queryByRole("link", { name: /Ahmad Haider/ })).not.toBeInTheDocument();
    expect(within(highlights).queryByRole("button", { name: "Noura Al-Daini’s competition" })).not.toBeInTheDocument();
    expect(within(highlights).queryByRole("button", { name: "Excellence League" })).not.toBeInTheDocument();
    expect(highlights.lastElementChild).toBe(within(highlights).getByRole("button", { name: "My Daily Report" }));
    const store = screen.getByRole("link", { name: "Tesla Store Student Bundle" });
    expect(store).toHaveTextContent("30,000 IQD");
    expect(store).toHaveTextContent("rotating stand, Joker stylus");
    expect(screen.queryByRole("link", { name: "Follow Tamayzak on Instagram" })).not.toBeInTheDocument();
    expect(store).toHaveAttribute("href", "https://www.instagram.com/p/Dg2Q4TElgHs/");
    expect(store).toHaveAttribute("target", "_blank");
    expect(store).toHaveAttribute("data-home-tone", "tesla");
    expect(highlights).not.toContainElement(store);
    expect(plan.compareDocumentPosition(store) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(store.compareDocumentPosition(highlights) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(points).toHaveAttribute("data-home-tone", "points");
    expect(within(highlights).getAllByRole("button")).toHaveLength(3);
    expect(within(highlights).queryByRole("button", { name: "Join the challenge" })).not.toBeInTheDocument();
    expect(within(highlights).queryByRole("link", { name: "Buy from Houdini" })).not.toBeInTheDocument();
    expect(within(highlights).queryByRole("region", { name: "Connect Telegram" })).not.toBeInTheDocument();
    const cardPicker = screen.getByRole("group", { name: "Choose a highlight card" });
    expect(within(cardPicker).getAllByRole("button")).toHaveLength(3);
    expect(within(cardPicker).getByRole("button", { name: "Show card 1 of 3" })).toHaveAttribute("aria-current", "true");
    expect(within(cardPicker).getByRole("button", { name: "Show card 3 of 3" })).toBeInTheDocument();
    expect(plan.compareDocumentPosition(highlights) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(highlights.compareDocumentPosition(screen.getByRole("button", { name: "Continue studying" })) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.queryByRole("heading", { name: "What will you finish today?" })).not.toBeInTheDocument();
  });

  it("shows Arabic highlights without subscription offers", async () => {
    const onNav = vi.fn();
    await act(async () => { render(<Basics language="ar" onChangeLanguage={vi.fn()} onSelect={vi.fn()} onNav={onNav} />); });
    const highlights = screen.getByRole("group", { name: "مختارات تميّزك" });
    expect(within(highlights).queryByRole("button", { name: "اشتراك بريميوم" })).not.toBeInTheDocument();
    expect(highlights.firstElementChild).toHaveAttribute("data-home-tone", "points");
    expect(within(highlights).queryByRole("link", { name: /أحمد حيدر/ })).not.toBeInTheDocument();
    expect(within(highlights).queryByRole("button", { name: "مسابقة نورا الدايني" })).not.toBeInTheDocument();
    expect(within(highlights).queryByRole("button", { name: "دوري المتميزين" })).not.toBeInTheDocument();
    expect(within(highlights).getByRole("button", { name: "عندي ١٥ دقيقة" })).toBeInTheDocument();
    expect(within(highlights).getByRole("button", { name: "تقريري اليومي" })).toBeInTheDocument();
    const store = screen.getByRole("link", { name: "تيسلا ستور بكج الطلاب" });
    expect(store).toHaveTextContent("٣٠٬٠٠٠ د.ع");
    expect(store).toHaveTextContent("سماعة واحدة");
    expect(store).toHaveAttribute("href", "https://www.instagram.com/p/Dg2Q4TElgHs/");
    expect(screen.queryByRole("link", { name: "تابع تميّزك على إنستغرام" })).not.toBeInTheDocument();
    expect(store.compareDocumentPosition(highlights) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(within(highlights).getAllByRole("button")).toHaveLength(3);
    const cardPicker = screen.getByRole("group", { name: "اختيار بطاقة" });
    expect(within(cardPicker).getAllByRole("button")).toHaveLength(3);
    expect(within(cardPicker).getByRole("button", { name: "عرض البطاقة 1 من 3" })).toHaveAttribute("aria-current", "true");
  });

  it.each([
    ["ar", "مختارات تميّزك", "عندي ١٥ دقيقة", "المادة", "العودة للرئيسية"],
    ["en", "Tamayzak highlights", "I have 15 minutes", "Subject", "Back to home"],
  ] as const)("opens quick study from the highlight and restores focus in %s", async (language, group, title, subject, back) => {
    vi.spyOn(window, "scrollTo").mockImplementation(() => {});
    const queryClient = new QueryClient();
    await act(async () => { render(
      <QueryClientProvider client={queryClient}>
        <Basics language={language} onChangeLanguage={vi.fn()} onSelect={vi.fn()} onNav={vi.fn()} />
      </QueryClientProvider>,
    ); });
    const highlight = () => within(screen.getByRole("group", { name: group })).getByRole("button", { name: title });
    expect(screen.getAllByRole("button", { name: title })).toEqual([highlight()]);
    expect(highlight().previousElementSibling).toHaveAttribute("id", "points-details-trigger");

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
    await waitFor(() => expect(screen.getByRole("button", { name: title })).toHaveFocus());
  });

  it("keeps the schedule shortcut visible with no tasks today", async () => {
    await act(async () => { render(<Basics language="en" onChangeLanguage={vi.fn()} onSelect={vi.fn()} onNav={vi.fn()} />); });
    const plan = within(screen.getByRole("region", { name: "Today's plan" }));
    expect(plan.getByText("No tasks scheduled for today.")).toBeInTheDocument();
    expect(plan.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "0");
    expect(plan.getByRole("button", { name: "Open my schedule" })).toBeVisible();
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
