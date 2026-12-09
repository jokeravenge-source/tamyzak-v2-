import { useId, useMemo, useRef, useState, type CSSProperties } from "react";
import { Check, ChevronDown, Palette } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  createCustomSiteTheme,
  hslToThemeColor,
  normalizeThemeColor,
  themeColorToHsl,
  type HslColor,
  type SiteThemePalette,
} from "@/lib/customSiteTheme";
import "./CustomThemeEditor.css";

const labels = {
  ar: {
    title: "ثيمي الخاص", roles: { background: "الخلفية", primary: "الرئيسي", gradient: "التدرّج" },
    preview: "معاينة الثيم", button: "الأزرار", rolesLabel: "ألوان الثيم",
    picker: "منتقي اللون", hex: "كود اللون", invalid: "أدخل كود لون من ٦ خانات.",
    hue: "درجة اللون", saturation: "التشبّع", lightness: "السطوع",
    apply: "حفظ وتطبيق", cancel: "إلغاء",
  },
  en: {
    title: "My custom theme", roles: { background: "Background", primary: "Primary", gradient: "Gradient" },
    preview: "Theme preview", button: "Buttons", rolesLabel: "Theme colors",
    picker: "Color picker", hex: "Color hex code", invalid: "Enter a six-digit hex color.",
    hue: "Hue", saturation: "Saturation", lightness: "Lightness",
    apply: "Save and apply", cancel: "Cancel",
  },
};

type ColorRole = keyof SiteThemePalette;
const roles: ColorRole[] = ["background", "primary", "gradient"];
const hueTrack = "linear-gradient(90deg, #f00, #ff0, #0f0, #0ff, #00f, #f0f, #f00)";

function ColorSlider({ label, value, max = 100, unit = "%", track, onChange }: {
  label: string;
  value: number;
  max?: number;
  unit?: string;
  track: string;
  onChange: (value: number) => void;
}) {
  const rounded = Math.round(value);
  return (
    <label className="grid grid-cols-[minmax(4.25rem,auto)_minmax(0,1fr)] items-center gap-3">
      <span className="text-xs font-semibold">
        {label}
        <bdi className="block text-[11px] font-medium tabular-nums text-muted-foreground">{rounded}{unit}</bdi>
      </span>
      <input
        type="range"
        dir="ltr"
        min={0}
        max={max}
        step={1}
        value={rounded}
        aria-label={label}
        aria-valuetext={`${rounded}${unit}`}
        className="site-theme-range"
        style={{ "--site-theme-range-track": track } as CSSProperties}
        onChange={event => onChange(event.currentTarget.valueAsNumber)}
      />
    </label>
  );
}

