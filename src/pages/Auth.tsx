import { safeLocalStorage, safeSessionStorage } from "@/lib/safeStorage";
import { useRef, useState } from "react";
import { trackEvent, getSignupSource } from "@/lib/analytics";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable";
import {
  ArrowRight,
  BookOpen,
  Globe2,
  Check,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  ShieldCheck,
} from "lucide-react";
import { toast } from "sonner";
import "./Auth.css";
import { LANGUAGE_STORAGE_KEY, type AppLanguage } from "@/components/LanguageGate";

type AuthMode = "signin" | "signup";

type AuthProps = {
  onAuthed: () => void;
  onGoAdmin?: () => void;
  onGuest?: () => void;
  onLanguageChange?: (language: AppLanguage) => void;
  /** Which tab to show first when the page opens. Defaults to "signin". */
  initialMode?: AuthMode;
};

const AUTH_COPY = {
  ar: {
    signin: "تسجيل الدخول", signup: "إنشاء حساب", welcome: "أهلاً بعودتك", start: "ابدأ دراستك",
    signinDescription: "سجّل دخولك حتى تتابع دراستك من آخر مرة.", signupDescription: "احفظ تقدمك وابدأ خطتك الدراسية بحساب واحد.",
    email: "بريد Gmail", password: "كلمة المرور", forgot: "نسيت كلمة المرور؟", sending: "جارٍ الإرسال…",
    passwordHint: "6 أحرف على الأقل", show: "إظهار كلمة المرور", hide: "إخفاء كلمة المرور", alternative: "أو استخدم بريد Gmail",
    progress: "حسابك يحفظ نقاطك وأيام التزامك وتقدمك الدراسي.", submit: "إنشاء حسابي", privacy: "تابع تقدمك من أي جهاز بحسابك.",
    invalidEmail: "اكتب بريداً صحيحاً ينتهي بـ gmail.com@", created: "تم إنشاء الحساب. افتح بريدك لتأكيده.", ready: "حسابك جاهز",
    failed: "تعذر تسجيل الدخول. تحقق من البريد وكلمة المرور.", resetSent: "أرسلنا رابط تغيير كلمة المرور إلى بريدك.", resetFailed: "تعذر إرسال الرابط. جرّب مرة ثانية.",
    oauthTimeout: "استغرق تسجيل الدخول وقتًا أطول من المتوقع. حاول مرة ثانية وتأكد أن نافذة Google أو Apple لم تُغلق.",
  },
  en: {
    signin: "Sign in", signup: "Create account", welcome: "Welcome back", start: "Start studying smarter",
    signinDescription: "Sign in to continue where you stopped.", signupDescription: "Create your account and build your personal study plan.",
    email: "Gmail address", password: "Password", forgot: "Forgot password?", sending: "Sending…",
    passwordHint: "At least 6 characters", show: "Show password", hide: "Hide password", alternative: "or use Gmail",
    progress: "Your account keeps your points, streak and study progress synced.", submit: "Create my account", privacy: "Continue your study progress on any device.",
    invalidEmail: "Please enter a valid Gmail address ending with @gmail.com", created: "Account created. Check your email to confirm it.", ready: "Your account is ready",
    failed: "Could not sign in. Check your email and password.", resetSent: "Password reset link sent. Check your email.", resetFailed: "Could not send the reset link. Please try again.",
    oauthTimeout: "Sign-in took longer than expected. Try again and make sure the Google or Apple window was not closed.",
  },
} as const;

const GoogleIcon = () => (
  <svg className="h-5 w-5" viewBox="0 0 48 48" aria-hidden="true">
    <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.3 29.3 35.5 24 35.5c-6.4 0-11.5-5.1-11.5-11.5S17.6 12.5 24 12.5c2.9 0 5.6 1.1 7.6 2.9l5.7-5.7C33.6 6.4 29 4.5 24 4.5 13.2 4.5 4.5 13.2 4.5 24S13.2 43.5 24 43.5 43.5 34.8 43.5 24c0-1.2-.1-2.4-.4-3.5z" />
    <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 16 19 12.5 24 12.5c2.9 0 5.6 1.1 7.6 2.9l5.7-5.7C33.6 6.4 29 4.5 24 4.5 16.3 4.5 9.7 8.9 6.3 14.7z" />
    <path fill="#4CAF50" d="M24 43.5c5 0 9.5-1.9 12.9-5l-6-5.1c-2 1.4-4.4 2.2-6.9 2.2-5.3 0-9.7-3.2-11.3-7.7l-6.5 5C9.5 39 16.2 43.5 24 43.5z" />
    <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.3-2.3 4.2-4.4 5.4l6 5.1C40 35.2 43.5 30 43.5 24c0-1.2-.1-2.4-.4-3.5z" />
  </svg>
);

