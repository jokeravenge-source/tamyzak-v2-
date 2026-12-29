import { teacherFor, topicLabel } from "./bookletDiscovery.mjs";

export function bookletHeading(item, subject) {
  const teacher = teacherFor(item);
  const name = item.name.replace("واجبات الاستفها عقيل الزبيدي", "واجبات الاستفهام عقيل الزبيدي").replace(/\bpdf\b/ig, "").replace(/\s+/g, " ").trim();
  if (!teacher) return name;
  // Preserve part, curriculum and edition. Never relabel a chapter as a volume.
  if (!name.includes(teacher.name) || /ملزمة|كتاب/.test(name)) return name;
  const detail = name.replace(teacher.name, "").replace(/(?:للأستاذ|الأستاذ|الاستاذ)/g, "")
    .replace(/[ —–-]+/g, " ").trim();
  return "ملزمة " + teacher.name + (name.includes(subject) ? "" : " في " + subject) + (detail ? " – " + detail : "");
}

// The browser and the static generator must describe the same public resource.
export function bookletTitle(item, subject) {
  const label = item.library_section === "marked_book" ? "كتاب مؤشّر" :
    item.library_section === "curriculum_book" ? "كتاب منهج" : "ملزمة";
  const heading = bookletHeading(item, subject);
  const prefix = heading.includes(subject) ? "" : heading.startsWith(label) ? subject + " | " : label + " " + subject + " | ";
  return "تحميل " + prefix + heading + (heading.includes("السادس العلمي") ? "" : " للسادس العلمي") + " PDF | تميّزك";
}

export function bookletDescription(item, subject) {
  const topic = topicLabel(item);
  const summary = topic && !item.name.includes(topic) ? " " + topic + "." : "";
  return bookletHeading(item, subject) + "." + summary +
    " اقرأ الملف أو حمّله بحساب تميّزك، وتصفّح بقية ملفات " + subject + " للسادس العلمي في العراق.";
}

// Resolve only curated identifiers. A similar name alone is not a match.
export function bookletRoute(routes, fileId, legacy) {
  if (fileId) return routes.retired.find(row => row.id === fileId.toLowerCase());
  if (!legacy) return undefined;
  const route = routes.legacy.find(row => row.slug === legacy.slug);
  return route && { ...route, subject: legacy.subject };
}

export function matchesRoute(item, route) {
  return !!item && item.id === route.target && item.subject === route.subject && item.library_section === "malazam";
}
