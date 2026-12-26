// Safe, read-only deep links for the summaries catalogue. Invalid parameters
// fall back to the normal catalogue; no URL parameter grants file access.
const summaryUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export function parseSummaryDeepLink<T extends string>(search: string, allowedSubjects: readonly T[]) {
  const params = new URLSearchParams(search);
  const subject = params.get("subject");
  const summary = params.get("summary");
  const filter = allowedSubjects.find(code => code === subject) ?? "all" as const;
  const selectedId = summary && summaryUuid.test(summary) ? summary.toLowerCase() : null;
  const query = (params.get("q") ?? "").replace(/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g, " ").trim().slice(0, 80);
  // Explicit file takes precedence over a stale search.
  return { filter, selectedId, query: selectedId ? "" : query };
}
