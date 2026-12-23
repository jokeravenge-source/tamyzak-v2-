/** Keep the server's places authoritative; a tied podium would imply a false winner. */
export function splitEidiytakStandings<T extends { place: number }>(rows: readonly T[], tiedFirst = false) {
  const top = rows.filter(row => row.place >= 1 && row.place <= 3);
  const duplicatePlace = new Set(top.map(row => row.place)).size !== top.length;
  if (tiedFirst || duplicatePlace) return { podium: [] as T[], standings: [...rows] };
  return { podium: top, standings: rows.filter(row => row.place < 1 || row.place > 3) };
}
