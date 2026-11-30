import { describe, expect, it } from "vitest";
import { normalizeSellerHandle, sellerContactUrl, validSellerHandle } from "./CommunityCodeMarket";

describe("code marketplace contact", () => {
  it("accepts a Telegram username with or without @", () => {
    expect(normalizeSellerHandle(" @Student_123 ")).toBe("Student_123");
    expect(validSellerHandle("@Student_123")).toBe(true);
    expect(sellerContactUrl("@Student_123")).toBe("https://t.me/Student_123");
  });
  it("rejects empty, short, URL, path and query-injection values", () => {
    for (const handle of ["", "@abc", "https://t.me/student", "student/other", "student?start=secret", "@@student", "1student"]) {
      expect(validSellerHandle(handle)).toBe(false);
      expect(sellerContactUrl(handle)).toBeNull();
    }
  });
});
