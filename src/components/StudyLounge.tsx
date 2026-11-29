import { useState, type ReactNode } from "react";
import { BookOpen, Check, Palette } from "lucide-react";
import { RoomScene } from "./StudyRoomScene";
import "./StudyLounge.css";

export type LoungeState = "focus" | "break" | "idle";


export const LOUNGE_THEMES = [
  { id: "sunset", en: "Sunset", ar: "الغروب" },
  { id: "midnight", en: "Midnight", ar: "منتصف الليل" },
  { id: "rain", en: "Rainy day", ar: "يوم ممطر" },
  { id: "forest", en: "Forest retreat", ar: "وسط الغابة" },
  { id: "library", en: "Cozy library", ar: "مكتبة هادئة" },
  { id: "ocean", en: "Ocean view", ar: "إطلالة بحرية" },
] as const;
export type LoungeTheme = typeof LOUNGE_THEMES[number]["id"];

function savedLoungeTheme(key: string): LoungeTheme {
  try {
    const value = localStorage.getItem(key);
    return LOUNGE_THEMES.find(option => option.id === value)?.id ?? "sunset";
  } catch { return "sunset"; }
}

/** Themes are a personal visual preference, never shared room state. */
export function JoinedLounge({ language, userId, roomId, children }: {
  language: "ar" | "en"; userId: string | null; roomId: string; children: ReactNode;
}) {
  const storageKey = "tmz:joined-lounge-theme:v1:" + (userId ?? "guest") + ":" + roomId;
  return <JoinedLoungeView key={storageKey} language={language} storageKey={storageKey}>{children}</JoinedLoungeView>;
}

function JoinedLoungeView({ language, storageKey, children }: {
  language: "ar" | "en"; storageKey: string; children: ReactNode;
}) {
  const [theme, setTheme] = useState<LoungeTheme>(() => savedLoungeTheme(storageKey));
  const [expanded, setExpanded] = useState(false);
  const ar = language === "ar";
  const selected = LOUNGE_THEMES.find(option => option.id === theme)!;
  const selectTheme = (value: LoungeTheme) => {
    setTheme(value);
    try { localStorage.setItem(storageKey, value); } catch { /* session-only fallback */ }
  };
  return <div className="mb-4 min-w-0">
    <div className="tmz-theme-picker mb-2 rounded-2xl border border-border bg-card text-card-foreground">
      <button type="button" className="flex min-h-11 w-full items-center gap-2 rounded-2xl px-3 py-2 text-start focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        onClick={() => setExpanded(value => !value)} aria-expanded={expanded}>
        <Palette size={17} className="shrink-0 text-primary" aria-hidden="true"/>
        <span className="min-w-0 flex-1 text-sm font-bold">{ar ? "ثيم الغرفة" : "Room theme"}</span>
        <span className="text-xs font-medium text-muted-foreground">{selected[language]}</span>
        <span aria-hidden="true" className="tmz-theme-chevron">{expanded ? "−" : "+"}</span>
      </button>
      {expanded && <div className="px-3 pb-3">
        <p className="mb-2 text-xs text-muted-foreground">{ar ? "اختار أجواء غرفتك — تظهر إلك وحدك." : "Choose your atmosphere — only you see this change."}</p>
        <div className="tmz-theme-options" role="group" aria-label={ar ? "اختيار ثيم الغرفة" : "Choose room theme"}>
          {LOUNGE_THEMES.map(option => <button key={option.id} type="button" aria-pressed={theme === option.id} onClick={() => selectTheme(option.id)}
            className="tmz-theme-option rounded-xl border border-border p-1.5 text-start focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
            <span className="tmz-theme-swatch tmz-theme-swatch--scene" data-room-theme={option.id} aria-hidden="true"><RoomScene theme={option.id} preview/>{theme === option.id && <Check size={15} className="tmz-theme-selected"/>}</span>
            <span className="block px-0.5 pt-1 text-xs font-semibold leading-snug">{option[language]}</span>
          </button>)}
        </div>
      </div>}
    </div>
    <div className="tmz-lounge tmz-lounge--architecture" data-room-theme={theme}>
      <div className="tmz-architectural-backdrop"><RoomScene theme={theme}/></div>
      {children}
    </div>
  </div>;
}

export function LoungeScenery({ language }: { language: "ar" | "en" }) {
  return <div className="tmz-lounge-decor" aria-hidden="true">
    <div className="tmz-lounge-wall" />
    <div className="tmz-lounge-window"><div className="tmz-lounge-city">
      {[36, 68, 52, 83, 46, 73, 58, 90, 45, 64].map((height, index) => <i key={index} style={{ height: height + "%" }} />)}
    </div><span className="tmz-lounge-weather" /></div>
    <div className="tmz-lounge-sign"><BookOpen size={24} strokeWidth={1.8} />Tamayzak<small>{language === "ar" ? "غرفة التركيز" : "FOCUS LOUNGE"}</small></div>
    <div className="tmz-lounge-shelf"><i/><i/><i/><i/></div>
    <div className="tmz-lounge-floor" />
  </div>;
}

export function LoungeDesk({ state, children }: { state: LoungeState; children: ReactNode }) {
  return <div className="tmz-desk" data-state={state}>
    <div className="tmz-desk-lamp" aria-hidden="true"/>
    <div className="tmz-desk-avatar">{children}</div>
    <div className="tmz-desk-front" aria-hidden="true"/>
    <div className="tmz-desk-detail" aria-hidden="true"><i/><i/><i/></div>
    <div className="tmz-desk-top" aria-hidden="true"/>
    {state === "break" ? <div className="tmz-desk-cup" aria-hidden="true"/> : <div className="tmz-desk-books" aria-hidden="true"/>}
  </div>;
}

export function LoungeStatus({ state, language }: { state: LoungeState; language: "ar" | "en" }) {
  const copy = language === "ar" ? { focus: "يركّز", break: "استراحة", idle: "بانتظار البدء" } : { focus: "Focusing", break: "On break", idle: "Waiting" };
  return <span className="tmz-status" data-state={state}>{copy[state]}</span>;
}
