import { useState } from "react";
import { safeLocalStorage } from "@/lib/safeStorage";
import { GIFT_END } from "@/lib/christmasGifts";

export const palettes = [
  ["#ff7b84", "#dc1747", "#780f37", "أحمر", "red"],
  ["#fff9ad", "#fbb738", "#b2500b", "ذهبي", "gold"],
  ["#b3fff1", "#27d4df", "#1255a8", "سماوي", "aqua"],
  ["#f6c3ff", "#bd77fa", "#6322ad", "بنفسجي", "purple"],
  ["#ffffff", "#d3e9ff", "#6386cd", "فضي", "silver"],
];
const original = "012301";
export function useOrnaments(userId: string) {
  const key = "tmz:christmas-tree:2026:" + userId;
  const [colors, setColors] = useState(() => {
    const saved = safeLocalStorage.getItem(key);
    return saved && /^[0-4]{6}$/.test(saved) ? saved : original;
  });
  function change(index: number) {
    const next = colors.slice(0, index) + ((Number(colors[index]) + 1) % palettes.length) + colors.slice(index + 1);
    safeLocalStorage.setItem(key, next);
    setColors(next);
  }
  return { colors, change };
}

export function christmasCountdown(ar: boolean, now: number) {
  const day = 86400000;
  const christmas = Date.parse("2026-12-25T00:00:00+03:00");
  if (now >= christmas && now < christmas + day) return ar ? "كريسمس سعيد!" : "Merry Christmas!";
  const before = now < christmas;
  const days = Math.ceil(((before ? christmas : GIFT_END) - now) / day);
  const target = ar ? (before ? "الكريسمس" : "رأس السنة") : (before ? "Christmas" : "New Year");
  if (!ar) return days + (days === 1 ? " day to " : " days to ") + target;
  const n = days.toLocaleString("ar-IQ");
  return "باقي " + (days === 1 ? "يوم" : days === 2 ? "يومين" : n + (days <= 10 ? " أيام" : " يوم")) + " على " + target;
}
