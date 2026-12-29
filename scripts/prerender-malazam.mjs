import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { topicLabel, bookSchema, crumbs, relatedBooklets, teacherGroups, teacherFor, teacherCopy } from "../src/lib/bookletDiscovery.mjs";
import { bookletHeading, bookletTitle, bookletDescription, bookletRoute, matchesRoute } from "../src/lib/bookletSeo.mjs";
import { loadEnv } from "vite";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const distDir = path.join(projectRoot, "dist");
const catalog = JSON.parse(await readFile(path.join(projectRoot, "src/data/malazamSeo.json"), "utf8"));
const routes = JSON.parse(await readFile(path.join(projectRoot, "src/data/malazamRoutes.json"), "utf8"));
const template = await readFile(path.join(distDir, "malazam/index.html"), "utf8");
const siteUrl = "https://tamyzak.lovable.app";

// Admin-published booklets must be discoverable too, not just the legacy list.
// Use the public API and public metadata only; PDF objects stay private.
const env = { ...loadEnv("production", projectRoot, "VITE_"), ...process.env };
const apiUrl = env.VITE_SUPABASE_URL;
const apiKey = env.VITE_SUPABASE_PUBLISHABLE_KEY || env.VITE_SUPABASE_ANON_KEY;
if (!apiUrl || !apiKey) throw new Error("Missing public Supabase configuration for booklet SEO generation");
const published = [];
for (let offset = 0; ; offset += 1000) {
  const url = new URL("/rest/v1/malazam", apiUrl);
  url.search = new URLSearchParams({ select: "id,name,subject,topic,library_section,cover_path,updated_at", is_published: "eq.true", order: "id.asc", limit: "1000", offset: String(offset) }).toString();
  const response = await fetch(url, { headers: { apikey: apiKey, Authorization: `Bearer ${apiKey}` }, signal: AbortSignal.timeout(20000) });
  if (!response.ok) throw new Error(`Unable to fetch published booklet metadata (HTTP ${response.status})`);
  const batch = await response.json();
  if (!Array.isArray(batch)) throw new Error("Invalid published booklet metadata response");
  published.push(...batch);
  if (batch.length < 1000) break;
}
const publishedPath = (item) => {
  const slug = item.name.normalize("NFKC").trim().toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-+|-+$/g, "").slice(0, 110) || "malzama";
  return `/malazam/file/${item.id}/${encodeURIComponent(slug)}/`;
};
const publishedCards = published.map((item) => ({ ...item, title: item.name, href: publishedPath(item), description: topicLabel(item) }));
const groups = teacherGroups(publishedCards);
const coverFor = item => item.cover_path ? new URL("/storage/v1/object/public/malazam-covers/" +
  item.cover_path.split("/").map(encodeURIComponent).join("/"), apiUrl).href : undefined;
const sectionQuery = (item) => item.library_section === "marked_book" ? "?section=marked-books" : item.library_section === "curriculum_book" ? "?section=curriculum-books" : "";
const escapeHtml = (value) => String(value)
  .replaceAll("&", "&amp;")
  .replaceAll("<", "&lt;")
  .replaceAll(">", "&gt;")
  .replaceAll('"', "&quot;")
  .replaceAll("'", "&#39;");

const staticStyles = `
  <style>
    .seo-shell{min-height:100vh;background:hsl(var(--background));color:hsl(var(--foreground));font-family:Cairo,Arial,sans-serif;padding:64px 20px;direction:rtl}
    .seo-wrap{max-width:960px;margin:auto}.seo-badge{color:hsl(var(--primary));font-weight:700}.seo-shell h1{font-size:clamp(2rem,6vw,4rem);line-height:1.25;margin:16px 0}.seo-shell p{color:hsl(var(--muted-foreground));line-height:2;max-width:760px}
    .seo-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:14px;margin-top:32px}.seo-card{display:block;color:inherit;text-decoration:none;border:1px solid hsl(var(--border));border-radius:22px;padding:20px;background:hsl(var(--card))}.seo-card:hover{border-color:hsl(var(--primary))}.seo-card small{display:block;color:hsl(var(--muted-foreground));margin-top:8px;line-height:1.7}.seo-cta{display:inline-block;margin-top:26px;background:hsl(var(--primary));color:hsl(var(--primary-foreground));text-decoration:none;padding:13px 24px;border-radius:14px;font-weight:700}
    .seo-shell nav a{display:inline-block;padding:12px 6px;color:hsl(var(--primary));text-decoration:underline}
    .seo-shell img{width:min(100%,280px);height:340px;object-fit:contain}.seo-wrap{overflow-wrap:anywhere}
  </style>`;

const categoryFor = (item) => catalog.categories.find((category) => category.slug === item.subject);

function renderCards(entries) {
  return entries.map((entry) => `
    <a class="seo-card" href="${escapeHtml(entry.href ?? `/malazam/${entry.slug}/`)}">
      <strong>${escapeHtml(entry.name ?? entry.title)}</strong>
      <small>${escapeHtml(entry.description)}</small>
    </a>`).join("");
}

