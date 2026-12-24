import { Button } from "@/components/ui/button";
import { getNavVisibilityMode, setNavVisibilityMode, type NavVisibilityMode } from "@/hooks/useNavVisibility";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { getSignupSource } from "@/lib/analytics";
import { notifyProfileCharacterChanged, saveProfileAccessoryFit } from "@/lib/profileCharacter";
import { getWornAccessories } from "@/lib/characterAccessoryFit";
import { characterHats, hasTallHat, selectableCharacterHats } from "@/lib/characterHats";
import { supabase } from "@/integrations/supabase/client";
import { User, Loader2, Save, Palette, MessageCircle, Settings, Lock, LogOut, Globe, ArrowLeft, ChevronDown, Sparkles, Eye, EyeOff, RotateCcw, SlidersHorizontal, type LucideIcon } from "lucide-react";
import { toast } from "sonner";
import type { AppLanguage } from "@/components/LanguageGate";
import { LANGUAGE_STORAGE_KEY } from "@/components/LanguageGate";
import type { MainMenuChoice } from "@/pages/MainMenu";

import { ThemePicker } from "@/components/ThemePicker";
import { ReferralCard } from "@/components/ReferralCard";
import { TelegramLinkCard } from "@/components/TelegramLinkCard";
import { PushNotificationsCard } from "@/components/PushNotificationsCard";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import ProfileDetailsCard from "@/components/ProfileDetailsCard";
import AccountOverview, { type AccountProgress } from "@/components/AccountOverview";
import AccessoryFitEditor from "@/components/AccessoryFitEditor";
import { CHAMPAGNE_GOWN_VARIANT, isChampagneGown } from "@/lib/champagneGownCharacter";
import ChampagneGownCharacterCard, { CodeLockedCharacterCard } from "@/components/ChampagneGownCharacterCard";
import { SPACE_CROWN_NAME, SPACE_CROWN_VARIANT, spaceCrownArt } from "@/lib/spaceCrownCharacter";
import WinterOutfitPicker from "@/components/WinterOutfitPicker";
import { getPixelCharacter } from "@/lib/pixelCharacters";
import KokiCharacterCard, { KOKI_VARIANT } from "@/components/KokiCharacterCard";
import SamarCharacterCard, { SAMAR_VARIANT } from "@/components/SamarCharacterCard";
import pixelSunglasses from "@/assets/pixel-sunglasses.png.asset.json";
import goldChain from "@/assets/gold-chain.png.asset.json";
import { PET_DEFINITIONS, getSelectedPets, isPetUnlocked, type PetDefinition } from "@/lib/pets";
import { RANKS, rankFor } from "@/lib/points";

import { useSubscription } from "@/hooks/useSubscription";
import { isStudentToolVisible } from "@/lib/premium";
import { CUSTOMIZABLE_STUDY_TOOLS, saveHiddenStudyTools, useHiddenStudyTools } from "@/lib/studyToolVisibility";
import { setStudentCharacterShown, useStudentCharacterShown } from "@/lib/studentCharacterVisibility";
import {
  CharacterAvatar,
  type Gender,
  type CharacterTraits,
  SKIN_COLORS,
  HAIR_COLORS,
  SHIRT_COLORS,
  MALE_HAIRSTYLES,
  FEMALE_HAIRSTYLES,
  getAvatarStyle,
  LIPSTICK_COLORS,
  EYESHADOW_COLORS,
  HEADBAND_COLORS,
  getSelectableCharacterOptions,
} from "@/components/CharacterAvatar";
import "./accountCenter.css";

const t = {
  en: { displayName: "Display name", save: "Save", saving: "Saving…", back: "Back", email: "Email", saved: "Profile updated", points: "Your Points", rank: "Rank", nextRank: "to next rank", theme: "Theme", support: "Support", supportDesc: "Contact us on Telegram for help or feedback.", character: "Your Character", male: "Male", female: "Female", pickGender: "Pick your character", skin: "Skin", hairStyle: "Hair style", hairColor: "Hair color", shirt: "Shirt", glasses: "Glasses", crown: "Crown", on: "On", off: "Off", randomize: "Randomize", makeupRoom: "Makeup Room", lipstick: "Lipstick", eyeshadow: "Eyeshadow", musclePack: "Muscle Pack", muscleDesc: "Show off those gains", headband: "Headband", accessories: "Accessories", pets: "Pets", cat: "Cat", necklaceGold: "Gold chain", necklacePearl: "Pearl necklace", none: "None", requestSent: "Name change request submitted — waiting for admin approval", pendingReview: "Pending admin approval", pendingHint: "Your requested name is awaiting admin review.", requestName: "Request name change", noChange: "No change to save", signOut: "Sign out", changeLanguage: "Change language", account: "Account", navBar: "Navigation bar", navBarDesc: "Choose how the bottom nav behaves on every page.", navAlways: "Always visible", navAutoHide: "Hide on scroll down", navSaved: "Navigation preference saved" },
  ar: { displayName: "اسم العرض", save: "حفظ", saving: "جارٍ الحفظ…", back: "رجوع", email: "البريد الإلكتروني", saved: "تم تحديث الملف", points: "نقاطك", rank: "المرتبة", nextRank: "للمرتبة التالية", theme: "الثيم", support: "الدعم", supportDesc: "تواصل معنا على تيليجرام للمساعدة أو الملاحظات.", character: "شخصيتك", male: "ذكر", female: "أنثى", pickGender: "اختر شخصيتك", skin: "لون البشرة", hairStyle: "تسريحة الشعر", hairColor: "لون الشعر", shirt: "القميص", glasses: "النظارات", crown: "تاج", on: "نعم", off: "لا", randomize: "عشوائي", makeupRoom: "غرفة المكياج", lipstick: "أحمر الشفاه", eyeshadow: "ظلال العيون", musclePack: "حزمة العضلات", muscleDesc: "أظهر عضلاتك", headband: "عصابة الرأس", accessories: "إكسسوارات", pets: "الحيوانات", cat: "قطة", necklaceGold: "سلسلة ذهبية", necklacePearl: "عقد لؤلؤ", none: "بدون", requestSent: "تم إرسال طلب تغيير الاسم — بانتظار موافقة الإدارة", pendingReview: "بانتظار موافقة الإدارة", pendingHint: "اسمك المطلوب قيد المراجعة من قبل الإدارة.", requestName: "طلب تغيير الاسم", noChange: "لا يوجد تغيير للحفظ", signOut: "تسجيل الخروج", changeLanguage: "تغيير اللغة", account: "الحساب", navBar: "شريط التنقل", navBarDesc: "اختر طريقة ظهور شريط التنقل السفلي في كل الصفحات.", navAlways: "ظاهر دائماً", navAutoHide: "إخفاء عند التمرير للأسفل", navSaved: "تم حفظ تفضيل شريط التنقل" },
} as const;

