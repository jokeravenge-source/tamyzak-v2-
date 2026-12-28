// Run with node --test scripts/check-booklet-seo.mjs
import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { readFileSync } from "node:fs";
import { bookletRoute, matchesRoute, bookletTitle } from "../src/lib/bookletSeo.mjs";
const read = file => readFileSync(new URL("../" + file, import.meta.url), "utf8");
const routes = JSON.parse(read("src/data/malazamRoutes.json"));
const catalog = JSON.parse(read("src/data/malazamSeo.json"));
const script = read("public/tamayzak-domain-redirect.js");
const host = "https://tamyzak.lovable.app";
function run(path, { target, timer, app, origin = host } = {}) {
  const location = new URL(path, origin);
  let redirect, canonical;
  location.replace = url => { redirect = url; };
  const window = {
    location, history: { replaceState: (_, __, next) => { location.href = new URL(next, location).href; } },
    localStorage: { getItem: () => timer ? '{"started":true,"timerId":"local"}' : null },
    sessionStorage: { getItem: () => null, setItem() {} },
  };
  window.top = window.self = window;
  const document = {
    currentScript: { getAttribute: () => target },
    querySelector: () => null,
    createElement: () => ({ setAttribute() {} }),
    head: { appendChild: link => { canonical = link.href; } },
  };
  vm.runInNewContext(script, { window, document, navigator: { standalone: app, userAgent: "" }, URL, URLSearchParams });
  return { canonical, redirect, href: location.href };
}

test("retired IDs only resolve to the curated published section and subject", () => {
  for (const row of routes.retired) {
    const item = { id: row.target, subject: row.subject, library_section: "malazam" };
    assert.equal(bookletRoute(routes, row.id, null).target, row.target);
    assert.ok(matchesRoute(item, row));
    assert.ok(!matchesRoute(null, row));
    assert.ok(!matchesRoute({...item, subject:"other"}, row));
    assert.ok(!matchesRoute({...item, library_section:"marked_book"}, row));
    assert.equal(bookletRoute(routes, row.target, null), undefined);
  }
});
test("all legacy pages declare a single destination or labeled alternatives", () => {
  for (const item of catalog.items) {
    const route = bookletRoute(routes, null, item);
    assert.equal(route.subject, item.subject);
    assert.ok(Boolean(route.target) !== Boolean(route.alternatives.length));
  }
  assert.ok(bookletTitle({name:"الفصل الأول"}, "الفيزياء").includes("الفيزياء"));
});
test("redirect normalizes an alias without losing query or hash", () => {
  const target = "/malazam/file/" + routes.retired[0].target + "/%D8%AA/";
  const path = "/malazam/old/?utm_source=google#page";
  assert.equal(run(path,{target}).href,host+target+"?utm_source=google#page");
  assert.equal(run(path,{target,origin:"https://www.tamyazak.site"}).redirect,host+target+"?utm_source=google#page");
  assert.equal(run(path,{target:"//example.org"}).href, host+path);
});
test("canonical only for home and protected routes remain on their own origin", () => {
  assert.equal(run("/?utm_source=test").canonical, host+"/");
  assert.equal(run("/tools").canonical, undefined);
  const origin = "https://tamyazak.site";
  for (const path of ["/?code=token", "/auth/callback", "/~oauth/initiate", "/#access_token=x", "/android-login.html"]) {
    assert.equal(run(path,{origin}).redirect,undefined);
  }
  assert.equal(run("/",{timer:true, origin}).redirect,undefined);
  assert.equal(run("/",{app:true, origin}).redirect,undefined);
});