function teacherLinks(subject) {
  const list = groups.filter(g => !subject || g.subject === subject);
  if (!list.length) return "";
  return '<nav aria-label="ملازم الأساتذة"><h2>ملازم حسب الأستاذ</h2>' +
    list.map(g => `<a href="${g.path}">${escapeHtml(g.name)} (${g.entries.length})</a>`).join(" ") + "</nav>";
}

function pageData(resource) {
  if (!resource) {
    return {
      path: "/malazam/",
      title: "ملازم السادس العلمي 2027 PDF | تميزك",
      description: "تصفح ملازم السادس العلمي 2027 لجميع المواد والأساتذة في العراق، واقرأ الملفات وحمّلها بحساب تميّزك.",
      body: `<span class="seo-badge">منصة تميزك التعليمية</span><h1>ملازم السادس العلمي 2027 PDF</h1><p>اختر المادة أو الملزمة التي تبحث عنها. جمعنا روابط الملازم وملفات الدراسة والمراجعة في صفحات واضحة وسريعة لطلاب السادس العلمي في العراق.</p><h2>الملازم حسب المادة</h2><div class="seo-grid">${renderCards(catalog.categories)}</div>${teacherLinks()}<h2>الملازم المنشورة</h2><div class="seo-grid">${renderCards(publishedCards)}</div>`,
    };
  }

  if (resource.kind === "category") {
    const items = publishedCards.filter((item) => item.subject === resource.slug);
    return {
      path: `/malazam/${resource.slug}/`,
      trail: crumbs(resource),
      noindex: !items.length,
      title: `${resource.title} | تميزك`,
      description: resource.description,
      body: `<a class="seo-badge" href="/malazam/">الملازم</a><h1>${escapeHtml(resource.title)}</h1><p>${escapeHtml(resource.description)}</p>${teacherLinks(resource.slug)}${items.length ? `<h2>ملازم ${escapeHtml(resource.name)}</h2><div class="seo-grid">${renderCards(items)}</div>` : ""}`,
    };
  }

  const route = bookletRoute(routes, null, resource);
  const category = categoryFor(resource);
  const alternatives = (route?.alternatives ?? []).flatMap(id =>
    publishedCards.filter(entry => entry.id === id && entry.subject === resource.subject && entry.library_section === "malazam"));
  const description = "هذا الإصدار غير متاح حالياً. تگدر تختار من الملفات المنشورة أدناه.";
  return {
    path: `/malazam/${resource.slug}/`,
    title: `${resource.title} PDF | تميزك`,
    description,
    noindex: true,
    body: `<a class="seo-badge" href="/malazam/${escapeHtml(category.slug)}/">ملازم ${escapeHtml(category.name)}</a><h1>${escapeHtml(resource.title)}</h1><p>${description}</p>${alternatives.length ? `<h2>ملفات بديلة من نفس المادة</h2><div class="seo-grid">${renderCards(alternatives)}</div>` : ""}`,
  };
}

function buildHtml(data) {
  const canonical = `${siteUrl}${data.path}`;
  const trail = data.trail ?? crumbs();
  const schema = bookSchema({ ...data, site: siteUrl, name: data.heading ?? data.title.replace(" | تميزك", ""), trail });
  const nav = trail.length < 2 ? "" : '<nav aria-label="مسار التصفح">' +
    trail.slice(0, -1).map(link => `<a href="${escapeHtml(link.path)}">${escapeHtml(link.name)}</a>`).join(" / ") + "</nav>";
  const image = escapeHtml(data.image ?? siteUrl + "/tamayzak-social.jpg");

  const robots = data.noindex ? '<meta data-rh="true" name="robots" content="noindex, follow">' : "";
  const html = template
    .replace(/<meta property="og:image"[^>]*>/, () => `<meta data-rh="true" property="og:image" content="${image}">`)
    .replace(/<title>[^<]*<\/title>/, () => `<title>${escapeHtml(data.title)}</title>`)
    .replace(/<meta\s+(?:data-rh="true"\s+)?name="description"\s+content="[^"]*"\s*\/?\s*>/, () => `<meta data-rh="true" name="description" content="${escapeHtml(data.description)}">`)
    .replace("</head>", () => `${robots}<link data-rh="true" rel="canonical" href="${canonical}"><meta data-rh="true" property="og:title" content="${escapeHtml(data.title)}"><meta data-rh="true" property="og:description" content="${escapeHtml(data.description)}"><meta data-rh="true" property="og:url" content="${canonical}"><meta data-rh="true" name="twitter:title" content="${escapeHtml(data.title)}"><meta data-rh="true" name="twitter:description" content="${escapeHtml(data.description)}">${staticStyles}<script data-rh="true" type="application/ld+json">${schema}</script></head>`)
    .replace('<div id="root"></div>', () => `<div id="root"><main class="seo-shell"><div class="seo-wrap">${nav}${data.body}</div></main></div>`);
  return html;
}

