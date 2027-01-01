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

test("redirects the former host and www and preserves a bookmarked page, query and fragment", () => {
  for (const host of ["tamyzak.lovable.app", "www.tamyazak.site"]) {
    assert.deepEqual(visit(`https://${host}/room?code=37ECJK#today`),
      ["https://tamyazak.site/room?code=37ECJK#today"]);
  }
  assert.deepEqual(visit("https://tamyzak.lovable.app//outside.example/tools"),
    ["https://tamyazak.site//outside.example/tools"]);
  assert.deepEqual(visit("https://tamyazak.site/"), []);
});

test("loads the redirect on every public HTML entry page", async () => {
  for (const path of ["index.html", "malazam/index.html", "public/physics-lab-3d/index.html"]) {
    const html = await readFile(new URL(`../${path}`, import.meta.url), "utf8");
    assert.ok(html.includes('src="/tamayzak-domain-redirect.js?v=2"'), path);
  }
});

test("stops if the host redirects back and skips navigation when storage cannot guard it", () => {
  const session = new Map();
  assert.deepEqual(visit("https://tamyzak.lovable.app/tools/", { session }), ["https://tamyazak.site/tools/"]);
  assert.deepEqual(visit("https://tamyzak.lovable.app/tools", { session }), []);
  assert.deepEqual(visit("https://tamyzak.lovable.app/mcq", { session }), ["https://tamyazak.site/mcq"]);
  assert.deepEqual(visit("https://tamyzak.lovable.app/", { blockedStorage: true }), []);
});

test("keeps installed apps, an active study timer and login callbacks on their own origin", () => {
  const home = "https://tamyzak.lovable.app/";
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

test("all sitemap paths stay on the primary and keep their path when migrating", async () => {
  const read = path => readFile(new URL("../" + path, import.meta.url), "utf8");
  const primary = "https://tamyazak.site";
  assert.ok((await read("public/robots.txt")).includes("Sitemap: " + primary + "/sitemap.xml"));
  for (const file of ["index.html", "malazam/index.html", "src/lib/siteUrl.ts", "scripts/prerender-malazam.mjs"]) {
    const text = await read(file);
    assert.ok(text.includes(primary) && !text.includes("tamyzak.lovable.app"), file);
  }
  const urls = [...(await read("public/sitemap.xml")).matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]);
  assert.ok(urls.length && new Set(urls).size === urls.length);
  urls.push(primary + "/malazam/teacher/physics-%D8%AF/?utm_source=google#page=4");
  for (const url of urls) {
    assert.equal(new URL(url).origin, primary);
    assert.deepEqual(visit(url), []);
    for (const alias of ["https://www.tamyazak.site", "https://tamyzak.lovable.app"]) {
      assert.deepEqual(visit(url.replace(primary, alias)), [url]);
    }
  }
});
