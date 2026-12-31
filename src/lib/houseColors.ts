export const houses = {
  1: { ar: "الشعلة", en: "Ember", fabric: "#ad2444", trim: "#ffca60" },
  2: { ar: "المدّ", en: "Tide", fabric: "#1546a4", trim: "#8eeaff" },
  3: { ar: "السدرة", en: "Cedar", fabric: "#02614e", trim: "#cafc96" },
  4: { ar: "الشهاب", en: "Comet", fabric: "#64359f", trim: "#ffd0e8" },
} as const;
export type House = keyof typeof houses;