const AppleIcon = () => (
  <svg className="h-5 w-5" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M16.365 1.43c0 1.14-.42 2.2-1.26 3.07-.88.93-1.96 1.47-3.05 1.39-.13-1.13.4-2.27 1.21-3.13.86-.9 2.06-1.46 3.1-1.47.02.05.02.1 0 .14zM20.5 17.27c-.57 1.31-.84 1.9-1.57 3.06-1.02 1.61-2.46 3.62-4.25 3.63-1.59.01-2-1.04-4.16-1.03-2.16.01-2.61 1.05-4.2 1.04-1.79-.01-3.16-1.82-4.18-3.43C-.5 16.95-.83 11.55 1.42 8.68c1.6-2.04 4.12-3.23 6.5-3.23 2.42 0 3.94 1.33 5.94 1.33 1.94 0 3.12-1.33 5.92-1.33 2.11 0 4.35 1.15 5.95 3.14-5.23 2.86-4.38 10.34-5.23 8.68z" />
  </svg>
);

// Send people back to an allowlisted page after email confirmation or Google sign-in.
const RETURN_PATH_PATTERN = /^\/(ministerial-questions|nadia-ministerial-questions|nadia-flashcards|flashcards|mcq-bank|malazam|teachers|enrichments|question-bank|summaries|tools|math|room|follow|paper-review)(\/|$)/;
const getReturnUrl = () => {
  if (typeof window === "undefined") return "";
  const { origin, pathname, search } = window.location;
  return RETURN_PATH_PATTERN.test(pathname) ? `${origin}${pathname}${search}` : origin;
};

