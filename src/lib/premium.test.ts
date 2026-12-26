import { describe, expect, it } from "vitest";
import { FREE_DAY_ENDS_AT, hasActivePremiumSubscription, isPremiumTool, isStudentToolVisible, PREMIUM_INSTAGRAM_URL } from "./premium";
import { PREMIUM_AI_FEATURES, authorizeFeature, verifyPremiumAccess } from "../../supabase/functions/_shared/premium-access";

describe("Premium access policy", () => {
  const now = Date.parse("2026-09-16T12:00:00Z");
  const subscription = { status: "active", environment: "live", current_period_end: "2026-10-16T12:00:00Z" };
  it.each(["active", "trialing", "past_due"])("accepts a valid %s membership", (status) => {
    expect(hasActivePremiumSubscription({ ...subscription, status }, "live", now)).toBe(true);
  });
  it.each(["canceled", "paused", "expired", "unknown"])("rejects %s status", (status) => {
    expect(hasActivePremiumSubscription({ ...subscription, status }, "live", now)).toBe(false);
  });
  it("rejects missing, expired, malformed, and other-environment subscriptions", () => {
    expect(hasActivePremiumSubscription(null, "live", now)).toBe(false);
    for (const current_period_end of ["2026-09-16T12:00:00Z", "2026-09-15T12:00:00Z", "invalid"]) {
      expect(hasActivePremiumSubscription({ ...subscription, current_period_end }, "live", now)).toBe(false);
    }
    expect(hasActivePremiumSubscription({ ...subscription, environment: "sandbox" }, "live", now)).toBe(false);
    expect(hasActivePremiumSubscription({ ...subscription, current_period_end: null }, "live", now)).toBe(true);
  });
  it.each(["flashcards", "mcqBank", "ministerialBank", "malazam", "sessions", "todo", "chemicalEquations", "physicsActivities", "chemistryExperiments", "notes"])("keeps %s free", (tool) => {
    expect(isPremiumTool(tool)).toBe(false);
  });
  it("opens Islamic Surahs and its code-only grading to every signed-in student", async () => {
    expect(isPremiumTool("islamicSurahs", FREE_DAY_ENDS_AT)).toBe(false);
    expect(isStudentToolVisible("islamicSurahs", false)).toBe(true);
    expect(isStudentToolVisible("islamicSurahs", true)).toBe(true);
    expect(isStudentToolVisible("hadithChecker", false)).toBe(false);
    expect(PREMIUM_AI_FEATURES.has("surah-verify")).toBe(false);
    expect(PREMIUM_AI_FEATURES.has("hadith-verify")).toBe(true);
    const noPremiumLookup = async () => { throw new Error("should not call membership lookup"); };
    expect(await authorizeFeature("student", "surah-verify", noPremiumLookup)).toEqual({ ok: true, userId: "student", bypassed: false });
    expect(await authorizeFeature(undefined, "surah-verify", noPremiumLookup)).toMatchObject({ ok: false, status: 401 });
  });
  it("keeps Live Battle free without a Premium membership", () => {
    expect(isPremiumTool("liveBattle")).toBe(false);
  });
  it.each(["mcq", "essay", "subjectTutor", "problemGenerator", "physicsProblemSolver", "examGenerator", "videoNotes", "podcastTutor"])("locks %s for non-members", (tool) => {
    expect(isPremiumTool(tool, FREE_DAY_ENDS_AT)).toBe(true);
  });
  it("lets the reading page manage its own three-day trial gate", () => {
    expect(isPremiumTool("englishReadingPractice", FREE_DAY_ENDS_AT)).toBe(false);
    expect(isStudentToolVisible("englishReadingPractice")).toBe(false);
    expect(isStudentToolVisible("englishReadingPractice", false, false, true)).toBe(true);
    expect(isStudentToolVisible("englishReadingPractice", true)).toBe(true);
  });
  it("keeps biology drawings free", () => {
    expect(isPremiumTool("biologyDrawings", FREE_DAY_ENDS_AT)).toBe(false);
  });
  it("opens every AI tool on Oct 31 2026 until midnight Baghdad", () => {
    expect(isPremiumTool("mcq", Date.parse("2026-10-31T20:59:00Z"))).toBe(false);
    expect(isPremiumTool("mcq", Date.parse("2026-10-31T21:00:00Z"))).toBe(true);
  });
  it("uses the requested Instagram account", () => {
    expect(PREMIUM_INSTAGRAM_URL).toBe("https://www.instagram.com/s_o_v_e0/");
  });
  it("protects the paid AI generation and grading features", () => {
    for (const feature of ["mcq", "essay", "agent", "problem_generator", "exam_generator", "exam_grade", "english_reading_generate", "english_reading_grade"]) {
      expect(PREMIUM_AI_FEATURES.has(feature)).toBe(true);
    }
    expect(PREMIUM_AI_FEATURES.has("chat")).toBe(false);
  });
  it("accepts only an explicit server entitlement", async () => {
    expect(await verifyPremiumAccess(async () => ({ data: true, error: null }))).toEqual({ ok: true });
    for (const data of [false, null, undefined, "true", 1]) {
      expect(await verifyPremiumAccess(async () => ({ data, error: null }))).toMatchObject({ ok: false, status: 403 });
    }
  });
  it("fails closed when entitlement lookup fails", async () => {
    expect(await verifyPremiumAccess(async () => ({ data: true, error: { message: "unavailable" } }))).toMatchObject({ ok: false, status: 500 });
    expect(await verifyPremiumAccess(async () => { throw new Error("offline"); })).toMatchObject({ ok: false, status: 500 });
  });
});
