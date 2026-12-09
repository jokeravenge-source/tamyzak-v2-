import { Building2, Droplets, Flower2, Lamp, Route, TreePine } from "lucide-react";
import { GALAXY_PLOTS, type GalaxyItem } from "./catalog";

export const DECOR_SCALE = 5.6;

export const DECOR = {
  garden: {
    ar: "حديقة مدرّجة", en: "Terraced garden", price: 150, icon: Flower2, color: "#b6e68a", tone: "quick-study", height: .36, radius: .76,
    use: { ar: "خلّيها يم المأوى حتى تسوي مكان أخضر للاستراحة بين الجلسات.", en: "Place it by the habitat to make a green spot for breaks between sessions." },
  },
  road: {
    ar: "ممرّ حجري", en: "Stone path", price: 60, icon: Route, color: "#d4c7ac", tone: "points", height: .053, radius: 0,
    use: { ar: "وجّه الممر صوب جسر أو مدخل حتى يصير طريق المبنى أوضح.", en: "Point the path toward a bridge or entrance to make the way to a building easier to follow." },
  },
  lamp: {
    ar: "فانوس نحاسي", en: "Copper lantern", price: 90, icon: Lamp, color: "#ffd38b", tone: "malazam", height: .557, radius: .36,
    use: { ar: "خلّيه يم منعطف أو مدخل حتى تميّز الطريق من ضوّه الدافي.", en: "Put it at a turn or entrance so its warm glow marks the way." },
  },
  tree: {
    ar: "شجرة مكعّبة", en: "Voxel tree", price: 75, icon: TreePine, color: "#82d7a9", tone: "report", height: .664, radius: .4,
    use: { ar: "ازرعها يم الممر حتى تسوي علامة تعرف بيها المنطقة من بعيد.", en: "Plant it beside a path to give the area a recognizable landmark." },
  },
  tower: {
    ar: "برج الإشارة", en: "Signal tower", price: 250, icon: Building2, color: "#cbb5f0", tone: "challenge", height: .766, radius: .8,
    use: { ar: "حطّه بموقع مرتفع حتى تميّز اتجاه القاعدة من ضوء البرج.", en: "Put it on higher ground so its light helps you spot the base from a distance." },
  },
  plaza: {
    ar: "ساحة النافورة", en: "Fountain plaza", price: 200, icon: Droplets, color: "#83d8f4", tone: "continue", height: .527, radius: .94,
    use: { ar: "خلّيها بنهاية ممر حتى تسوي ساحة تجمع واضحة وسط القاعدة.", en: "Place it at the end of a path to create a recognizable meeting spot." },
  },
} as const;
export type DecorItem = keyof typeof DECOR;
export type DecorPiece = {item: DecorItem; rotation:number};
export type DecorMap = Partial<Record<number, DecorPiece>>;
export const DECOR_SLOTS = [
  [-13, -13], [-7, -14], [3, -13], [18, -8], [18, -4], [18, 2], [17, 6], [14, 12],
  [10, 14], [5, 15], [-4, 15], [-9, 14], [-15, 12], [-18, 8], [-19, 3], [-19, -4],
  [-10, -4], [-10, 2], [-8, 8], [-3, -5], [1, -4], [1, 0], [8, -2], [11, -4],
].map(([x, z], index) => ({
  id: index + 1, x, z,
  // Two slots share a corner with a building foundation. Keep the full height there.
  widthScale: GALAXY_PLOTS.some(plot => Math.max(Math.abs(x - plot.x), Math.abs(z - plot.z)) === 3) ? 4.5 : DECOR_SCALE,
}));
export const BUILD_PRICES: Partial<Record<GalaxyItem, number>> = {solar:350,greenhouse:500,telescope:650,relay:750,habitat:1000,shuttle:1500};
export const UPGRADE_PRICES = [0,300,600,1000,1500] as const;
export type ShopState = {lifetime:number;balance:number;spent:number;revision:number;upgrades:Partial<Record<GalaxyItem,number>>;decor:DecorMap};
export type ShopAction = {action:"read"|"buy"|"upgrade"|"decorate"|"rotate"|"move"|"remove";item?:GalaxyItem|DecorItem;slot?:number;target?:number;revision?:number};
