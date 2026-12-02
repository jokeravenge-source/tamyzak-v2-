import { describe, expect, it } from "vitest";
import { dueSessionPosts, makeSessionNotice, sessionAnnouncementSlot } from "../../supabase/functions/_shared/session-notice";

describe("Baghdad session announcements", () => {
  const origin = "https://tamyazak.site";
  it("maps all 24 Baghdad hours to a numbered 55-minute session and the correct room", () => {
    const number = new Intl.NumberFormat("ar-IQ");
    for (let hour = 0; hour < 24; hour++) {
      const slot = `2026-11-23T${String(hour).padStart(2, "0")}:00:00+03:00`;
      const post = makeSessionNotice(slot, origin, { kind: "session", studentCount: 12 });
      expect(post.text).toContain(`بدأ السشن ${number.format(hour + 1)}`);
      expect(post.text).toContain("٥٥ دقيقة دراسة + ٥ دقايق استراحة");
      expect(post.text).toContain("عدد الطلاب بالغرفة هسه · ١٢");
      expect(post.text).toContain(origin + "/room?code=37ECJK");
      expect(post.reply_markup.inline_keyboard[0][0].url).toBe(origin + "/room?code=37ECJK");
    }
  });
  it("separates hourly starts from five-minute breaks and preserves three-hour battle windows", () => {
    const minute = 60_000;
    const day = Date.parse("2026-11-23T00:00:00+03:00");
    for (let hour = 0; hour < 24; hour++) {
      const start = day + hour * 60 * minute;
      const rest = start + 55 * minute;
      expect(sessionAnnouncementSlot(start)).toBe(start);
      expect(dueSessionPosts(start, start)).toEqual(["session"]);
      expect(dueSessionPosts(start, start + 3 * minute - 1)).toEqual(["session"]);
      expect(dueSessionPosts(start, start + 3 * minute)).toEqual(hour % 3 === 0 ? ["battle"] : []);
      expect(dueSessionPosts(start, start + 5 * minute)).toEqual([]);
      expect(dueSessionPosts(start, rest - 1)).toEqual([]);
      expect(sessionAnnouncementSlot(rest - 1)).toBe(start);
      expect(sessionAnnouncementSlot(rest)).toBe(rest);
      expect(dueSessionPosts(rest, rest)).toEqual(["break"]);
      expect(dueSessionPosts(rest, rest + 5 * minute - 1)).toEqual(["break"]);
      expect(dueSessionPosts(rest, rest + 5 * minute)).toEqual([]);
      expect(sessionAnnouncementSlot(rest + 5 * minute)).toBe(start + 60 * minute);
    }
  });
  it("shows the five-minute return time across midnight and a real zero count", () => {
    const post = makeSessionNotice("2026-11-23T23:55:00+03:00", origin, { kind: "break", studentCount: 0 });
    expect(post.text).toContain("استراحة ٥ دقايق");
    expect(post.text).toContain("١٢:٠٠");
    expect(post.text).toContain("عدد الطلاب بالغرفة هسه · ٠");
    expect(post.reply_markup.inline_keyboard[0][0].url).toBe(origin + "/room?code=37ECJK");
  });
  it("announces the entire winning ballot without exposing keys", () => {
    const post = makeSessionNotice("2026-11-23T00:00:00+03:00", origin, { kind: "battle", winner: { subject: "physics", chapter: 4, language: "en" } });
    expect(post.text).toContain("الفيزياء · الفصل 4 · المنهج الإنكليزي");
    expect(post.text).toContain(origin + "/room?code=37ECJK");
  });
});
