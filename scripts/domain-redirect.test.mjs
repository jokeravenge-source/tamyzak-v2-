import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { runInNewContext } from "node:vm";

const script = await readFile(new URL("../public/tamayzak-domain-redirect.js", import.meta.url), "utf8");

function visit(href, { session = new Map(), installed = false, standalone = false,
  userAgent = "Chrome", timer, blockedStorage = false } = {}) {
  const redirects = [];
  const location = new URL(href);
  location.replace = url => redirects.push(url);
  const window = {
    location,
    matchMedia: () => ({ matches: installed }),
    localStorage: { getItem: () => timer ?? null },
    sessionStorage: {
      getItem: key => session.get(key) ?? null,
      setItem(key, value) {
        if (blockedStorage) throw new Error("Unavailable storage");
        session.set(key, value);
      },
    },
  };
  window.top = window.self = window;
  runInNewContext(script, { window, document: { currentScript: null, querySelector: () => ({}) }, navigator: { userAgent, standalone }, URL, URLSearchParams });
  return redirects;
}

test("redirects both custom hosts and preserves a bookmarked page, query and fragment", () => {
  for (const host of ["tamyazak.site", "www.tamyazak.site"]) {
    assert.deepEqual(visit(`https://${host}/room?code=37ECJK#today`),
      ["https://tamyzak.lovable.app/room?code=37ECJK#today"]);
  }
  assert.deepEqual(visit("https://tamyazak.site//outside.example/tools"),
    ["https://tamyzak.lovable.app//outside.example/tools"]);
  assert.deepEqual(visit("https://tamyzak.lovable.app/"), []);
});

test("loads the redirect on every public HTML entry page", async () => {
  for (const path of ["index.html", "malazam/index.html", "public/physics-lab-3d/index.html"]) {
    const html = await readFile(new URL(`../${path}`, import.meta.url), "utf8");
    assert.ok(html.includes('src="/tamayzak-domain-redirect.js"'), path);
  }
});

test("stops if the host redirects back and skips navigation when storage cannot guard it", () => {
  const session = new Map();
  assert.deepEqual(visit("https://tamyazak.site/tools/", { session }), ["https://tamyzak.lovable.app/tools/"]);
  assert.deepEqual(visit("https://tamyazak.site/tools", { session }), []);
  assert.deepEqual(visit("https://tamyazak.site/mcq", { session }), ["https://tamyzak.lovable.app/mcq"]);
  assert.deepEqual(visit("https://tamyazak.site/", { blockedStorage: true }), []);
});

test("keeps installed apps, an active study timer and login callbacks on their own origin", () => {
  const home = "https://tamyazak.site/";
  for (const options of [
    { installed: true }, { standalone: true },
    { userAgent: "Mozilla/5.0 (Linux; Android 16; Pixel 9; wv) AppleWebKit/537.36" },
    { timer: JSON.stringify({ started: true, timerId: "fixture-timer" }) },
  ]) assert.deepEqual(visit(home, options), []);

  for (const path of ["reset-password", "android-login.html", "~oauth/initiate",
    "?code=fixture", "auth/callback?code=fixture", "#access_token=fixture&refresh_token=fixture"]) {
    assert.deepEqual(visit(home + path), []);
  }
});
