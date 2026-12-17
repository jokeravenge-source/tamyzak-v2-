import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Sparkles } from "lucide-react";
import type { AppLanguage } from "@/components/LanguageGate";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import FeatureIcon3D from "@/components/ui/FeatureIcon3D";
import { safeLocalStorage } from "@/lib/safeStorage";
import "./YearRecapWelcome.css";

export default function YearRecapWelcome({ userId, language, onOpen }: {
  userId: string;
  language: AppLanguage;
  onOpen: () => void;
}) {
  const seenKey = "tamayzak:year-recap:2026:seen:" + userId;
  const [open, setOpen] = useState(() => safeLocalStorage.getItem(seenKey) !== "1");
  const titleRef = useRef<HTMLHeadingElement>(null);
  const replayRef = useRef<HTMLButtonElement>(null);
  const ar = language === "ar";
  const Arrow = ar ? ChevronLeft : ChevronRight;
  const title = ar ? "رحلتك مع تميّزك" : "Your Tamayzak year";

  useEffect(() => {
    if (open) safeLocalStorage.setItem(seenKey, "1");
  }, [open, seenKey]);

  return (
    <>
      <button
        ref={replayRef}
        type="button"
        onClick={onOpen}
        className="mb-2 inline-flex min-h-11 items-center gap-2 rounded-lg px-2 text-sm font-bold text-primary hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring"
      >
        <Sparkles aria-hidden="true" className="size-4" />
        {title} <bdi>2026</bdi>
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent
          dir={ar ? "rtl" : "ltr"}
          className="year-recap-welcome max-w-md gap-0 rounded-[1.75rem] p-0"
          onOpenAutoFocus={event => {
            event.preventDefault();
            titleRef.current?.focus();
          }}
          onCloseAutoFocus={event => {
            event.preventDefault();
            replayRef.current?.focus({ preventScroll: true });
          }}
        >
          <div data-home-tone="recap" className="year-recap-welcome-hero home-illustrated-card relative isolate overflow-hidden px-5 pb-6 pt-7 text-center sm:px-8">
            <span aria-hidden="true" className="year-recap-welcome-orbit" />
            <span aria-hidden="true" className="year-recap-welcome-year" dir="ltr">2026</span>
            <div className="year-recap-welcome-art relative mx-auto mb-4 w-[4.5rem] sm:w-20">
              <FeatureIcon3D icon={Sparkles} />
            </div>
            <DialogTitle ref={titleRef} tabIndex={-1} className="relative text-2xl font-black leading-snug outline-none sm:text-3xl">
              {title} <span className="sr-only">2026</span>
            </DialogTitle>
          </div>
          <div className="year-recap-welcome-actions grid gap-3 px-5 pb-4 pt-5 text-center sm:px-8">
            <DialogDescription className="text-sm leading-relaxed">
              {ar
                ? "شوف شكد درست، شنو أكثر مادة ركّزت عليها، وشحقّقت هالسنة."
                : "See how much you studied, your top subject, and what you achieved this year."}
            </DialogDescription>
            <button
              type="button"
              onClick={() => { setOpen(false); onOpen(); }}
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2 font-black text-primary-foreground hover:bg-primary/90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              {ar ? "شوف رحلتك" : "See my year"}
              <Arrow aria-hidden="true" className="size-5" />
            </button>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="mx-auto min-h-11 rounded-lg px-4 text-sm font-semibold text-muted-foreground hover:text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring"
            >
              {ar ? "بعدين" : "Maybe later"}
            </button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