function CustomThemeForm({ language, saved, onApply, onCancel }: {
  language: "ar" | "en";
  saved: SiteThemePalette;
  onApply: (palette: SiteThemePalette) => void;
  onCancel: () => void;
}) {
  const t = labels[language];
  const hexErrorId = useId();
  const [palette, setPalette] = useState(saved);
  const [role, setRole] = useState<ColorRole>("primary");
  const [hex, setHex] = useState<string>(saved.primary);
  const [hsl, setHsl] = useState(() => themeColorToHsl(saved.primary));
  const preview = useMemo(() => createCustomSiteTheme(palette), [palette]);
  const isHexValid = Boolean(normalizeThemeColor(hex));
  const color = palette[role];
  const { hue, saturation, lightness } = hsl;

  const selectRole = (next: ColorRole) => {
    setRole(next);
    setHex(palette[next]);
    setHsl(themeColorToHsl(palette[next]));
  };

  const setColor = (next: SiteThemePalette[ColorRole], nextHsl = themeColorToHsl(next)) => {
    setPalette(previous => ({ ...previous, [role]: next }));
    setHsl(nextHsl);
  };

  const setSlider = (channel: keyof HslColor, value: number) => {
    const nextHsl = { ...hsl, [channel]: value };
    const nextColor = hslToThemeColor(nextHsl);
    setHex(nextColor);
    setColor(nextColor, nextHsl);
  };

  return (
    <div className="space-y-3 border-t border-border p-3">
      <div
        aria-label={t.preview}
        className="flex min-h-20 flex-wrap items-center justify-between gap-2 rounded-xl border border-border px-3 py-2.5 text-foreground"
        style={{ ...preview.vars, background: "var(--gradient-bg)" } as CSSProperties}
      >
        <div className="min-w-0 rounded-lg border border-border bg-card px-2.5 py-2 text-xs font-bold text-card-foreground shadow-sm">
          {t.preview}
        </div>
        <span className="rounded-lg border border-primary px-2.5 py-2 text-xs font-bold text-primary-foreground"
          style={{ background: "var(--gradient-primary)" }}>{t.button}</span>
      </div>

      <div className="grid grid-cols-3 gap-1" role="group" aria-label={t.rolesLabel}>
        {roles.map(option => (
          <button
            key={option}
            type="button"
            aria-pressed={role === option}
            onClick={() => selectRole(option)}
            className="flex min-h-11 min-w-0 flex-col items-center justify-center gap-1 rounded-lg border border-border bg-background px-1 py-1.5 text-[11px] font-bold aria-pressed:border-primary aria-pressed:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <span className="size-3.5 shrink-0 rounded-full border border-border" style={{ background: palette[option] }} aria-hidden="true" />
            <span className="break-words leading-tight">{t.roles[option]}</span>
          </button>
        ))}
      </div>

      <div className="grid grid-cols-[2.75rem_minmax(0,1fr)] items-start gap-2">
        <input
          type="color"
          value={color}
          aria-label={t.picker}
          className="h-11 w-11 cursor-pointer rounded-lg border border-border bg-background p-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          onChange={event => {
            const next = normalizeThemeColor(event.currentTarget.value);
            if (!next) return;
            setHex(next);
            setColor(next);
          }}
        />
        <Input
          dir="ltr"
          value={hex}
          maxLength={7}
          aria-label={t.hex}
          aria-invalid={!isHexValid}
          aria-describedby={isHexValid ? undefined : hexErrorId}
          autoCapitalize="off"
          spellCheck={false}
          className="h-11 min-w-0 font-mono uppercase"
          onChange={event => {
            const value = event.currentTarget.value;
            setHex(value);
            const next = normalizeThemeColor(value);
            if (next) setColor(next);
          }}
        />
        {!isHexValid && <p id={hexErrorId} className="col-span-2 text-xs text-muted-foreground">{t.invalid}</p>}
      </div>

      <div>
        <ColorSlider label={t.hue} value={hue} max={360} unit="°" track={hueTrack}
          onChange={value => setSlider("hue", value)} />
        <ColorSlider label={t.saturation} value={saturation}
          track={`linear-gradient(90deg, hsl(${hue} 0% 50%), hsl(${hue} 100% 50%))`}
          onChange={value => setSlider("saturation", value)} />
        <ColorSlider label={t.lightness} value={lightness}
          track={`linear-gradient(90deg, #000, hsl(${hue} ${saturation}% 50%), #fff)`}
          onChange={value => setSlider("lightness", value)} />
      </div>

      <div className="flex flex-wrap items-center justify-end gap-2">
        <Button type="button" variant="outline" className="min-h-11" onClick={onCancel}>{t.cancel}</Button>
        <Button type="button" className="min-h-11" disabled={!isHexValid} onClick={() => onApply(palette)}>{t.apply}</Button>
      </div>
    </div>
  );
}

export default function CustomThemeEditor({ language, saved, active, onApply }: {
  language: "ar" | "en";
  saved: SiteThemePalette;
  active: boolean;
  onApply: (palette: SiteThemePalette) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const label = labels[language].title;
  return (
    <section className="rounded-xl border border-border bg-card text-card-foreground">
      <button
        ref={trigger}
        type="button"
        aria-expanded={expanded}
        onClick={() => setExpanded(value => !value)}
        className="flex min-h-12 w-full items-center gap-2 rounded-xl px-2.5 py-2 text-start hover:bg-secondary/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
      >
        <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
          <Palette className="size-4" aria-hidden="true" />
        </span>
        <span className="min-w-0 flex-1 text-sm font-bold">{label}</span>
        {active && <Check className="size-4 shrink-0 text-primary" aria-label={language === "ar" ? "مفعّل" : "Active"} />}
        <ChevronDown className={`size-4 shrink-0 text-muted-foreground ${expanded ? "rotate-180" : ""}`} aria-hidden="true" />
      </button>
      {expanded && <CustomThemeForm language={language} saved={saved} onApply={onApply} onCancel={() => {
        setExpanded(false);
        trigger.current?.focus();
      }} />}
    </section>
  );
}
