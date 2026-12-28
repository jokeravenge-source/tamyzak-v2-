import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadEnv } from "vite";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const distDir = path.join(projectRoot, "dist");
const catalog = JSON.parse(await readFile(path.join(projectRoot, "src/data/malazamSeo.json"), "utf8"));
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
  url.search = new URLSearchParams({ select: "id,name,subject,topic,library_section", is_published: "eq.true", order: "id.asc", limit: "1000", offset: String(offset) }).toString();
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
const publishedCards = published.map((item) => ({ ...item, title: item.name, href: publishedPath(item), description: item.topic }));
const sectionQuery = (item) => item.library_section === "marked_book" ? "?section=marked-books" : item.library_section === "curriculum_book" ? "?section=curriculum-books" : "";
const resourceLabel = (item) => item.library_section === "marked_book" ? "كتاب مؤشّر" : item.library_section === "curriculum_book" ? "كتاب منهج" : "ملزمة دراسية";
const detailTitle = (item, label) => `${item.name} | ${label} - السادس العلمي PDF | تميزك`;
const detailDescription = (item, label) => `${item.name} — ${resourceLabel(item)} ضمن ${label}${item.topic ? `، ${item.topic}` : ""} للسادس العلمي في العراق. القراءة والتحميل بحساب تميّزك.`;

const escapeHtml = (value) => String(value)
  .replaceAll("&", "&amp;")
  .replaceAll("<", "&lt;")
  .replaceAll(">", "&gt;")
  .replaceAll('"', "&quot;")
  .replaceAll("'", "&#39;");

const staticStyles = `
  <style>
    .seo-shell{min-height:100vh;background:#0b1020;color:#f8fafc;font-family:Cairo,Arial,sans-serif;padding:64px 20px;direction:rtl}
    .seo-wrap{max-width:960px;margin:auto}.seo-badge{color:#a78bfa;font-weight:700}.seo-shell h1{font-size:clamp(2rem,6vw,4rem);line-height:1.25;margin:16px 0}.seo-shell p{color:#cbd5e1;line-height:2;max-width:760px}
    .seo-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:14px;margin-top:32px}.seo-card{display:block;color:#f8fafc;text-decoration:none;border:1px solid #334155;border-radius:18px;padding:20px;background:#151c35}.seo-card:hover{border-color:#8b5cf6}.seo-card small{display:block;color:#94a3b8;margin-top:8px;line-height:1.7}.seo-cta{display:inline-block;margin-top:26px;background:#8b5cf6;color:white;text-decoration:none;padding:13px 24px;border-radius:14px;font-weight:700}
  </style>`;

const categoryFor = (item) => catalog.categories.find((category) => category.slug === item.subject);

function renderCards(entries) {
  return entries.map((entry) => `
    <a class="seo-card" href="${escapeHtml(entry.href ?? `/malazam/${entry.slug}/`)}">
      <strong>${escapeHtml(entry.name ?? entry.title)}</strong>
      <small>${escapeHtml(entry.description)}</small>
    </a>`).join("");
}

function pageData(resource) {
  if (!resource) {
    return {
      path: "/malazam/",
      title: "ملازم السادس العلمي 2027 PDF | تميزك",
      description: "تصفح ملازم السادس العلمي 2027 لجميع المواد والأساتذة في العراق، واقرأ الملفات وحمّلها بحساب تميّزك.",
      body: `<span class="seo-badge">منصة تميزك التعليمية</span><h1>ملازم السادس العلمي 2027 PDF</h1><p>اختر المادة أو الملزمة التي تبحث عنها. جمعنا روابط الملازم وملفات الدراسة والمراجعة في صفحات واضحة وسريعة لطلاب السادس العلمي في العراق.</p><h2>الملازم حسب المادة</h2><div class="seo-grid">${renderCards(catalog.categories)}</div><h2>الملازم المنشورة</h2><div class="seo-grid">${renderCards(publishedCards)}</div><h2>ملازم مختارة</h2><div class="seo-grid">${renderCards(catalog.items)}</div>`,
      schemaType: "CollectionPage",
    };
  }

  if (resource.kind === "category") {
    const items = [...publishedCards, ...catalog.items].filter((item) => item.subject === resource.slug);
    return {
      path: `/malazam/${resource.slug}/`,
      title: `${resource.title} | تميزك`,
      description: resource.description,
      body: `<a class="seo-badge" href="/malazam/">الملازم</a><h1>${escapeHtml(resource.title)}</h1><p>${escapeHtml(resource.description)}</p><a class="seo-cta" href="${escapeHtml(resource.telegramUrl)}">افتح ملفات ${escapeHtml(resource.name)}</a>${items.length ? `<h2>ملازم ${escapeHtml(resource.name)}</h2><div class="seo-grid">${renderCards(items)}</div>` : ""}`,
      schemaType: "CollectionPage",
    };
  }

  const category = categoryFor(resource);
  const related = catalog.items.filter((item) => item.subject === resource.subject && item.slug !== resource.slug);
  return {
    path: `/malazam/${resource.slug}/`,
    title: `${resource.title} PDF | تميزك`,
    description: resource.description,
    body: `<a class="seo-badge" href="/malazam/${escapeHtml(category.slug)}/">ملازم ${escapeHtml(category.name)}</a><h1>${escapeHtml(resource.title)}</h1><p>${escapeHtml(resource.description)}</p>${resource.teacher ? `<p>إعداد: <strong>${escapeHtml(resource.teacher)}</strong></p>` : ""}<a class="seo-cta" href="${escapeHtml(category.telegramUrl)}">افتح ملفات ${escapeHtml(category.name)}</a>${related.length ? `<h2>ملازم مشابهة</h2><div class="seo-grid">${renderCards(related)}</div>` : ""}`,
    schemaType: "LearningResource",
    teacher: resource.teacher,
  };
}

