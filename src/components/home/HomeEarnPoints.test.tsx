import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { HomeEarnPointsGuide } from "./HomeEarnPoints";
import { POINT_RULES, STREAK_BONUSES } from "@/lib/unlocks";
import { POINT_VALUES } from "@/lib/points";

afterEach(cleanup);
describe("Premium earning guide", () => {
  it.each(["ar", "en"] as const)("keeps every existing earning rule, cap, and streak milestone in %s", language => {
    const ar = language === "ar";
    const n = (num: number) => num.toLocaleString(ar ? "ar-IQ" : "en");
    render(<HomeEarnPointsGuide language={language} />);
    const guide = screen.getByRole("region", {name: ar ? "دليل النقاط" : "Points guide"});
    expect(guide).toHaveTextContent(n(Object.keys(POINT_RULES).length + 1));
    const ways = within(screen.getByRole("region", {name: ar ? "طرق جمع النقاط" : "Ways to earn points"}));
    const rows = ways.getAllByRole("listitem");
    expect(rows).toHaveLength(Object.keys(POINT_RULES).length + 1);
    expect(rows[0]).toHaveTextContent(ar ? "أول إجابة صحيحة لكل سؤال" : "first correct answer to each question");
    expect(rows[0]).toHaveTextContent(`+${n(POINT_VALUES.mcq)}`);
    for (const rule of Object.values(POINT_RULES)) {
      const row = ways.getByRole("heading", {name: ar ? rule.ar : rule.en}).closest("li")!;
      expect(row).toHaveTextContent(`+${n(rule.points)}`);
      expect(row).toHaveTextContent(ar ? `${n(rule.dailyCap)} × باليوم` : `${rule.dailyCap} × per day`);
      expect(row).toHaveTextContent(ar ? rule.hintAr : rule.hintEn);
    }
    const milestones = within(screen.getByRole("region", {name: ar ? "مكافآت الستريك" : "Streak bonuses"})).getAllByRole("listitem");
    expect(milestones).toHaveLength(STREAK_BONUSES.length);
    STREAK_BONUSES.forEach((milestone, index) => {
      expect(milestones[index]).toHaveTextContent(n(milestone.days));
      expect(milestones[index]).toHaveTextContent(`+${n(milestone.bonus)}`);
    });
    const house = screen.getByRole("region", {name: ar ? "نقاط مسابقة البيوت" : "House Cup points"});
    expect(house).toHaveTextContent(ar ? "بعد القرعة" : "after the draw");
    expect(house).toHaveTextContent(ar ? "ما تنحسب للبيت ذاك اليوم" : "do not count for your house that day");
    expect(guide.closest("[dir]")).toHaveAttribute("dir", ar ? "rtl" : "ltr");
    const icons = Array.from(guide.closest("[dir]")!.querySelectorAll("svg[data-points-icon]"));
    expect(icons.map(icon => icon.getAttribute("data-points-icon"))).toEqual([
      "lightning", "shield", "question", "login", "flashcards", "quiz", "book", "target", "video", "flame",
    ]);
    expect(icons.every(icon => icon.getAttribute("aria-hidden") === "true")).toBe(true);
    const ids = icons.flatMap(icon => Array.from(icon.querySelectorAll("[id]"), node => node.id));
    expect(ids).toHaveLength(40);
    expect(new Set(ids).size).toBe(ids.length);
    expect(icons.every(icon => icon.querySelectorAll("linearGradient").length === 3)).toBe(true);
  });
});