export const Auth = ({ onAuthed, onGuest, onLanguageChange, initialMode = "signin" }: AuthProps) => {
  const [language, setLanguage] = useState<AppLanguage>(() => safeLocalStorage.getItem(LANGUAGE_STORAGE_KEY) === "en" ? "en" : "ar");
  const text = AUTH_COPY[language];
  const [authError, setAuthError] = useState("");
  const changeLanguage = (next: AppLanguage) => {
    setLanguage(next);
    safeLocalStorage.setItem(LANGUAGE_STORAGE_KEY, next);
    onLanguageChange?.(next);
  };
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [oauthProvider, setOauthProvider] = useState<"google" | "apple" | null>(null);
  const oauthAttemptRef = useRef(0);
  const [resetting, setResetting] = useState(false);

  const switchMode = (nextMode: AuthMode) => {
    setMode(nextMode);
    setAuthError("");
    setPassword("");
    setShowPassword(false);
  };

  const normalizedGmail = () => email.trim().toLowerCase();

  const hasValidGmail = (value: string) => {
    if (/^[^\s@]+@gmail\.com$/i.test(value)) return true;
    setAuthError(text.invalidEmail);
    return false;
  };

  const handleEmail = async (event: React.FormEvent) => {
    event.preventDefault();
    const normalizedEmail = normalizedGmail();
    if (!hasValidGmail(normalizedEmail)) return;

    setAuthError("");
    setLoading(true);
    try {
      if (mode === "signup") {
        const { data, error } = await supabase.auth.signUp({
          email: normalizedEmail,
          password,
          options: { emailRedirectTo: getReturnUrl() },
        });
        if (error) throw error;

        void trackEvent("signup", { source: getSignupSource() });
        if (!data.session) {
          toast.success(text.created);
          switchMode("signin");
          return;
        }
        toast.success(text.ready);
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email: normalizedEmail,
          password,
        });
        if (error) throw error;
      }

      onAuthed();
    } catch (error: unknown) {
      setAuthError(error instanceof Error ? error.message : text.failed);
    } finally {
      setLoading(false);
    }
  };

  const handlePasswordReset = async () => {
    const normalizedEmail = normalizedGmail();
    if (!hasValidGmail(normalizedEmail)) return;

    setResetting(true);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(normalizedEmail, {
        redirectTo: `${window.location.origin}/reset-password`,
      });
      if (error) throw error;
      toast.success(text.resetSent);
    } catch (error: unknown) {
      setAuthError(error instanceof Error ? error.message : text.resetFailed);
    } finally {
      setResetting(false);
    }
  };

  const handleOAuth = async (provider: "google" | "apple") => {
    if (loading || oauthProvider) return;
    setAuthError("");
    setOauthProvider(provider);
    const attempt = ++oauthAttemptRef.current;
    const timeout = window.setTimeout(() => {
      if (oauthAttemptRef.current !== attempt) return;
      oauthAttemptRef.current += 1;
      setOauthProvider(null);
      setAuthError(text.oauthTimeout);
    }, 15000);
    const startedAt = new Date().toISOString();
    const context = {
      provider,
      origin: window.location.origin,
      href: window.location.href,
      ua: navigator.userAgent,
      startedAt,
    };
    console.log("[OAuth] initiate", context);

    try {
      const result = await lovable.auth.signInWithOAuth(provider, {
        redirect_uri: getReturnUrl(),
      });
      console.log("[OAuth] signInWithOAuth result", {
        provider,
        redirected: (result as { redirected?: boolean })?.redirected,
        hasError: !!result?.error,
        error: result?.error,
      });

      if (oauthAttemptRef.current !== attempt) return;

      if (result.error) {
        const message = result.error.message ?? "Sign-in failed";
        setAuthError(message);
        toast.error(`${provider}: ${message}`);
        return;
      }
      // A top-level OAuth redirect normally unloads this page immediately. If
      // navigation is blocked, clearing the local state keeps the app usable.
      if (result.redirected) return;
      onAuthed();
    } catch (error: unknown) {
      if (oauthAttemptRef.current !== attempt) return;
      console.error("[OAuth] signInWithOAuth threw", { provider, error });
      const message = error instanceof Error ? error.message : "Sign-in failed";
      setAuthError(message);
      toast.error(`${provider}: ${message}`);
    } finally {
      window.clearTimeout(timeout);
      if (oauthAttemptRef.current === attempt) setOauthProvider(null);
    }
  };

  const isSignin = mode === "signin";

  return (
    <main dir={language === "ar" ? "rtl" : "ltr"} lang={language} className="tmz-auth relative flex min-h-[100dvh] items-center justify-center px-4 py-5 sm:px-6 sm:py-10">
      <section className="tmz-auth-shell w-full max-w-[460px]">
        <div className="mb-4 flex items-center justify-end gap-2" role="group" aria-label="Language / اللغة">
          <Globe2 className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
          <div className="tmz-auth-language inline-flex items-center gap-1 rounded-2xl p-1">
          {(["ar", "en"] as const).map((next) => (
            <button key={next} type="button" onClick={() => changeLanguage(next)} aria-pressed={language === next}
              className={`tmz-auth-language-button min-h-11 rounded-xl px-3 text-sm ${language === next ? "font-bold" : "font-medium"}`}>
              {next === "ar" ? "العربية" : "English"}
            </button>
          ))}
          </div>
        </div>
        <header className="mb-5 flex flex-col items-center text-center">
          <div className="tmz-auth-logo mb-3 grid h-[72px] w-[72px] place-items-center rounded-[22px]">
            <img src="/app-icon-192.png" alt="" className="h-14 w-14 rounded-2xl" />
          </div>
          <p className="text-base font-extrabold uppercase tracking-[0.2em] text-primary" lang="en" dir="ltr">Tamayzak</p>
          <p className="mt-1 text-sm text-muted-foreground">{language === "ar" ? "مساحتك للدراسة" : "Your study space"}</p>
        </header>
        <a href="/malazam/" className="tmz-auth-library mb-4 flex min-h-[58px] items-center gap-3 rounded-[18px] px-3 py-2.5 text-sm font-bold text-foreground">
          <span className="tmz-auth-library-icon grid h-10 w-10 shrink-0 place-items-center rounded-xl text-white"><BookOpen className="h-5 w-5" aria-hidden="true" /></span>
          <span className="min-w-0 flex-1 text-start">{language === "ar" ? "تصفح ملازم السادس العلمي 2027" : "Browse Sixth Scientific study booklets"}</span>
          <ArrowRight aria-hidden="true" className={`h-4 w-4 shrink-0 text-primary ${language === "ar" ? "rotate-180" : ""}`} />
        </a>

        <div className="tmz-auth-panel relative rounded-[26px] p-4 sm:p-6">

          <div className="tmz-auth-tabs relative grid grid-cols-2 gap-1 rounded-2xl p-1" role="tablist" aria-label={language === "ar" ? "الدخول أو إنشاء حساب" : "Authentication mode"}>
            {(["signin", "signup"] as const).map((item) => {
              const active = mode === item;
              return (
                <button
                  key={item}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => switchMode(item)}
                  className="tmz-auth-tab min-h-11 rounded-xl px-2 text-sm font-bold transition-all"
                >
                  {item === "signin" ? text.signin : text.signup}
                </button>
              );
            })}
          </div>

          <div className="relative mb-5 mt-5 sm:mt-6">
            <h1 className="text-2xl font-extrabold tracking-tight text-foreground sm:text-3xl">
              {isSignin ? text.welcome : text.start}
            </h1>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              {isSignin ? text.signinDescription : text.signupDescription}
            </p>
          </div>

          <div className="tmz-auth-providers grid gap-2.5">
            <button
              type="button"
              onClick={() => handleOAuth("google")}
              disabled={loading || oauthProvider !== null}
              aria-busy={oauthProvider === "google"}
              className="tmz-auth-provider tmz-auth-google flex min-h-[52px] items-center justify-center gap-2 rounded-2xl px-3 font-semibold disabled:pointer-events-none disabled:opacity-60"
            >
              {oauthProvider === "google" ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> : <GoogleIcon />}
              Google
            </button>
            <button
              type="button"
              onClick={() => handleOAuth("apple")}
              disabled={loading || oauthProvider !== null}
              aria-busy={oauthProvider === "apple"}
              className="tmz-auth-provider tmz-auth-apple flex min-h-[52px] items-center justify-center gap-2 rounded-2xl px-3 font-semibold disabled:pointer-events-none disabled:opacity-60"
            >
              {oauthProvider === "apple" ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> : <AppleIcon />}
              Apple
            </button>
          </div>

          <div className="my-5 flex items-center gap-3" aria-hidden="true">
            <div className="h-px flex-1 bg-border" />
            <span className="text-xs font-semibold text-muted-foreground">{text.alternative}</span>
            <div className="h-px flex-1 bg-border" />
          </div>

          <form onSubmit={handleEmail} className="space-y-3.5" noValidate aria-busy={loading}>
            {authError && <p id="auth-error" role="alert" className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm leading-6 text-destructive">{authError}</p>}
            <div>
              <label htmlFor="auth-email" className="mb-2 block text-sm font-bold text-foreground">
                {text.email}
              </label>
              <div className="relative" dir="ltr">
                <Mail className="pointer-events-none absolute start-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <input
                  id="auth-email"
                  type="email"
                  inputMode="email"
                  dir="ltr"
                  aria-invalid={authError === text.invalidEmail || undefined}
                  aria-describedby={authError ? "auth-error" : undefined}
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="name@gmail.com"
                  className="tmz-auth-input h-[52px] w-full rounded-2xl ps-11 pe-4 text-base text-foreground outline-none transition"
                />
              </div>
            </div>

            <div>
              <div className="mb-2 flex items-center justify-between gap-3">
                <label htmlFor="auth-password" className="text-sm font-bold text-foreground">
                  {text.password}
                </label>
                {isSignin && (
                  <button
                    type="button"
                    onClick={handlePasswordReset}
                    disabled={resetting}
                    className="tmz-auth-reset rounded-lg px-1 text-xs font-semibold text-primary hover:underline disabled:opacity-60"
                  >
                    {resetting ? text.sending : text.forgot}
                  </button>
                )}
              </div>
              <div className="relative">
                <Lock className="pointer-events-none absolute start-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <input
                  id="auth-password"
                  type={showPassword ? "text" : "password"}
                  autoComplete={isSignin ? "current-password" : "new-password"}
                  required
                  minLength={6}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder={isSignin ? text.password : text.passwordHint}
                  className="tmz-auth-input h-[52px] w-full rounded-2xl ps-11 pe-12 text-base text-foreground outline-none transition"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((shown) => !shown)}
                  className="tmz-auth-password-toggle absolute end-1 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-xl text-muted-foreground hover:bg-muted hover:text-foreground"
                  aria-label={showPassword ? text.hide : text.show}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {!isSignin && (
              <div className="flex items-start gap-2 rounded-2xl bg-primary/10 px-3 py-2.5 text-xs leading-5 text-muted-foreground">
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                {text.progress}
              </div>
            )}

            <button
              type="submit"
              disabled={loading || password.length < 6 || !email.trim()}
              className="tmz-auth-submit group flex min-h-[54px] w-full items-center justify-center gap-2 rounded-2xl px-5 text-sm font-extrabold disabled:pointer-events-none"
            >
              {loading ? (
                <><Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /><span>{isSignin ? text.signin : text.submit}…</span></>
              ) : (
                <>
                  {isSignin ? text.signin : text.submit}
                  <ArrowRight className={`h-4 w-4 ${language === "ar" ? "rotate-180" : ""}`} />
                </>
              )}
            </button>
          </form>

          <div className="mt-5 flex items-center justify-center gap-2 text-center text-xs leading-5 text-muted-foreground">
            <ShieldCheck className="h-4 w-4 text-primary" />
            <span>{text.privacy}</span>
          </div>
        </div>

        {onGuest && (
          <button
            type="button"
            onClick={onGuest}
            className="tmz-auth-library mt-4 flex min-h-12 w-full items-center justify-center rounded-2xl px-4 text-sm font-bold text-foreground"
          >
            متابعة كضيف · Continue as guest
          </button>
        )}
      </section>
    </main>
  );
};

export default Auth;
