// Permanent catalogue identity. Koki (16) and Samar (17) retain their
// existing gated IDs; the champagne character is a separate female option.
export const CHAMPAGNE_GOWN_VARIANT = 18 as const;
export const CHAMPAGNE_GOWN_NAME = { ar: "شخصية بفستان شامبانيا", en: "Champagne gown character" } as const;

export function isChampagneGown(gender: string | null | undefined, variant: number | null | undefined) {
  return gender === "female" && variant === CHAMPAGNE_GOWN_VARIANT;
}
