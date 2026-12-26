import { lazy, Suspense, useEffect, useState } from "react";
import { Shield, LogOut, FileText, Check, Trash2, Loader2, Download, Clock, Layers, Bell, Plus, Send, Newspaper, Upload, Users as UsersIcon, Search, Ban, RotateCcw, UserCog, X, Timer, BookOpen, Crown, KeyRound, StickyNote, Coins, Sparkles, Flame, Pencil, Save, Link2, GraduationCap, Trophy, Languages } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { SUMMARY_SUBJECTS } from "./Summaries";
import * as pdfjsLib from "pdfjs-dist";
import pdfWorkerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import AdminNotesTab from "@/components/AdminNotesTab";
import AdminTelegramDelivery from "@/components/AdminTelegramDelivery";
import AdminTelegramBotDirectory from "@/components/AdminTelegramBotDirectory";
import TelegramLinkCard from "@/components/TelegramLinkCard";
import AdminBankTab from "@/components/AdminBankTab";
import AdminAnalyticsTab from "@/components/AdminAnalyticsTab";
import ChapterProgressCircles from "@/components/ChapterProgressCircles";
import AdminCreditsTab from "@/components/AdminCreditsTab";
import AdminPointsTab from "@/components/AdminPointsTab";
import AdminMistakesTab from "@/components/AdminMistakesTab";
import AdminAnnouncementsTab from "@/components/AdminAnnouncementsTab";
import AdminTeachersTab from "@/components/AdminTeachersTab";
import AdminFrenchFlashcardsTab from "@/components/AdminFrenchFlashcardsTab";
import AdminMalazamTab from "@/components/AdminMalazamTab";
import AdminBattleChannelTab from "@/components/AdminBattleChannelTab";
import AdminCouponsTab from "@/components/AdminCouponsTab";
import AdminPaidPremiumActivation from "@/components/AdminPaidPremiumActivation";
import Eidiytak from "@/pages/Eidiytak";
import AdminNouraContestTab from "@/components/AdminNouraContestTab";
import { Button } from "@/components/ui/button";
import NadawiAdminTestButton from "@/components/NadawiAdminTestButton";
import WhoIsBest from "./WhoIsBest";
import RegenerateDailyGamesButton from "@/components/RegenerateDailyGamesButton";
import DailyGamesListButton from "@/components/DailyGamesListButton";
import { flashcardsCh8 } from "@/data/flashcardsCh8";
import { flashcardsCh8Ar } from "@/data/flashcardsCh8Ar";
import type { AppLanguage } from "@/components/LanguageGate";
import { NOURA_CONTEST_TITLE } from "@/lib/nouraContestApi";

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

const LiteratureCourse = lazy(() => import("./LiteratureCourse"));
const AdminQuestionBankPdfs = lazy(() => import("@/components/AdminQuestionBankPdfs"));

type Row = {
  id: string;
  user_id: string;
  name: string;
  description: string | null;
  subject: string;
  file_path: string;
  approved: boolean;
  created_at: string;
};

