import { afterEach, describe, expect, it, vi } from "vitest";
import { safeLocalStorage, safeSessionStorage } from "./safeStorage";
import { diagramLabelGeometry } from "./diagramLabelGeometry";
import { CHAPTER_DIAGRAMS } from "@/data/biologyDiagrams";
import { englishGrammarTopicRanges } from "@/data/englishGrammarTopicRanges";
import { flashcardsEngGrammar1 } from "@/data/flashcardsEngGrammar1";
import { flashcardsEngGrammar2 } from "@/data/flashcardsEngGrammar2";
import { flashcardsEngGrammar1Nadawi2027 } from "@/data/flashcardsEngGrammar1Nadawi2027";
import { flashcardsEngGrammar2Nadawi2027 } from "@/data/flashcardsEngGrammar2Nadawi2027";
import { explicitTopics } from "./flashcardTopics";
import { mutamayizSystem } from "../../supabase/functions/_shared/mutamayiz";
import { STUDENT_TOOLS } from "../../supabase/functions/_shared/mutamayizTools";

afterEach(() => vi.restoreAllMocks());

describe("monitoring regressions", () => {
  it.each(["localStorage", "sessionStorage"] as const)("keeps preferences usable when %s is denied", kind => {
    vi.spyOn(window, kind, "get").mockImplementation(() => { throw new DOMException("Denied", "SecurityError"); });
    const storage = kind === "localStorage" ? safeLocalStorage : safeSessionStorage;
    expect(storage.getItem("monitoring-test")).toBeNull();
    storage.setItem("monitoring-test", "ar");
    expect(storage.getItem("monitoring-test")).toBe("ar");
    storage.removeItem("monitoring-test");
    expect(storage.getItem("monitoring-test")).toBeNull();
  });

  it.each([
    ["1", flashcardsEngGrammar1, flashcardsEngGrammar1Nadawi2027],
    ["2", flashcardsEngGrammar2, flashcardsEngGrammar2Nadawi2027],
  ] as const)("includes all 100 new cards in Unit %s topics and All", (unit, base, extra) => {
    const deck = [...base, ...extra];
    const topics = explicitTopics(englishGrammarTopicRanges[unit].map(t => ({
      key: t.key, label: t.en, cards: deck.slice(t.start - 1, t.end),
    })), "en");
    expect(topics?.topics.find(t => t.key === "nadawi-2027")?.cards).toHaveLength(100);
    for (const card of extra) expect(topics?.topics[0].cards).toContainEqual(card);
  });

  it("keeps every biology pointer visible and its label within the diagram", () => {
    for (const diagram of Object.values(CHAPTER_DIAGRAMS).flat()) {
      for (const part of diagram.parts) {
        const label = diagramLabelGeometry(part);
        expect(Math.hypot(label.endpoint.x - part.ax, label.endpoint.y - part.ay), `${diagram.id}:${part.id}`).toBeGreaterThanOrEqual(2);
        expect(label.left).toBeGreaterThanOrEqual(0);
        expect(label.left + label.width).toBeLessThanOrEqual(100);
        expect(label.top).toBeGreaterThanOrEqual(0);
        expect(label.top + 6).toBeLessThanOrEqual(100);
      }
    }
  });

  it.each(["ar", "en"])("allows a first free %s chat within the 0.2-credit reservation", language => {
    const payload = { model: "google/gemini-3.8-flash", messages: [
      { role: "system", content: mutamayizSystem(language, true, false) + "\n\nNo current attachment text is supplied. Do not infer access to a removed or previous attachment from conversation history." },
      { role: "user", content: language === "ar" ? "ساعدني أراجع فصل المتسعات، شنو الأداة المناسبة؟" : "Help me revise capacitors. Which study tool should I use?" },
    ], max_tokens: 1024 };
    const reservation = (new TextEncoder().encode(JSON.stringify(payload)).length + 128) * 10 + 1024 * 60;
    expect(reservation).toBeLessThanOrEqual(200000);
    for (const tool of STUDENT_TOOLS) expect(mutamayizSystem(language, true)).toContain(`${tool.key} — `);
    expect(mutamayizSystem(language, true, false)).not.toMatch(/^mcq —|^videoNotes —|^premium —/m);
    expect(mutamayizSystem(language, true, false)).toMatch(/^mcqBank —/m);
    // Compact only the catalog, not the safety and study instructions.
    expect(mutamayizSystem(language, true).split("الأدوات المتاحة:")[0]).toBe(mutamayizSystem(language).split("الأدوات المتاحة:")[0]);
  });
});