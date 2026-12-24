import { describe, expect, it, vi } from "vitest";
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
import { matchCourseChapter } from "./courseProgressData";

describe("free exam inventory mapping", () => {
  it.each([
    ["biology","Genetics","bio-5"], ["biology","الوراثة","bio-5"],
    ["chemistry","Organic chemistry","chem-7"], ["chemistry","الكيمياء العضوية","chem-7"],
    ["math","Space engineering","math-6"], ["math","الهندسة","math-6"],
    ["physics","CH7","phys-7"], ["physics","CH8","phys-8"],
    ["physics","الفصل السابع","phys-7"], ["physics","الفصل الثامن","phys-8"],
  ])("maps the existing catalog %s, %s without enabling it in scheduled mode", (subject, label, expected) => {
    expect(matchCourseChapter(subject,label,true)).toEqual(expected);
    expect(matchCourseChapter(subject,label)).toBeUndefined();
  });
  it("doesn't invent chapters for unknown or unrelated exams", () => {
    expect(matchCourseChapter("physics","new course",true)).toBeUndefined();
    expect(matchCourseChapter("laser","General",true)).toBeUndefined();
    expect(matchCourseChapter("physics","phys-3",true)).toEqual("phys-3");
  });
});