const AdminDashboard = ({ onLogout, language = "ar" }: { onLogout: () => void; language?: AppLanguage }) => {
  type Tab = "literatureCourse" | "pending" | "approved" | "flashcards" | "frenchFlashcards" | "malazam" | "notifications" | "news" | "users" | "usernames" | "aifiles" | "notes" | "bank" | "bankPdfs" | "analytics" | "credits" | "points" | "announcements" | "mistakes" | "teachers" | "whoIsBest" | "coupons" | "battleChannel" | "nouraContest" | "eidiytak";
  const [tab, setTab] = useState<Tab>(() => {
    if (typeof window !== "undefined" && new URLSearchParams(window.location.search).get("section") === "french-flashcards") {
      return "frenchFlashcards";
    }
    if (typeof window !== "undefined" && new URLSearchParams(window.location.search).get("section") === "literature-course") return "literatureCourse";
    if (typeof window !== "undefined" && new URLSearchParams(window.location.search).get("section") === "noura-contest") return "nouraContest";
    if (typeof window !== "undefined" && new URLSearchParams(window.location.search).get("section") === "eidiytak") return "eidiytak";
    if (typeof window !== "undefined" && new URLSearchParams(window.location.search).get("section") === "question-bank-pdfs") return "bankPdfs";
    return "pending";
  });
  const sectionLabels: Record<Tab, string> = {
    battleChannel: "كروب التحدّيات", literatureCourse: "دورة الأدب", pending: "Summaries — Pending", approved: "Summaries — Approved", flashcards: "Flashcards",
    frenchFlashcards: "French Flashcards", malazam: "Al-Malazam Library",
    notifications: "Notifications", news: "News", users: "Users", usernames: "Username Requests",
    aifiles: "AI Files", notes: "Notes & Enrichments", bank: "MCQ Bank", analytics: "Analytics",
    bankPdfs: language === "ar" ? "بنك الأسئلة PDF" : "Question Bank PDFs",
    credits: "Credits", points: "Points", announcements: "Announcements", mistakes: "Common Mistakes",
    teachers: "Our Teachers", whoIsBest: "Who Is Best", coupons: "Premium Coupons / أكواد Premium",
    nouraContest: NOURA_CONTEST_TITLE[language],
    eidiytak: language === "ar" ? "عيديتك" : "Eidiytak",
  };
  // Owner gate: only this email sees every tab. Other admins are moderators
  // and see the review, upload and moderation tabs below.
  const OWNER_EMAIL = "majs11@gmail.com";
  const FLASHCARD_ADMIN_EMAILS = new Set(["dania28hanna@gmail.com"]);
  const [ownerId, setOwnerId] = useState<string | null>(null);
  const isOwner = ownerId !== null;
  const [isFlashcardOnlyAdmin, setIsFlashcardOnlyAdmin] = useState(false);
  const [accessReady, setAccessReady] = useState(false);
  useEffect(() => {
    (async () => {
      const { data } = await supabase.auth.getUser();
      const email = (data.user?.email ?? "").trim().toLowerCase();
      const flashcardOnly = FLASHCARD_ADMIN_EMAILS.has(email);
      setOwnerId(email === OWNER_EMAIL ? data.user?.id ?? null : null);
      setIsFlashcardOnlyAdmin(flashcardOnly);
      if (flashcardOnly) setTab("flashcards");
      setAccessReady(true);
    })();
  }, []);
  const MOD_TABS: Tab[] = ["pending", "flashcards", "usernames", "aifiles", "whoIsBest", "bankPdfs"];
  const canSee = (t: Tab) => t === "coupons" || t === "literatureCourse" || isOwner || (isFlashcardOnlyAdmin ? t === "flashcards" : MOD_TABS.includes(t));
  useEffect(() => {
    if (accessReady && !canSee(tab)) setTab(isFlashcardOnlyAdmin ? "flashcards" : "pending");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accessReady, isOwner, isFlashcardOnlyAdmin]);
  useEffect(() => {
    if (!accessReady || typeof window === "undefined") return;
    const url = new URL(window.location.href);
    if (tab === "literatureCourse") url.searchParams.set("section", "literature-course");
    else if (tab === "frenchFlashcards") url.searchParams.set("section", "french-flashcards");
    else if (tab === "nouraContest") url.searchParams.set("section", "noura-contest");
    else if (tab === "eidiytak") url.searchParams.set("section", "eidiytak");
    else if (tab === "bankPdfs") url.searchParams.set("section", "question-bank-pdfs");
    else if (["french-flashcards", "literature-course", "noura-contest", "eidiytak", "question-bank-pdfs"].includes(url.searchParams.get("section") ?? "")) url.searchParams.delete("section");
    window.history.replaceState({}, "", `${url.pathname}${url.search}${url.hash}`);
  }, [accessReady, tab]);
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchRows = async () => {
    if (tab !== "pending" && tab !== "approved") return;
    setLoading(true);
    const { data, error } = await supabase
      .from("summaries")
      .select("*")
      .eq("approved", tab === "approved")
      .order("created_at", { ascending: false });
    if (error) toast.error(error.message);
    setRows((data ?? []) as Row[]);
    setLoading(false);
  };

  useEffect(() => { fetchRows(); }, [tab]);

  // Flashcards state
  type FC = { id: string; subject: string; chapter: string; language: string; question: string; answer: string; created_at: string; approved: boolean; created_by: string | null; delete_requested_at: string | null; delete_requested_by: string | null };
  const [fcs, setFcs] = useState<FC[]>([]);
  const [fcLoading, setFcLoading] = useState(false);
  const [fcActionId, setFcActionId] = useState<string | null>(null);
  const [fcSearch, setFcSearch] = useState("");
  const [fcForm, setFcForm] = useState({ subject: "physics", chapter: "1", language: "en", question: "", answer: "" });
  const [fcFilter, setFcFilter] = useState<"pending" | "approved" | "deletion" | "all">("all");
  const [fcSubjectFilter, setFcSubjectFilter] = useState<string>("all");
  const [fcChapterFilter, setFcChapterFilter] = useState<string>("all");
  const loadFcs = async () => {
    setFcLoading(true);
    let q = supabase.from("custom_flashcards").select("*").order("created_at", { ascending: false });
    if (fcFilter === "pending") q = q.eq("approved", false);
    if (fcFilter === "approved") q = q.eq("approved", true);
    if (fcFilter === "deletion") q = q.not("delete_requested_at", "is", null);
    if (fcSubjectFilter !== "all") q = q.eq("subject", fcSubjectFilter);
    if (fcChapterFilter !== "all") q = q.eq("chapter", fcChapterFilter);
    const { data, error } = await q;
    if (error) toast.error(error.message);
    setFcs((data ?? []) as FC[]);
    setFcLoading(false);
  };
  useEffect(() => { if (tab === "flashcards") loadFcs(); }, [tab, fcFilter, fcSubjectFilter, fcChapterFilter]);
  useEffect(() => { setFcChapterFilter("all"); }, [fcSubjectFilter]);
  const [fcChapters, setFcChapters] = useState<string[]>([]);
  useEffect(() => {
    (async () => {
      let q = supabase.from("custom_flashcards").select("chapter");
      if (fcSubjectFilter !== "all") q = q.eq("subject", fcSubjectFilter);
      const { data } = await q;
      const chs = Array.from(new Set((data ?? []).map((r: any) => r.chapter).filter(Boolean)))
        .sort((a: string, b: string) => {
          const na = Number(a), nb = Number(b);
          if (!isNaN(na) && !isNaN(nb)) return na - nb;
          return a.localeCompare(b);
        });
      setFcChapters(chs as string[]);
    })();
  }, [fcSubjectFilter, fcs.length]);
  const addFc = async () => {
    if (!fcForm.question.trim() || !fcForm.answer.trim()) return toast.error("Question and answer required");
    const { data: u } = await supabase.auth.getUser();
    const { error } = await supabase.from("custom_flashcards").insert({ ...fcForm, created_by: u.user?.id, approved: true });
    if (error) return toast.error(error.message);
    toast.success("Flashcard added");
    setFcForm({ ...fcForm, question: "", answer: "" });
    loadFcs();
  };
  const approveFc = async (id: string) => {
    const { error } = await supabase.from("custom_flashcards").update({ approved: true }).eq("id", id);
    if (error) return toast.error(error.message);
    toast.success("Approved");
    setFcs((r) => r.filter((x) => x.id !== id));
  };
  const requestFcDeletion = async (id: string) => {
    if (!confirm("Send this flashcard for deletion approval? It will not be deleted yet.")) return;
    setFcActionId(id);
    const { data: authData } = await supabase.auth.getUser();
    const { error } = await supabase
      .from("custom_flashcards")
      .update({ delete_requested_at: new Date().toISOString(), delete_requested_by: authData.user?.id ?? null })
      .eq("id", id);
    setFcActionId(null);
    if (error) return toast.error(error.message);
    toast.success("Deletion request submitted. Approval is still required.");
    loadFcs();
  };
  const cancelFcDeletion = async (id: string) => {
    setFcActionId(id);
    const { error } = await supabase
      .from("custom_flashcards")
      .update({ delete_requested_at: null, delete_requested_by: null })
      .eq("id", id);
    setFcActionId(null);
    if (error) return toast.error(error.message);
    toast.success("Deletion request cancelled");
    loadFcs();
  };
  const approveFcDeletion = async (id: string) => {
    const card = fcs.find((item) => item.id === id);
    if (!card?.delete_requested_at) return toast.error("A deletion request is required first");
    if (!confirm("Approve this deletion? The flashcard will be permanently deleted.")) return;
    setFcActionId(id);
    const { error } = await supabase
      .from("custom_flashcards")
      .delete()
      .eq("id", id)
      .not("delete_requested_at", "is", null);
    setFcActionId(null);
    if (error) return toast.error(error.message);
    toast.success("Deletion approved and flashcard deleted");
    setFcs((r) => r.filter((x) => x.id !== id));
  };

  const [importingCh8, setImportingCh8] = useState(false);
  const importCh8Deck = async () => {
    if (!confirm("Import the built-in Physics Chapter 8 flashcards (English + Arabic) into the admin-managed list? Existing cards will be skipped.")) return;
    setImportingCh8(true);
    const { data: u } = await supabase.auth.getUser();
    const { data: existing } = await supabase.from("custom_flashcards").select("question, language").eq("subject", "physics").eq("chapter", "8");
    const seen = new Set((existing ?? []).map((r: any) => `${r.language}::${(r.question ?? "").trim().toLowerCase()}`));
    const rows = [
      ...flashcardsCh8.map((c) => ({ subject: "physics", chapter: "8", language: "en", question: c.q, answer: c.a })),
      ...flashcardsCh8Ar.map((c) => ({ subject: "physics", chapter: "8", language: "ar", question: c.q, answer: c.a })),
    ].filter((r) => !seen.has(`${r.language}::${r.question.trim().toLowerCase()}`))
      .map((r) => ({ ...r, created_by: u.user?.id ?? null, approved: true }));
    if (rows.length === 0) {
      setImportingCh8(false);
      return toast.success("All Chapter 8 cards are already imported.");
    }
    const { error } = await supabase.from("custom_flashcards").insert(rows);
    setImportingCh8(false);
    if (error) return toast.error(error.message);
    toast.success(`Imported ${rows.length} Chapter 8 flashcards (EN + AR)`);
    loadFcs();
  };

  const normalizedFcSearch = fcSearch.trim().toLowerCase();
  const visibleFcs = normalizedFcSearch
    ? fcs.filter((f) => [f.question, f.answer, f.subject, f.chapter, f.language].some((value) => value.toLowerCase().includes(normalizedFcSearch)))
    : fcs;
  const pendingDeletionCount = fcs.filter((f) => Boolean(f.delete_requested_at)).length;

  // Notifications state
  type Notif = { id: string; title: string; body: string; link: string | null; created_at: string; telegram_sent: boolean; push_sent: boolean; link_updated_at: string | null };
  const [notifs, setNotifs] = useState<Notif[]>([]);
  const [notifForm, setNotifForm] = useState<{ title: string; body: string; link: string; file: File | null; video: File | null }>({ title: "", body: "", link: "", file: null, video: null });
  const [notifBusy, setNotifBusy] = useState(false);
  const [pushBusy, setPushBusy] = useState(false);
  const [editingNotifId, setEditingNotifId] = useState<string | null>(null);
  const [editingNotifLink, setEditingNotifLink] = useState("");
  const [notifEditBusy, setNotifEditBusy] = useState(false);
  const loadNotifs = async () => {
    const { data } = await supabase.from("notifications").select("*").order("created_at", { ascending: false });
    setNotifs((data ?? []) as Notif[]);
  };
  useEffect(() => { if (tab === "notifications") loadNotifs(); }, [tab]);
  const sendNotif = async () => {
    if (!notifForm.title.trim()) return toast.error("Title required");
    const link = notifForm.link.trim();
    if (link && !/^https?:\/\//i.test(link)) return toast.error("Link must start with http:// or https://");
    setNotifBusy(true);
    try {
      const { data: u } = await supabase.auth.getUser();
      let photo_url: string | null = null;
      let video_url: string | null = null;
      if (notifForm.file) {
        const ext = notifForm.file.name.split(".").pop() || "jpg";
        const path = `notif/${u.user?.id}/${Date.now()}.${ext}`;
        const { error: upErr } = await supabase.storage.from("news").upload(path, notifForm.file);
        if (upErr) throw upErr;
        photo_url = supabase.storage.from("news").getPublicUrl(path).data.publicUrl;
      }
      if (notifForm.video) {
        const ext = notifForm.video.name.split(".").pop() || "mp4";
        const path = `notif/${u.user?.id}/${Date.now()}-vid.${ext}`;
        const { error: upErr } = await supabase.storage.from("news").upload(path, notifForm.video, { contentType: notifForm.video.type || "video/mp4" });
        if (upErr) throw upErr;
        video_url = supabase.storage.from("news").getPublicUrl(path).data.publicUrl;
      }
      const { data: inserted, error } = await supabase.from("notifications").insert({ title: notifForm.title, body: notifForm.body, link: link || null, created_by: u.user?.id }).select("id").single();
      if (error) throw error;
      const notificationId = inserted.id;
      toast.success("Notification sent to all users");
      try {
        const { data: tg, error: tgError } = await supabase.functions.invoke("telegram-notify", {
          body: { title: notifForm.title, body: notifForm.body, link: link || null, photo_url, video_url, audience: "all", notification_key: `notif:${notificationId}` },
        });
        if (tgError) throw tgError;
        if (tg && typeof tg === "object" && "sent" in (tg as Record<string, unknown>)) {
          const t = tg as { sent: number; failed: number; total: number; continuing?: boolean };
          if (t.sent > 0) await supabase.from("notifications").update({ telegram_sent: true }).eq("id", notificationId);
          toast.success(t.continuing
            ? `Telegram: first ${t.sent} delivered — sending to the rest of ${t.total} in the background`
            : `Telegram: ${t.sent}/${t.total} delivered${t.failed ? ` (${t.failed} failed)` : ""}`);
        }
      } catch (e: any) {
        toast.error(`Telegram push failed: ${e?.message ?? e}`);
      }
      // Also deliver as a browser push notification (FCM) to all devices
      // that opted in to notifications.
      try {
        setPushBusy(true);
        const { data: push, error: pushErr } = await supabase.functions.invoke("send-push", {
          body: { title: notifForm.title, body: notifForm.body, link: link || null, message_id: notificationId },
        });
        if (pushErr) throw pushErr;
        const p = push as { sent?: number; failed?: number; total?: number; reason?: string };
        if (p.reason === "no_tokens") {
          toast("No devices registered for push notifications yet.");
        } else {
          if ((p.sent ?? 0) > 0) await supabase.from("notifications").update({ push_sent: true }).eq("id", notificationId);
          toast.success(`Push: ${p.sent ?? 0}/${p.total ?? 0} delivered${p.failed ? ` (${p.failed} failed)` : ""}`);
        }
      } catch (e: any) {
        toast.error(`FCM push failed: ${e?.message ?? e}`);
      } finally {
        setPushBusy(false);
      }
      setNotifForm({ title: "", body: "", link: "", file: null, video: null });
      loadNotifs();
    } catch (e: any) {
      toast.error(e?.message ?? "Failed");
    } finally {
      setNotifBusy(false);
    }
  };
  const delNotif = async (id: string) => {
    if (!confirm("Delete this notification?")) return;
    const { error } = await supabase.from("notifications").delete().eq("id", id);
    if (error) return toast.error(error.message);
    setNotifs((r) => r.filter((x) => x.id !== id));
  };
  const saveNotifLink = async (notification: Notif) => {
    const link = editingNotifLink.trim();
    if (link && !/^https?:\/\//i.test(link)) return toast.error("Link must start with http:// or https://");
    setNotifEditBusy(true);
    try {
      const { data, error } = await supabase.functions.invoke("update-notification-link", {
        body: { notification_id: notification.id, link: link || null },
      });
      if (error) throw error;
      const result = data as {
        telegram?: { edited?: number; failed?: number; legacy?: number };
        push?: { sent?: number; failed?: number; total?: number; reason?: string } | null;
        push_error?: string | null;
      };
      setNotifs((rows) => rows.map((row) => row.id === notification.id
        ? { ...row, link: link || null, link_updated_at: new Date().toISOString() }
        : row));
      setEditingNotifId(null);
      setEditingNotifLink("");
      const telegram = result.telegram;
      if (notification.telegram_sent) {
        toast.success(`Telegram links updated: ${telegram?.edited ?? 0}${telegram?.failed ? ` · ${telegram.failed} failed` : ""}${telegram?.legacy ? ` · ${telegram.legacy} older messages could not be edited` : ""}`);
      }
      if (notification.push_sent) {
        const push = result.push;
        if (result.push_error) toast.error(result.push_error);
        else if (push?.reason === "no_tokens") toast("Link saved. No push devices are currently registered.");
        else toast.success(`Corrected push: ${push?.sent ?? 0}/${push?.total ?? 0} delivered${push?.failed ? ` (${push.failed} failed)` : ""}`);
      }
      if (!notification.telegram_sent && !notification.push_sent) toast.success("Notification link updated");
    } catch (e: any) {
      toast.error(e?.message ?? "Could not update notification link");
    } finally {
      setNotifEditBusy(false);
    }
  };

  // News state
  type NewsRow = { id: string; title: string; description: string; image_path: string | null; link: string | null; created_at: string };
  const [news, setNews] = useState<NewsRow[]>([]);
  const [newsForm, setNewsForm] = useState<{ title: string; description: string; link: string; file: File | null }>({ title: "", description: "", link: "", file: null });
  const [newsBusy, setNewsBusy] = useState(false);
  const loadNews = async () => {
    const { data } = await supabase.from("news").select("*").order("created_at", { ascending: false });
    setNews((data ?? []) as NewsRow[]);
  };
  useEffect(() => { if (tab === "news") loadNews(); }, [tab]);
  const newsImageUrl = (p: string | null) => p ? supabase.storage.from("news").getPublicUrl(p).data.publicUrl : null;
  const postNews = async () => {
    if (!newsForm.title.trim()) return toast.error("Title required");
    const linkTrim = newsForm.link.trim();
    if (linkTrim) {
      try { new URL(linkTrim); } catch { return toast.error("Invalid link URL"); }
    }
    setNewsBusy(true);
    try {
      const { data: u } = await supabase.auth.getUser();
      let image_path: string | null = null;
      if (newsForm.file) {
        const ext = newsForm.file.name.split(".").pop() || "jpg";
        const path = `${u.user?.id}/${Date.now()}.${ext}`;
        const { error: upErr } = await supabase.storage.from("news").upload(path, newsForm.file);
        if (upErr) throw upErr;
        image_path = path;
      }
      const { data: newsRow, error } = await supabase.from("news").insert({ title: newsForm.title, description: newsForm.description, image_path, link: linkTrim || null, created_by: u.user?.id }).select("id").single();
      if (error) throw error;
      toast.success("News posted — all users notified");
      try {
        const { data: tg } = await supabase.functions.invoke("telegram-notify", {
          body: { title: `📰 ${newsForm.title}`, body: newsForm.description, link: linkTrim || null, audience: "all", notification_key: `news:${newsRow?.id}` },
        });
        if (tg && typeof tg === "object" && "sent" in (tg as Record<string, unknown>)) {
          const t = tg as { sent: number; failed: number; total: number };
          toast.success(`Telegram: ${t.sent}/${t.total} delivered${t.failed ? ` (${t.failed} failed)` : ""}`);
        }
      } catch (e: any) {
        toast.error(`Telegram push failed: ${e?.message ?? e}`);
      }
      setNewsForm({ title: "", description: "", link: "", file: null });
      loadNews();
    } catch (e: any) {
      toast.error(e.message ?? "Failed");
    } finally {
      setNewsBusy(false);
    }
  };
  const delNews = async (n: NewsRow) => {
    if (!confirm("Delete this news item?")) return;
    if (n.image_path) await supabase.storage.from("news").remove([n.image_path]);
    const { error } = await supabase.from("news").delete().eq("id", n.id);
    if (error) return toast.error(error.message);
    setNews((r) => r.filter((x) => x.id !== n.id));
  };

  // Users / Bans state
  type UserRow = { user_id: string; display_name: string; email: string | null; banned: boolean; banned_until: string | null; is_premium?: boolean; premium_expires_at?: string | null; current_streak: number };
  const [userQuery, setUserQuery] = useState("");
  const [userResults, setUserResults] = useState<UserRow[]>([]);
  const [userBusy, setUserBusy] = useState(false);
  const [userActionId, setUserActionId] = useState<string | null>(null);
  const [premiumBusyId, setPremiumBusyId] = useState<string | null>(null);
  const [streakBusyId, setStreakBusyId] = useState<string | null>(null);
  const [openTopicProgressFor, setOpenTopicProgressFor] = useState<string | null>(null);
  const [streakDrafts, setStreakDrafts] = useState<Record<string, number>>({});
  const searchUsers = async () => {
    if (!userQuery.trim()) { setUserResults([]); return; }
    setUserBusy(true);
    const { data, error } = await supabase.functions.invoke("admin-manage-users", { body: { action: "search", q: userQuery.trim() } });
    setUserBusy(false);
    if (error) return toast.error(error.message);
    const users = ((data as any)?.users ?? []) as UserRow[];
    setStreakDrafts(Object.fromEntries(users.map((u) => [u.user_id, Math.max(0, u.current_streak ?? 0)])));
    setUserResults(users.map((u) => ({ ...u, current_streak: Math.max(0, u.current_streak ?? 0) })));
  };

  const increaseStreak = async (u: UserRow) => {
    const days = Math.floor(streakDrafts[u.user_id] ?? u.current_streak ?? 0);
    if (days < u.current_streak) return toast.error("Streak can only be increased");
    if (days === u.current_streak) return toast("Move the slider to increase the streak");
    setStreakBusyId(u.user_id);
    const { data, error } = await supabase.functions.invoke("admin-manage-users", {
      body: { action: "set_streak", user_id: u.user_id, days },
    });
    setStreakBusyId(null);
    if (error || (data as any)?.error) return toast.error(error?.message ?? (data as any)?.error ?? "Failed");
    const savedDays = Number((data as any)?.current_streak ?? days);
    setUserResults((rows) => rows.map((row) => row.user_id === u.user_id ? { ...row, current_streak: savedDays } : row));
    setStreakDrafts((drafts) => ({ ...drafts, [u.user_id]: savedDays }));
    toast.success(`Streak increased to ${savedDays} days`);
  };
  const toggleBan = async (u: UserRow) => {
    const action = u.banned ? "unban" : "ban";
    if (action === "ban" && !confirm(`Ban ${u.display_name}? They won't be able to sign in.`)) return;
    setUserActionId(u.user_id);
    const { data, error } = await supabase.functions.invoke("admin-manage-users", { body: { action, user_id: u.user_id } });
    setUserActionId(null);
    if (error || (data as any)?.error) return toast.error(error?.message ?? (data as any)?.error ?? "Failed");
    toast.success(action === "ban" ? "User banned" : "User unbanned");
    setUserResults((r) => r.map((x) => x.user_id === u.user_id ? { ...x, banned: !u.banned } : x));
  };

  const togglePremium = async (u: UserRow) => {
    const grant = !u.is_premium;
    let months = 12;
    if (grant) {
      const input = prompt(`Grant Premium to ${u.display_name} for how many months?`, "12");
      if (input === null) return;
      const n = Math.floor(Number(input));
      if (!Number.isFinite(n) || n < 1 || n > 120) return toast.error("Enter 1–120 months");
      months = n;
    } else {
      if (!confirm(`Revoke Premium from ${u.display_name}?`)) return;
    }
    setPremiumBusyId(u.user_id);
    const { data, error } = await supabase.functions.invoke("admin-manage-users", {
      body: grant
        ? { action: "grant_premium", user_id: u.user_id, months }
        : { action: "revoke_premium", user_id: u.user_id },
    });
    setPremiumBusyId(null);
    if (error || (data as any)?.error) return toast.error(error?.message ?? (data as any)?.error ?? "Failed");
    toast.success(grant ? `Granted Premium for ${months} month(s)` : "Premium revoked");
    setUserResults((r) =>
      r.map((x) =>
        x.user_id === u.user_id
          ? { ...x, is_premium: grant, premium_expires_at: grant ? (data as any)?.expires_at ?? null : null }
          : x,
      ),
    );
  };

  const [resetBusyId, setResetBusyId] = useState<string | null>(null);
  const [setPassBusyId, setSetPassBusyId] = useState<string | null>(null);
  const setPasswordManually = async (u: UserRow) => {
    const pw = prompt(`Set a new password for ${u.display_name} (8–72 characters). The user can sign in with it immediately.`);
    if (pw === null) return;
    const pass = pw.trim();
    if (pass.length < 8 || pass.length > 72) return toast.error("Password must be 8–72 characters");
    setSetPassBusyId(u.user_id);
    const { data, error } = await supabase.functions.invoke("admin-manage-users", {
      body: { action: "set_password", user_id: u.user_id, password: pass },
    });
    setSetPassBusyId(null);
    if (error || (data as any)?.error) return toast.error(error?.message ?? (data as any)?.error ?? "Failed");
    toast.success("Password updated");
  };
  const sendPasswordReset = async (u: UserRow) => {
    if (!u.email) return toast.error("This user has no email on file.");
    if (!confirm(`Send a password reset email to ${u.email}?`)) return;
    setResetBusyId(u.user_id);
    const { data, error } = await supabase.functions.invoke("admin-manage-users", {
      body: {
        action: "send_password_reset",
        user_id: u.user_id,
        redirect_to: `${window.location.origin}/reset-password`,
      },
    });
    setResetBusyId(null);
    if (error || (data as any)?.error) return toast.error(error?.message ?? (data as any)?.error ?? "Failed");
    toast.success(`Password reset email sent to ${u.email}`);
  };

  // Per-user study sessions (admin can view + delete)
  type SessionRow = { id: string; subject: string; mission: string | null; duration_seconds: number; points: number; mission_completed: boolean; created_at: string };
  const [openSessionsFor, setOpenSessionsFor] = useState<string | null>(null);
  const [sessions, setSessions] = useState<SessionRow[]>([]);
  const [sessionsLoading, setSessionsLoading] = useState(false);
  const [sessionBusyId, setSessionBusyId] = useState<string | null>(null);
  const toggleSessions = async (u: UserRow) => {
    if (openSessionsFor === u.user_id) { setOpenSessionsFor(null); setSessions([]); return; }
    setOpenSessionsFor(u.user_id);
    setSessions([]);
    setSessionsLoading(true);
    const { data, error } = await supabase.functions.invoke("admin-manage-users", { body: { action: "list_sessions", user_id: u.user_id } });
    setSessionsLoading(false);
    if (error || (data as any)?.error) return toast.error(error?.message ?? (data as any)?.error ?? "Failed");
    setSessions(((data as any)?.sessions ?? []) as SessionRow[]);
  };
  const deleteSession = async (s: SessionRow) => {
    if (!confirm(`Delete this ${s.subject} session (${Math.round(s.duration_seconds / 60)} min, ${s.points} pts)? Points awarded will also be removed.`)) return;
    setSessionBusyId(s.id);
    const { data, error } = await supabase.functions.invoke("admin-manage-users", { body: { action: "delete_session", session_id: s.id } });
    setSessionBusyId(null);
    if (error || (data as any)?.error) return toast.error(error?.message ?? (data as any)?.error ?? "Failed");
    toast.success("Session deleted");
    setSessions((r) => r.filter((x) => x.id !== s.id));
  };
  const fmtDuration = (s: number) => {
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    return h > 0 ? `${h}h ${m}m` : `${m}m`;
  };

  // Username change requests state
  type UReq = { id: string; user_id: string; current_name: string | null; requested_name: string; status: string; created_at: string };
  const [ureqs, setUreqs] = useState<UReq[]>([]);
  const [ureqLoading, setUreqLoading] = useState(false);
  const [ureqBusyId, setUreqBusyId] = useState<string | null>(null);
  const loadUreqs = async () => {
    setUreqLoading(true);
    const { data, error } = await supabase
      .from("username_requests")
      .select("id, user_id, current_name, requested_name, status, created_at")
      .eq("status", "pending")
      .order("created_at", { ascending: false });
    if (error) toast.error(error.message);
    setUreqs((data ?? []) as UReq[]);
    setUreqLoading(false);
  };
  useEffect(() => { if (tab === "usernames") loadUreqs(); }, [tab]);

  // AI Files (subject reference indexing)
  const SUBJECTS = ["biology","physics","chemistry","arabic","french","english"];
  type StorageObj = { name: string };
  type IndexedRow = { file_name: string; char_count: number; updated_at: string; chapter: string };
  const [aiSubject, setAiSubject] = useState("biology");
  const [aiChapter, setAiChapter] = useState("ch1");
  const [aiChapterInput, setAiChapterInput] = useState("");
  const [aiFiles, setAiFiles] = useState<StorageObj[]>([]);
  const [aiIndexed, setAiIndexed] = useState<IndexedRow[]>([]);
  const [aiAllChapters, setAiAllChapters] = useState<string[]>([]);
  const [aiSubjectChapters, setAiSubjectChapters] = useState<string[]>([]);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiBusy, setAiBusy] = useState<string | null>(null);
  const [aiUploading, setAiUploading] = useState(false);
  const [aiRefreshTick, setAiRefreshTick] = useState(0);
  const refreshAiChapters = () => setAiRefreshTick((t) => t + 1);
  const loadAi = async () => {
    setAiLoading(true);
    const folder = aiChapter === "general" ? aiSubject : `${aiSubject}/${aiChapter}`;
    const [filesRes, idxRes] = await Promise.all([
      supabase.storage.from("files").list(folder, { limit: 200 }),
      supabase.from("subject_file_text").select("file_name,char_count,updated_at,chapter").eq("subject", aiSubject),
    ]);
    setAiFiles(
      (filesRes.data ?? []).filter(
        (o: { name: string; id?: string | null }) =>
          o.name && !o.name.startsWith(".") && o.name !== ".lovkeep" && o.id !== null,
      ),
    );
    const all = (idxRes.data ?? []) as IndexedRow[];
    setAiIndexed(all.filter((r) => r.chapter === aiChapter));
    const chs = Array.from(new Set(all.map((r) => r.chapter).filter(Boolean))).sort();
    setAiAllChapters(chs);
    setAiLoading(false);
  };
  useEffect(() => { if (tab === "aifiles") loadAi(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [tab, aiSubject, aiChapter, aiRefreshTick]);

  // Auto-discover chapters in the storage bucket whenever the subject changes,
  // and auto-switch aiChapter to the first chapter that actually has files.
  useEffect(() => {
    if (tab !== "aifiles") return;
    let cancelled = false;
    (async () => {
      const { data, error } = await supabase.rpc("list_subject_chapters", { _subject: aiSubject });
      if (cancelled || error) return;
      const ordered = ((data ?? []) as Array<{ chapter: string }>)
        .map((r) => r.chapter)
        .filter(Boolean)
        .sort();
      setAiSubjectChapters(ordered);
      if (ordered.length > 0 && !ordered.includes(aiChapter)) {
        setAiChapter(ordered[0]);
      }
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aiSubject, tab, aiRefreshTick]);

  // Refresh chapter list when storage objects change (any admin upload/delete)
  // and when the window/tab regains focus.
  useEffect(() => {
    if (tab !== "aifiles") return;
    const channel = supabase
      .channel("ai-files-storage")
      .on(
        "postgres_changes",
        { event: "*", schema: "storage", table: "objects", filter: "bucket_id=eq.files" },
        () => refreshAiChapters(),
      )
      .subscribe();
    const onFocus = () => refreshAiChapters();
    window.addEventListener("focus", onFocus);
    return () => {
      supabase.removeChannel(channel);
      window.removeEventListener("focus", onFocus);
    };
  }, [tab]);
  const uploadAi = async (file: File) => {
    setAiUploading(true);
    const path = aiChapter === "general" ? `${aiSubject}/${file.name}` : `${aiSubject}/${aiChapter}/${file.name}`;
    const { error } = await supabase.storage.from("files").upload(path, file, { upsert: true });
    setAiUploading(false);
    if (error) return toast.error(error.message);
    toast.success("Uploaded. Click Index to extract text.");
    refreshAiChapters();
  };
  const buildIndexBody = async (name: string) => {
    let body: Record<string, unknown> = { subject: aiSubject, chapter: aiChapter, file_name: name };
    if (name.toLowerCase().endsWith(".pdf")) {
      try {
        const path = aiChapter === "general" ? `${aiSubject}/${name}` : `${aiSubject}/${aiChapter}/${name}`;
        const { data: blob } = await supabase.storage.from("files").download(path);
        if (blob) {
          const pdf = await pdfjsLib.getDocument({ data: new Uint8Array(await blob.arrayBuffer()) }).promise;
          const chunks: string[] = [];
          let chars = 0;
          for (let pageNo = 1; pageNo <= pdf.numPages && chars < 200_000; pageNo++) {
            const page = await pdf.getPage(pageNo);
            const content = await page.getTextContent();
            const text = content.items.map((item) => ("str" in item ? item.str : "")).join(" ");
            chunks.push(text);
            chars += text.length;
          }
          body = { ...body, text: chunks.join("\n").slice(0, 200_000) };
        }
      } catch { /* fall back to server-side indexing */ }
    }
    return body;
  };
  const indexOne = async (name: string) => {
    setAiBusy(name);
    const body = await buildIndexBody(name);
    const { data, error } = await supabase.functions.invoke("index-subject-file", { body });
    setAiBusy(null);
    if (error) return toast.error(error.message);
    const r = (data as { results?: Array<{ ok: boolean; chars?: number; error?: string }> })?.results?.[0];
    if (r?.ok) toast.success(`Indexed (${r.chars} chars)`); else toast.error(r?.error ?? "Index failed");
    loadAi();
  };
  const indexAll = async () => {
    setAiBusy("__all__");
    const results: Array<{ ok: boolean }> = [];
    for (const file of aiFiles) {
      const body = await buildIndexBody(file.name);
      const { data, error } = await supabase.functions.invoke("index-subject-file", { body });
      const r = (data as { results?: Array<{ ok: boolean }> })?.results?.[0];
      results.push({ ok: !error && r?.ok === true });
    }
    setAiBusy(null);
    toast.success(`Indexed ${results.filter((x) => x.ok).length}/${results.length} files`);
    loadAi();
  };
  const deleteAi = async (name: string) => {
    if (!confirm(`Delete ${name} from storage and index?`)) return;
    const delPath = aiChapter === "general" ? `${aiSubject}/${name}` : `${aiSubject}/${aiChapter}/${name}`;
    await supabase.storage.from("files").remove([delPath]).catch(() => {});
    await supabase.from("subject_file_text").delete().eq("subject", aiSubject).eq("chapter", aiChapter).eq("file_name", name);
    toast.success("Deleted");
    refreshAiChapters();
  };
  const addChapter = () => {
    const c = aiChapterInput.trim().toLowerCase().replace(/[^a-z0-9_-]/g, "-");
    if (!c) return;
    setAiChapter(c);
    setAiChapterInput("");
  };
  const decideUreq = async (r: UReq, decision: "approved" | "rejected") => {
    const { data: u } = await supabase.auth.getUser();
    setUreqBusyId(r.id);
    const { error } = await supabase
      .from("username_requests")
      .update({ status: decision, reviewed_by: u.user?.id, reviewed_at: new Date().toISOString() })
      .eq("id", r.id);
    setUreqBusyId(null);
    if (error) return toast.error(error.message);
    toast.success(decision === "approved" ? "Name change approved" : "Request rejected");
    setUreqs((rs) => rs.filter((x) => x.id !== r.id));
  };

  const approve = async (id: string) => {
    const { error } = await supabase.from("summaries").update({ approved: true }).eq("id", id);
    if (error) return toast.error(error.message);
    toast.success("Approved");
    setRows((r) => r.filter((x) => x.id !== id));
  };

  const remove = async (id: string, path: string) => {
    if (!confirm("Delete this file permanently?")) return;
    await supabase.storage.from("summaries").remove([path]);
    const { error } = await supabase.from("summaries").delete().eq("id", id);
    if (error) return toast.error(error.message);
    toast.success("Deleted");
    setRows((r) => r.filter((x) => x.id !== id));
  };

  const view = async (path: string) => {
    const { data, error } = await supabase.storage.from("summaries").createSignedUrl(path, 120);
    if (error || !data) return toast.error(error?.message ?? "Failed");
    window.open(data.signedUrl, "_blank", "noopener,noreferrer");
  };

  const logout = async () => {
    await supabase.auth.signOut();
    onLogout();
  };

  const subjLabel = (code: string) => SUMMARY_SUBJECTS.find((s) => s.code === code)?.en ?? code;
  const subjTag = (code: string) => SUMMARY_SUBJECTS.find((s) => s.code === code)?.tag ?? `#${code}`;

  if (!accessReady) {
    return (
      <main className="min-h-screen flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </main>
    );
  }

  return (
    <main className="min-h-screen px-4 py-10 relative overflow-hidden">
      <div className="pointer-events-none absolute -top-40 -left-40 w-[28rem] h-[28rem] rounded-full bg-primary/20 blur-3xl animate-float" />
      <div className="pointer-events-none absolute -bottom-40 -right-40 w-[28rem] h-[28rem] rounded-full bg-accent/20 blur-3xl animate-float" style={{ animationDelay: "2s" }} />

      <header className="max-w-6xl mx-auto flex items-center justify-between mb-8 relative z-10">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-primary/15 flex items-center justify-center">
            <Shield className="w-5 h-5 text-primary" />
          </div>
          <div>
            <h1 className="text-2xl font-bold gradient-text leading-tight">Admin Dashboard</h1>
            <p className="text-xs text-muted-foreground">Manage uploaded content</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {isOwner && <DailyGamesListButton />}
          {isOwner && <RegenerateDailyGamesButton />}
          <button onClick={logout} className="inline-flex items-center gap-2 px-3 h-10 rounded-xl border border-white/10 bg-secondary/60 hover:bg-secondary text-sm">
            <LogOut className="w-4 h-4" /> Sign out
          </button>
        </div>
      </header>
      <div className="relative mx-auto mb-6 max-w-6xl"><NadawiAdminTestButton /></div>


      <div className="max-w-6xl mx-auto relative z-10">
        <label className="mb-5 block max-w-md">
          <span className="mb-2 block text-sm font-semibold">Jump to section / انتقل للقسم</span>
          <select value={tab} onChange={(event) => setTab(event.target.value as Tab)} className="min-h-11 w-full rounded-xl border border-border bg-background px-3 py-2 text-base text-foreground">
            {(Object.keys(sectionLabels) as Tab[]).filter(canSee).map((section) => <option key={section} value={section}>{sectionLabels[section]}</option>)}
          </select>
        </label>
        <div className="mb-6 hidden flex-wrap gap-2 border-b border-border xl:flex" role="group" aria-label="Dashboard sections">
          <Button variant={tab === "coupons" ? "secondary" : "ghost"} onClick={() => setTab("coupons")}><KeyRound />Premium Coupons</Button>
          {canSee("pending") && (
            <button onClick={() => setTab("pending")} className={`px-4 py-2.5 text-sm font-medium border-b-2 -mb-px transition-colors whitespace-nowrap ${tab === "pending" ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground"}`}>
              <Clock className="w-4 h-4 inline mr-1.5" />Summaries — Pending
            </button>
          )}
          {canSee("approved") && (
            <button onClick={() => setTab("approved")} className={`px-4 py-2.5 text-sm font-medium border-b-2 -mb-px transition-colors whitespace-nowrap ${tab === "approved" ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground"}`}>
              <Check className="w-4 h-4 inline mr-1.5" />Summaries — Approved
            </button>
          )}
          {canSee("flashcards") && (
            <button onClick={() => setTab("flashcards")} className={`px-4 py-2.5 text-sm font-medium border-b-2 -mb-px transition-colors whitespace-nowrap ${tab === "flashcards" ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground"}`}>
              <Layers className="w-4 h-4 inline mr-1.5" />Flashcards
            </button>
          )}
          {canSee("literatureCourse") && <button onClick={() => setTab("literatureCourse")} className={`px-4 py-2.5 text-sm font-medium border-b-2 -mb-px whitespace-nowrap ${tab === "literatureCourse" ? "border-primary text-primary" : "border-transparent text-muted-foreground"}`}>دورة الأدب</button>}
          {canSee("frenchFlashcards") && (
            <button onClick={() => setTab("frenchFlashcards")} className={`px-4 py-2.5 text-sm font-medium border-b-2 -mb-px transition-colors whitespace-nowrap ${tab === "frenchFlashcards" ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground"}`}>
              <Languages className="w-4 h-4 inline mr-1.5" />French Flashcards
            </button>
          )}
          {isOwner && (
            <button onClick={() => setTab("malazam")} className={`px-4 py-2.5 text-sm font-medium border-b-2 -mb-px transition-colors whitespace-nowrap ${tab === "malazam" ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground"}`}>
              <BookOpen className="w-4 h-4 inline mr-1.5" />Al-Malazam
            </button>
          )}
          {canSee("notifications") && (
            <button onClick={() => setTab("notifications")} className={`px-4 py-2.5 text-sm font-medium border-b-2 -mb-px transition-colors whitespace-nowrap ${tab === "notifications" ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground"}`}>
              <Bell className="w-4 h-4 inline mr-1.5" />Notifications
            </button>
          )}
          {canSee("news") && (
            <button onClick={() => setTab("news")} className={`px-4 py-2.5 text-sm font-medium border-b-2 -mb-px transition-colors whitespace-nowrap ${tab === "news" ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground"}`}>
              <Newspaper className="w-4 h-4 inline mr-1.5" />News
            </button>
          )}
          {canSee("users") && (
            <button onClick={() => setTab("users")} className={`px-4 py-2.5 text-sm font-medium border-b-2 -mb-px transition-colors whitespace-nowrap ${tab === "users" ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground"}`}>
              <UsersIcon className="w-4 h-4 inline mr-1.5" />Users
            </button>
          )}
          {isOwner && (
            <button type="button" onClick={() => setTab("nouraContest")} className={`whitespace-nowrap border-b-2 px-4 py-2.5 text-sm font-medium ${tab === "nouraContest" ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground"}`}>
              <Trophy aria-hidden="true" className="me-1.5 inline size-4" />{sectionLabels.nouraContest}
            </button>
          )}
          {isOwner && (
            <Button variant={tab === "eidiytak" ? "secondary" : "ghost"} className="min-h-11 shrink-0" onClick={() => setTab("eidiytak")}>
              <Trophy aria-hidden="true" className="size-4" />{sectionLabels.eidiytak}
            </Button>
          )}
          {canSee("usernames") && (
            <button onClick={() => setTab("usernames")} className={`px-4 py-2.5 text-sm font-medium border-b-2 -mb-px transition-colors whitespace-nowrap ${tab === "usernames" ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground"}`}>
              <UserCog className="w-4 h-4 inline mr-1.5" />Username Requests
            </button>
          )}
          {canSee("aifiles") && (
            <button onClick={() => setTab("aifiles")} className={`px-4 py-2.5 text-sm font-medium border-b-2 -mb-px transition-colors whitespace-nowrap ${tab === "aifiles" ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground"}`}>
              <BookOpen className="w-4 h-4 inline mr-1.5" />AI Files
            </button>
          )}
          {canSee("notes") && (
            <button onClick={() => setTab("notes")} className={`px-4 py-2.5 text-sm font-medium border-b-2 -mb-px transition-colors whitespace-nowrap ${tab === "notes" ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground"}`}>
              <StickyNote className="w-4 h-4 inline mr-1.5" />Notes
            </button>
          )}
          {isOwner && (
            <button onClick={() => setTab("teachers")} className={`px-4 py-2.5 text-sm font-medium border-b-2 -mb-px transition-colors whitespace-nowrap ${tab === "teachers" ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground"}`}>
              <GraduationCap className="w-4 h-4 inline mr-1.5" />Our Teachers
            </button>
          )}
          {canSee("whoIsBest") && (
            <button onClick={() => setTab("whoIsBest")} className={`px-4 py-2.5 text-sm font-medium border-b-2 -mb-px transition-colors whitespace-nowrap ${tab === "whoIsBest" ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground"}`}>
              <Trophy className="w-4 h-4 inline mr-1.5" />Who Is Best
            </button>
          )}
          {isOwner && (
            <button onClick={() => setTab("analytics")} className={`px-4 py-2.5 text-sm font-medium border-b-2 -mb-px transition-colors whitespace-nowrap ${tab === "analytics" ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground"}`}>
              Analytics
            </button>
          )}
          {isOwner && (
            <button onClick={() => setTab("credits")} className={`px-4 py-2.5 text-sm font-medium border-b-2 -mb-px transition-colors whitespace-nowrap ${tab === "credits" ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground"}`}>
              Credits
            </button>
          )}
          {isOwner && (
            <button onClick={() => setTab("points")} className={`px-4 py-2.5 text-sm font-medium border-b-2 -mb-px transition-colors whitespace-nowrap ${tab === "points" ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground"}`}>
              <Coins className="w-4 h-4 inline mr-1.5" />Points
            </button>
          )}
          {canSee("bank") && (
            <button onClick={() => setTab("bank")} className={`px-4 py-2.5 text-sm font-medium border-b-2 -mb-px transition-colors whitespace-nowrap ${tab === "bank" ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground"}`}>
              <BookOpen className="w-4 h-4 inline mr-1.5" />{sectionLabels.bank}
            </button>
          )}
          {canSee("bankPdfs") && (
            <button type="button" onClick={() => setTab("bankPdfs")} className={`min-h-11 whitespace-nowrap border-b-2 px-4 py-2.5 text-sm font-medium ${tab === "bankPdfs" ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground"}`}>
              <FileText className="me-1.5 inline size-4" />{sectionLabels.bankPdfs}
            </button>
          )}
          {isOwner && (
            <button onClick={() => setTab("announcements")} className={`px-4 py-2.5 text-sm font-medium border-b-2 -mb-px transition-colors whitespace-nowrap ${tab === "announcements" ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground"}`}>
              <Sparkles className="w-4 h-4 inline mr-1.5" />Announcements
            </button>
          )}
          {isOwner && (
            <button onClick={() => setTab("mistakes")} className={`px-4 py-2.5 text-sm font-medium border-b-2 -mb-px transition-colors whitespace-nowrap ${tab === "mistakes" ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground"}`}>
              Common Mistakes
            </button>
          )}
        </div>

        {tab === "eidiytak" && ownerId ? (<Eidiytak language={language} userId={ownerId} admin />) : tab === "nouraContest" && ownerId ? (<AdminNouraContestTab language={language} ownerId={ownerId} />) : tab === "battleChannel" ? (<AdminBattleChannelTab />) : tab === "coupons" ? (
          <AdminCouponsTab />
        ) : tab === "whoIsBest" ? (
          <WhoIsBest language="en" isAdmin onBack={() => setTab("pending")} />
        ) : tab === "teachers" ? (
          <AdminTeachersTab />
        ) : tab === "malazam" ? (
          <AdminMalazamTab />
        ) : tab === "mistakes" ? (
          <AdminMistakesTab />
        ) : tab === "announcements" ? (
          <AdminAnnouncementsTab />
        ) : tab === "points" ? (
          <AdminPointsTab />
        ) : tab === "credits" ? (
          <AdminCreditsTab />

        ) : tab === "analytics" ? (
          <AdminAnalyticsTab />

        ) : tab === "bank" ? (
          <AdminBankTab />
        ) : tab === "bankPdfs" ? (
          <Suspense fallback={<p role="status">{language === "ar" ? "دا نحمّل بنك الأسئلة…" : "Loading the question bank…"}</p>}>
            <AdminQuestionBankPdfs language={language} />
          </Suspense>
        ) : tab === "notes" ? (
          <AdminNotesTab />
        ) : tab === "literatureCourse" ? (
          <Suspense fallback={<p>جاري تحميل دورة الأدب…</p>}><LiteratureCourse isAr={true} onClose={() => setTab("pending")} /></Suspense>
        ) : tab === "frenchFlashcards" ? (
          <>
            <a href="/tmz-ctrl-8462/french-flashcards" className="mb-5 inline-flex min-h-11 items-center rounded-xl border border-border px-4 text-sm font-semibold hover:bg-secondary">Open teacher dashboard & manage French staff</a>
            <AdminFrenchFlashcardsTab />
          </>
        ) : tab === "flashcards" ? (
          <div className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="rounded-2xl border border-white/10 bg-secondary/40 p-4">
                <p className="text-xs uppercase tracking-wider text-muted-foreground">Loaded flashcards</p>
                <p className="mt-1 text-2xl font-bold">{fcs.length}</p>
              </div>
              <div className="rounded-2xl border border-white/10 bg-secondary/40 p-4">
                <p className="text-xs uppercase tracking-wider text-muted-foreground">Awaiting review</p>
                <p className="mt-1 text-2xl font-bold text-amber-400">{fcs.filter((f) => !f.approved).length}</p>
              </div>
              <div className="rounded-2xl border border-red-500/20 bg-red-500/5 p-4">
                <p className="text-xs uppercase tracking-wider text-muted-foreground">Deletion requests</p>
                <p className="mt-1 text-2xl font-bold text-red-400">{pendingDeletionCount}</p>
              </div>
            </div>
            <div className="rounded-2xl p-5 border border-white/10 bg-secondary/40 backdrop-blur space-y-3">
              <h3 className="font-semibold flex items-center gap-2"><Plus className="w-4 h-4 text-primary" /> Add flashcard</h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <select value={fcForm.subject} onChange={(e) => setFcForm({ ...fcForm, subject: e.target.value })} className="h-10 px-3 rounded-lg bg-background border border-white/10 text-sm">
                  {["physics","chemistry","biology","english","french","arabic"].map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
                <input aria-label="Chapter (e.g. 1)" value={fcForm.chapter} onChange={(e) => setFcForm({ ...fcForm, chapter: e.target.value })} placeholder="Chapter (e.g. 1)" className="h-10 px-3 rounded-lg bg-background border border-white/10 text-sm" />
                <select value={fcForm.language} onChange={(e) => setFcForm({ ...fcForm, language: e.target.value })} className="h-10 px-3 rounded-lg bg-background border border-white/10 text-sm">
                  <option value="en">English</option>
                  <option value="ar">Arabic</option>
                </select>
              </div>
              <textarea aria-label="Question" value={fcForm.question} onChange={(e) => setFcForm({ ...fcForm, question: e.target.value })} placeholder="Question" rows={2} className="w-full px-3 py-2 rounded-lg bg-background border border-white/10 text-sm" />
              <textarea aria-label="Answer" value={fcForm.answer} onChange={(e) => setFcForm({ ...fcForm, answer: e.target.value })} placeholder="Answer" rows={3} className="w-full px-3 py-2 rounded-lg bg-background border border-white/10 text-sm" />
              <div className="flex flex-wrap gap-2">
                <button onClick={addFc} className="inline-flex items-center gap-2 px-4 h-10 rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 text-sm">
                  <Plus className="w-4 h-4" /> Add flashcard
                </button>
                <button onClick={importCh8Deck} disabled={importingCh8} className="inline-flex items-center gap-2 px-4 h-10 rounded-lg bg-secondary border border-white/10 hover:bg-secondary/80 text-sm disabled:opacity-50">
                  {importingCh8 ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />} Import Physics Ch8 deck (EN + AR)
                </button>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <button onClick={() => setFcFilter("pending")} className={`px-3 py-1.5 rounded-full text-xs border ${fcFilter === "pending" ? "bg-primary text-primary-foreground border-primary" : "border-white/10 bg-secondary/40 text-muted-foreground"}`}>
                <Clock className="w-3 h-3 inline mr-1" /> Pending review
              </button>
              <button onClick={() => setFcFilter("approved")} className={`px-3 py-1.5 rounded-full text-xs border ${fcFilter === "approved" ? "bg-primary text-primary-foreground border-primary" : "border-white/10 bg-secondary/40 text-muted-foreground"}`}>
                <Check className="w-3 h-3 inline mr-1" /> Approved
              </button>
              <button onClick={() => setFcFilter("all")} className={`px-3 py-1.5 rounded-full text-xs border ${fcFilter === "all" ? "bg-primary text-primary-foreground border-primary" : "border-white/10 bg-secondary/40 text-muted-foreground"}`}>
                <Layers className="w-3 h-3 inline mr-1" /> All
              </button>
              <button onClick={() => setFcFilter("deletion")} className={`px-3 py-1.5 rounded-full text-xs border ${fcFilter === "deletion" ? "bg-red-600 text-white border-red-600" : "border-red-500/20 bg-red-500/5 text-red-400"}`}>
                <Trash2 className="w-3 h-3 inline mr-1" /> Deletion requests
              </button>
              <select value={fcSubjectFilter} onChange={(e) => setFcSubjectFilter(e.target.value)} className="ml-auto h-8 px-3 rounded-full bg-secondary/40 border border-white/10 text-xs">
                <option value="all">All subjects</option>
                {["physics","chemistry","biology","english","french","arabic","islamic"].map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
              <select value={fcChapterFilter} onChange={(e) => setFcChapterFilter(e.target.value)} className="h-8 px-3 rounded-full bg-secondary/40 border border-white/10 text-xs">
                <option value="all">All chapters</option>
                {fcChapters.map((c) => <option key={c} value={c}>Ch {c}</option>)}
              </select>
            </div>
            <label className="relative block">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <input
                value={fcSearch}
                onChange={(e) => setFcSearch(e.target.value)}
                placeholder="Search question, answer, subject, chapter, or language..."
                className="h-11 w-full rounded-xl border border-white/10 bg-secondary/40 pl-10 pr-10 text-sm outline-none transition focus:border-primary/60 focus:ring-2 focus:ring-primary/10"
              />
              {fcSearch && (
                <button type="button" onClick={() => setFcSearch("")} aria-label="Clear search" className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
                  <X className="h-4 w-4" />
                </button>
              )}
            </label>
            {fcLoading ? (
              <div className="flex justify-center py-10"><Loader2 className="w-6 h-6 animate-spin text-primary" /></div>
            ) : visibleFcs.length === 0 ? (
              <p className="text-center text-muted-foreground py-10">{fcSearch ? "No flashcards match your search." : fcFilter === "deletion" ? "No deletion requests are waiting." : fcFilter === "pending" ? "No pending submissions." : fcSubjectFilter === "all" ? "No flashcards yet." : `No ${fcSubjectFilter} flashcards found.`}</p>
            ) : (
              <div className="grid gap-3">
                {visibleFcs.map((f) => (
                  <article key={f.id} className={`rounded-2xl p-4 border backdrop-blur flex flex-wrap items-start gap-4 ${f.delete_requested_at ? "border-red-500/40 bg-red-500/5" : "border-white/10 bg-secondary/40"}`}>
                    <div className="flex-1 min-w-[200px]">
                      <div className="flex items-center gap-2 flex-wrap text-xs text-muted-foreground mb-1">
                        <span className="px-2 py-0.5 rounded-full border border-primary/30 text-primary">{f.subject}</span>
                        <span>Ch {f.chapter}</span>
                        <span>· {f.language.toUpperCase()}</span>
                        {!f.approved && <span className="px-2 py-0.5 rounded-full border border-amber-500/40 text-amber-400">Pending</span>}
                        {f.delete_requested_at && <span className="px-2 py-0.5 rounded-full border border-red-500/40 bg-red-500/10 text-red-400">Deletion requested</span>}
                      </div>
                      <p className="font-medium">{f.question}</p>
                      <p className="text-sm text-muted-foreground mt-1 whitespace-pre-wrap">{f.answer}</p>
                      {f.delete_requested_at && (
                        <p className="mt-2 text-xs text-red-300/80">Requested {new Date(f.delete_requested_at).toLocaleString()}</p>
                      )}
                    </div>
                    {!f.approved && (
                      <button onClick={() => approveFc(f.id)} className="inline-flex items-center gap-1.5 px-3 h-9 rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 text-sm">
                        <Check className="w-4 h-4" /> Approve
                      </button>
                    )}
                    {f.delete_requested_at ? (
                      <div className="flex flex-wrap gap-2">
                        <button disabled={fcActionId === f.id} onClick={() => cancelFcDeletion(f.id)} className="inline-flex items-center gap-1.5 px-3 h-9 rounded-lg border border-white/15 text-muted-foreground hover:bg-white/5 hover:text-foreground text-sm disabled:opacity-50">
                          <RotateCcw className="w-4 h-4" /> Keep card
                        </button>
                        <button disabled={fcActionId === f.id} onClick={() => approveFcDeletion(f.id)} className="inline-flex items-center gap-1.5 px-3 h-9 rounded-lg bg-red-600 text-white hover:bg-red-500 text-sm disabled:opacity-50">
                          {fcActionId === f.id ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />} Approve & delete
                        </button>
                      </div>
                    ) : (
                      <button disabled={fcActionId === f.id} onClick={() => requestFcDeletion(f.id)} className="inline-flex items-center gap-1.5 px-3 h-9 rounded-lg border border-red-500/40 text-red-400 hover:bg-red-500/10 text-sm disabled:opacity-50">
                        {fcActionId === f.id ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />} Request deletion
                      </button>
                    )}
                  </article>
                ))}
              </div>
            )}
          </div>
        ) : tab === "notifications" ? (
          <div className="space-y-6">
            {isOwner && <AdminTelegramBotDirectory />}
            <div className="rounded-2xl p-5 border border-white/10 bg-secondary/40 backdrop-blur space-y-3">
              <h3 className="font-semibold flex items-center gap-2"><Send className="w-4 h-4 text-primary" /> Send notification to everyone</h3>
              <input aria-label="Title" value={notifForm.title} onChange={(e) => setNotifForm({ ...notifForm, title: e.target.value })} placeholder="Title" className="w-full h-10 px-3 rounded-lg bg-background border border-white/10 text-sm" />
              <textarea aria-label="Message (optional)" value={notifForm.body} onChange={(e) => setNotifForm({ ...notifForm, body: e.target.value })} placeholder="Message (optional)" rows={3} className="w-full px-3 py-2 rounded-lg bg-background border border-white/10 text-sm" />
              <input aria-label="Link (optional, https://...)" value={notifForm.link} onChange={(e) => setNotifForm({ ...notifForm, link: e.target.value })} placeholder="Link (optional, https://...)" className="w-full h-10 px-3 rounded-lg bg-background border border-white/10 text-sm" />
              <label className="inline-flex items-center gap-2 px-3 h-10 rounded-lg border border-white/10 bg-background text-sm cursor-pointer hover:border-primary/40">
                <Upload className="w-4 h-4" />
                <span>{notifForm.file ? notifForm.file.name : "Choose image (optional)"}</span>
                <input type="file" accept="image/*" className="hidden" onChange={(e) => setNotifForm({ ...notifForm, file: e.target.files?.[0] ?? null })} />
              </label>
              <label className="inline-flex items-center gap-2 px-3 h-10 rounded-lg border border-white/10 bg-background text-sm cursor-pointer hover:border-primary/40 ml-2">
                <Upload className="w-4 h-4" />
                <span>{notifForm.video ? notifForm.video.name : "Choose video (optional)"}</span>
                <input type="file" accept="video/*" className="hidden" onChange={(e) => setNotifForm({ ...notifForm, video: e.target.files?.[0] ?? null })} />
              </label>
              <button onClick={sendNotif} disabled={notifBusy} className="inline-flex items-center gap-2 px-4 h-10 rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 text-sm disabled:opacity-60">
                {notifBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />} Send
              </button>
              <button
                onClick={async () => {
                  if (!notifForm.title.trim()) return toast.error("Title required");
                  const link = notifForm.link.trim();
                  if (link && !/^https?:\/\//i.test(link)) return toast.error("Link must start with http:// or https://");
                  setPushBusy(true);
                  try {
                    const { data: userData } = await supabase.auth.getUser();
                    const { data: inserted, error: insertError } = await supabase.from("notifications").insert({
                      title: notifForm.title,
                      body: notifForm.body,
                      link: link || null,
                      created_by: userData.user?.id,
                    }).select("id").single();
                    if (insertError) throw insertError;
                    const { data, error } = await supabase.functions.invoke("send-push", {
                      body: { title: notifForm.title, body: notifForm.body, link: link || null, message_id: inserted.id },
                    });
                    if (error) throw error;
                    const r = data as { sent?: number; failed?: number; total?: number; reason?: string };
                    if (r.reason === "no_tokens") toast("No devices registered for push notifications yet.");
                    else {
                      if ((r.sent ?? 0) > 0) await supabase.from("notifications").update({ push_sent: true }).eq("id", inserted.id);
                      toast.success(`Push: ${r.sent ?? 0}/${r.total ?? 0} delivered${r.failed ? ` (${r.failed} failed)` : ""}`);
                    }
                    setNotifForm({ title: "", body: "", link: "", file: null, video: null });
                    loadNotifs();
                  } catch (e: any) {
                    toast.error(`FCM push failed: ${e?.message ?? e}`);
                  } finally {
                    setPushBusy(false);
                  }
                }}
                disabled={pushBusy}
                className="inline-flex items-center gap-2 px-4 h-10 rounded-lg border border-primary/40 text-primary hover:bg-primary/10 text-sm disabled:opacity-60"
              >
                {pushBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Bell className="w-4 h-4" />} Push only
              </button>
            </div>
            {notifs.length === 0 ? (
              <p className="text-center text-muted-foreground py-10">No notifications yet.</p>
            ) : (
              <div className="grid gap-3">
                {notifs.map((n) => (
                  <article key={n.id} className="rounded-2xl p-4 border border-white/10 bg-secondary/40 backdrop-blur flex items-start gap-4">
                    <Bell className="w-5 h-5 text-primary shrink-0 mt-0.5" />
                    <div className="flex-1 min-w-0">
                      <h4 className="font-semibold">{n.title}</h4>
                      {n.body && <p className="text-sm text-muted-foreground mt-0.5 whitespace-pre-wrap">{n.body}</p>}
                      <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px]">
                        {n.telegram_sent && <span className="rounded-full border border-sky-500/25 bg-sky-500/10 px-2 py-0.5 text-sky-400">Telegram</span>}
                        {n.push_sent && <span className="rounded-full border border-violet-500/25 bg-violet-500/10 px-2 py-0.5 text-violet-400">Push</span>}
                        {n.link && <a href={n.link} target="_blank" rel="noreferrer" className="inline-flex max-w-full items-center gap-1 truncate text-primary hover:underline"><Link2 className="h-3 w-3 shrink-0" />{n.link}</a>}
                        {!n.link && <span className="text-muted-foreground">No destination link</span>}
                      </div>
                      {n.telegram_sent && <AdminTelegramDelivery notificationId={n.id} />}
                      {editingNotifId === n.id && (
                        <div className="mt-3 rounded-xl border border-primary/25 bg-background/70 p-3">
                          <label className="mb-1.5 block text-xs font-semibold">Edit destination link</label>
                          <input aria-label="https://... (leave empty to remove the button)"
                            value={editingNotifLink}
                            onChange={(event) => setEditingNotifLink(event.target.value)}
                            placeholder="https://... (leave empty to remove the button)"
                            className="h-10 w-full rounded-lg border border-white/10 bg-background px-3 text-sm"
                          />
                          <p className="mt-1.5 text-[11px] text-muted-foreground">Telegram buttons are edited in place. Push sends a corrected replacement notification.</p>
                          <div className="mt-3 flex gap-2">
                            <button disabled={notifEditBusy} onClick={() => saveNotifLink(n)} className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-primary px-3 text-sm font-semibold text-primary-foreground disabled:opacity-60">
                              {notifEditBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Save & update
                            </button>
                            <button disabled={notifEditBusy} onClick={() => { setEditingNotifId(null); setEditingNotifLink(""); }} className="h-9 rounded-lg border border-white/10 px-3 text-sm hover:bg-secondary">Cancel</button>
                          </div>
                        </div>
                      )}
                      <p className="text-xs text-muted-foreground mt-1">{new Date(n.created_at).toLocaleString()}</p>
                    </div>
                    <div className="flex shrink-0 flex-col gap-2 sm:flex-row">
                      <button onClick={() => { setEditingNotifId(n.id); setEditingNotifLink(n.link ?? ""); }} className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-primary/40 px-3 text-sm text-primary hover:bg-primary/10">
                        <Pencil className="h-4 w-4" /> Edit link
                      </button>
                      <button onClick={() => delNotif(n.id)} className="inline-flex items-center gap-1.5 px-3 h-9 rounded-lg border border-red-500/40 text-red-400 hover:bg-red-500/10 text-sm">
                        <Trash2 className="w-4 h-4" /> Delete
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        ) : tab === "news" ? (
          <div className="space-y-6">
            <div className="rounded-2xl p-5 border border-white/10 bg-secondary/40 backdrop-blur space-y-3">
              <h3 className="font-semibold flex items-center gap-2"><Newspaper className="w-4 h-4 text-primary" /> Post news</h3>
              <input aria-label="Title" value={newsForm.title} onChange={(e) => setNewsForm({ ...newsForm, title: e.target.value })} placeholder="Title" className="w-full h-10 px-3 rounded-lg bg-background border border-white/10 text-sm" />
              <textarea aria-label="Description" value={newsForm.description} onChange={(e) => setNewsForm({ ...newsForm, description: e.target.value })} placeholder="Description" rows={4} className="w-full px-3 py-2 rounded-lg bg-background border border-white/10 text-sm" />
              <input aria-label="Link (optional, https://...)" value={newsForm.link} onChange={(e) => setNewsForm({ ...newsForm, link: e.target.value })} placeholder="Link (optional, https://...)" className="w-full h-10 px-3 rounded-lg bg-background border border-white/10 text-sm" />
              <label className="inline-flex items-center gap-2 px-3 h-10 rounded-lg border border-white/10 bg-background text-sm cursor-pointer hover:border-primary/40">
                <Upload className="w-4 h-4" />
                <span>{newsForm.file ? newsForm.file.name : "Choose image (optional)"}</span>
                <input type="file" accept="image/*" className="hidden" onChange={(e) => setNewsForm({ ...newsForm, file: e.target.files?.[0] ?? null })} />
              </label>
              <div>
                <button disabled={newsBusy} onClick={postNews} className="inline-flex items-center gap-2 px-4 h-10 rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 text-sm disabled:opacity-60">
                  {newsBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />} Post & notify
                </button>
              </div>
            </div>
            {news.length === 0 ? (
              <p className="text-center text-muted-foreground py-10">No news yet.</p>
            ) : (
              <div className="grid gap-3">
                {news.map((n) => (
                  <article key={n.id} className="rounded-2xl p-4 border border-white/10 bg-secondary/40 backdrop-blur flex items-start gap-4">
                    {n.image_path ? (
                      <img src={newsImageUrl(n.image_path)!} alt={n.title} className="w-24 h-24 rounded-xl object-cover shrink-0" />
                    ) : (
                      <div className="w-24 h-24 rounded-xl bg-primary/15 flex items-center justify-center shrink-0"><Newspaper className="w-6 h-6 text-primary" /></div>
                    )}
                    <div className="flex-1 min-w-0">
                      <h4 className="font-semibold">{n.title}</h4>
                      {n.description && <p className="text-sm text-muted-foreground mt-0.5 whitespace-pre-wrap line-clamp-3">{n.description}</p>}
                      {n.link && <a href={n.link} target="_blank" rel="noopener noreferrer" className="text-xs text-primary hover:underline break-all mt-1 inline-block">{n.link}</a>}
                      <p className="text-xs text-muted-foreground mt-1">{new Date(n.created_at).toLocaleString()}</p>
                    </div>
                    <button onClick={() => delNews(n)} className="inline-flex items-center gap-1.5 px-3 h-9 rounded-lg border border-red-500/40 text-red-400 hover:bg-red-500/10 text-sm">
                      <Trash2 className="w-4 h-4" /> Delete
                    </button>
                  </article>
                ))}
              </div>
            )}
          </div>
        ) : tab === "users" ? (
          <div className="space-y-6">
            <div className="rounded-2xl p-5 border border-white/10 bg-secondary/40 backdrop-blur space-y-3">
              <h3 className="font-semibold flex items-center gap-2"><UsersIcon className="w-4 h-4 text-primary" /> Search users by name</h3>
              <div className="flex gap-2">
                <input aria-label="Type a display name..."
                  value={userQuery}
                  onChange={(e) => setUserQuery(e.target.value)}
                  onKeyDown={(e) => { if (e.key === "Enter") searchUsers(); }}
                  placeholder="Type a display name..."
                  className="flex-1 h-10 px-3 rounded-lg bg-background border border-white/10 text-sm"
                />
                <button onClick={searchUsers} disabled={userBusy} className="inline-flex items-center gap-2 px-4 h-10 rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 text-sm disabled:opacity-60">
                  {userBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />} Search
                </button>
              </div>
              <p className="text-xs text-muted-foreground">Banning a user blocks them from signing in. Admin accounts cannot be banned.</p>
            </div>
            {userResults.length === 0 ? (
              <p className="text-center text-muted-foreground py-10">{userBusy ? "Searching..." : "No results yet — enter a name above."}</p>
            ) : (
              <div className="grid gap-3">
                {userResults.map((u) => (
                  <article key={u.user_id} className="rounded-2xl p-4 border border-white/10 bg-secondary/40 backdrop-blur">
                    <div className="flex flex-wrap items-center gap-4">
                      <div className="w-11 h-11 rounded-xl bg-primary/15 flex items-center justify-center shrink-0">
                        <UsersIcon className="w-5 h-5 text-primary" />
                      </div>
                      <div className="flex-1 min-w-[200px]">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="font-semibold">{u.display_name}</h3>
                          {u.banned && <span className="text-xs px-2 py-0.5 rounded-full border border-red-500/40 text-red-400">Banned</span>}
                          {u.is_premium && (
                            <span className="text-xs px-2 py-0.5 rounded-full border border-amber-400/50 text-amber-300 inline-flex items-center gap-1">
                              <Crown className="w-3 h-3" /> Premium
                              {u.premium_expires_at && ` · until ${new Date(u.premium_expires_at).toLocaleDateString()}`}
                            </span>
                          )}
                        </div>
                        {u.email && <p className="text-xs text-muted-foreground mt-0.5 break-all">{u.email}</p>}
                      </div>
                      <button
                        onClick={() => togglePremium(u)}
                        disabled={premiumBusyId === u.user_id}
                        className={`inline-flex items-center gap-1.5 px-3 h-9 rounded-lg text-sm disabled:opacity-60 ${u.is_premium ? "border border-amber-400/40 text-amber-300 hover:bg-amber-500/10" : "border border-amber-400/40 text-amber-200 hover:bg-amber-500/10"}`}
                      >
                        {premiumBusyId === u.user_id ? <Loader2 className="w-4 h-4 animate-spin" /> : <Crown className="w-4 h-4" />}
                        {u.is_premium ? "Revoke Premium" : "Grant Premium"}
                      </button>
                      <AdminPaidPremiumActivation
                        studentId={u.user_id}
                        name={u.display_name}
                        onActivated={(expiresAt, alreadyRecorded) => {
                          toast.success(alreadyRecorded ? "Payment was already recorded" : "Paid Premium activated");
                          if (!alreadyRecorded) setUserResults(rows => rows.map(row => row.user_id === u.user_id
                            ? { ...row, is_premium: true, premium_expires_at: expiresAt }
                            : row));
                        }}
                      />
                      <button
                        onClick={() => toggleSessions(u)}
                        className="inline-flex items-center gap-1.5 px-3 h-9 rounded-lg border border-white/10 hover:border-primary/40 text-sm"
                      >
                        <Timer className="w-4 h-4" />
                        {openSessionsFor === u.user_id ? "Hide sessions" : "Sessions"}
                      </button>
                      <button
                        onClick={() => setOpenTopicProgressFor((current) => current === u.user_id ? null : u.user_id)}
                        className="inline-flex items-center gap-1.5 px-3 h-9 rounded-lg border border-white/10 hover:border-primary/40 text-sm"
                      >
                        <BookOpen className="w-4 h-4" />
                        {openTopicProgressFor === u.user_id ? "Hide chapters" : "Chapter progress"}
                      </button>
                      <button
                        onClick={() => sendPasswordReset(u)}
                        disabled={resetBusyId === u.user_id || !u.email}
                        title={u.email ? "Email a password reset link to this user" : "No email on file"}
                        className="inline-flex items-center gap-1.5 px-3 h-9 rounded-lg border border-white/10 hover:border-primary/40 text-sm disabled:opacity-60"
                      >
                        {resetBusyId === u.user_id ? <Loader2 className="w-4 h-4 animate-spin" /> : <KeyRound className="w-4 h-4" />}
                        Reset password
                      </button>
                      <button
                        onClick={() => setPasswordManually(u)}
                        disabled={setPassBusyId === u.user_id}
                        title="Set a new password directly (no email)"
                        className="inline-flex items-center gap-1.5 px-3 h-9 rounded-lg border border-white/10 hover:border-primary/40 text-sm disabled:opacity-60"
                      >
                        {setPassBusyId === u.user_id ? <Loader2 className="w-4 h-4 animate-spin" /> : <KeyRound className="w-4 h-4" />}
                        Set password
                      </button>
                      <button
                        onClick={() => toggleBan(u)}
                        disabled={userActionId === u.user_id}
                        className={`inline-flex items-center gap-1.5 px-3 h-9 rounded-lg text-sm disabled:opacity-60 ${u.banned ? "border border-primary/40 text-primary hover:bg-primary/10" : "border border-red-500/40 text-red-400 hover:bg-red-500/10"}`}
                      >
                        {userActionId === u.user_id ? <Loader2 className="w-4 h-4 animate-spin" /> : (u.banned ? <RotateCcw className="w-4 h-4" /> : <Ban className="w-4 h-4" />)}
                        {u.banned ? "Unban" : "Ban"}
                      </button>
                    </div>
                    {openTopicProgressFor === u.user_id && <ChapterProgressCircles language="en" userId={u.user_id} />}
                    <div className="mt-4 rounded-xl border border-orange-400/20 bg-orange-500/5 p-4">
                      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-orange-500/15 text-orange-400">
                            <Flame className="h-4 w-4" />
                          </div>
                          <div>
                            <p className="text-sm font-semibold text-foreground">Increase streak days</p>
                            <p className="text-xs text-muted-foreground">Current: {u.current_streak ?? 0} days · {Math.min(12, Math.floor((streakDrafts[u.user_id] ?? u.current_streak ?? 0) / 5))} of 12 streak stars</p>
                          </div>
                        </div>
                        <span className="min-w-20 rounded-xl border border-orange-400/25 bg-background/70 px-3 py-1.5 text-center font-mono text-lg font-black tabular-nums text-orange-400">
                          {streakDrafts[u.user_id] ?? u.current_streak ?? 0}
                        </span>
                      </div>
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                        <input
                          type="range"
                          min={u.current_streak ?? 0}
                          max={Math.max(60, u.current_streak ?? 0)}
                          step={1}
                          value={streakDrafts[u.user_id] ?? u.current_streak ?? 0}
                          onChange={(e) => setStreakDrafts((drafts) => ({ ...drafts, [u.user_id]: Number(e.target.value) }))}
                          className="h-2 flex-1 cursor-pointer accent-orange-500"
                          aria-label={`Streak days for ${u.display_name}`}
                        />
                        <button
                          onClick={() => increaseStreak(u)}
                          disabled={streakBusyId === u.user_id || (streakDrafts[u.user_id] ?? u.current_streak ?? 0) <= (u.current_streak ?? 0)}
                          className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-orange-500 px-4 text-sm font-bold text-white transition hover:bg-orange-600 disabled:cursor-not-allowed disabled:opacity-45"
                        >
                          {streakBusyId === u.user_id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Flame className="h-4 w-4" />}
                          Save streak
                        </button>
                      </div>
                    </div>
                    {openSessionsFor === u.user_id && (
                      <div className="mt-4 pt-4 border-t border-white/10">
                        {sessionsLoading ? (
                          <div className="flex justify-center py-6"><Loader2 className="w-5 h-5 animate-spin text-primary" /></div>
                        ) : sessions.length === 0 ? (
                          <p className="text-center text-sm text-muted-foreground py-4">No saved sessions for this user.</p>
                        ) : (
                          <ul className="grid gap-2">
                            {sessions.map((s) => (
                              <li key={s.id} className="flex flex-wrap items-center gap-3 rounded-xl border border-white/10 bg-background/40 px-3 py-2 text-sm">
                                <span className="px-2 py-0.5 rounded-full border border-primary/30 text-primary text-xs">{s.subject}</span>
                                <span className="font-medium">{fmtDuration(s.duration_seconds)}</span>
                                <span className="text-xs text-muted-foreground">+{s.points} pts</span>
                                {s.mission_completed && <span className="text-xs text-primary">✓ mission</span>}
                                {s.mission && <span className="text-xs text-muted-foreground truncate max-w-[260px]">— {s.mission}</span>}
                                <span className="text-[11px] text-muted-foreground ms-auto">{new Date(s.created_at).toLocaleString()}</span>
                                <button
                                  onClick={() => deleteSession(s)}
                                  disabled={sessionBusyId === s.id}
                                  className="inline-flex items-center gap-1 px-2 h-8 rounded-lg border border-red-500/40 text-red-400 hover:bg-red-500/10 text-xs disabled:opacity-60"
                                >
                                  {sessionBusyId === s.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
                                  Delete
                                </button>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    )}
                  </article>
                ))}
              </div>
            )}
          </div>
        ) : tab === "usernames" ? (
          <div className="space-y-6">
            <div className="rounded-2xl p-5 border border-white/10 bg-secondary/40 backdrop-blur">
              <h3 className="font-semibold flex items-center gap-2"><UserCog className="w-4 h-4 text-primary" /> Pending username change requests</h3>
              <p className="text-xs text-muted-foreground mt-1">Approve to update the user's display name. Reject to deny the change.</p>
            </div>
            <section aria-label="Username request notifications" className="space-y-3">
              <p className="text-sm text-muted-foreground">Connect @ias404 to receive each username request in its own private Telegram message.</p>
              <TelegramLinkCard language="en" />
            </section>
            {ureqLoading ? (
              <div className="flex justify-center py-10"><Loader2 className="w-6 h-6 animate-spin text-primary" /></div>
            ) : ureqs.length === 0 ? (
              <p className="text-center text-muted-foreground py-10">No pending username requests.</p>
            ) : (
              <div className="grid gap-3">
                {ureqs.map((r) => (
                  <article key={r.id} className="rounded-2xl p-4 border border-white/10 bg-secondary/40 backdrop-blur flex flex-wrap items-center gap-4">
                    <div className="w-11 h-11 rounded-xl bg-primary/15 flex items-center justify-center shrink-0">
                      <UserCog className="w-5 h-5 text-primary" />
                    </div>
                    <div className="flex-1 min-w-[220px]">
                      <div className="text-xs text-muted-foreground">From</div>
                      <div className="font-medium">{r.current_name || <span className="italic text-muted-foreground">(no name)</span>}</div>
                      <div className="text-xs text-muted-foreground mt-1">To</div>
                      <div className="font-semibold text-primary">{r.requested_name}</div>
                      <p className="text-[11px] text-muted-foreground mt-1">{new Date(r.created_at).toLocaleString()}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        disabled={ureqBusyId === r.id}
                        onClick={() => decideUreq(r, "approved")}
                        className="inline-flex items-center gap-1.5 px-3 h-9 rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 text-sm disabled:opacity-60"
                      >
                        {ureqBusyId === r.id ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />} Approve
                      </button>
                      <button
                        disabled={ureqBusyId === r.id}
                        onClick={() => decideUreq(r, "rejected")}
                        className="inline-flex items-center gap-1.5 px-3 h-9 rounded-lg border border-red-500/40 text-red-400 hover:bg-red-500/10 text-sm disabled:opacity-60"
                      >
                        <X className="w-4 h-4" /> Reject
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        ) : tab === "aifiles" ? (
          <div className="space-y-6">
            <div className="rounded-2xl p-5 border border-white/10 bg-secondary/40 backdrop-blur space-y-3">
              <h3 className="font-semibold flex items-center gap-2"><BookOpen className="w-4 h-4 text-primary" /> Subject reference files (for AI tutor)</h3>
              <p className="text-xs text-muted-foreground">Pick a subject and a chapter, upload PDFs / text files, then click "Index" so the AI tutor uses exactly that chapter's content.</p>
              <div className="flex flex-wrap items-center gap-3">
                <select value={aiSubject} onChange={(e) => setAiSubject(e.target.value)} className="h-10 px-3 rounded-lg bg-background border border-white/10 text-sm">
                  {SUBJECTS.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
                <select value={aiChapter} onChange={(e) => setAiChapter(e.target.value)} className="h-10 px-3 rounded-lg bg-background border border-white/10 text-sm">
                  {Array.from(new Set([aiChapter, ...aiSubjectChapters, ...aiAllChapters, "ch1","ch2","ch3","ch4","ch5","ch6","ch7","ch8","general"])).map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
                <div className="flex items-center gap-1">
                  <input aria-label="new chapter id (e.g. ch9)"
                    value={aiChapterInput}
                    onChange={(e) => setAiChapterInput(e.target.value)}
                    placeholder="new chapter id (e.g. ch9)"
                    className="h-10 px-3 rounded-lg bg-background border border-white/10 text-sm w-44"
                  />
                  <button onClick={addChapter} className="h-10 px-3 rounded-lg border border-white/10 hover:border-primary/40 text-sm">Use</button>
                </div>
                <label className="inline-flex items-center gap-2 px-3 h-10 rounded-lg border border-white/10 hover:border-primary/40 text-sm cursor-pointer">
                  <Upload className="w-4 h-4" /> {aiUploading ? "Uploading…" : "Upload file"}
                  <input type="file" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) uploadAi(f); e.target.value = ""; }} />
                </label>
                <button onClick={indexAll} disabled={aiBusy === "__all__" || aiFiles.length === 0} className="inline-flex items-center gap-2 px-3 h-10 rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 text-sm disabled:opacity-60">
                  {aiBusy === "__all__" ? <Loader2 className="w-4 h-4 animate-spin" /> : <RotateCcw className="w-4 h-4" />} Index all
                </button>
              </div>
              <p className="text-[11px] text-muted-foreground">Currently editing <span className="text-primary">{aiSubject} / {aiChapter}</span></p>
            </div>
            {aiLoading ? (
              <div className="flex justify-center py-10"><Loader2 className="w-6 h-6 animate-spin text-primary" /></div>
            ) : aiFiles.length === 0 ? (
              <p className="text-center text-muted-foreground py-10">No files for {aiSubject} / {aiChapter}.</p>
            ) : (
              <div className="grid gap-3">
                {aiFiles.map((f) => {
                  const idx = aiIndexed.find((i) => i.file_name === f.name);
                  return (
                    <article key={f.name} className="rounded-2xl p-4 border border-white/10 bg-secondary/40 backdrop-blur flex flex-wrap items-center gap-4">
                      <div className="w-11 h-11 rounded-xl bg-primary/15 flex items-center justify-center shrink-0">
                        <FileText className="w-5 h-5 text-primary" />
                      </div>
                      <div className="flex-1 min-w-[220px]">
                        <h3 className="font-semibold break-all">{f.name}</h3>
                        <p className="text-xs text-muted-foreground mt-0.5">
                          {idx ? <>Indexed · {idx.char_count.toLocaleString()} chars · {new Date(idx.updated_at).toLocaleString()}</> : <span className="text-amber-400">Not indexed yet</span>}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button onClick={() => indexOne(f.name)} disabled={aiBusy === f.name} className="inline-flex items-center gap-1.5 px-3 h-9 rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 text-sm disabled:opacity-60">
                          {aiBusy === f.name ? <Loader2 className="w-4 h-4 animate-spin" /> : <RotateCcw className="w-4 h-4" />} {idx ? "Re-index" : "Index"}
                        </button>
                        <button onClick={() => deleteAi(f.name)} className="inline-flex items-center gap-1.5 px-3 h-9 rounded-lg border border-red-500/40 text-red-400 hover:bg-red-500/10 text-sm">
                          <Trash2 className="w-4 h-4" /> Delete
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        ) : loading ? (
          <div className="flex justify-center py-16"><Loader2 className="w-6 h-6 animate-spin text-primary" /></div>
        ) : rows.length === 0 ? (
          <p className="text-center text-muted-foreground py-16">No items.</p>
        ) : (
          <div className="grid gap-3">
            {rows.map((r) => (
              <article key={r.id} className="rounded-2xl p-4 border border-white/10 bg-secondary/40 backdrop-blur flex flex-wrap items-center gap-4">
                <div className="w-11 h-11 rounded-xl bg-primary/15 flex items-center justify-center shrink-0">
                  <FileText className="w-5 h-5 text-primary" />
                </div>
                <div className="flex-1 min-w-[200px]">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="font-semibold">{r.name}</h3>
                    <span className="text-xs px-2 py-0.5 rounded-full border border-primary/30 text-primary">{subjTag(r.subject)}</span>
                  </div>
                  <p className="text-xs text-muted-foreground mt-0.5">{subjLabel(r.subject)} · {new Date(r.created_at).toLocaleDateString()}</p>
                  {r.description && <p className="text-sm text-muted-foreground mt-1 line-clamp-2">{r.description}</p>}
                </div>
                <div className="flex items-center gap-2">
                  <button onClick={() => view(r.file_path)} className="inline-flex items-center gap-1.5 px-3 h-9 rounded-lg border border-white/10 hover:border-primary/40 text-sm">
                    <Download className="w-4 h-4" /> View
                  </button>
                  {!r.approved && (
                    <button onClick={() => approve(r.id)} className="inline-flex items-center gap-1.5 px-3 h-9 rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 text-sm">
                      <Check className="w-4 h-4" /> Approve
                    </button>
                  )}
                  <button onClick={() => remove(r.id, r.file_path)} className="inline-flex items-center gap-1.5 px-3 h-9 rounded-lg border border-red-500/40 text-red-400 hover:bg-red-500/10 text-sm">
                    <Trash2 className="w-4 h-4" /> Delete
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </main>
  );
};

export default AdminDashboard;
