import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { TAMAYZAK_BOT_URL, TAMAYZAK_BOT_USERNAME } from "@/lib/tamayzakTelegram";
import TelegramCodeConnect from "./TelegramCodeConnect";

afterEach(() => vi.unstubAllGlobals());

it("copies the code and official Telegram username separately", async () => {
  const writeText = vi.fn().mockResolvedValue(undefined);
  vi.stubGlobal("navigator", { clipboard: { writeText } });
  const code = "a".repeat(48);
  render(<TelegramCodeConnect language="ar" code={code} onGenerate={vi.fn()} />);
  await act(async () => { fireEvent.click(screen.getByRole("button", { name: "نسخ الكود" })); });
  await act(async () => { fireEvent.click(screen.getByRole("button", { name: "نسخ معرّف البوت" })); });
  expect(writeText.mock.calls).toEqual([[code], [`@${TAMAYZAK_BOT_USERNAME}`]]);
  expect(screen.getByRole("link")).toHaveAttribute("href", TAMAYZAK_BOT_URL);
});
