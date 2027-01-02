import { beforeEach, describe, expect, it, vi } from "vitest";
import { CupNotReady, CupRegistrationFull, cupRequest } from "./houseCup";
const { rpc } = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc } }));
beforeEach(() => rpc.mockReset());
const registration = { perHouseLimit: 50, closed: true };
const member = { house: 2, wearing: true };
describe("House Cup registration limit", () => {
  it("turns a server-confirmed closed join into a distinct UI outcome", async () => {
    rpc.mockResolvedValue({ data: { member: null, registration }, error: null });
    await expect(cupRequest("join")).rejects.toMatchObject({ name: "Error", registration });
    await expect(cupRequest("join")).rejects.toBeInstanceOf(CupRegistrationFull);
  });
  it("keeps existing member draw retries and outfit changes valid after closure", async () => {
    rpc.mockResolvedValue({ data: { member, registration }, error: null });
    await expect(cupRequest("join")).resolves.toMatchObject({ member, registration });
    await expect(cupRequest("wear")).resolves.toMatchObject({ member });
  });
  it("preserves existing missing-function handling and ordinary network errors", async () => {
    rpc.mockResolvedValueOnce({ data: null, error: { code: "PGRST202" } });
    await expect(cupRequest("join")).rejects.toBeInstanceOf(CupNotReady);
    rpc.mockResolvedValueOnce({ data: null, error: { code: "08006" } });
    await expect(cupRequest("join")).rejects.toThrow("cup_unavailable");
  });
});
