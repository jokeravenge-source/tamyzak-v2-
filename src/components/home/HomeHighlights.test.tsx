import { render, screen, within, fireEvent, cleanup } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import HomeHighlights from "./HomeHighlights";
import type { AppLanguage } from "@/components/LanguageGate";

vi.mock("./HomeDailyReport", () => ({ default: ({ language, onOpen }: {language: AppLanguage; onOpen: () => void}) => <button onClick={onOpen}>{language === "ar" ? "تقريري اليومي" : "My Daily Report"}</button> }));

afterEach(cleanup);

function setup(language: AppLanguage, userId: string | null = "student") {
  const onOpenEarnPoints = vi.fn(), onOpenPointsGuide = vi.fn(), onOpenCourses = vi.fn(), onOpenReport = vi.fn();
  render(<HomeHighlights language={language} userId={userId} pointsGuideTitle={language === "ar" ? "النقاط" : "Points"} onOpenEarnPoints={onOpenEarnPoints} onOpenPointsGuide={onOpenPointsGuide} onOpenCourses={onOpenCourses} onOpenReport={onOpenReport} />);
  return { onOpenEarnPoints, onOpenPointsGuide, onOpenCourses, onOpenReport };
}

describe("Home highlights", () => {
  it.each(["ar", "en"] as const)("puts the earning guide first and retains the three existing routes in %s", language => {
    const ar = language === "ar";
    const { onOpenEarnPoints, onOpenPointsGuide, onOpenCourses, onOpenReport } = setup(language);
    const group = screen.getByRole("group", { name: ar ? "مختارات تميّزك" : "Tamayzak highlights" });
    const cards = within(group).getAllByRole("button");
    expect(cards).toHaveLength(4);
    expect(cards[0]).toHaveAccessibleName(ar ? "شلون تحصل نقاط؟" : "How do you earn points?");
    expect(cards[1]).toHaveTextContent(ar ? "دورات تميّزك" : "Tamayzak Courses");
    expect(cards[2]).toHaveAccessibleName(ar ? "النقاط" : "Points");
    expect(cards[3]).toHaveAccessibleName(ar ? "تقريري اليومي" : "My Daily Report");
    expect(within(group).queryByRole("button", { name: ar ? "عيديتك" : "Eidiytak" })).not.toBeInTheDocument();
    expect(within(screen.getByRole("group", { name: ar ? "اختيار بطاقة" : "Choose a highlight card" })).getAllByRole("button")).toHaveLength(4);
    fireEvent.click(cards[0]); fireEvent.click(cards[1]); fireEvent.click(cards[2]); fireEvent.click(cards[3]);
    expect(onOpenEarnPoints).toHaveBeenCalledOnce();
    expect(onOpenCourses).toHaveBeenCalledOnce();
    expect(onOpenPointsGuide).toHaveBeenCalledOnce();
    expect(onOpenReport).toHaveBeenCalledOnce();
  });
  it("keeps four slides for guests", () => {
    setup("en", null);
    expect(within(screen.getByRole("group", { name: "Tamayzak highlights" })).getAllByRole("button")).toHaveLength(4);
    expect(screen.queryByRole("button", { name: "Eidiytak" })).not.toBeInTheDocument();
  });
});
