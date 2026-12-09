import { useEffect, useState } from "react";
import { Loader2, Plus, Search, X } from "lucide-react";
import type { AppLanguage } from "@/components/LanguageGate";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";

export type ChallengeFriend = { user_id: string; display_name: string };

const copy = {
  en: { search: "Search by student name", empty: "No students found", failed: "Student search failed. Try again.", selected: "Selected" },
  ar: { search: "ابحث باسم الطالب", empty: "ما لقينا طلاب", failed: "تعذّر البحث عن الطلاب. جرّب مرة ثانية.", selected: "تم اختيار" },
} as const;

export function StudyChallengeFriendPicker({ language, userId, selected, onChange, limit, disabled, excludedIds = [] }: {
  language: AppLanguage;
  userId: string;
  selected: ChallengeFriend[];
  onChange: (friends: ChallengeFriend[]) => void;
  limit: number;
  disabled?: boolean;
  excludedIds?: string[];
}) {
  const t = copy[language];
  const [query, setQuery] = useState("");
  const [match, setMatch] = useState<{ query: string; friends: ChallengeFriend[]; failed: boolean } | null>(null);
  const clean = query.replace(/[%_]/g, "").trim();
  const searching = clean.length >= 2 && !!userId && clean !== match?.query;
  const excluded = new Set([...excludedIds, ...selected.map(friend => friend.user_id)]);
  const friends = (match?.friends ?? []).filter(friend => !excluded.has(friend.user_id)).slice(0, 8);

  useEffect(() => {
    if (clean.length < 2 || !userId) return;
    let stale = false;
    const id = window.setTimeout(async () => {
      const { data, error } = await supabase.from("profiles").select("user_id,display_name")
        .neq("user_id", userId).ilike("display_name", `%${clean}%`).limit(8 + limit + excludedIds.length);
      if (!stale) setMatch({ query: clean, friends: data ?? [], failed: !!error });
    }, 250);
    return () => { stale = true; window.clearTimeout(id); };
  }, [clean, excludedIds.length, limit, userId]);

  return <div>
    <label className="block">
      <span className="mb-2 block text-sm font-bold">{t.search}</span>
      <span className="relative block">
        <Search aria-hidden="true" className="absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input value={query} onChange={event => setQuery(event.target.value)}
          className="min-h-11 ps-9 pe-9" disabled={disabled} />
        {searching && <Loader2 aria-hidden="true" className="absolute end-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground motion-safe:animate-spin" />}
      </span>
    </label>
    {clean.length >= 2 && match?.query === clean && <div className="mt-2 overflow-hidden rounded-xl border border-border">
      {friends.length > 0 ? friends.map(friend => (
        <button key={friend.user_id} type="button" disabled={disabled || selected.length >= limit} onClick={() => {
          onChange([...selected, friend]); setQuery(""); setMatch(null);
        }} className="flex min-h-11 w-full items-center gap-3 border-b border-border px-3 py-2.5 text-start last:border-0 enabled:hover:bg-secondary disabled:opacity-50">
          <span aria-hidden="true" className="grid size-8 shrink-0 place-items-center rounded-full bg-primary/10 text-xs font-black text-primary">{friend.display_name.slice(0, 1).toUpperCase()}</span>
          <bdi className="min-w-0 flex-1 text-sm font-bold [overflow-wrap:anywhere]">{friend.display_name}</bdi>
          <Plus aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
        </button>
      )) : <p role="status" className="px-3 py-4 text-center text-sm text-muted-foreground">{match.failed ? t.failed : t.empty}</p>}
    </div>}
    {selected.length > 0 && <div className="mt-3">
      <p className="mb-2 text-xs font-semibold text-muted-foreground">{t.selected} · {selected.length}</p>
      <div className="flex flex-wrap gap-2">
        {selected.map(friend => <button key={friend.user_id} type="button" disabled={disabled}
          aria-label={language === "ar" ? `إزالة ${friend.display_name}` : `Remove ${friend.display_name}`}
          onClick={() => onChange(selected.filter(item => item.user_id !== friend.user_id))}
          className="inline-flex min-h-11 max-w-full items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1.5 text-xs font-bold text-primary disabled:opacity-50">
          <bdi className="[overflow-wrap:anywhere]">{friend.display_name}</bdi><X aria-hidden="true" className="size-3.5 shrink-0" />
        </button>)}
      </div>
    </div>}
  </div>;
}
