import { cleanup, fireEvent, render, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { BookQuestionHighlights, BookQuestionReview } from "./PhysicsBookQuestionReview";
import { DIWAN_BOOK_QUESTIONS, questionsForBookPage, questionMatch } from "../data/diwanBookQuestions";
afterEach(cleanup);
const find=(id:string)=>DIWAN_BOOK_QUESTIONS.find(q=>q.id===id)!;
describe("Diwan Chapter 4 question mapping",()=>{
 it("contains every numbered question, MCQ, review, example and problem without duplicates",()=>{
  const ids=[...Array.from({length:51},(_,i)=>"Q"+(i+1)),...Array.from({length:12},(_,i)=>"M"+(i+1)),...Array.from({length:6},(_,i)=>"R"+(i+2)),...Array.from({length:4},(_,i)=>"E"+(i+1)),...Array.from({length:5},(_,i)=>"P"+(i+1))];
  expect(DIWAN_BOOK_QUESTIONS.map(q=>q.id).sort()).toEqual(ids.sort());
  expect(DIWAN_BOOK_QUESTIONS.filter(q=>q.kind==="mcq").map(q=>q.correctIndex)).toEqual([1,3,3,3,2,1,1,2,0,2,0,1]);
 });
 for(const q of DIWAN_BOOK_QUESTIONS)it("has a valid source and textbook highlight: "+q.id,()=>{
  expect(q.question.trim().length).toBeGreaterThan(8);expect(q.answer.trim().length).toBeGreaterThan(5);
  expect(q.matches.length).toBeGreaterThan(0);
  for(const m of q.matches){
   expect(m.page).toBeGreaterThanOrEqual(131);expect(m.page).toBeLessThanOrEqual(148);
   expect(questionsForBookPage(m.page)).toContain(q);
   expect(m.answers.length).toBeGreaterThan(0);
   for(const r of [...m.answers,...(m.topics??[])]){
    expect(r.every(Number.isFinite)).toBe(true);expect(r[0]).toBeGreaterThanOrEqual(0);expect(r[1]).toBeGreaterThanOrEqual(0);
    expect(r[2]).toBeGreaterThan(0);expect(r[3]).toBeGreaterThan(0);expect(r[0]+r[2]).toBeLessThanOrEqual(100.001);expect(r[1]+r[3]).toBeLessThanOrEqual(100.001);
   }
  }
 });
 it("keeps only the selected page of a multi-page answer",()=>{
  const q=find("Q5");expect(q.matches.map(m=>m.page)).toEqual([134,135]);expect(questionMatch(q,136)).toBeUndefined();
  const f=vi.fn();const {container,rerender}=render(<BookQuestionHighlights question={q} page={134} visible answerShown onOpen={f} language="en"/>);
  expect(container.querySelectorAll('[data-highlight-kind="answer"]').length).toBe(questionMatch(q,134)?.answers.length);
  rerender(<BookQuestionHighlights question={q} page={135} visible answerShown onOpen={f} language="en"/>);
  expect(container.querySelectorAll('[data-highlight-kind="answer"]').length).toBe(questionMatch(q,135)?.answers.length);
  rerender(<BookQuestionHighlights question={q} page={136} visible answerShown onOpen={f} language="en"/>);expect(container.querySelector("[data-book-question-highlights]")).toBeNull();
 });
 it("marks actual textbook prompts/topics yellow and answer passages green, hiding answer ink when requested",()=>{
  const q=find("Q21"),f=vi.fn();const {container,getByRole,rerender}=render(<BookQuestionHighlights question={q} page={140} visible answerShown onOpen={f} language="en"/>);
  expect(container.querySelectorAll('[data-highlight-kind="question"]').length).toBeGreaterThan(0);
  expect(container.querySelectorAll('[data-highlight-kind="answer"]').length).toBeGreaterThan(0);
  fireEvent.click(getByRole("button",{name:"Open question Q21"}));expect(f).toHaveBeenCalledTimes(1);
  rerender(<BookQuestionHighlights question={q} page={140} visible answerShown={false} onOpen={f} language="en"/>);
  expect(container.querySelectorAll('[data-highlight-kind="answer"]').length).toBe(0);
  expect(container.querySelectorAll('[data-highlight-kind="question"]').length).toBeGreaterThan(0);
  rerender(<BookQuestionHighlights question={q} page={140} visible={false} answerShown onOpen={f} language="en"/>);expect(container.firstChild).toBeNull();
 });
 it("labels related formulas instead of pretending a problem appears verbatim",()=>{
  const q=find("P1");const {container}=render(<BookQuestionHighlights question={q} page={137} visible answerShown onOpen={()=>{}} language="en"/>);
  expect(container.querySelector('[data-reference-only="true"]')).toBeTruthy();expect(container.querySelector('[data-highlight-kind="related"]')).toBeTruthy();
 });
 it("maps the Maxwell lead-in and radar components separately from their answers",()=>{
  expect(questionMatch(find("Q1"),134)?.topics?.length).toBe(4);
  expect(questionMatch(find("Q46"),146)?.topics?.length).toBe(3);
  expect(questionMatch(find("Q46"),147)?.answers.length).toBe(3);
  expect(find("Q42").matches.map(m=>m.page)).toEqual([131]);
 });
 it("unifies complete formula regions, including denominators, and avoids unrelated example numbers",()=>{
  for(const id of ["E4","P1"]){
   const q=find(id);expect(q.matches.map(m=>m.page)).toEqual([137]);
   expect(q.matches[0].answers.length).toBe(3);
   expect(q.matches[0].related).toBe(true);
  }
  for(const id of ["P2","P4","P5"]){
   const q=find(id);expect(q.matches.map(m=>m.page)).toEqual([139]);
   expect(q.matches[0].answers.length).toBe(1);
   expect(q.matches[0].answers[0][2]).toBeLessThan(8);
   expect(q.matches[0].related).toBe(true);
  }
  expect(questionMatch(find("M3"),144)?.answers.length).toBe(4);
  expect(find("M2").matches.every(m=>m.related)).toBe(true);
 });
 it("keeps reference-only highlights visually distinct from actual answer text",()=>{
  const {container}=render(<BookQuestionHighlights question={find("P4")} page={139} visible answerShown onOpen={()=>{}} language="en"/>);
  expect(container.querySelector('[data-highlight-kind="answer"]')).toBeNull();
  expect((container.querySelector('[data-highlight-kind="related"]') as HTMLElement).style.outline).toContain("dashed");
 });
 it("switches questions, reveals answers and navigates to all-source index or another reference page",()=>{
  const q=find("Q5"),select=vi.fn(),jump=vi.fn(),toggle=vi.fn(),locate=vi.fn(),answerToggle=vi.fn();
  const {getByRole,getByText,container,rerender}=render(<BookQuestionReview page={134} question={q} language="en" visible answerShown onAnswerToggle={answerToggle} onToggle={toggle} onSelect={select} onJump={jump} onLocate={locate}/>);
  expect(container.querySelector("[data-qa-answer]")?.textContent).toContain("conduction current");
  fireEvent.click(getByRole("button",{name:"Hide book highlights"}));expect(toggle).toHaveBeenCalled();
  fireEvent.click(getByRole("button",{name:"Hide",exact:true}));expect(answerToggle).toHaveBeenCalled();
  fireEvent.click(getByRole("button",{name:"Locate highlights in the book"}));expect(locate).toHaveBeenCalled();
  fireEvent.click(getByRole("button",{name:/^Q1 ·/}));expect(select).toHaveBeenCalledWith("Q1");
  fireEvent.click(getByRole("button",{name:"p. 135"}));expect(jump).toHaveBeenCalledWith(135,"Q5");
  fireEvent.change(getByRole("combobox",{name:"All questions index"}),{target:{value:"P5"}});expect(jump).toHaveBeenCalledWith(139,"P5");
  rerender(<BookQuestionReview page={134} question={q} language="ar" visible answerShown={false} onAnswerToggle={answerToggle} onToggle={toggle} onSelect={select} onJump={jump} onLocate={locate}/>);
  expect(container.querySelector("[data-qa-answer]")).toBeNull();
  expect(getByRole("button",{name:"إظهار",exact:true})).toBeTruthy();
 });
});
