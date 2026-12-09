import { describe, expect, it } from "vitest";
import { lookupPhysicsBooklet, physicsBookletDateReply, previousBookletTurn } from "../../supabase/functions/_shared/physicsBooklet";
import { PHYSICS_BOOKLET_QUESTIONS } from "../../supabase/functions/_shared/physicsBookletQuestions";

const question = "ما الغرض من ربط المتسعات على التوازي؟";

describe("Physics booklet references", () => {
  it("keeps the individually attested rounds and variants on the PDF page", () => {
    const booklet = lookupPhysicsBooklet(question, "ar");
    expect(booklet?.questions).toEqual([expect.objectContaining({
      match: "exact", question, chapter: 1,
      occurrences: [
        { year: 2018, round: "الدور الأول", variant: "خارج القطر • تطبيقي", pdfPage: 20 },
        { year: 2019, round: "الدور الأول", variant: "خارج القطر", pdfPage: 20 },
        { year: 2022, round: "الدور الثاني", variant: "تطبيقي", pdfPage: 20 },
      ],
    })]);
  });

  it("resolves a follow-up about the previous question's year and round", () => {
    const lookup = lookupPhysicsBooklet("هالسؤال بأي سنة ودور؟", "ar", { previousQuestion: question });
    expect(lookup?.questions[0]).toMatchObject({ match: "exact", question });
    expect(lookupPhysicsBooklet(`${question} بيا سنة إجا؟`, "ar")?.questions[0]).toMatchObject({ match: "exact", question });
  });

  it("resolves Iraqi date queries that include the full question without punctuation", () => {
    const prompt = "عرّف الطيف الكهرومغناطيسي وبيا سنة اجا";
    const result = lookupPhysicsBooklet(prompt, "ar")!;
    expect(result.questions[0]).toMatchObject({ match: "exact", chapter: 4 });
    expect(physicsBookletDateReply(prompt, result, true)).toMatchObject({
      dateOnly: true, text: expect.stringContaining("2021، الدور الثاني، صفحة الملف 166"),
    });
  });

  it("gets the actual dates for a question quoted in the previous assistant message", () => {
    const prompt = "ياسنة اجا هالسؤال؟";
    const messages = [
      { role: "user", content: "انطيني سؤال فيزياء عن المتسعات" },
      { role: "assistant", content: `هذا سؤال للتدريب: ${question} 2055 دور أول` },
      { role: "user", content: prompt },
    ];
    const result = lookupPhysicsBooklet(prompt, "ar", previousBookletTurn(messages))!;
    expect(result.questions[0]).toMatchObject({ match: "exact", question });
    const reply = physicsBookletDateReply(prompt, result, true)?.text;
    expect(reply).toContain("2022، الدور الثاني");
    expect(reply).not.toContain("2055");
  });

  it("uses Arabic chapter and year filters for example requests", () => {
    const result = lookupPhysicsBooklet("أريد وزاريات فيزياء بالفصل الثالث ٢٠٢٤ الدور الأول", "ar");
    expect(result?.questions.length).toBeGreaterThan(0);
    for (const q of result?.questions ?? []) {
      expect(q.chapter).toBe(3);
      expect(q.match).toBe("related");
      expect(q.occurrences.every(exam => exam.year === 2024 && exam.round === "الدور الأول")).toBe(true);
    }
  });

  it("does not use the Arabic Physics booklet for unrelated or unsupported requests", () => {
    expect(lookupPhysicsBooklet("أريد وزاريات الأحياء للفصل الثالث ٢٠٢٤", "ar")).toBeUndefined();
    expect(lookupPhysicsBooklet("وين ألكه بنك الوزاريات للفيزياء؟", "ar")).toBeUndefined();
    expect(lookupPhysicsBooklet("أريد وزاريات الفصل الثالث ٢٠٢٦ الدور الأول", "ar")).toBeUndefined();
    expect(lookupPhysicsBooklet("Explain refraction in English", "en")).toBeUndefined();
  });

  it("lists examples even when students omit the topic or say preliminary without a round", () => {
    expect(lookupPhysicsBooklet("انطيني وزاريات فيزياء", "ar")?.questions).toHaveLength(3);
    const result = lookupPhysicsBooklet("أريد وزاريات فيزياء الفصل الأول تمهيدي ٢٠٢٢", "ar");
    expect(result?.questions[0]?.occurrences[0]).toMatchObject({ year: 2022, round: "التمهيدي" });
  });

  it("labels similar calculation questions with changed quantities as related", () => {
    const exercise = PHYSICS_BOOKLET_QUESTIONS.find(row => row.question.includes("300 µC"))!;
    expect(lookupPhysicsBooklet(exercise.question, "ar")?.questions[0]?.match).toBe("exact");
    const result = lookupPhysicsBooklet(exercise.question.replace("300 µC", "400 µC"), "ar");
    expect(result?.questions[0]).toMatchObject({ question: exercise.question, match: "related" });
  });

  it("keeps distinct identifiers and valid one-based PDF pages for all nine chapters", () => {
    expect(new Set(PHYSICS_BOOKLET_QUESTIONS.map(row => row.chapter))).toEqual(new Set([1, 2, 3, 4, 5, 6, 7, 8, 9]));
    expect(new Set(PHYSICS_BOOKLET_QUESTIONS.map(row => row.id)).size).toBe(PHYSICS_BOOKLET_QUESTIONS.length);
    for (const entry of PHYSICS_BOOKLET_QUESTIONS) {
      expect(entry.occurrences.length).toBeGreaterThan(0);
      for (const citation of entry.occurrences) {
        expect(citation.pdfPage).toBeGreaterThanOrEqual(5);
        expect(citation.pdfPage).toBeLessThan(301);
      }
    }
  });
});
