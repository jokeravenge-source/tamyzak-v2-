import { describe, expect, it } from "vitest";
import { ministerialChemCh1 } from "./ministerialChemCh1";
import { ministerialChemCh1Ar } from "./ministerialChemCh1Ar";
import { ministerialChemCh2 } from "./ministerialChemCh2";
import { ministerialChemCh2Ar } from "./ministerialChemCh2Ar";
import { getMinisterialExamSources } from "@/lib/ministerialExamSource";

describe("checked first-round chemistry papers", () => {
  it("keeps the same checked questions and exact paper links in both languages", () => {
    const sourceKeys = (bank: typeof ministerialChemCh1) => bank
      .flatMap(({q, sources}) => getMinisterialExamSources(q, sources).filter(s => s.paperUrl))
      .map(s => `${s.year}:${s.round}:${s.questionNumber}:${s.paperUrl}`).sort();
    const arabic = sourceKeys([...ministerialChemCh1Ar, ...ministerialChemCh2Ar]);
    const english = sourceKeys([...ministerialChemCh1, ...ministerialChemCh2]);
    expect(english).toEqual(arabic);
    expect(arabic).toHaveLength(15);
    expect(new Set(arabic).size).toBe(15);
    expect(arabic.filter(k => k.startsWith("2026:"))).toHaveLength(5);
  });
});
