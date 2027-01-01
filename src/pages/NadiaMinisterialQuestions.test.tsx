import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import NadiaMinisterialQuestions from "./NadiaMinisterialQuestions";
import {
  NADIA_MINISTERIAL_ACCESS_SESSION_KEY,
  NADIA_MINISTERIAL_QUESTION_COUNT,
  nadiaMinisterialChapters,
  nadiaMinisterialQuestions,
} from "@/lib/nadiaMinisterialQuestions";

const saveSolved = vi.hoisted(() => vi.fn().mockResolvedValue(true));
vi.mock("@/lib/ministerialDailyProgress", () => ({ saveMinisterialSolved: saveSolved }));
beforeEach(() => {
  sessionStorage.clear();
  saveSolved.mockClear();
});

afterEach(cleanup);

describe("NadiaMinisterialQuestions", () => {
  it("contains every Nadia Biology question across chapters 1–5", () => {
    expect(nadiaMinisterialChapters).toHaveLength(5);
    expect(NADIA_MINISTERIAL_QUESTION_COUNT).toBe(1038);
  });

  it("is password protected", () => {
    render(<NadiaMinisterialQuestions />);

    expect(screen.getByRole("heading", { name: "أسئلة نادية النعيمي الوزارية" })).toBeInTheDocument();
    expect(screen.getByLabelText("كلمة المرور")).toBeInTheDocument();
  });

  it("unlocks with the configured password", async () => {
    render(<NadiaMinisterialQuestions />);

    fireEvent.change(screen.getByLabelText("كلمة المرور"), { target: { value: "nadiabio123" } });
    fireEvent.click(screen.getByRole("button", { name: /دخول بنك الأسئلة/ }));

    await waitFor(() => expect(screen.getByRole("heading", { name: "نادية النعيمي · الأحياء" })).toBeInTheDocument());
  });

  it("renders a normal question bank after access is granted", () => {
    sessionStorage.setItem(NADIA_MINISTERIAL_ACCESS_SESSION_KEY, "1");
    render(<NadiaMinisterialQuestions />);

    expect(screen.getByRole("heading", { name: "نادية النعيمي · الأحياء" })).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "الأسئلة الوزارية" })).toBeInTheDocument();
    expect(screen.queryByText(/بطاقة/)).not.toBeInTheDocument();
  });
});


it("requires evaluation after reveal and uses one Biology identity across display languages", async () => {
  sessionStorage.setItem(NADIA_MINISTERIAL_ACCESS_SESSION_KEY, "1");
  render(<NadiaMinisterialQuestions />);
  const first = screen.getAllByRole("article")[0];
  expect(within(first).queryByRole("button", {name: "زين"})).not.toBeInTheDocument();
  fireEvent.click(within(first).getByRole("button", {name: "إظهار الجواب النموذجي"}));
  expect(saveSolved).not.toHaveBeenCalled();
  fireEvent.click(within(first).getByRole("button", {name: "زين"}));
  await within(first).findByText("انحسب السؤال بتقريرك ومستواك جيد.");
  expect(saveSolved).toHaveBeenCalledWith(expect.objectContaining({subject:"biology", chapter:nadiaMinisterialQuestions[0].chapter.number, identityQuestion:nadiaMinisterialQuestions[0].arabic.q, good:true}));
  fireEvent.click(screen.getByRole("button", {name: "English"}));
  fireEvent.click(within(first).getByRole("button", {name: "Need review"}));
  expect(saveSolved).toHaveBeenLastCalledWith(expect.objectContaining({subject:"biology", identityQuestion:nadiaMinisterialQuestions[0].arabic.q, question:nadiaMinisterialQuestions[0].english.q, good:false}));
});
