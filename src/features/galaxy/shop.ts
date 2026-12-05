import { Flower2, Route, Lamp, TreePine, Building2, Grid2X2 } from "lucide-react";
import type { GalaxyItem } from "./catalog";
export const DECOR = {
  garden: {ar:"حديقة",en:"Garden",price:150,icon:Flower2,color:"#4ade80"},
  road: {ar:"طريق",en:"Road",price:60,icon:Route,color:"#94a3b8"},
  lamp: {ar:"مصباح",en:"Lamp",price:90,icon:Lamp,color:"#facc15"},
  tree: {ar:"شجرة",en:"Tree",price:75,icon:TreePine,color:"#34d399"},
  tower: {ar:"برج فضائي",en:"Space tower",price:250,icon:Building2,color:"#a78bfa"},
  plaza: {ar:"ساحة",en:"Plaza",price:200,icon:Grid2X2,color:"#60a5fa"},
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
