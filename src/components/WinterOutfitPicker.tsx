import { useState } from "react";
import { Shirt, Snowflake } from "lucide-react";
import { getWinterOutfitPreference, WinterOutfitArt, winterOutfits, type WinterOutfit, type WinterOutfitPreference } from "./CharacterWinterOutfit";

const styles = Object.keys(winterOutfits) as WinterOutfit[];

export default function WinterOutfitPicker({ language, value, onChange }: {
  language: "ar" | "en";
  value: WinterOutfitPreference | undefined;
  onChange: (value: WinterOutfitPreference) => Promise<void>;
}) {
  const [saving, setSaving] = useState(false);
  const ar = language === "ar";
  const options = [
    { value: null, label: ar ? "تلقائي مع الثيم" : "Match the theme" },
    ...styles.map(style => ({ value: style, label: winterOutfits[style][language] })),
    { value: "regular" as const, label: ar ? "اللبس الأصلي" : "Original outfit" },
  ];
  const selected = getWinterOutfitPreference(value);

  return (
    <fieldset dir={ar ? "rtl" : "ltr"} className="min-w-0" disabled={saving}>
      <legend className="mb-2 text-sm font-bold text-foreground">{ar ? "ملابس الشخصية" : "Character outfits"}</legend>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {options.map(({ value: choice, label }) => (
          <button key={choice ?? "auto"} type="button" aria-pressed={selected === choice}
            onClick={async () => {
              if (selected === choice) return;
              setSaving(true);
              try {
                await onChange(choice);
              } finally {
                setSaving(false);
              }
            }}
            className={`flex min-h-24 min-w-0 flex-col items-center gap-2 rounded-2xl border px-2 py-2.5 text-center text-xs font-bold leading-tight text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary motion-safe:transition-colors ${selected === choice
              ? "border-primary bg-primary/10" : "border-border bg-card hover:border-primary/50"}`}>
            {/* A fixed frame keeps image intrinsic dimensions out of the label's layout. */}
            <span aria-hidden="true" className="relative flex h-11 w-12 shrink-0 items-center justify-center overflow-hidden text-primary">
              {choice === null ? <Snowflake className="size-6" />
                : choice === "regular" ? <Shirt className="size-6" />
                  : <span className="absolute inset-0.5"><WinterOutfitArt outfit={choice} className="h-full w-full" /></span>}
            </span>
            <span className="w-full min-w-0 break-words">{label}</span>
          </button>
        ))}
      </div>
    </fieldset>
  );
}
