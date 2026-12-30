import { render, screen, within, fireEvent, cleanup } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import HomeHighlights from "./HomeHighlights";
import type { AppLanguage } from "@/components/LanguageGate";

const contest = vi.hoisted(() => ({ phase: "open" as "open" | "final", available: true }));
vi.mock("@/lib/eidiytak", () => ({ useEidiytak: () => ({ data: contest.available ? { phase: contest.phase } : null }) }));
vi.mock("./HomeDailyReport", () => ({ default: ({ language, onOpen }: {language: AppLanguage; onOpen: () => void}) => <button onClick={onOpen}>{language === "ar" ? "تقريري اليومي" : "My Daily Report"}</button> }));

afterEach(() => { cleanup(); contest.available = true; contest.phase = "open"; });

function setup(language: AppLanguage, userId: string | null = "student") {
  const onOpenEidiytak = vi.fn();
  render(<HomeHighlights language={language} userId={userId} pointsGuideTitle={language === "ar" ? "النقاط" : "Points"} onOpenPointsGuide={vi.fn()} onOpenCourses={vi.fn()} onOpenReport={vi.fn()} onOpenEidiytak={onOpenEidiytak} />);
  return { onOpenEidiytak };
}

describe("Home highlights", () => {
  it.each(["ar", "en"] as const)("adds Eidiytak to the three existing cards in %s", language => {
    const ar = language === "ar";
    const { onOpenEidiytak } = setup(language);
    const group = screen.getByRole("group", { name: ar ? "مختارات تميّزك" : "Tamayzak highlights" });
    const card = within(group).getByRole("button", { name: ar ? "عيديتك" : "Eidiytak" });
    expect(card).toHaveTextContent(ar ? "١٠٠ دولار" : "$100");
    expect(within(group).getAllByRole("button")).toHaveLength(4);
    expect(group.lastElementChild).toBe(card);
    expect(within(screen.getByRole("group", { name: ar ? "اختيار بطاقة" : "Choose a highlight card" })).getAllByRole("button")).toHaveLength(4);
    fireEvent.click(card);
    expect(onOpenEidiytak).toHaveBeenCalledOnce();
  });
  it("does not add a phantom slide if contest data is unavailable", () => {
    contest.available = false;
    setup("en");
    expect(within(screen.getByRole("group", { name: "Tamayzak highlights" })).getAllByRole("button")).toHaveLength(3);
    expect(screen.queryByRole("button", { name: "Eidiytak" })).not.toBeInTheDocument();
  });
  it("retains the result link after the contest ends", () => {
    contest.phase = "final";
    setup("en");
    expect(screen.getByRole("button", { name: "Eidiytak" })).toHaveTextContent("See results");
  });
});
