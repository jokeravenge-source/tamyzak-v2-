import { Building2, Leaf, RadioTower, Rocket, SatelliteDish, Sun, Telescope } from "lucide-react";

export const GALAXY_ITEMS = {
  beacon: { en: "Landing beacon", ar: "منارة الهبوط", icon: RadioTower, color: "#60e4ef" },
  solar: { en: "Solar array", ar: "مصفوفة شمسية", icon: Sun, color: "#699bff" },
  greenhouse: { en: "Greenhouse", ar: "بيت زجاجي", icon: Leaf, color: "#54dda1" },
  telescope: { en: "Telescope", ar: "تلسكوب", icon: Telescope, color: "#b69bff" },
  relay: { en: "Signal relay", ar: "محطة إرسال", icon: SatelliteDish, color: "#ffab77" },
  habitat: { en: "Research habitat", ar: "مركز أبحاث", icon: Building2, color: "#84d7fa" },
  shuttle: { en: "Shuttle", ar: "مكّوك فضائي", icon: Rocket, color: "#ffdb81" },
} as const;

export type GalaxyItem = keyof typeof GALAXY_ITEMS;

export const GALAXY_SURVIVAL = {
  beacon: { ar: { role: "الملاحة والإنقاذ", importance: "ترشد مركبات الإمداد إلى منطقة هبوط آمنة وتحدد موقع القاعدة عند الطوارئ." }, en: { role: "Navigation & rescue", importance: "Guides supply craft to a safe landing zone and identifies the base during emergencies." } },
  solar: { ar: { role: "الطاقة", importance: "تحوّل ضوء النجوم إلى كهرباء لتشغيل الإضاءة والاتصالات وأنظمة دعم الحياة." }, en: { role: "Energy", importance: "Converts starlight into electricity for lighting, communications and life-support systems." } },
  greenhouse: { ar: { role: "الغذاء والأوكسجين", importance: "يزرع الغذاء في بيئة محمية، ويدعم الأوكسجين ويعيد تدوير جزء من المياه عند توفّر الطاقة." }, en: { role: "Food & oxygen", importance: "Grows food in a protected enclosure, supports oxygen production and recycles some water when powered." } },
  telescope: { ar: { role: "الرصد والإنذار المبكر", importance: "يراقب الأجرام السماوية ويساعد على اكتشاف المخاطر وتخطيط الرحلات الفضائية." }, en: { role: "Observation & early warning", importance: "Observes celestial objects and helps detect hazards and plan space missions." } },
  relay: { ar: { role: "الاتصالات", importance: "تنقل رسائل المستعمرة ونداءات الطوارئ وتنسّق وصول المساعدة والإمدادات." }, en: { role: "Communications", importance: "Relays colony messages and distress calls and coordinates assistance and supplies." } },
  habitat: { ar: { role: "المأوى ودعم الحياة", importance: "يوفّر مأوى آمن وهواء للتنفس ومياه معاد تدويرها. وبي مساحة للأبحاث حتى تطوّر المستعمرة." }, en: { role: "Shelter & life support", importance: "Provides safe shelter, breathable air and recycled water, with room for research to improve the colony." } },
  shuttle: { ar: { role: "النقل والإخلاء", importance: "ينقل الرواد والإمدادات ويدعم استكشاف مناطق جديدة والإخلاء عند الحاجة." }, en: { role: "Transport & evacuation", importance: "Carries crew and supplies, supports exploration and enables evacuation when needed." } },
} as const satisfies Record<GalaxyItem, Record<"ar" | "en", { role: string; importance: string }>>;

export const GALAXY_BIOMES = {
  azure: { en: "Azure Tide", ar: "المدّ الأزرق", water: "#1457b3", land: "#249c82", peak: "#a8dfc7", glow: "#60d8fc" },
  ember: { en: "Ember Reach", ar: "مدار الجمر", water: "#64292e", land: "#d87544", peak: "#ffd6a0", glow: "#ff9f73" },
  glacier: { en: "Glacier Keep", ar: "حصن الجليد", water: "#2957a4", land: "#6ac5e6", peak: "#edf6ff", glow: "#8ee3ff" },
  violet: { en: "Violet Drift", ar: "المدار البنفسجي", water: "#3a2d92", land: "#9470de", peak: "#e9aff4", glow: "#c6a5ff" },
} as const;

export type GalaxyBiome = keyof typeof GALAXY_BIOMES;

export const GALAXY_PLOTS = [
  { id: 1, x: -13, z: -9 },
  { id: 2, x: -2, z: -11 },
  { id: 3, x: 14, z: -8 },
  { id: 4, x: -14, z: 0 },
  { id: 5, x: 14, z: 0 },
  { id: 6, x: -12, z: 10 },
  { id: 7, x: -3, z: 1 },
  { id: 8, x: 11, z: 10 },
] as const;

export type GalaxyPlot = (typeof GALAXY_PLOTS)[number]["id"];
export type GalaxyPlacements = Partial<Record<GalaxyItem, GalaxyPlot>>;

export function itemAtPlot(placements: GalaxyPlacements, plot: GalaxyPlot) {
  return (Object.keys(placements) as GalaxyItem[]).find(item => placements[item] === plot);
}

export type GalaxyPlanet = { biome: GalaxyBiome; seed: number; placements: GalaxyPlacements };
export type GalaxyPosition = { x: number; z: number };

export const COLONY_STAGES = [
  { ar: "موقع استكشاف", en: "Exploration site" },
  { ar: "قاعدة ناشئة", en: "Outpost" },
  { ar: "مستعمرة", en: "Colony" },
  { ar: "مدينة فضائية", en: "Space city" },
] as const;

export function colonyStage(buildings: number) {
  return COLONY_STAGES[buildings >= 5 ? 3 : buildings >= 2 ? 2 : buildings === 1 ? 1 : 0];
}
