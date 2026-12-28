// The browser and the static generator must describe the same public resource.
export function bookletTitle(item, subject) {
  const label = item.library_section === "marked_book" ? "كتاب مؤشّر" :
    item.library_section === "curriculum_book" ? "كتاب منهج" : "ملزمة";
  const prefix = item.name.includes(subject) ? "" : label + " " + subject + " | ";
  return prefix + item.name + " PDF | السادس العلمي – تميزك";
}

export function bookletDescription(item, subject) {
  const topic = item.topic && !item.name.includes(item.topic) ? "، " + item.topic : "";
  return item.name + topic + " ضمن ملفات " + subject +
    " للسادس العلمي في العراق. اقرأ ملف PDF أو حمّله بحساب تميّزك وراجع الملفات المرتبطة بالمادة.";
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
