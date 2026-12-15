import { expect, it, vi } from "vitest";
import { bossDecks, bossRules, drawBossRound } from "./bossBattle";

it("keeps the round winnable even for a small chapter", () => {
  for (let n=1; n<20; n++) {
    const { size, hearts, target } = bossRules(n);
    expect(size).toBe(Math.min(n,10));
    expect(hearts + target - 1).toBe(size);
    expect(target).toBeGreaterThan(0);
  }
  expect(bossRules(10)).toEqual({size:10, hearts:3, target:8});
});

it("skips duplicate prompts, invalid rows and unrelated chapters, then reshuffles a fresh copy", () => {
  const rows = ["A", "B","A ","C","D"].map((question,i)=>({
    id:String(i), subject:"physics", chapter:1, chapter_title:null, question, choices:["x","y"],answer_index:i===3?2:0,explanation:null,
  }));
  const chapter = { key:"chapter:1", title:"One", questionIds:["0","1","2","3"], count:4, chapter:1 };
  const decks = bossDecks([chapter, {...chapter, key:"unclassified"}], rows);
  expect(decks).toHaveLength(1);
  expect(decks[0].rows.map(r=>r.id)).toEqual(["0","1"]);
  const rand=vi.spyOn(Math,"random");
  try {
    rand.mockReturnValue(0);
    const first=drawBossRound(decks[0]);
    rand.mockReturnValue(.95);
    expect(drawBossRound(decks[0])).toEqual([first[1],first[0]]);
    expect(first).toEqual(decks[0].rows);
  } finally { rand.mockRestore(); }
});
