(() => {
  const { hostname, pathname, search, hash } = window.location;
  if (hostname !== "tamyazak.site" && hostname !== "www.tamyazak.site") return;
  if (window.top !== window.self) return;

  // Installed apps and the Android OAuth broker rely on the current origin.
  if (navigator.standalone || window.matchMedia?.("(display-mode: standalone)").matches ||
    /\bAndroid\b[^)]*;\s*wv\)/i.test(navigator.userAgent) ||
    /^\/(?:reset-password|auth|~oauth)(?:\/|$)/.test(pathname) || pathname === "/android-login.html") return;

  const query = new URLSearchParams(search);
  const fragment = new URLSearchParams(hash.slice(1));
  const authFields = ["access_token", "refresh_token", "provider_token", "provider_refresh_token",
    "id_token", "token_hash", "error", "error_code", "error_description"];
  if (authFields.some(key => query.has(key) || fragment.has(key)) ||
    (query.has("code") && (pathname === "/" || query.has("state")))) return;

  // A study timer belongs to this browser origin until it has been saved.
  try {
    const timer = JSON.parse(window.localStorage.getItem("study_session_state_v1") ?? "null");
    if (timer?.started === true && typeof timer.timerId === "string") return;
  } catch { /* Ignore an unavailable or invalid local timer snapshot. */ }

  const destination = new URL("https://tamyzak.lovable.app");
  destination.pathname = pathname;
  destination.search = search;
  destination.hash = hash;

  // A host-level redirect back to the same page must stop after one attempt.
  const attemptKey = `tamayzak:lovable-redirect:${pathname.replace(/\/+$/, "")}${search}${hash}`;
  try {
    if (window.sessionStorage.getItem(attemptKey)) return;
    window.sessionStorage.setItem(attemptKey, "1");
  } catch { return; }
  window.location.replace(destination.href);
})();
