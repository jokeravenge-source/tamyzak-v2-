import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { capacitorLesson } from "../../../supabase/functions/_shared/whiteboardCapacitors";
import type { BoardInput, BoardLesson } from "../../../supabase/functions/_shared/whiteboard";
import { dielectricPageLesson, selectedBoardPdfSource } from "../../../supabase/functions/_shared/whiteboardDielectric";
import MutamayizChat from "@/pages/MutamayizChat";
import { setAssistantOwner } from "@/lib/mutamayizConversation";
import { drawingFrame } from "./BoardDrawing";
import WhiteboardPlayer from "./WhiteboardPlayer";

const backend = vi.hoisted(() => ({ invoke: vi.fn(), voicePaused: false }));
vi.mock("../../../supabase/functions/_shared/studyVoice", async (importOriginal) => {
  const original = await importOriginal<typeof import("../../../supabase/functions/_shared/studyVoice")>();
  return { ...original, get STUDY_VOICE_PAUSED() { return backend.voicePaused; } };
});
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    functions: { invoke: backend.invoke },
    auth: {
      getUser: async () => ({ data: { user: { id: "student-fixture" } } }),
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => {} } } }),
    },
  },
}));

class AudioClip {
  static clips: AudioClip[] = [];
  src = "";
  preload = "";
  currentTime = 0;
  duration = 10;
  paused = true;
  ended = false;
  onplaying: (() => void) | null = null;
  onpause: (() => void) | null = null;
  onended: (() => void) | null = null;
  onerror: (() => void) | null = null;

  constructor() { AudioClip.clips.push(this); }
  play = vi.fn(async () => {
    this.paused = false;
    this.onplaying?.();
  });
  pause() {
    this.paused = true;
    this.onpause?.();
  }
  removeAttribute(name: string) { if (name === "src") this.src = ""; }
}

const frames = new Map<number, FrameRequestCallback>();
const lesson = capacitorLesson();
const input = { question: "اشرح سعة المتسعة ذات اللوحين", language: "ar" } as const;

beforeEach(() => {
  backend.invoke.mockReset();
  backend.voicePaused = false;
  setAssistantOwner(null);
  AudioClip.clips = [];
  frames.clear();
  let frame = 0;
  vi.stubGlobal("Audio", AudioClip);
  vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => {
    const handle = ++frame;
    frames.set(handle, callback);
    return handle;
  });
  vi.stubGlobal("cancelAnimationFrame", (handle: number) => frames.delete(handle));
});

afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

function tick(audio: AudioClip, time: number) {
  act(() => {
    audio.currentTime = time;
    const callbacks = [...frames.values()];
    frames.clear();
    callbacks.forEach(callback => callback(time * 1000));
  });
}