const uxText = {
  en: {
    settings: "Settings",
    profileTab: "Character & profile",
    generalTab: "General settings",
    personalInfo: "Personal information",
    personalInfoDesc: "Review your email and update the name shown to other students.",
    customize: "Customize your character",
    customizeDesc: "Change your character's appearance and accessories.",
    preferences: "App & study settings",
    services: "Notifications, invites & support",
  },
  ar: {
    settings: "الإعدادات",
    profileTab: "الشخصية والملف الشخصي",
    generalTab: "الإعدادات العامة",
    personalInfo: "المعلومات الشخصية",
    personalInfoDesc: "راجع بريدك وحدّث الاسم الذي يظهر للطلاب الآخرين.",
    customize: "تخصيص شخصيتك",
    customizeDesc: "غيّر مظهر الشخصية وإكسسواراتها.",
    preferences: "إعدادات التطبيق والدراسة",
    services: "التنبيهات والدعوات والدعم",
  },
} as const;

const settingsTabStyle = "min-h-12 min-w-0 gap-2 whitespace-normal rounded-xl px-2 text-xs font-semibold leading-tight text-muted-foreground hover:text-foreground data-[state=active]:bg-card data-[state=active]:text-primary data-[state=active]:shadow-sm data-[state=active]:ring-1 data-[state=active]:ring-inset data-[state=active]:ring-primary/20 motion-reduce:transition-none sm:px-3 sm:text-sm";

const HAIR_LABELS: Record<string, { en: string; ar: string }> = {
  short: { en: "Short", ar: "قصير" },
  buzz: { en: "Buzz", ar: "حلاقة" },
  spiky: { en: "Spiky", ar: "منتصب" },
  curly: { en: "Curly", ar: "مجعد" },
  fade: { en: "Fade", ar: "متدرج" },
  messy: { en: "Messy", ar: "فوضوي" },
  long: { en: "Long", ar: "طويل" },
  bun: { en: "Bun", ar: "كعكة" },
  ponytail: { en: "Ponytail", ar: "ذيل حصان" },
  bob: { en: "Bob", ar: "بوب" },
  curly_long: { en: "Curly Long", ar: "مجعد طويل" },
  braids: { en: "Braids", ar: "ضفائر" },
};

function AccountPanel({ icon: Icon, title, description, children }: { icon: LucideIcon; title: string; description?: string; children: ReactNode }) {
  return (
    <details className="group overflow-hidden rounded-[1.5rem] border border-border/80 bg-card text-card-foreground shadow-sm">
      <summary className="flex min-h-[4.5rem] cursor-pointer list-none items-center gap-3 px-4 py-3.5 transition-colors hover:bg-muted/45 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring group-open:bg-muted/35 [&::-webkit-details-marker]:hidden">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary"><Icon aria-hidden="true" className="size-5" /></span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-black leading-snug">{title}</span>
          {description && <span className="mt-0.5 block text-xs leading-relaxed text-muted-foreground">{description}</span>}
        </span>
        <ChevronDown aria-hidden="true" className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" />
      </summary>
      <div className="space-y-3 border-t border-border px-3 py-4 sm:px-4">{children}</div>
    </details>
  );
}

