import { Building2, Droplets, Flower2, Lamp, Route, TreePine } from "lucide-react";
import type { GalaxyItem } from "./catalog";

export const DECOR_SCALE = 4;

export const DECOR = {
  garden: { ar: "حديقة مدرّجة", en: "Terraced garden", price: 150, icon: Flower2, color: "#b6e68a", height: .22, radius: .60 },
  road: { ar: "ممرّ حجري", en: "Stone path", price: 60, icon: Route, color: "#d4c7ac", height: .07, radius: 0 },
  lamp: { ar: "فانوس نحاسي", en: "Copper lantern", price: 90, icon: Lamp, color: "#ffd38b", height: .43, radius: .32 },
  tree: { ar: "شجرة مكعّبة", en: "Voxel tree", price: 75, icon: TreePine, color: "#82d7a9", height: .54, radius: .36 },
  tower: { ar: "برج الإشارة", en: "Signal tower", price: 250, icon: Building2, color: "#cbb5f0", height: .62, radius: .56 },
  plaza: { ar: "ساحة النافورة", en: "Fountain plaza", price: 200, icon: Droplets, color: "#83d8f4", height: .32, radius: .46 },
} as const;
export type DecorItem = keyof typeof DECOR;
export type DecorPiece = {item: DecorItem; rotation:number};
export type DecorMap = Partial<Record<number, DecorPiece>>;
export const DECOR_SLOTS = [
  [-13, -13], [-7, -14], [3, -13], [18, -8], [18, -4], [18, 2], [17, 6], [14, 12],
  [10, 14], [5, 15], [-4, 15], [-9, 14], [-15, 12], [-18, 8], [-19, 3], [-19, -4],
  [-10, -4], [-10, 2], [-8, 8], [-3, -5], [1, -4], [1, 0], [8, -2], [11, -4],
].map(([x, z], index) => ({ id: index + 1, x, z }));
export const BUILD_PRICES: Partial<Record<GalaxyItem, number>> = {solar:350,greenhouse:500,telescope:650,relay:750,habitat:1000,shuttle:1500};
export const UPGRADE_PRICES = [0,300,600,1000,1500] as const;
export type ShopState = {lifetime:number;balance:number;spent:number;revision:number;upgrades:Partial<Record<GalaxyItem,number>>;decor:DecorMap};
export type ShopAction = {action:"read"|"buy"|"upgrade"|"decorate"|"rotate"|"move"|"remove";item?:GalaxyItem|DecorItem;slot?:number;target?:number;revision?:number};
