import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, render, screen, fireEvent } from "@testing-library/react";
import type { PDFDocumentProxy } from "pdfjs-dist";
import BookletStudy from "./BookletStudy";

const mocks = vi.hoisted(() => ({ session: { userId: "student", isPremium: true, loading: false }, pause: vi.fn() }));
vi.mock("@/hooks/useSubscription", () => ({ useSubscription: () => mocks.session }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc: mocks.pause } }));
vi.mock("@/pages/MCQ", () => ({default: ({initialFile}: {initialFile:File}) => <div>{initialFile.name}</div>}));
vi.mock("./whiteboard/WhiteboardDialog", () => ({default: ({input}: {input:unknown}) => <div>{JSON.stringify(input)}</div>}));
const extractPages = vi.fn();
const getPage = vi.fn();
function open() {
  const pdf = {numPages:50, getPage, extractPages} as unknown as PDFDocumentProxy;
  render(<BookletStudy name="Physics" subject="physics" page={3} ownerId="student" pdf={pdf} onClose={vi.fn()} />);
}
beforeEach(() => {
  vi.clearAllMocks();
  mocks.session.userId = "student";
  mocks.session.isPremium = true;
});
afterEach(cleanup);
it("only prepares selected pages and leaves the podcast pause in force", async () => {
  extractPages.mockResolvedValue(new Uint8Array([1,2]));
  open();
  expect(screen.queryByText(/بودكاست/)).toBeNull();
  expect(extractPages).not.toHaveBeenCalled();
  fireEvent.change(screen.getByRole("spinbutton"), {target:{value:"23"}});
  expect(screen.getByText("اختبر نفسك")).toBeDisabled();
  fireEvent.change(screen.getByRole("spinbutton"), {target:{value:"5"}});
  fireEvent.click(screen.getByText("اختبر نفسك"));
  expect(await screen.findByText("Physics (3-5).pdf")).toBeInTheDocument();
  expect(extractPages).toHaveBeenCalledWith([{document:null,includePages:[2,3,4]}]);
});
it("checks account access and uses only the current page for the board", async () => {
  mocks.session.isPremium = false;
  mocks.pause.mockResolvedValue({data:false});
  getPage.mockResolvedValue({getTextContent: async () => ({items:[{str:"Text of the chosen page"}]})});
  open();
  expect(screen.queryByText("اختبر نفسك")).toBeNull();
  fireEvent.click(screen.getByText(/اشرح الصفحة/));
  expect(await screen.findByText(/Text of the chosen page/)).toBeInTheDocument();
  expect(getPage).toHaveBeenCalledWith(3);
  expect(getPage).toHaveBeenCalledTimes(1);
  expect(extractPages).not.toHaveBeenCalled();
});
it("does not process a booklet from a different session", () => {
  mocks.session.userId = "other";
  open();
  expect(screen.queryByText(/اشرح الصفحة/)).toBeNull();
  expect(screen.queryByText("اختبر نفسك")).toBeNull();
});
