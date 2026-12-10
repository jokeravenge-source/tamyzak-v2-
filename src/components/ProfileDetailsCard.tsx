import { useEffect, useId, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { Eye, EyeOff, Instagram, Send, Loader2, Music2, Facebook, PencilLine } from "lucide-react";
import type { AppLanguage } from "@/components/LanguageGate";
import { parseProfileUsername } from "@/lib/profileUsername";
import type { Database } from "@/integrations/supabase/types";

type Socials = { telegram?: string; instagram?: string; tiktok?: string; facebook?: string };
type ProfileEdits = Pick<Database["public"]["Tables"]["profiles"]["Update"], "bio" | "socials" | "show_study_hours" | "username">;

const FIELDS: { key: keyof Socials; icon: typeof Instagram; label: string; ph: string }[] = [
  { key: "telegram", icon: Send, label: "Telegram", ph: "@username" },
  { key: "instagram", icon: Instagram, label: "Instagram", ph: "@username" },
  { key: "tiktok", icon: Music2, label: "TikTok", ph: "@username" },
  { key: "facebook", icon: Facebook, label: "Facebook", ph: "profile link or name" },
];

export default function ProfileDetailsCard({ language, userId }: { language: AppLanguage; userId: string }) {
  const isAr = language === "ar";
  const t = (en: string, ar: string) => (isAr ? ar : en);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [username, setUsername] = useState("");
  const [savedUsername, setSavedUsername] = useState<string | null>(null);
  const [usernameError, setUsernameError] = useState<"invalid" | "taken" | null>(null);
  const [bio, setBio] = useState("");
  const [socials, setSocials] = useState<Socials>({});
  const [showHours, setShowHours] = useState(true);
  const [hoursSaving, setHoursSaving] = useState(false);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<"load" | "missing" | "save" | "session" | null>(null);
  const [retry, setRetry] = useState(0);
  const revision = useRef(0);
  const id = useId();
  const busy = saving || hoursSaving;
  const errorText = error === "session"
    ? t("Your session changed. Reopen your account to edit your profile.", "تغيّر حسابك. افتح مركز الحساب من جديد لتعديل ملفك.")
    : error === "load"
      ? t("Could not load your profile. Try again before editing.", "تعذّر تحميل ملفك. حاول مرة ثانية قبل التعديل.")
      : error === "missing"
        ? t("Save your display name above to create your profile.", "احفظ اسم العرض بالأعلى حتى تنشئ ملفك الشخصي.")
        : t("Could not save your profile. Your changes are still here. Try again.", "تعذّر حفظ ملفك. تعديلاتك باقية، حاول مرة ثانية.");
  const usernameErrorText = usernameError === "taken"
    ? t("That username is taken. Choose another one.", "هذا المعرّف مستخدَم. اختار معرّف ثاني.")
    : t("Use 3 to 24 English letters, numbers, or underscores.", "استخدم من ٣ إلى ٢٤ حرف إنجليزي أو رقم أو شرطة سفلية (_).");

  useEffect(() => {
    const request = ++revision.current;
    const current = () => revision.current === request;
    setLoading(true); setReady(false); setError(null); setSaving(false); setHoursSaving(false);
    setUsername(""); setSavedUsername(null); setUsernameError(null);
    setBio(""); setSocials({}); setShowHours(true);
    (async () => {
      try {
        const { data: u, error: authError } = await supabase.auth.getUser();
        if (!current()) return;
        if (authError || !userId || u.user?.id !== userId) { setError("session"); return; }
        const { data, error: readError } = await supabase.from("profiles")
          .select("username, bio, socials, show_study_hours").eq("user_id", userId).maybeSingle();
        if (!current()) return;
        if (readError) throw readError;
        if (!data) { setError("missing"); return; }
        const clean: Socials = {};
        const stored = data.socials as Socials | null;
        FIELDS.forEach(({ key }) => { if (typeof stored?.[key] === "string") clean[key] = stored[key]; });
        setUsername(data.username ?? ""); setSavedUsername(data.username ?? null);
        setBio(data.bio ?? ""); setSocials(clean); setShowHours(data.show_study_hours ?? true); setReady(true);
      } catch { if (current()) setError("load"); }
      finally { if (current()) setLoading(false); }
    })();
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.user.id === userId) return;
      revision.current++; setLoading(false); setReady(false); setSaving(false); setHoursSaving(false);
      setUsername(""); setSavedUsername(null); setUsernameError(null);
      setBio(""); setSocials({}); setShowHours(true); setError("session");
    });
    return () => { revision.current++; listener.subscription.unsubscribe(); };
  }, [userId, retry]);

  const persist = async (patch: ProfileEdits, request: number) => {
    const { data: u } = await supabase.auth.getUser();
    if (u.user?.id !== userId || revision.current !== request) throw new Error("session_changed");
    const { data, error } = await supabase.from("profiles").update(patch)
      .eq("user_id", userId).select("user_id").single();
    if (error) throw error;
    if (data?.user_id !== userId) throw new Error("profile_not_saved");
  };

  const toggleHours = async () => {
    if (!ready || busy) return;
    const request = revision.current;
    const next = !showHours;
    setShowHours(next); setHoursSaving(true); setError(null);
    try {
      await persist({ show_study_hours: next }, request);
      if (revision.current !== request) return;
      toast.success(next ? t("Study hours are now visible", "ساعات دراستك ظاهرة الآن") : t("Study hours are now hidden", "تم إخفاء ساعات دراستك"));
    } catch {
      if (revision.current !== request) return;
      setShowHours(!next);
      setError("save");
      toast.error(t("Could not save", "تعذّر الحفظ"));
    } finally { if (revision.current === request) setHoursSaving(false); }
  };

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!ready || busy) return;
    const nextUsername = parseProfileUsername(username);
    if (username.trim() && nextUsername === null) {
      setUsernameError("invalid");
      return;
    }
    const usernameChanged = nextUsername !== savedUsername;
    const request = revision.current;
    setSaving(true); setError(null); setUsernameError(null);
    try {
      const clean: Socials = {};
      (Object.keys(socials) as (keyof Socials)[]).forEach((k) => {
        const v = (socials[k] || "").trim().slice(0, 120);
        if (v) clean[k] = v;
      });
      const nextBio = bio.trim().slice(0, 280);
      await persist({ bio: nextBio || null, socials: clean, ...(usernameChanged ? { username: nextUsername } : {}) }, request);
      if (revision.current !== request) return;
      setUsername(nextUsername ?? ""); setSavedUsername(nextUsername);
      setBio(nextBio); setSocials(clean);
      toast.success(t("Profile saved", "تم حفظ الملف"));
    } catch (saveError) {
      if (revision.current !== request) return;
      if (usernameChanged && saveError && typeof saveError === "object" && "code" in saveError && saveError.code === "23505") {
        setUsernameError("taken");
        return;
      }
      setError("save");
      toast.error(t("Could not save", "تعذّر الحفظ"));
    } finally {
      if (revision.current === request) setSaving(false);
    }
  };

  if (loading) {
    return (
      <div role="status" aria-label={t("Loading profile", "جاري تحميل الملف")} className="flex justify-center rounded-[1.5rem] border border-border/80 bg-card p-6 shadow-sm">
        <Loader2 aria-hidden="true" className="size-5 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <section aria-labelledby={`${id}-heading`} dir={isAr ? "rtl" : "ltr"} className="min-w-0 rounded-[1.5rem] border border-border/80 bg-card p-4 text-card-foreground shadow-sm sm:p-5">
      <header className="flex items-center gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary"><PencilLine aria-hidden="true" className="size-5" /></span>
        <div className="min-w-0">
          <h2 id={`${id}-heading`} className="text-lg font-black leading-snug">{t("Edit profile", "تعديل الملف الشخصي")}</h2>
          <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">{t("Your username, bio, and social links appear on your student profile.", "معرّفك ونبذتك وحساباتك الاجتماعية تظهر بملفك للطلاب.")}</p>
        </div>
      </header>
      {error && <p role="alert" className="mt-3 text-sm text-destructive">{errorText}</p>}
      {!ready ? <Button type="button" onClick={() => setRetry(value => value + 1)} className="mt-4">{t("Try again", "حاول مرة ثانية")}</Button> : (
        <form onSubmit={save} className="mt-4 space-y-4">
          <div className="space-y-1.5">
            <label htmlFor={`${id}-username`} className="text-sm font-bold text-foreground">{t("Tamayzak username", "معرّف تميّزك")}</label>
            <div dir="ltr" className="relative">
              <span aria-hidden="true" className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">@</span>
              <Input
                id={`${id}-username`}
                value={username}
                onChange={event => { setUsername(event.target.value); setUsernameError(null); }}
                aria-invalid={!!usernameError}
                aria-describedby={`${id}-username-help${usernameError ? ` ${id}-username-error` : ""}`}
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
                disabled={busy}
                placeholder="ali_07"
                className="min-h-11 rounded-xl border-border bg-background/70 ps-8"
              />
            </div>
            <p id={`${id}-username-help`} className="text-xs leading-relaxed text-muted-foreground">
              {t("3–24 English letters, numbers, or underscores. Friends can find you by this username.", "من ٣ إلى ٢٤ حرف إنجليزي أو رقم أو شرطة سفلية (_). أصدقاؤك يكدرون يلقوك بالمعرّف.")}
            </p>
            {usernameError && <p id={`${id}-username-error`} role="alert" className="text-sm text-destructive">{usernameErrorText}</p>}
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={showHours}
            disabled={busy}
            onClick={toggleHours}
            className={`flex w-full items-center gap-2.5 rounded-2xl border p-3 text-start transition-colors hover:border-primary/40 sm:gap-3 ${
              showHours ? "border-primary/25 bg-primary/5" : "border-border bg-muted/25"
            }`}
          >
            <span className={`grid size-9 shrink-0 place-items-center rounded-xl ${showHours ? "bg-primary/15 text-primary" : "bg-secondary text-muted-foreground"}`}>
              {showHours ? <Eye aria-hidden="true" className="size-4" /> : <EyeOff aria-hidden="true" className="size-4" />}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-bold leading-snug text-foreground">{t("Study hours on my profile", "ساعات الدراسة في ملفي")}</span>
              <span className="mt-0.5 block text-xs leading-snug text-muted-foreground">{showHours ? t("Visible to everyone", "ظاهرة للجميع") : t("Hidden from others", "مخفية عن الآخرين")}</span>
            </span>
            <span aria-hidden="true" className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${showHours ? "bg-primary" : "bg-muted-foreground/45"}`}>
              <span className={`absolute top-0.5 size-5 rounded-full bg-background transition-all ${showHours ? "start-[1.375rem]" : "start-0.5"}`} />
            </span>
          </button>

          <div className="space-y-1.5">
            <div className="flex items-baseline justify-between gap-3">
              <label htmlFor={`${id}-bio`} className="text-sm font-bold text-foreground">{t("Bio", "نبذة عنك")}</label>
              <span id={`${id}-count`} className="text-xs tabular-nums text-muted-foreground" dir="ltr">{bio.length}/280</span>
            </div>
            <Textarea
              id={`${id}-bio`}
              aria-describedby={`${id}-count`}
              disabled={busy}
              value={bio}
              onChange={(e) => setBio(e.target.value.slice(0, 280))}
              maxLength={280}
              rows={3}
              placeholder={t("Tell others about you…", "اكتب نبذة قصيرة عنك…")}
              className="resize-y rounded-xl border-border bg-background/70"
            />
          </div>

          <fieldset className="min-w-0">
            <legend className="mb-2 text-sm font-bold text-foreground">{t("Social accounts", "حساباتك الاجتماعية")}</legend>
            <div className="grid gap-3 sm:grid-cols-2">
              {FIELDS.map(({ key, icon: Icon, label, ph }) => (
                <div key={key} className="min-w-0 space-y-1.5">
                  <label htmlFor={`${id}-${key}`} className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
                    <Icon aria-hidden="true" className="size-3.5 text-primary" />{label}
                  </label>
                  <Input
                    id={`${id}-${key}`}
                    dir="auto"
                    disabled={busy}
                    value={socials[key] || ""}
                    onChange={(e) => setSocials((s) => ({ ...s, [key]: e.target.value }))}
                    placeholder={key === "facebook" && isAr ? "رابط الحساب أو اسمه" : ph}
                    maxLength={120}
                    className="rounded-xl border-border bg-background/70"
                  />
                </div>
              ))}
            </div>
          </fieldset>

          <Button type="submit" disabled={busy} className="min-h-11 w-full rounded-xl font-bold sm:ms-auto sm:flex sm:w-fit">
            {saving && <Loader2 aria-hidden="true" className="size-4 animate-spin" />}{t("Save profile", "حفظ الملف")}
          </Button>
        </form>
      )}
    </section>
  );
}
