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

it("records explicitly solved Biology questions with one identity across display languages", async () => {
  sessionStorage.setItem(NADIA_MINISTERIAL_ACCESS_SESSION_KEY, "1");
  render(<NadiaMinisterialQuestions />);
  const first = screen.getAllByRole("article")[0];
  fireEvent.click(within(first).getByRole("button", {name: "إظهار الجواب النموذجي"}));
  expect(saveSolved).not.toHaveBeenCalled();
  fireEvent.click(within(first).getByRole("button", {name: "حلّيته على الورق"}));
  await within(first).findByRole("button", {name: "تم تسجيل حل السؤال"});
  expect(saveSolved).toHaveBeenCalledWith("biology", nadiaMinisterialQuestions[0].chapter.number, nadiaMinisterialQuestions[0].arabic.q);
  fireEvent.click(screen.getByRole("button", {name: "English"}));
  fireEvent.click(within(first).getByRole("button", {name: "Question recorded"}));
  expect(saveSolved).toHaveBeenLastCalledWith("biology", nadiaMinisterialQuestions[0].chapter.number, nadiaMinisterialQuestions[0].arabic.q);
});
