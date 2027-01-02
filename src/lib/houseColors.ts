// IDs are persisted by the House Cup. Keep the same ID for each team.
export const houses = {
  1: { ar: "غريفندور", en: "Gryffindor", fabric: "#94112a", trim: "#ffcd57", glow: "#fa4652", ink: "#ffe19a" },
  2: { ar: "رافنكلو", en: "Ravenclaw", fabric: "#113e86", trim: "#df9657", glow: "#4190ff", ink: "#ffcd9b" },
  3: { ar: "سليذرين", en: "Slytherin", fabric: "#005239", trim: "#d0dce6", glow: "#18c889", ink: "#e1f2fc" },
  4: { ar: "هافلباف", en: "Hufflepuff", fabric: "#efb31c", trim: "#211e24", glow: "#ffda50", ink: "#ffdf76" },
} as const;
export type House = keyof typeof houses;
export const houseIds = [1, 2, 3, 4] as const satisfies readonly House[];