const AccountCenter = ({
  language,
  onBack,
  onNav,
  onChangeLanguage,
  onSignIn,
}: {
  language: AppLanguage;
  onBack: () => void;
  onNav?: (c: MainMenuChoice) => void;
  onChangeLanguage?: () => void;
  onSignIn?: () => void;
}) => {
  const text = t[language];
  const ux = uxText[language];
  const direction = language === "ar" ? "rtl" : "ltr";
  const [settingsTab, setSettingsTab] = useState("profile");
  const [name, setName] = useState("");
  const hiddenStudyTools = useHiddenStudyTools();
  const [navMode, setNavMode] = useState<NavVisibilityMode>(getNavVisibilityMode);
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [saving, setSaving] = useState(false);
  const [userId, setUserId] = useState<string>("");
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => { mountedRef.current = false; };
  }, []);
  const characterShown = useStudentCharacterShown(userId);
  const [gender, setGender] = useState<Gender | null>(null);
  const [traits, setTraits] = useState<CharacterTraits | null>(null);
  const [progress, setProgress] = useState<AccountProgress | null>(null);
  const [characterTab, setCharacterTab] = useState<"appearance" | "hats" | "accessories" | "pets">("appearance");
  const { isPremium } = useSubscription();
  const [savedName, setSavedName] = useState("");
  const [pendingRequest, setPendingRequest] = useState<{ id: string; requested_name: string } | null>(null);

  const loadAccount = useCallback(async () => {
    setLoading(true);
    setLoadError(false);
    try {
      const { data: u } = await supabase.auth.getUser();
      if (!mountedRef.current) return;
      if (!u.user) {
        setUserId("");
        setEmail("");
        return;
      }
      setEmail(u.user.email ?? "");
      setUserId(u.user.id);

      const [profileRes, statsRes, pendingRes] = await Promise.allSettled([
        supabase.from("profiles").select("display_name, gender, character").eq("user_id", u.user.id).maybeSingle(),
        supabase.rpc("public_student_profile", { _user_id: u.user.id }),
        supabase
          .from("username_requests")
          .select("id, requested_name")
          .eq("user_id", u.user.id)
          .eq("status", "pending")
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle(),
      ]);
      if (!mountedRef.current) return;

      if (profileRes.status === "fulfilled") {
        const p = profileRes.value.data;
        setName(p?.display_name ?? "");
        setSavedName(p?.display_name ?? "");
        setGender((p?.gender as Gender) ?? null);
        setTraits(((p as any)?.character as CharacterTraits) ?? null);
      }
      if (statsRes.status === "fulfilled") {
        const stats = statsRes.value.data as { lifetime_points?: number; current_streak?: number } | null;
        if (typeof stats?.lifetime_points === "number" && Number.isFinite(stats.lifetime_points)) {
          const streak = stats.current_streak;
          setProgress({ lifetimePoints: stats.lifetime_points, currentStreak: typeof streak === "number" && Number.isFinite(streak) ? streak : null });
        }
      }
      if (pendingRes.status === "fulfilled") {
        setPendingRequest((pendingRes.value.data as { id: string; requested_name: string } | null) ?? null);
      }
    } catch {
      if (mountedRef.current) setLoadError(true);
    } finally {
      if (mountedRef.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAccount();
  }, [loadAccount]);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      const { data: u } = await supabase.auth.getUser();
      if (!u.user) throw new Error("Not signed in");
      const trimmed = name.trim();
      const { data: existing } = await supabase.from("profiles").select("id, display_name").eq("user_id", u.user.id).maybeSingle();
      const currentName = (existing as any)?.display_name ?? "";
      const nameChanged = trimmed !== currentName;

      if (!existing) {
        // First-time profile: create directly (no approval needed for initial name)
        const { error } = await supabase.from("profiles").insert({ user_id: u.user.id, display_name: trimmed, gender, source: getSignupSource() });
        if (error) throw error;
        setSavedName(trimmed);
        localStorage.setItem("app_display_name_v1", trimmed);
        window.dispatchEvent(new Event("app:username-changed"));
        toast.success(text.saved);
      } else if (nameChanged) {
        // Submit a request; do NOT change the profile name yet
        const { data: req, error } = await supabase
          .from("username_requests")
          .insert({ user_id: u.user.id, current_name: currentName, requested_name: trimmed, status: "pending" })
          .select("id, requested_name")
          .single();
        if (error) throw error;
        setPendingRequest(req as any);
        setName(currentName);
        toast.success(text.requestSent);
      } else {
        toast.message(text.noChange);
      }
    } catch (err: any) {
      toast.error(err?.message ?? "Failed");
    } finally { setSaving(false); }
  };

  const pickGender = async (g: Gender) => {
    const base = getAvatarStyle(userId || "anon", g);
    const pixelCharacter = getPixelCharacter(traits?.variant);
    const belongsToOtherGender = pixelCharacter
      ? pixelCharacter.gender !== g
      : (g === "male" && (traits?.variant === KOKI_VARIANT || traits?.variant === CHAMPAGNE_GOWN_VARIANT))
        || (g === "female" && traits?.variant === SAMAR_VARIANT);
    const next = { ...(traits ?? base), ...(belongsToOtherGender ? { variant: 1 as const } : {}) };
    try {
      const { data: u } = await supabase.auth.getUser();
      if (!u.user) return;
      const { data: existing } = await supabase.from("profiles").select("id").eq("user_id", u.user.id).maybeSingle();
      if (existing) {
        const { error } = await supabase.from("profiles").update({ gender: g, character: next as any }).eq("user_id", u.user.id);
        if (error) throw error;
      } else {
        const displayName = name.trim() || "Student";
        const { error } = await supabase.from("profiles").insert({ user_id: u.user.id, display_name: displayName, gender: g, character: next as any, source: getSignupSource() });
        if (error) throw error;
        setName(displayName);
        setSavedName(displayName);
      }
      setGender(g);
      setTraits(next);
      notifyProfileCharacterChanged(u.user.id);
    } catch {
      toast.error(language === "ar" ? "تعذّر حفظ الشخصية. جرّب مرة ثانية." : "Could not save your character. Please try again.");
    }
  };

  const updateTraits = async (patch: Partial<CharacterTraits>) => {
    const next: CharacterTraits = {
      ...(traits ?? getAvatarStyle(userId || "anon", gender ?? "male")),
      ...patch,
    };
    const previous = traits;
    setTraits(next);
    try {
      if (!userId) return;
      const { error } = await supabase.from("profiles").update({ character: next as any }).eq("user_id", userId);
      if (error) throw error;
      notifyProfileCharacterChanged(userId);
    } catch {
      setTraits(current => current === next ? previous : current);
      toast.error(language === "ar" ? "تعذّر حفظ الشخصية. جرّب مرة ثانية." : "Could not save your character. Please try again.");
    }
  };

  const selectKoki = async () => {
    if (!userId) throw new Error("Not signed in");
    const next = { ...(traits ?? getAvatarStyle(userId, "female")), variant: KOKI_VARIANT };
    const { data, error } = await supabase.from("profiles").update({ gender: "female", character: next as any }).eq("user_id", userId).select("user_id").single();
    if (error) throw error;
    if (data?.user_id !== userId) throw new Error("Profile was not saved");
    setGender("female");
    setTraits(next);
    notifyProfileCharacterChanged(userId);
  };

  const selectSamar = async () => {
    if (!userId) throw new Error("Not signed in");
    const next = { ...(traits ?? getAvatarStyle(userId, "male")), variant: SAMAR_VARIANT };
    const { data, error } = await supabase.from("profiles").update({ gender: "male", character: next as any }).eq("user_id", userId).select("user_id").single();
    if (error) throw error;
    if (data?.user_id !== userId) throw new Error("Profile was not saved");
    setGender("male");
    setTraits(next);
    notifyProfileCharacterChanged(userId);
  };

  const selectSpaceCrown = async () => {
    if (!userId || !gender) throw new Error("Character unavailable");
    const next = { ...(traits ?? getAvatarStyle(userId, gender)), variant: SPACE_CROWN_VARIANT };
    const { data, error } = await supabase.from("profiles").update({ character: next })
      .eq("user_id", userId).select("user_id, character").single();
    const saved = data?.character as CharacterTraits | null | undefined;
    if (error || data?.user_id !== userId || saved?.variant !== SPACE_CROWN_VARIANT || saved.spaceCrownUnlocked !== true) {
      throw new Error("Character was not saved");
    }
    setTraits(saved);
    notifyProfileCharacterChanged(userId);
  };

  const selectChampagneGown = async () => {
    if (!userId || gender !== "female") throw new Error("Character unavailable");
    const next = { ...(traits ?? getAvatarStyle(userId, "female")), variant: CHAMPAGNE_GOWN_VARIANT };
    const { data, error } = await supabase.from("profiles").update({ character: next as any })
      .eq("user_id", userId).select("user_id, character").single();
    const saved = data?.character as CharacterTraits | null | undefined;
    if (error || data?.user_id !== userId || saved?.champagneGownUnlocked !== true) {
      throw new Error("Character was not saved");
    }
    setTraits(saved);
    notifyProfileCharacterChanged(userId);
  };

  // Auto-give Premium users the crown by default — but only once, so if they
  // toggle it off it stays off across reloads.
  useEffect(() => {
    if (!userId || !isPremium || !gender) return;
    const flagKey = `crown-defaulted:${userId}`;
    if (localStorage.getItem(flagKey)) return;
    if (traits?.accessory === "crown") { localStorage.setItem(flagKey, "1"); return; }
    updateTraits({ accessory: "crown" });
    localStorage.setItem(flagKey, "1");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPremium, userId, gender]);

  const randomize = () => {
    if (!gender) return;
    const seed = String(Date.now()) + Math.random();
    updateTraits(getAvatarStyle(seed, gender));
  };

  const effective: CharacterTraits | null = gender
    ? { ...getAvatarStyle(userId || "anon", gender), ...(traits ?? {}) }
    : null;
  const [firstAccessory, ...otherAccessories] = getWornAccessories(effective ?? {});
  const hairOptions = gender === "female" ? FEMALE_HAIRSTYLES : MALE_HAIRSTYLES;
  const currentRank = rankFor(progress?.lifetimePoints ?? 0);
  const selectedPets = getSelectedPets(effective);

  const togglePet = (pet: PetDefinition) => {
    if (!isPetUnlocked(pet, currentRank.key)) {
      const requiredRank = RANKS.find((rank) => rank.key === pet.rank);
      toast.error(language === "ar" ? `تُفتح عند رتبة ${requiredRank?.label.ar ?? ""}` : `Unlocks at ${requiredRank?.label.en ?? ""} rank`);
      return;
    }
    if (selectedPets.includes(pet.key)) {
      updateTraits({ pets: selectedPets.filter((key) => key !== pet.key), pet: null });
      return;
    }
    if (selectedPets.length >= 3) {
      toast.error(language === "ar" ? "يمكنك اختيار 3 حيوانات كحد أقصى" : "You can select up to 3 pets");
      return;
    }
    updateTraits({ pets: [...selectedPets, pet.key], pet: null });
  };


  return (
    <main className="account-profile min-h-screen px-3.5 pb-32 text-foreground sm:px-6" dir={direction}>
      <Tabs dir={direction} value={settingsTab} onValueChange={setSettingsTab} className="mx-auto max-w-[67rem] space-y-4 pt-5 sm:space-y-5 sm:pt-8">
        <header className="flex items-center gap-3.5">
          <button
            type="button"
            onClick={onBack}
            aria-label={text.back}
            className="inline-flex size-11 shrink-0 items-center justify-center rounded-full border border-border bg-card text-foreground shadow-sm transition-colors hover:border-primary/40 hover:bg-accent"
          >
            <ArrowLeft className={`w-4 h-4 ${language === "ar" ? "rotate-180" : ""}`} />
          </button>
          <h1 className="text-[1.65rem] font-black leading-tight tracking-tight sm:text-4xl">{ux.settings}</h1>
        </header>

        <TabsList aria-label={ux.settings} className="grid h-auto w-full grid-cols-2 gap-1 rounded-2xl border border-border/80 bg-muted/55 p-1.5 sm:max-w-[30rem]">
          <TabsTrigger value="profile" className={settingsTabStyle}>
            <User aria-hidden="true" className="size-4 shrink-0" />
            {ux.profileTab}
          </TabsTrigger>
          <TabsTrigger value="general" className={settingsTabStyle}>
            <Settings aria-hidden="true" className="size-4 shrink-0" />
            {ux.generalTab}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="profile" forceMount hidden={settingsTab !== "profile"} className="space-y-4 sm:space-y-5">
        {!loading && userId && <AccountOverview
          language={language}
          name={savedName}
          userId={userId}
          gender={gender}
          traits={effective}
          rank={currentRank}
          progress={progress}
          onLeaderboard={onNav ? () => onNav("leaderboard") : undefined}
        />}

        <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)] lg:gap-5">
          <div className="min-w-0 space-y-4">
            <section aria-labelledby="account-personal-info" className="min-w-0 rounded-[1.5rem] border border-border/80 bg-card p-4 text-card-foreground shadow-sm sm:p-5">
              <div className="mb-4 flex items-center gap-3">
                <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
                  <User aria-hidden="true" className="size-5" />
                </div>
                <div className="min-w-0">
                  <h2 id="account-personal-info" className="text-lg font-black leading-snug">{ux.personalInfo}</h2>
                  <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">{ux.personalInfoDesc}</p>
                </div>
              </div>

              {loading ? (
                <div role="status" aria-label={language === "ar" ? "جارٍ تحميل الملف" : "Loading account"} className="flex justify-center py-6">
                  <Loader2 aria-hidden="true" className="size-5 animate-spin text-primary" />
                </div>
              ) : !userId ? (
                <div className="space-y-3 rounded-xl border border-border bg-muted/35 p-4 text-center">
                  <p className="text-sm text-muted-foreground">
                    {loadError
                      ? (language === "ar" ? "تعذّر تحميل بيانات الحساب. تأكد من الاتصال وحاول مرة أخرى." : "Could not load your account. Check your connection and try again.")
                      : (language === "ar" ? "سجّل دخولك لعرض حسابك وتعديل بياناتك." : "Sign in to view and edit your account.")}
                  </p>
                  {loadError ? (
                    <Button type="button" variant="outline" onClick={() => { void loadAccount(); }}>
                      {language === "ar" ? "إعادة المحاولة" : "Try again"}
                    </Button>
                  ) : onSignIn ? (
                    <Button type="button" onClick={onSignIn}>
                      {language === "ar" ? "تسجيل الدخول" : "Sign in"}
                    </Button>
                  ) : null}
                </div>
              ) : (
                <form onSubmit={save} className="grid gap-3.5 sm:grid-cols-2">
                  <div className="min-w-0">
                    <label htmlFor="account-email" className="text-sm font-bold">{text.email}</label>
                    <input id="account-email" value={email} dir="ltr" disabled className="mt-1.5 h-11 w-full rounded-xl border border-border bg-muted/45 px-3 text-sm text-muted-foreground" />
                  </div>
                  <div className="min-w-0">
                    <label htmlFor="account-display-name" className="text-sm font-bold">{text.displayName}</label>
                    <input
                      id="account-display-name"
                      dir="auto"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      maxLength={40}
                      required
                      disabled={!!pendingRequest}
                      className="mt-1.5 h-11 w-full rounded-xl border border-border bg-background/70 px-3 text-sm text-foreground focus-visible:ring-2 focus-visible:ring-ring disabled:bg-muted/45 disabled:text-muted-foreground"
                    />
                  </div>
                  {pendingRequest && <div className="flex min-w-0 items-start gap-2 rounded-xl border border-amber-500/25 bg-amber-500/10 p-3 text-xs leading-relaxed text-amber-900 dark:text-amber-200 sm:col-span-2">
                    <Lock aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
                    <p className="min-w-0">{text.pendingReview} <bdi className="font-bold [overflow-wrap:anywhere]">{pendingRequest.requested_name}</bdi></p>
                  </div>}
                  <button type="submit" disabled={saving || !name.trim() || !!pendingRequest} className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2 text-sm font-bold text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-60 sm:col-span-2 sm:w-auto sm:justify-self-end">
                    {saving ? <><Loader2 aria-hidden="true" className="size-4 animate-spin" />{text.saving}</> : <><Save aria-hidden="true" className="size-4" />{savedName && name.trim() !== savedName ? text.requestName : text.save}</>}
                  </button>
                </form>
              )}
            </section>
            {!loading && userId && <ProfileDetailsCard key={`${userId}:${!!savedName}`} userId={userId} language={language} />}
          </div>

          <div className="min-w-0 space-y-4">
        {!loading && userId && (
          <section className="account-character-visibility" data-visible={characterShown}>
            <span className="account-character-visibility__icon" aria-hidden="true">
              {characterShown ? <Eye className="size-5" /> : <EyeOff className="size-5" />}
            </span>
            <div className="min-w-0">
              <label id="student-character-visibility-label" htmlFor="student-character-visibility" className="block text-sm font-bold leading-snug text-foreground">{language === "ar" ? "إظهار الشخصية" : "Show character"}</label>
              <p id="student-character-visibility-desc" className="mt-1 text-xs leading-snug text-muted-foreground">{characterShown ? (language === "ar" ? "ظاهرة أثناء الدراسة" : "Visible while studying") : (language === "ar" ? "مخفية أثناء الدراسة" : "Hidden while studying")}</p>
            </div>
            <button type="button" id="student-character-visibility" role="switch" aria-checked={characterShown}
              aria-labelledby="student-character-visibility-label" aria-describedby="student-character-visibility-desc"
              onClick={() => setStudentCharacterShown(userId, !characterShown)}
              className="account-character-visibility__toggle">
              <span className="account-character-visibility__track" aria-hidden="true"><span className="account-character-visibility__thumb" /></span>
            </button>
          </section>
        )}
        {!loading && userId && (
          <AccountPanel icon={Sparkles} title={ux.customize} description={ux.customizeDesc}>
            {gender ? (
              <div className="space-y-5">
                <div className="flex flex-col items-center gap-4">
                  <div className={`flex max-w-full justify-center overflow-hidden rounded-3xl border border-border bg-gradient-to-b from-primary/10 to-muted/25 px-3 pb-3 ${characterTab === "hats" || hasTallHat(effective?.hat) ? "pt-12" : "pt-3"}`}>
                    <CharacterAvatar seed={userId} gender={gender} traits={effective} size={218} />
                  </div>
                  {firstAccessory && effective && (
                    <AccessoryFitEditor language={language} gender={gender} traits={effective}
                      accessories={[firstAccessory, ...otherAccessories]}
                      onSave={async (character, edits) => setTraits(await saveProfileAccessoryFit(userId, character, edits))} />
                  )}
                  <div className="w-full space-y-2">
                    <div className="flex gap-2">
                      <button
                        onClick={() => pickGender("male")}
                        className={`flex-1 h-9 rounded-lg text-xs font-semibold border transition ${gender === "male" ? "bg-primary text-primary-foreground border-primary" : "border-white/10 bg-background/40 text-muted-foreground hover:text-foreground"}`}
                      >{text.male}</button>
                      <button
                        onClick={() => pickGender("female")}
                        className={`flex-1 h-9 rounded-lg text-xs font-semibold border transition ${gender === "female" ? "bg-primary text-primary-foreground border-primary" : "border-white/10 bg-background/40 text-muted-foreground hover:text-foreground"}`}
                      >{text.female}</button>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-1 rounded-2xl border border-border bg-muted/30 p-1.5 min-[375px]:grid-cols-4">
                  <button
                    type="button"
                    onClick={() => setCharacterTab("appearance")}
                    aria-pressed={characterTab === "appearance"}
                    className={`h-10 rounded-xl text-xs font-bold transition ${characterTab === "appearance" ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}
                  >
                    {language === "ar" ? "المظهر" : "Appearance"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setCharacterTab("hats")}
                    aria-pressed={characterTab === "hats"}
                    className={`h-10 rounded-xl text-xs font-bold transition ${characterTab === "hats" ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}
                  >
                    {language === "ar" ? "القبعات" : "Hats"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setCharacterTab("accessories")}
                    aria-pressed={characterTab === "accessories"}
                    className={`h-10 rounded-xl text-xs font-bold transition ${characterTab === "accessories" ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}
                  >
                    {text.accessories}
                  </button>
                  <button
                    type="button"
                    onClick={() => setCharacterTab("pets")}
                    aria-pressed={characterTab === "pets"}
                    className={`h-10 rounded-xl text-[10px] font-bold transition sm:text-xs ${characterTab === "pets" ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}
                  >
                    {text.pets}
                  </button>
                </div>

                {characterTab === "appearance" ? (
                  <>

                {isChampagneGown(gender, effective?.variant) && effective?.champagneGownUnlocked === true ? (
                  <p className="rounded-xl border border-border p-3 text-xs text-muted-foreground">
                    {language === "ar"
                      ? "هالفستان جزء من الشخصية. اختَر شخصية ثانية حتى تغيّر الملابس أو لون البشرة."
                      : "This gown is part of the character. Choose another character to change outfits or skin tone."}
                  </p>
                ) : <>
                <WinterOutfitPicker language={language} value={effective?.winterOutfit}
                  onChange={winterOutfit => updateTraits({ winterOutfit })} />

                {/* Skin */}
                <div>
                  <p className="text-[11px] uppercase tracking-wider text-muted-foreground mb-2 flex items-center gap-2">{text.skin}</p>
                  <div className="flex flex-wrap gap-2">
                    {SKIN_COLORS.map((c) => (
                      <button
                        key={c}
                        onClick={() => updateTraits({ skin: c })}
                        className={`w-8 h-8 rounded-full border-2 transition ${effective?.skin === c ? "border-primary scale-110" : "border-white/20 hover:border-white/40"}`}
                        style={{ backgroundColor: c }}
                        aria-label={c}
                      />
                    ))}
                  </div>
                </div>

                </>}

                {/* Character style */}
                <div>
                  <p className="text-[11px] uppercase tracking-wider text-muted-foreground mb-2">{language === "ar" ? "الشخصية" : "Character"}</p>
                  <div className="grid grid-cols-4 gap-2">
                    {getSelectableCharacterOptions(gender).map(({ src, variant: v }) => {
                      const active = (effective?.variant ?? 1) === v;
                      return (
                        <button
                          key={v}
                          onClick={() => updateTraits({ variant: v })}
                          className={`aspect-square rounded-xl border-2 bg-background/40 transition flex items-center justify-center overflow-hidden ${active ? "border-primary scale-105" : "border-white/10 hover:border-white/30"}`}
                          aria-pressed={active}
                          aria-label={`${language === "ar" ? "الشخصية" : "Style"} ${v}`}
                        >
                          <img src={src} alt="" className="w-full h-full object-contain" decoding="async" loading="lazy" draggable={false} />
                        </button>
                      );
                    })}
                  </div>
                  {gender === "female" && <ChampagneGownCharacterCard key={`champagne:${userId}`}
                    userId={userId} language={language}
                    selected={effective?.variant === CHAMPAGNE_GOWN_VARIANT && effective?.champagneGownUnlocked === true}
                    onSelect={selectChampagneGown} />}
                  <CodeLockedCharacterCard key={`space-crown:${userId}`} userId={userId} language={language}
                    character={{
                      key: "space-crown", name: SPACE_CROWN_NAME, art: spaceCrownArt, redeem: "redeem_space_crown_code",
                      english: { current: "Space Crown is your current character", use: "Use Space Crown", code: "Space Crown unlock code", unlock: "Unlock Space Crown" },
                    }}
                    selected={effective?.variant === SPACE_CROWN_VARIANT && effective?.spaceCrownUnlocked === true}
                    onSelect={selectSpaceCrown} />
                  <KokiCharacterCard key={userId} userId={userId} language={language}
                    selected={gender === "female" && effective?.variant === KOKI_VARIANT} onSelect={selectKoki} />
                  <SamarCharacterCard key={`samar:${userId}`} userId={userId} language={language}
                    selected={gender === "male" && effective?.variant === SAMAR_VARIANT} onSelect={selectSamar} />
                </div>

                {isPremium && <div>
                  <p className="text-[11px] uppercase tracking-wider text-muted-foreground mb-2 flex items-center gap-2">
                    👑 {text.crown}
                  </p>
                  <div className="flex gap-2">
                    <button
                      onClick={() => updateTraits({ accessory: "crown" })}
                      className={`flex-1 h-10 rounded-lg text-xs font-semibold border transition ${effective?.accessory === "crown" ? "bg-amber-500/20 border-amber-400 text-amber-200" : "border-white/10 bg-background/40 text-muted-foreground hover:text-foreground"}`}
                    >{text.on}</button>
                    <button
                      onClick={() => updateTraits({ accessory: null })}
                      className={`flex-1 h-10 rounded-lg text-xs font-semibold border transition ${effective?.accessory !== "crown" ? "bg-primary/15 border-primary text-primary" : "border-white/10 bg-background/40 text-muted-foreground hover:text-foreground"}`}
                    >{text.off}</button>
                  </div>
                </div>}
                  </>
                ) : characterTab === "hats" ? (
                  <div>
                    <p className="mb-3 text-[11px] uppercase tracking-wider text-muted-foreground">
                      {language === "ar" ? "اختر قبعتك" : "Choose your hat"}
                    </p>
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                      {[null, ...selectableCharacterHats].map(hat => {
                        const option = hat ? characterHats[hat] : null;
                        const selected = (effective?.hat ?? null) === hat;
                        return (
                          <button
                            key={hat ?? "none"}
                            type="button"
                            aria-pressed={selected}
                            onClick={() => void updateTraits(hat ? { hat, accessory: null } : { hat: null })}
                            className={`flex min-h-24 min-w-0 flex-col items-center justify-center gap-2 rounded-2xl border px-2 py-2.5 text-center text-xs font-bold leading-tight text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary motion-safe:transition-colors ${
                              selected ? "border-primary bg-primary/10" : "border-border bg-background/60 hover:border-primary/50"
                            }`}
                          >
                            {option && <img src={option.src} alt="" className="h-12 w-full max-w-20 object-contain [image-rendering:pixelated]" decoding="async" draggable={false} />}
                            <span>{option?.[language] ?? text.none}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ) : characterTab === "accessories" ? (
                  <div className="space-y-5">
                    <div>
                      <p className="mb-3 text-[11px] uppercase tracking-wider text-muted-foreground">
                        {text.glasses}
                      </p>
                      <div className="grid grid-cols-2 gap-3">
                        <button
                          type="button"
                          onClick={() => {
                            if (effective?.accessory === "glasses") updateTraits({ accessory: null });
                          }}
                          className={`aspect-square rounded-2xl border-2 bg-background/40 p-3 text-xs font-bold transition ${effective?.accessory !== "glasses" ? "border-primary bg-primary/10 text-primary" : "border-white/10 text-muted-foreground hover:border-white/30"}`}
                        >
                          {text.none}
                        </button>
                        <button
                          type="button"
                          onClick={() => updateTraits({ accessory: "glasses" })}
                          className={`relative aspect-square overflow-hidden rounded-2xl border-2 bg-background/40 p-3 transition ${effective?.accessory === "glasses" ? "border-primary bg-primary/10 scale-[1.03]" : "border-white/10 hover:border-white/30"}`}
                          aria-label={text.glasses}
                        >
                          <img src={pixelSunglasses.url} alt="" className="h-full w-full object-contain [image-rendering:pixelated]" draggable={false} />
                          <span className="absolute inset-x-1 bottom-1 rounded-lg bg-background/80 px-1 py-1 text-[10px] font-bold text-foreground backdrop-blur-sm">
                            {text.glasses}
                          </span>
                        </button>
                      </div>
                    </div>

                    <div>
                      <p className="mb-3 text-[11px] uppercase tracking-wider text-muted-foreground">
                        {language === "ar" ? "القلادات" : "Necklaces"}
                      </p>
                      <div className="grid grid-cols-2 gap-3">
                        <button
                          type="button"
                          onClick={() => updateTraits({ chain: null })}
                          className={`aspect-square rounded-2xl border-2 bg-background/40 p-3 text-xs font-bold transition ${!effective?.chain ? "border-primary bg-primary/10 text-primary" : "border-white/10 text-muted-foreground hover:border-white/30"}`}
                        >
                          {text.none}
                        </button>
                        <button
                          type="button"
                          onClick={() => updateTraits({ chain: "gold" })}
                          className={`relative aspect-square overflow-hidden rounded-2xl border-2 bg-background/40 p-3 transition ${effective?.chain === "gold" ? "border-primary bg-primary/10 scale-[1.03]" : "border-white/10 hover:border-white/30"}`}
                          aria-label={text.necklaceGold}
                        >
                          <img src={goldChain.url} alt="" className="h-full w-full object-contain [image-rendering:pixelated]" draggable={false} />
                          <span className="absolute inset-x-1 bottom-1 rounded-lg bg-background/80 px-1 py-1 text-[10px] font-bold text-foreground backdrop-blur-sm">
                            {text.necklaceGold}
                          </span>
                        </button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between gap-3 rounded-2xl border border-white/10 bg-background/40 p-3">
                      <div>
                        <p className="text-sm font-bold text-foreground">{language === "ar" ? "إظهار الحيوانات في ملفك" : "Show pets on your profile"}</p>
                        <p className="mt-0.5 text-xs text-muted-foreground">{language === "ar" ? `${selectedPets.length} من 3 مختارة` : `${selectedPets.length} of 3 selected`}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => updateTraits({ showPets: effective?.showPets === false })}
                        aria-pressed={effective?.showPets !== false}
                        className={`inline-flex h-10 min-w-20 items-center justify-center gap-1.5 rounded-xl border px-3 text-xs font-bold transition ${effective?.showPets !== false ? "border-primary bg-primary/15 text-primary" : "border-white/10 text-muted-foreground"}`}
                      >
                        {effective?.showPets !== false ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
                        {effective?.showPets !== false ? text.on : text.off}
                      </button>
                    </div>

                    <p className="text-[11px] uppercase tracking-wider text-muted-foreground">
                      {language === "ar" ? "اختر حتى 3 حيوانات — تُفتح حسب الرتبة" : "Choose up to 3 pets — unlocked by rank"}
                    </p>
                    <div className="grid grid-cols-3 gap-2">
                      {PET_DEFINITIONS.map((pet) => {
                        const unlocked = isPetUnlocked(pet, currentRank.key);
                        const selected = selectedPets.includes(pet.key);
                        const requiredRank = RANKS.find((rank) => rank.key === pet.rank);
                        return (
                          <button
                            key={pet.key}
                            type="button"
                            onClick={() => togglePet(pet)}
                            aria-pressed={selected}
                            className={`relative aspect-square overflow-hidden rounded-2xl border-2 bg-background/40 p-2 transition ${selected ? "scale-[1.03] border-primary bg-primary/10" : unlocked ? "border-white/10 hover:border-white/30" : "border-white/5 opacity-55"}`}
                          >
                            <img src={pet.image} alt="" className={`h-full w-full object-contain [image-rendering:pixelated] ${unlocked ? "" : "grayscale"}`} draggable={false} />
                            {!unlocked && (
                              <span className="absolute end-1 top-1 rounded-full bg-background/85 p-1 text-muted-foreground">
                                <Lock className="h-3 w-3" />
                              </span>
                            )}
                            <span className="absolute inset-x-1 bottom-1 rounded-lg bg-background/85 px-1 py-1 text-[9px] font-bold text-foreground backdrop-blur-sm">
                              {pet.name[language]}
                              {!unlocked && <span className="block text-[8px] text-muted-foreground">{requiredRank?.label[language]}</span>}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div>
                <p className="text-sm text-muted-foreground mb-4">{text.pickGender}</p>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    onClick={() => pickGender("male")}
                    className="rounded-2xl border border-white/10 bg-background/40 p-4 hover:border-primary/60 transition flex flex-col items-center gap-2"
                  >
                    <CharacterAvatar seed={userId} gender="male" size={80} />
                    <span className="text-sm font-semibold">{text.male}</span>
                  </button>
                  <button
                    onClick={() => pickGender("female")}
                    className="rounded-2xl border border-white/10 bg-background/40 p-4 hover:border-primary/60 transition flex flex-col items-center gap-2"
                  >
                    <CharacterAvatar seed={userId} gender="female" size={80} />
                    <span className="text-sm font-semibold">{text.female}</span>
                  </button>
                </div>
              </div>
            )}
          </AccountPanel>
        )}
          </div>
        </div>
        </TabsContent>

        <TabsContent value="general" forceMount hidden={settingsTab !== "general"}>
        <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)] lg:gap-5">
        <AccountPanel icon={Palette} title={ux.preferences}>
            <div className="space-y-3 rounded-2xl border border-border bg-muted/25 p-3.5 sm:p-4">
              <h3 className="text-sm font-semibold">{text.theme}</h3>
              <ThemePicker language={language} variant="inline" />
            </div>

            <div className="space-y-3 rounded-2xl border border-border bg-muted/25 p-3.5 sm:p-4">
              <div className="flex flex-wrap items-start gap-2.5">
                <div className="w-10 h-10 shrink-0 rounded-xl bg-primary/15 flex items-center justify-center">
                  <SlidersHorizontal className="w-5 h-5 text-primary" />
                </div>
                <div className="min-w-[8rem] flex-1">
                  <h3 className="text-sm font-semibold text-foreground">
                    {language === "ar" ? "تخصيص أدوات الدراسة" : "Customize study tools"}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                    {language === "ar"
                      ? "اخفِ الأدوات التي لا تحتاجها. إذا لم تُخفِ أي أداة فستظهر جميع الأدوات."
                      : "Hide tools you do not need. When none are hidden, every tool is shown."}
                  </p>
                </div>
                {hiddenStudyTools.size > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      saveHiddenStudyTools(new Set());
                      toast.success(language === "ar" ? "تم إظهار جميع الأدوات" : "All tools are now visible");
                    }}
                    className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg border border-primary/30 bg-primary/10 px-2.5 text-[11px] font-semibold text-primary hover:bg-primary/15"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    {language === "ar" ? "إظهار الكل" : "Show all"}
                  </button>
                )}
              </div>

              <div className="grid gap-2">
                {CUSTOMIZABLE_STUDY_TOOLS.filter(tool => isStudentToolVisible(tool.key, isPremium)).map((tool) => {
                  const hidden = hiddenStudyTools.has(tool.key);
                  return (
                    <div key={tool.key} className="flex min-w-0 items-center justify-between gap-2 rounded-xl border border-border bg-background/60 p-2.5">
                      <span className={`min-w-0 truncate text-sm font-medium ${hidden ? "text-muted-foreground" : "text-foreground"}`}>
                        {language === "ar" ? tool.ar : tool.en}
                      </span>
                      <button
                        type="button"
                        aria-pressed={!hidden}
                        onClick={() => {
                          const next = new Set(hiddenStudyTools);
                          if (hidden) next.delete(tool.key);
                          else next.add(tool.key);
                          saveHiddenStudyTools(next);
                        }}
                        className={`inline-flex h-9 min-w-[88px] shrink-0 items-center justify-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition ${
                          hidden
                            ? "border-border bg-background/50 text-muted-foreground hover:border-primary/40 hover:text-foreground"
                            : "border-emerald-500/35 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300"
                        }`}
                      >
                        {hidden ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                        {hidden
                          ? (language === "ar" ? "مخفي" : "Hidden")
                          : (language === "ar" ? "ظاهر" : "Shown")}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            <section className="space-y-3" aria-label={language === "ar" ? "شريط التنقل" : "Navigation bar"}>
              <h3 className="text-sm font-bold">{language === "ar" ? "شريط التنقل" : "Navigation bar"}</h3>
              <div className="flex gap-2" role="group">
                {(["always", "auto-hide"] as const).map((mode) => (
                  <Button key={mode} variant={navMode === mode ? "default" : "outline"}
                    aria-pressed={navMode === mode} onClick={() => { setNavMode(mode); setNavVisibilityMode(mode); }}>
                    {mode === "always" ? (language === "ar" ? "ظاهر دائماً" : "Always visible") : (language === "ar" ? "إخفاء تلقائي" : "Auto-hide")}
                  </Button>
                ))}
              </div>
            </section>

            <div className="space-y-2.5 rounded-2xl border border-border bg-muted/25 p-3.5 sm:p-4">
              <div className="flex items-center gap-2.5">
                <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary"><Settings aria-hidden="true" className="size-4" /></span>
                <h3 className="text-sm font-bold">{text.account}</h3>
              </div>
              <button
                type="button"
                onClick={() => {
                  localStorage.removeItem(LANGUAGE_STORAGE_KEY);
                  onChangeLanguage?.();
                }}
                className="inline-flex min-h-11 w-full items-center justify-between gap-2 rounded-xl border border-border bg-background/60 px-3 text-start text-sm text-foreground transition-colors hover:border-primary/40"
              >
                <span className="inline-flex items-center gap-2"><Globe aria-hidden="true" className="size-4 text-primary" />{text.changeLanguage}</span>
                <span className="text-xs uppercase text-muted-foreground">{language}</span>
              </button>
              <button
                type="button"
                onClick={async () => { await supabase.auth.signOut(); }}
                className="inline-flex min-h-11 w-full items-center gap-2 rounded-xl border border-destructive/30 px-3 text-start text-sm font-semibold text-destructive transition-colors hover:bg-destructive/10"
              >
                <LogOut aria-hidden="true" className="size-4" />{text.signOut}
              </button>
            </div>
        </AccountPanel>

          <div className="min-w-0 space-y-4">
        <AccountPanel icon={MessageCircle} title={ux.services}>
            <ReferralCard language={language} />
            <PushNotificationsCard language={language} />

            <a
              href="https://t.me/ias404"
              target="_blank"
              rel="noopener noreferrer"
              className="block rounded-2xl border border-border bg-muted/25 p-3.5 transition-colors hover:border-primary/40 sm:p-4"
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-primary/15 flex items-center justify-center">
                  <MessageCircle className="w-5 h-5 text-primary" />
                </div>
                <div>
                  <h3 className="text-base font-bold">{text.support}</h3>
                  <p className="text-xs text-muted-foreground mt-1">{text.supportDesc}</p>
                </div>
              </div>
            </a>
        </AccountPanel>

        <TelegramLinkCard language={language} source="profile" />
          </div>
        </div>
        </TabsContent>
      </Tabs>
    </main>
  );
};

export default AccountCenter;