function buildHtml(data) {
  const canonical = `${siteUrl}${data.path}`;
  const schema = {
    "@context": "https://schema.org",
    "@type": data.schemaType,
    name: data.title.replace(" | تميزك", ""),
    description: data.description,
    url: canonical,
    inLanguage: "ar",
    educationalLevel: "السادس العلمي",
    provider: { "@type": "Organization", name: "تميزك", url: `${siteUrl}/` },
    ...(data.teacher ? { author: { "@type": "Person", name: data.teacher } } : {}),
  };

  let html = template
    .replace(/<title>[^<]*<\/title>/, () => `<title>${escapeHtml(data.title)}</title>`)
    .replace(/<meta\s+(?:data-rh="true"\s+)?name="description"\s+content="[^"]*"\s*\/?\s*>/, () => `<meta data-rh="true" name="description" content="${escapeHtml(data.description)}">`)
    .replace("</head>", () => `<link data-rh="true" rel="canonical" href="${canonical}"><meta data-rh="true" property="og:title" content="${escapeHtml(data.title)}"><meta data-rh="true" property="og:description" content="${escapeHtml(data.description)}"><meta data-rh="true" property="og:url" content="${canonical}"><meta data-rh="true" name="twitter:title" content="${escapeHtml(data.title)}"><meta data-rh="true" name="twitter:description" content="${escapeHtml(data.description)}">${staticStyles}<script data-rh="true" type="application/ld+json">${JSON.stringify(schema).replaceAll("<", "\\u003c")}</script></head>`)
    .replace('<div id="root"></div>', () => `<div id="root"><main class="seo-shell"><div class="seo-wrap">${data.body}</div></main></div>`);
  return html;
}

const pages = [
  pageData(null),
  ...catalog.categories.map((category) => pageData({ ...category, kind: "category" })),
  ...catalog.items.map((item) => pageData({ ...item, kind: "item" })),
  ...published.map((item) => {
    const category = categoryFor(item);
    const label = category?.name ?? (item.subject || "ملازم السادس العلمي");
    const description = detailDescription(item, label);
    const related = publishedCards.filter((entry) => entry.id !== item.id && entry.subject === item.subject && entry.library_section === item.library_section).slice(0, 8);
    return {
      path: publishedPath(item),
      title: detailTitle(item, label),
      description,
      schemaType: "LearningResource",
      body: `<a class="seo-badge" href="/malazam/">بنك الملازم — تميزك</a><h1>${escapeHtml(item.name)}</h1><p>${escapeHtml(description)}</p><dl><dt>المادة</dt><dd>${escapeHtml(label)}</dd><dt>الموضوع</dt><dd>${escapeHtml(item.topic)}</dd><dt>نوع الملف</dt><dd>PDF</dd></dl><p>سجّل دخولك بحساب تميّزك لقراءة الملف وتحميله وحفظه.</p>${category ? `<a class="seo-cta" href="/malazam/${escapeHtml(category.slug)}/${sectionQuery(item)}">تصفح ملفات ${escapeHtml(label)}</a>` : ""}${related.length ? `<h2>ملفات ذات صلة</h2><div class="seo-grid">${renderCards(related)}</div>` : ""}`,
    };
  }),
];

for (const page of pages) {
  // URLs encode Arabic names; the web server decodes them before disk lookup.
  const relative = decodeURIComponent(page.path.slice(1));
  const outputDir = path.join(distDir, relative);
  await mkdir(outputDir, { recursive: true });
  await writeFile(path.join(outputDir, "index.html"), buildHtml(page));
}

const sitemapPath = path.join(distDir, "sitemap.xml");
let sitemap = await readFile(sitemapPath, "utf8");
const missingUrls = pages
  .filter((page) => !sitemap.includes(`<loc>${siteUrl}${page.path}</loc>`))
  .map((page) => `  <url>\n    <loc>${siteUrl}${page.path}</loc>\n    <changefreq>weekly</changefreq>\n    <priority>0.8</priority>\n  </url>`)
  .join("\n");
if (missingUrls) sitemap = sitemap.replace("</urlset>", `${missingUrls}\n</urlset>`);
await writeFile(sitemapPath, sitemap);

console.log(`Pre-rendered ${pages.length} Al-Malazam SEO pages.`);
