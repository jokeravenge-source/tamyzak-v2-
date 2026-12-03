import { describe, expect, it } from "vitest";
import { getMcqChapterGroups } from "./mcqChapters";
import { getFahrastTopicGroups } from "./mcqFahrastTopics";
import { getBuiltInPhysicsCh4 } from "./physicsChapter4Mcqs";

describe("English Physics Chapter 4", () => {
  it("includes the 77 supplied questions with four choices and the supplied key", () => {
    const rows = getBuiltInPhysicsCh4("en");
    expect(rows).toHaveLength(77);
    expect(new Set(rows.map((row) => row.id)).size).toBe(77);
    expect(rows.every((row) => new Set(row.choices).size === 4)).toBe(true);
    expect(rows.map((row) => "ABCD"[row.answer_index]).join(""))
      .toBe("ACDBCADBACDCBDACBDABCDABCADBCADBCADBCADBCABDACBDCADBCABCDABCDACBDACBADCBBCADB");
    expect(rows[19].choices[1]).toBe("fr = 1/(2π√LC)");
    expect(rows[72].choices[1]).toBe("897 pF");
  });

  it("groups the English set under Electromagnetic Waves only", () => {
    expect(getMcqChapterGroups("physics", getBuiltInPhysicsCh4("en"), "en"))
      .toEqual(expect.arrayContaining([expect.objectContaining({ chapter: 4, title: "Electromagnetic Waves", count: 77 })]));
  });
});

describe("Arabic Physics Chapter 4", () => {
  it("keeps all 50 items, choice order, and worked solutions from the supplied PDF", () => {
    const rows = getBuiltInPhysicsCh4("ar");
    expect(rows).toHaveLength(50);
    expect(new Set(rows.map(row => row.id)).size).toBe(50);
    expect(rows.every(row => new Set(row.choices).size === 4)).toBe(true);
    expect(rows.map(row => "ABCD"[row.answer_index]).join(""))
      .toBe("BCCBABBCDDBAADCBDDABACDACBBDCCADABABDCDADBACDDCBCA");
    expect(rows[4].choices[0]).toBe("v = 1 / √(εμ)");
    expect(rows[19].explanation).toContain("≈ 1.59 MHz");
    expect(rows[44].explanation).toContain("d = ct / 2 = 6 km");
  });

  it("places the Arabic items in Chapter 4 and assigns every item to a Fahrast topic", () => {
    const rows = getBuiltInPhysicsCh4("ar");
    const chapter = getMcqChapterGroups("physics", rows, "ar").find(group => group.chapter === 4);
    expect(chapter).toMatchObject({ title: "الموجات الكهرومغناطيسية", count: 50 });
    const topics = getFahrastTopicGroups("physics", chapter!, rows, "ar");
    expect(topics.some(topic => topic.key === "general")).toBe(false);
    expect(topics.flatMap(topic => topic.questionIds).sort()).toEqual(rows.map(row => row.id).sort());
  });
});
