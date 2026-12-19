// Until the approved, original illustration is present, omit this catalogue
// entry rather than displaying or saving a placeholder.
const art = import.meta.glob<string>("../assets/character-champagne-gown.webp", {
  eager: true,
  import: "default",
  query: "?url",
});
export const champagneGownArt: string | undefined = Object.values(art)[0];
