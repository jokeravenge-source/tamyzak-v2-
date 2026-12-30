import { haydarChapter3Lectures } from "./diwanChapter3";
import { getBuiltInPhysicsCh3 } from "@/lib/physicsChapter3Mcqs";
import { flashcards as flashcardsCh3 } from "./flashcards";
import { flashcardsCh3Ar } from "./flashcardsCh3Ar";
import { describe, expect, it } from "vitest";
import { haydarChapter4Lectures } from "./enhancedYoutube";
import { flashcardsCh4Ar } from "./flashcardsCh4Ar";
import { flashcardsCh4 } from "./flashcardsCh4";
import { getBuiltInPhysicsCh4 } from "@/lib/physicsChapter4Mcqs";

describe("Haydar Diwan enhanced YouTube chapter 4", () => {
  it("contains all ten lectures in order with unique valid YouTube video IDs", () => {
    expect(haydarChapter4Lectures.map(l => l.n)).toEqual([1,2,3,4,5,6,7,8,9,10]);
    const ids = haydarChapter4Lectures.map(l => l.videoId);
    expect(new Set(ids).size).toBe(10);
    for (const id of ids) expect(id).toMatch(/^[A-Za-z0-9_-]{11}$/);
  });
  for (const lang of ["ar","en"] as const) {
    it("uses the existing " + lang + " MCQ bank and covers every question", () => {
      const bank = getBuiltInPhysicsCh4(lang);
      const ids = new Set(bank.map(q => q.id));
      const mapped = new Set(haydarChapter4Lectures.flatMap(l => l.mcqIds[lang]));
      for (const lecture of haydarChapter4Lectures) {
        expect(lecture.mcqIds[lang].length).toBeGreaterThan(0);
        for (const id of lecture.mcqIds[lang]) expect(ids.has(id)).toBe(true);
      }
      expect(mapped).toEqual(ids);
    });
    it("references only existing " + lang + " flashcards", () => {
      const deck = lang === "ar" ? flashcardsCh4Ar : flashcardsCh4;
      const questions = new Set(deck.map(card => card.q));
      for (const lecture of haydarChapter4Lectures) {
        if (lang === "en") expect(lecture.cardQuestions[lang].length).toBeGreaterThan(0);
        for (const key of lecture.cardQuestions[lang]) expect(questions.has(key)).toBe(true);
      }
      expect(new Set(haydarChapter4Lectures.flatMap(l => l.cardQuestions[lang]))).toEqual(questions);
    });
  }
});

describe("Haydar Diwan enhanced YouTube chapter 3", () => {
  it("contains all 25 videos in order with unique valid YouTube video IDs", () => {
    expect(haydarChapter3Lectures.map(l => l.n)).toEqual(Array.from({ length: 25 }, (_, i) => i + 1));
    const ids = haydarChapter3Lectures.map(l => l.videoId);
    expect(new Set(ids).size).toBe(25);
    for (const id of ids) expect(id).toMatch(/^[A-Za-z0-9_-]{11}$/);
  });
  for (const lang of ["ar","en"] as const) {
    it("uses the existing " + lang + " MCQ bank and covers every question", () => {
      const bank = getBuiltInPhysicsCh3(lang);
      const ids = new Set(bank.map(q => q.id));
      const mapped = new Set(haydarChapter3Lectures.flatMap(l => l.mcqIds[lang]));
      for (const lecture of haydarChapter3Lectures) {
        expect(lecture.mcqIds[lang].length).toBeGreaterThan(0);
        for (const id of lecture.mcqIds[lang]) expect(ids.has(id)).toBe(true);
      }
      expect(mapped).toEqual(ids);
    });
    it("references only existing " + lang + " flashcards", () => {
      const deck = lang === "ar" ? flashcardsCh3Ar : flashcardsCh3;
      const questions = new Set(deck.map(card => card.q));
      for (const lecture of haydarChapter3Lectures) {
        expect(lecture.cardQuestions[lang].length).toBeGreaterThan(0);
        for (const key of lecture.cardQuestions[lang]) expect(questions.has(key)).toBe(true);
      }
      expect(new Set(haydarChapter3Lectures.flatMap(l => l.cardQuestions[lang]))).toEqual(questions);
    });
  }
});