describe("whiteboard playback", () => {
  it("keeps the transcript and diagrams usable without requesting audio while voice is paused", () => {
    backend.voicePaused = true;
    render(<WhiteboardPlayer lesson={lesson} input={input} language="en" />);
    expect(screen.getByText("Voice features are temporarily paused.")).toBeVisible();
    expect(screen.queryByRole("button", { name: "Play explanation" })).not.toBeInTheDocument();
    expect(screen.getByText(lesson.steps[0].narration)).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Next step" }));
    expect(screen.getByRole("math", { name: "C = εA/d" })).toBeVisible();
    expect(backend.invoke).not.toHaveBeenCalled();
  });

  it("plays the full pilot from signed-in chat, pauses for a question, and returns to the conversation", async () => {
    const reference = lesson.steps[1].reference;
    const studyReply = "خل نشرح شلون المسافة تأثر على سعة المتسعة.";
    backend.invoke.mockImplementation(async (name: string, { body }) => {
      if (name === "tts-speak") return { data: { audio: "YQ==" }, error: null };
      if (body.mode === "whiteboard_lesson") return { data: { lesson }, error: null };
      if (body.mode === "whiteboard_question") {
        return { data: { answer: { reply: "كبر المسافة يزيد المقام ويصغّر السعة.", reference, highlight: "distance" } }, error: null };
      }
      return { data: { reply: studyReply, studyTopic: lesson.title }, error: null };
    });
    render(<MutamayizChat language="ar" />);
    const chatInput = screen.getByRole("textbox", { name: "احچي ويا متميز…" });
    await waitFor(() => expect(chatInput).toBeEnabled());
    fireEvent.change(chatInput, { target: { value: input.question } });
    fireEvent.click(screen.getByRole("button", { name: "إرسال" }));
    fireEvent.click(await screen.findByRole("button", { name: "اشرحلي عالسبورة" }));
    const board = within(await screen.findByRole("dialog", { name: "سبورة متميّز" }));
    fireEvent.click(await board.findByText(/بنك وزاريات تميّزك/));
    expect(board.getByText(reference.quote)).toBeVisible();

    fireEvent.click(screen.getByRole("button", { name: "شغّل الشرح" }));
    await waitFor(() => expect(AudioClip.clips[0].play).toHaveBeenCalledOnce());
    expect(screen.queryByRole("img", { name: /لوحان متوازيان/ })).toBeNull();
    tick(AudioClip.clips[0], 3);
    expect(screen.getByRole("img", { name: "لوحان متوازيان" })).toBeVisible();
    expect(backend.invoke.mock.calls.find(([name]) => name === "tts-speak")).toEqual(["tts-speak", expect.objectContaining({
      body: { text: lesson.steps[0].narration, language: "ar", voice: "fable", speed: 1, purpose: "podcast" },
    })]);

    fireEvent.click(screen.getByRole("button", { name: "الخطوة التالية" }));
    expect(AudioClip.clips[0].paused).toBe(true);
    expect(screen.getByRole("math", { name: "C = εA/d" })).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "أعِد الخطوة" }));
    await waitFor(() => expect(AudioClip.clips[1].play).toHaveBeenCalledOnce());
    expect(screen.queryByRole("math")).toBeNull();
    const second = AudioClip.clips[1];
    tick(second, 7);
    const equation = screen.getByRole("math", { name: "C = εA/d" });
    expect(equation).toHaveClass("ring-2");

    fireEvent.click(screen.getByRole("button", { name: "إيقاف مؤقت" }));
    expect(second.paused).toBe(true);
    expect(second.currentTime).toBe(7);
    fireEvent.click(screen.getByRole("button", { name: "كمّل الشرح" }));
    expect(second.paused).toBe(false);

    fireEvent.change(screen.getByRole("textbox", { name: "اسأل عن هاي الخطوة" }), { target: { value: "ما فهمت هاي" } });
    fireEvent.click(screen.getByRole("button", { name: "دزّ السؤال" }));
    expect(second.paused).toBe(true);
    const answer = await screen.findByText("كبر المسافة يزيد المقام ويصغّر السعة.");
    expect(equation).not.toHaveClass("ring-2");
    const action = backend.invoke.mock.calls.find(([, params]) => params.body.mode === "whiteboard_question");
    expect(action?.[1].body).toMatchObject({ board: input, step: lesson.steps[1], stepIndex: 1, question: "ما فهمت هاي", visible: expect.arrayContaining(["distance", "equation"]) });
    fireEvent.click(within(answer.closest("section")!).getByRole("button", { name: "كمّل الشرح" }));
    expect(second.paused).toBe(false);
    expect(second.currentTime).toBe(7);

    fireEvent.click(screen.getByRole("button", { name: "الخطوة التالية" }));
    expect(screen.getByRole("img", { name: /المسافة 2d/ })).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "ضعف السعة الأصلية" }));
    expect(screen.getByText(/جرّب مرة ثانية/)).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "نص السعة الأصلية" }));
    expect(screen.getByText("C₂ = εA/(2d) = C/2")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "الخطوة السابقة" }));
    expect(screen.getByRole("img", { name: /المسافة d/ })).toBeVisible();
    expect(screen.queryByText("C₂ = εA/(2d) = C/2")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "رجوع للمحادثة" }));
    expect(await screen.findByText(studyReply)).toBeVisible();
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("explains the daily limit on a whiteboard follow-up without suggesting an upgrade", async () => {
    backend.invoke.mockResolvedValue({ data: { error: "free_credit_limit", reply: "اشترك بالبريميوم" }, error: null });
    render(<WhiteboardPlayer lesson={lesson} input={input} language="ar" />);
    fireEvent.change(screen.getByRole("textbox", { name: "اسأل عن هاي الخطوة" }), { target: { value: "وضح لي المعادلة" } });
    fireEvent.click(screen.getByRole("button", { name: "دزّ السؤال" }));
    expect(await screen.findByText(/وصلت للحد اليومي من متميّز/)).toBeVisible();
    expect(screen.queryByText(/اشترك|بريميوم/)).not.toBeInTheDocument();
  });

  it("preserves all diagrams and the transcript when speech fails", async () => {
    backend.invoke.mockResolvedValue({ data: null, error: new Error("Unavailable") });
    render(<WhiteboardPlayer lesson={lesson} input={input} language="ar" />);
    fireEvent.click(screen.getByRole("button", { name: "شغّل الشرح" }));
    expect(await screen.findByText(/الصوت تعذّر/)).toBeVisible();
    expect(screen.getByText(lesson.steps[0].narration)).toBeVisible();
    expect(screen.getByRole("img", { name: /لوحان متوازيان/ })).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "الخطوة التالية" }));
    expect(screen.getByRole("math", { name: "C = εA/d" })).toBeVisible();
  });

  it("ignores an old pending narration after moving to another step", async () => {
    let ready!: (value: unknown) => void;
    backend.invoke.mockImplementationOnce(() => new Promise(resolve => { ready = resolve; }));
    render(<WhiteboardPlayer lesson={lesson} input={input} language="ar" />);
    fireEvent.click(screen.getByRole("button", { name: "شغّل الشرح" }));
    fireEvent.click(screen.getByRole("button", { name: "الخطوة التالية" }));
    await act(async () => ready({ data: { audio: "YQ==" }, error: null }));
    expect(AudioClip.clips[0].play).not.toHaveBeenCalled();
    expect(screen.getByRole("math", { name: "C = εA/d" })).toBeVisible();
  });

  it("moves only the gap as the audio reaches the doubling cue", () => {
    const before = drawingFrame(lesson, 2, 0.3);
    const moving = drawingFrame(lesson, 2, 0.48);
    const after = drawingFrame(lesson, 2, 1);
    expect(before.gap).toBe(0);
    expect(moving.gap).toBeGreaterThan(0);
    expect(moving.gap).toBeLessThan(1);
    expect(after.gap).toBe(1);
    expect(after.visible).toEqual(before.visible);
    expect(after.equation).toBe(before.equation);
  });

  it("draws polarization progressively without losing earlier strokes and retains both equations", () => {
    const source = selectedBoardPdfSource({ name: "Capacitors.pdf", selectedPage: true, pages: [{
      page: 10, text: "The capacitor is disconnected. With a dielectric the field becomes E k = E/k. A positive charge appears on the dielectric facing the negative plate. Since E=ΔV/d, voltage falls.",
    }] });
    const dielectric = dielectricPageLesson(source, "en")!;
    const before = drawingFrame(dielectric, 1, .4);
    const drawing = drawingFrame(dielectric, 1, .5);
    expect(before.visible.has("polarization")).toBe(false);
    expect(drawing.reveal.plates).toBe(1);
    expect(drawing.reveal.dielectric).toBe(1);
    expect(drawing.reveal.polarization).toBeGreaterThan(0);
    expect(drawing.reveal.polarization).toBeLessThan(1);
    expect(drawingFrame(dielectric, 3, .09, true).equations).toEqual([
      { text: "Eₖ = E / k", reveal: 1, stepIndex: 2 },
      { text: "ΔV = Ed", reveal: 1, stepIndex: 3 },
    ]);
  });

  it("grounds a question about an earlier drawing in the source for that drawing and resumes the current step", async () => {
    const first = { id: "pdf:2", kind: "pdf", pdfPage: 2, title: "Physics.pdf", excerpt: "An electric field acts between the capacitor plates." } as const;
    const second = { ...first, id: "pdf:3", pdfPage: 3, excerpt: "Polarization produces an electric field in the opposite direction." };
    const lessonWithTwoSources: BoardLesson = {
      template: "notes",
      title: "Electric fields",
      sources: [first, second],
      steps: [
        { title: "Original field", narration: "المجال الأصلي", reference: { sourceId: first.id, quote: first.excerpt }, actions: [{ kind: "label", target: "idea", text: "Original electric field", at: .1 }] },
        { title: "Polarization", narration: "الاستقطاب", reference: { sourceId: second.id, quote: second.excerpt }, actions: [{ kind: "label", target: "idea", text: "Polarization field", at: .1 }] },
      ],
    };
    const board: BoardInput = { language: "en", question: "Explain the fields", attachment: { name: first.title, pages: [
      { page: first.pdfPage, text: first.excerpt }, { page: second.pdfPage, text: second.excerpt },
    ] } };
    const questionReply = "المجال يتكوّن بين لوحي المتسعة.";
    backend.invoke.mockImplementation(async (name: string) => name === "tts-speak"
      ? { data: { audio: "YQ==" }, error: null }
      : { data: { answer: { reply: questionReply, reference: lessonWithTwoSources.steps[0].reference, highlight: "idea" } }, error: null });
    render(<WhiteboardPlayer language="en" lesson={lessonWithTwoSources} input={board} />);
    fireEvent.click(screen.getByRole("button", { name: "Next step" }));
    fireEvent.click(screen.getByRole("button", { name: "Play explanation" }));
    await waitFor(() => expect(AudioClip.clips[0].play).toHaveBeenCalledOnce());
    tick(AudioClip.clips[0], 5);
    const tapped = screen.getByRole("button", { name: "Ask about Original electric field" });
    fireEvent.click(tapped);
    expect(AudioClip.clips[0].paused).toBe(true);
    expect(tapped).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "Ask about Polarization field" })).toHaveAttribute("aria-pressed", "false");
    expect(screen.getByRole("textbox", { name: "Original electric field" })).toHaveValue("What does “Original electric field” mean in this step?");
    fireEvent.click(screen.getByRole("button", { name: "Send question" }));
    const reply = await screen.findByText(questionReply);
    expect(backend.invoke.mock.calls[1][1].body).toMatchObject({
      stepIndex: 0, step: { reference: lessonWithTwoSources.steps[0].reference },
      board: { attachment: { pages: [{ page: first.pdfPage, text: first.excerpt }] } },
    });
    const answer = within(reply.closest("section")!);
    expect(answer.getByText(/Step source · File page 2/)).toBeVisible();
    fireEvent.click(answer.getByRole("button", { name: "Resume" }));
    expect(AudioClip.clips[0].paused).toBe(false);
    expect(AudioClip.clips[0].currentTime).toBe(5);
  });
});
