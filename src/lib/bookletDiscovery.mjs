// Subject + full name, never a first name or an inferred attribution from the topic.
// Keep stable teacher paths independent of file titles and edition years.
const roster = {
  physics: ["محمد زياد", "دلير الخالدي", "عصام الشمري", "معتز الوادي", "علي فلاح الخاقاني", "سعيد محي تومان", "حيدر ديوان", "حسين محمد"],
  arabic: ["عقيل الزبيدي", "حمزة الجابري"],
  biology: ["نورا الدايني", "ماهر نايف", "محمد العنزي", "حسن فلاح", "سالم ال منصور", "قصي النداوي"],
  chemistry: ["حسين الهاشمي", "أحمد النداوي", "حسين قيس الهاشمي"],
  math: ["قصي العميري", "حيدر عبد الائمة", "حيدر وليد", "أحمد فتحي", "يوسف الجعفري"],
  english: ["سجاد العبيدي", "محمد النداوي", "علي الهاشمي", "محمد العبيدي"],
  french: ["رنا زهير", "عبدالوهاب عبدالكريم", "عثمان النعيمي", "وقاص الطائي", "محمد علي الكناني", "سمر ستار"],
};

const normalize = value => value.normalize("NFKC").replace(/[ـً-ٰٟ]/gu, "")
  .replace(/[أإآٱ]/g,"ا").replace(/[^\p{L}\p{N}]+/gu," ").trim();
const teachers = Object.entries(roster).flatMap(([subject, names]) => names.map(name => {
  const key = normalize(name);
  const slug = subject + "-" + key.replaceAll(" ", "-");
  return { subject, name, key, slug, path: "/malazam/teacher/" + encodeURIComponent(slug) + "/" };
}));

export function teacherFor(item) {
  if (item?.library_section !== "malazam") return undefined;
  const title = " " + normalize(item.name) + " ";
  const matches = teachers.filter(t => t.subject === item.subject && title.includes(" " + t.key + " "));
  return matches.length === 1 ? matches[0] : undefined;
}

export function teacherAt(path) {
  try {
    const slug = decodeURIComponent(path.match(/^\/malazam\/teacher\/([^/]+)\/?$/)?.[1] ?? "");
    return teachers.find(t => t.slug === slug);
  } catch { return undefined; }
}

const ordinals = "الاول الثاني الثالث الرابع الخامس السادس السابع الثامن التاسع العاشر".split(" ");
function order(item) {
  const match = normalize(item.name).match(/(?:الفصل|فصل|الجزء|جزء|يونت) (\S+)/);
  if (!match) return 100;
  const index = ordinals.indexOf(match[1]);
  return index >= 0 ? index + 1 : Number(match[1]) || 99;
}
function byChapter(a,b) {
  return order(a) - order(b) || a.name.localeCompare(b.name, "ar") || a.id.localeCompare(b.id);
}
export function teacherGroups(items) {
  const groups = new Map();
  for (const item of items) {
    const teacher = teacherFor(item);
    if (!teacher) continue;
    if (!groups.has(teacher)) groups.set(teacher, []);
    groups.get(teacher).push(item);
  }
  // Single files already have a dedicated page. Avoid competing thin collections.
  return teachers.flatMap(teacher => {
    const entries = groups.get(teacher);
    return entries?.length >= 2 ? [{ ...teacher, entries: entries.sort(byChapter) }] : [];
  });
}

// Only label unambiguous chapters shared by the Arabic and distinguished curricula.
const chapterTopics = {
  physics: ["المتسعات", "الحث الكهرومغناطيسي", "التيار المتناوب"],
  biology: ["الخلية", "الأنسجة", "التكاثر", "النمو والتكوين الجنيني", "الوراثة"],
};
export function topicLabel(item) {
  const topic = (item.topic ?? "").trim();
  const key = normalize(topic);
  const index = ordinals.findIndex(n => key === "الفصل " + n);
  const label = chapterTopics[item.subject]?.[index];
  return label ? topic + " – " + label : topic;
}

export function teacherCopy(group, subject) {
  const entries = group.entries;
  const year = entries.some(item => /\b2027\b/.test(item.name)) ? " 2027" : "";
  const topics = [...new Set(entries.map(topicLabel)
    .filter(topic => topic && !normalize(topic).includes(group.key) && topic.length < 46))].slice(0, 4);
  const heading = `ملازم ${group.name} في ${subject} للسادس العلمي${year} PDF`;
  const available = topics.length ? "تجد هنا " + topics.join("، ") + "." : "اختر ملف " + group.name + " المناسب لدراستك.";
  return { heading, description: available + " افتح الملزمة للقراءة أو التحميل بحساب تميّزك." };
}

export function relatedBooklets(item, items) {
  const teacher = teacherFor(item);
  const rank = other => (teacher && teacherFor(other) === teacher ? 8 : 0)
    + (item.topic && other.topic === item.topic ? 4 : 0)
    + (item.name.includes("متميزين") === other.name.includes("متميزين") ? 2 : 0)
    + (item.name.includes("مسائل") === other.name.includes("مسائل") ? 1 : 0);
  return items.filter(other => other.id !== item.id && other.subject === item.subject &&
    other.library_section === item.library_section)
    .map(entry => ({ entry, score: rank(entry) }))
    .sort((a,b) => b.score - a.score || byChapter(a.entry,b.entry))
    .slice(0,8).map(row => row.entry);
}

export function crumbs(category, group, current) {
  return [
    {name: "بنك الملازم", path: "/malazam/"},
    ...(category ? [{name: category.name, path: "/malazam/" + category.slug + "/"}] : []),
    ...(group ? [{name: group.name, path: group.path}] : []),
    ...(current ? [current] : []),
  ];
}

export function bookSchema({site, path, name, description, item, subject, image, trail, entries = []}) {
  const teacher = teacherFor(item);
  const page = {
    "@type": item ? ["Book", "LearningResource"] : "CollectionPage",
    url: site + path, name, description,
    provider: {"@type":"Organization", name:"تميّزك", url:site + "/"},
    ...(item ? {
      educationalLevel: "السادس العلمي", encodingFormat: "application/pdf",
      about: [subject, topicLabel(item)].filter(Boolean),
      ...(image ? {image} : {}),
      ...(teacher ? {author: {"@type":"Person", name:teacher.name}} : {}),
    } : {}),
    ...(entries.length ? { mainEntity: {
      "@type":"ItemList", numberOfItems: entries.length,
      itemListElement: entries.map((entry,i) => ({"@type":"ListItem", position:i+1, url:site + entry.href, name:entry.name})),
    }} : {}),
  };
  const graph = [page];
  if (trail.length > 1) graph.push({
    "@type":"BreadcrumbList", itemListElement: trail.map((entry,i) =>
      ({"@type":"ListItem", position:i+1, name:entry.name, item:site + entry.path})),
  });
  return JSON.stringify({"@context":"https://schema.org", "@graph":graph}).replaceAll("<", "\\u003c");
}