const pages = [
  pageData(null),
  ...catalog.categories.map((category) => pageData({ ...category, kind: "category" })),
  ...groups.map(group => {
    const category = categoryFor(group);
    const { heading, description } = teacherCopy(group, category.name);
    return {
      path: group.path, heading, title: heading + " | تميزك", description,
      entries: group.entries, trail: crumbs(category, group),
      body: `<h1>${escapeHtml(heading)}</h1><p>${escapeHtml(description)}</p><div class="seo-grid">${renderCards(group.entries)}</div>`,
    };
  }),
  ...published.map((item) => {
    const category = categoryFor(item);
    const label = category?.name ?? (item.subject || "ملازم السادس العلمي");
    const description = bookletDescription(item, label);
    const related = relatedBooklets(item, publishedCards);
    const teacher = teacherFor(item);
    const group = groups.find(t => t.slug === teacher?.slug);
    const heading = bookletHeading(item, label);
    const image = coverFor(item);
    const href = publishedPath(item);
    return {
      path: href, heading, item, subject: label, image, updatedAt: item.updated_at,
      title: bookletTitle(item, label), description,
      trail: crumbs(category, group, { name: heading, path: href }),
      body: `<h1>${escapeHtml(heading)}</h1><p>${escapeHtml(description)}</p>
        ${image ? `<img src="${escapeHtml(image)}" alt="غلاف ${escapeHtml(item.name)}" width="280" height="340" fetchpriority="high">` : ""}
        <dl><dt>المادة</dt><dd>${escapeHtml(label)}</dd><dt>الموضوع</dt><dd>${escapeHtml(topicLabel(item))}</dd><dt>نوع الملف</dt><dd>PDF</dd></dl>
        <p>سجّل دخولك بحساب تميّزك لقراءة الملف وتحميله وحفظه.</p>
        ${group ? `<a class="seo-cta" href="${group.path}">كل ملازم ${escapeHtml(group.name)}</a>` : ""}
        ${category ? `<a class="seo-cta" href="/malazam/${escapeHtml(category.slug)}/${sectionQuery(item)}">تصفح ملفات ${escapeHtml(label)}</a>` : ""}
        ${related.length ? `<h2>ملفات ذات صلة</h2><div class="seo-grid">${renderCards(related)}</div>` : ""}`,
    };
  }),
];

// Keep incoming links working, but advertise only actual published destinations.
const aliases = [];
function addAlias(source, route) {
  const target = published.find(item => matchesRoute(item, route));
  if (!target) return false;
  const href = publishedPath(target);
  aliases.push({ source, href });
  return true;
}
for (const item of catalog.items) {
  const route = bookletRoute(routes, null, item);
  if (!route?.target || !addAlias(`/malazam/${item.slug}/`, route)) {
    pages.push(pageData(item));
  }
}
for (const route of routes.retired) {
  if (!published.some(item => item.id === route.id)) {
    addAlias(`/malazam/file/${route.id}/${encodeURIComponent(route.slug)}/`, route);
  }
}
for (const { source, href } of aliases) {
  const dest = path.join(distDir, decodeURIComponent(source.slice(1)));
  const target = pages.find(page => page.path === href);
  if (!target || href === source) throw new Error("Invalid booklet alias");
  await mkdir(dest, { recursive: true });
  // Serve the same public metadata even to clients without JavaScript.
  const html = buildHtml(target).replace('<script src="/tamayzak-domain-redirect.js"', () =>
    `<script data-booklet-target="${escapeHtml(href)}" src="/tamayzak-domain-redirect.js"`);
  if (!html.includes('data-booklet-target=')) throw new Error("Missing domain script in booklet template");
  await writeFile(path.join(dest, "index.html"), html);
}

for (const page of pages) {
  // URLs encode Arabic names; the web server decodes them before disk lookup.
  const relative = decodeURIComponent(page.path.slice(1));
  const outputDir = path.join(distDir, relative);
  await mkdir(outputDir, { recursive: true });
  await writeFile(path.join(outputDir, "index.html"), buildHtml(page));
}

const sitemapPath = path.join(distDir, "sitemap.xml");
let sitemap = await readFile(sitemapPath, "utf8");
// Rebuild the whole library subset, including when a category becomes empty.
sitemap = sitemap.replace(/<url>\s*<loc>https:\/\/tamyzak\.lovable\.app\/malazam\/[^<]*<\/loc>[\s\S]*?<\/url>\s*/g, "");
const missingUrls = pages
  .filter(page => !page.noindex)
  .filter((page) => !sitemap.includes(`<loc>${siteUrl}${page.path}</loc>`))
  .map((page) => `  <url>\n    <loc>${siteUrl}${page.path}</loc>${page.updatedAt ? "\n    <lastmod>" + new Date(page.updatedAt).toISOString() + "</lastmod>" : ""}\n    <changefreq>weekly</changefreq>\n    <priority>0.8</priority>\n  </url>`)
  .join("\n");
if (missingUrls) sitemap = sitemap.replace("</urlset>", `${missingUrls}\n</urlset>`);
await writeFile(sitemapPath, sitemap);

console.log(`Pre-rendered ${pages.length} Al-Malazam SEO pages.`);
