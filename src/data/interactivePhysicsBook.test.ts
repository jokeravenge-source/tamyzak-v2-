import { describe, expect, it } from "vitest";
import { BOOK_DIAGRAMS, BOOK_FIRST_PAGE, BOOK_LAST_PAGE, BOOK_PAGES, LESSON_PAGES, figuresForPage, lessonRange } from "./interactivePhysicsBook";
describe("chapter 4 interactive book", () => {
  it("covers the exact 18 original pages and every numbered figure", () => {
    expect(BOOK_PAGES.map(p => p.page)).toEqual(Array.from({length:18}, (_,i)=>131+i));
    expect(BOOK_DIAGRAMS.map(f=>f.id)).toEqual(Array.from({length:29},(_,i)=>i+1));
    expect(BOOK_DIAGRAMS.every(f=>f.page>=BOOK_FIRST_PAGE&&f.page<=BOOK_LAST_PAGE)).toBe(true);
    expect(BOOK_PAGES.flatMap(p=>figuresForPage(p.page)).length).toBe(29);
  });
  it("keeps clickable regions inside the source PDF page", () => {
    for(const f of BOOK_DIAGRAMS) {
      const [x,y,w,h]=f.rect;
      expect(x>=0&&y>=0&&w>0&&h>0&&x+w<=100&&y+h<=100).toBe(true);
    }
  });
  it("maps all ten lectures to valid textbook pages",()=>{
    expect(LESSON_PAGES).toHaveLength(10);
    for(let n=1;n<=10;n++) {
      const [start,end]=lessonRange(n);
      expect(start>=BOOK_FIRST_PAGE&&end<=BOOK_LAST_PAGE&&start<=end).toBe(true);
    }
    expect(BOOK_PAGES.every(p=>LESSON_PAGES.some(([start,end])=>p.page>=start&&p.page<=end))).toBe(true);
  });
});
