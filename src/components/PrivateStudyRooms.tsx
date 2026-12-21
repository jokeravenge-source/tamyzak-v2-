import { useCallback, useEffect, useId, useRef, useState } from "react";
import { useVisibilityGatedChannel } from "@/lib/realtimeVisibility";
import { supabase } from "@/integrations/supabase/client";
import { ensureFreshSession } from "@/lib/ensureSession";
import { displayedPresenceSeconds } from "@/lib/sessionPresenceClock";
import { displayedStudyTimerSeconds, formatStudyTimer as fmtClock, isStudyTimerFocusing } from "@/lib/studyTimerDisplay";
import { useStudyTimerPresence } from "@/hooks/useStudyTimerPresence";
import { getActiveStudyRoomId, setActiveStudyRoomId } from "@/lib/activeStudyRoom";
import { useJoinedStudyRoomActivity } from "@/hooks/useStudyRoomActivity";
import { toast } from "sonner";
import { Ban, ChevronDown, ChevronUp, Copy, Crown, DoorOpen, Globe2, Link2, Lock, LogOut, MessageCircle, Plus, Send, Timer, Trash2, Users } from "lucide-react";
import { censorText, findBannedWords } from "@/lib/censor";
import { CharacterAvatar, type CharacterTraits, type Gender } from "./CharacterAvatar";
import StudentProfileDialog from "./StudentProfileDialog";
import { JoinedLounge, LoungeDesk, LoungeStatus, type LoungeState } from "./StudyLounge";
import StudyRoomActivity, { EncourageStudyRoomMember } from "./StudyRoomActivity";
import RoomStatusReport from "./RoomStatusReport";
import { reportSnapshotFresh, roomMemberStatus, type RoomReportSnapshot } from "@/lib/roomStatusReport";
import { Button } from "@/components/ui/button";
import { PINNED_STUDY_ROOMS } from "@/lib/pinnedStudyRooms";
import { SITE_URL } from "@/lib/siteUrl";
import { clearSessionRoomLink, hasSessionRoomLink, SESSION_ROOM_CODE } from "@/lib/sessionRoyale";
import { studyActivityMessage, studyActivityRpc } from "@/lib/studyActivityRpc";

type Room = { id: string; code: string; name: string; owner_id: string; is_public: boolean; subject: string | null };
type Member = { user_id: string; display_name: string; gender?: Gender; character?: CharacterTraits | null };
type Message = { id: string; user_id: string; display_name: string; body: string; created_at: string };
type Presence = {
  elapsed_seconds: number;
  is_running: boolean;
  last_seen_at: string;
  subject: string;
  mission: string;
  observed_at_ms?: number;
};

const MEMBER_PREVIEW_LIMIT = 30;

// Public rooms can hold hundreds of students. A single `.in(...)` with that many
// ids makes the request URL too long and the whole lookup fails, so query in chunks.
async function selectInChunks(table: "profiles" | "active_sessions", columns: string, ids: string[]): Promise<{ rows: any[]; failed: boolean }> {
  const chunks: string[][] = [];
  for (let i = 0; i < ids.length; i += 60) chunks.push(ids.slice(i, i + 60));
  const results = await Promise.all(chunks.map((chunk) => supabase.from(table).select(columns).in("user_id", chunk)));
  return {
    rows: results.flatMap((r) => (r.data ?? []) as any[]),
    failed: results.some((r) => !!r.error),
  };
}

function mergePresenceRows(rows: any[], previous: Record<string, Presence>): Record<string, Presence> {
  const observedAtMs = Date.now();
  return Object.fromEntries(rows.map((s: any) => {
    const prior = previous[s.user_id];
    const unchangedSnapshot = prior &&
      prior.elapsed_seconds === (s.elapsed_seconds ?? 0) &&
      prior.is_running === !!s.is_running &&
      prior.last_seen_at === s.last_seen_at;
    return [s.user_id, {
      elapsed_seconds: s.elapsed_seconds ?? 0,
      is_running: !!s.is_running,
      last_seen_at: s.last_seen_at,
      subject: s.subject ?? "",
      mission: s.mission ?? "",
      // Do not trust an old row merely because this viewer fetched it for the
      // first time. A local anchor begins only after we observe the student's
      // heartbeat change; until then last_seen_at must itself be fresh.
      observed_at_ms: unchangedSnapshot
        ? prior.observed_at_ms
        : prior ? observedAtMs : undefined,
    } satisfies Presence];
  }));
}

function makeCode() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  return Array.from({ length: 6 }, () => chars[crypto.getRandomValues(new Uint32Array(1))[0] % chars.length]).join("");
}

export default function PrivateStudyRooms({
  language,
  children,
  subject = null,
  onRoomMembershipChange,
  timerSeconds,
  timerRunning,
  timerDisplayRunning,
  timerStarted,
  activeRoomId,
  blockedReason,
  onActivityChanged,
}: {
  language: "en" | "ar";
  children?: React.ReactNode;
  subject?: string | null;
  onRoomMembershipChange?: (joined: boolean, room?: { subject: string | null; is_public: boolean; name: string; code: string }) => void;
  timerSeconds?: number;
  timerRunning?: boolean;
  timerDisplayRunning?: boolean;
  timerStarted?: boolean;
  activeRoomId?: string | null;
  blockedReason?: string;
  onActivityChanged?: () => void;
}) {
  const ar = language === "ar";
  const formId = useId();
  const [userId, setUserId] = useState<string | null>(null);
  const [displayName, setDisplayName] = useState("Student");
  const [room, setRoom] = useState<Room | null>(null);
  const [members, setMembers] = useState<Member[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [roomName, setRoomName] = useState("");
  const [roomVisibility, setRoomVisibility] = useState<"public" | "private">("private");
  const [publicRooms, setPublicRooms] = useState<Room[]>([]);
  const [joinCode, setJoinCode] = useState("");
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [presence, setPresence] = useState<Record<string, Presence>>({});
  const [reportSnapshot, setReportSnapshot] = useState<RoomReportSnapshot | null>(null);
  const [rosterRoomId, setRosterRoomId] = useState<string | null>(null);
  const roomTimers = useStudyTimerPresence();
  const [now, setNow] = useState(Date.now());
  const [isAdmin, setIsAdmin] = useState(false);
  const [canTakeOwnership, setCanTakeOwnership] = useState(false);
  const [bans, setBans] = useState<{ user_id: string; display_name: string | null }[]>([]);
  const [showAllMembers, setShowAllMembers] = useState(false);
  const [openProfile, setOpenProfile] = useState<string | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const roomActivity = useJoinedStudyRoomActivity(room?.id, userId);

  const L = ar
    ? {
        title: "غرف الدراسة", create: "إنشاء غرفة", join: "انضمام",
        roomName: "اسم الغرفة", code: "رمز الغرفة", enterCode: "أدخل الرمز",
        chat: "الدردشة", send: "إرسال", leave: "مغادرة الغرفة", copied: "تم نسخ الرمز",
        members: "الأعضاء", placeholder: "اكتب رسالة...", notFound: "لا توجد غرفة بهذا الرمز",
        blocked: "رسالتك تحتوي على كلمات غير مسموح بها (شتائم أو كلام عاطفي).",
        needName: "اكتب اسم الغرفة", signIn: "سجّل الدخول لاستخدام غرف الدراسة",
        joined: "تم الانضمام إلى الغرفة", hint: "شارك الرمز مع أصدقائك ليدرسوا معك.",
        empty: "لا توجد رسائل بعد — ابدأ الحديث!",
        share: "مشاركة الرابط", linkCopied: "تم نسخ رابط الغرفة",
        owner: "صاحب الغرفة", del: "حذف الرسالة", ban: "إزالة", banned: "تمت إزالة العضو",
        banConfirm: "هل تريد إزالة هذا الطالب من الغرفة؟ يمكنه الانضمام مجدداً بالرابط أو الرمز.", youBanned: "تم حظرك من هذه الغرفة",
        deleted: "تم حذف الرسالة", roomView: "قاعة الدراسة",
        makeOwner: "تعيين كصاحب الغرفة", ownerChanged: "تم نقل ملكية الغرفة",
        transferConfirm: "هل تريد جعل هذا الطالب صاحب الغرفة؟", noTimer: "لا يوجد مؤقّت",
        takeOwner: "استلام ملكية الغرفة", takeConfirm: "هل تريد استلام ملكية هذه الغرفة؟",
        bannedList: "المحظورون", unban: "رفع الحظر", unbanned: "تم رفع الحظر", noBans: "لا يوجد محظورون",
        showMore: "عرض المزيد", showLess: "عرض أقل", publicRooms: "الغرف العامة",
        publicRoom: "عامة", privateRoom: "خاصة", visibility: "نوع الغرفة",
        noPublicRooms: "لا توجد غرف عامة حالياً.", joinPublic: "دخول الغرفة", task: "المهمة",
      }
    : {
        title: "Study rooms", create: "Create room", join: "Join",
        roomName: "Room name", code: "Room code", enterCode: "Enter code",
        chat: "Chat", send: "Send", leave: "Leave room", copied: "Code copied",
        members: "Members", placeholder: "Type a message...", notFound: "No room with that code",
        blocked: "Your message contains words that aren't allowed (cursing or love talk).",
        needName: "Type a room name", signIn: "Sign in to use study rooms",
        joined: "Joined the room", hint: "Share the code with friends so they can study with you.",
        empty: "No messages yet — say hi!",
        share: "Share link", linkCopied: "Room link copied",
        owner: "Owner", del: "Delete message", ban: "Remove", banned: "Member removed",
        banConfirm: "Remove this student? They can rejoin using the link or code.", youBanned: "You are banned from this room",
        deleted: "Message deleted", roomView: "Study hall",
        makeOwner: "Make owner", ownerChanged: "Room ownership transferred",
        transferConfirm: "Make this student the room owner?", noTimer: "No timer",
        takeOwner: "Take room ownership", takeConfirm: "Take ownership of this room?",
        bannedList: "Banned members", unban: "Unban", unbanned: "Member unbanned", noBans: "No banned members",
        showMore: "Show more", showLess: "Show less", publicRooms: "Public rooms",
        publicRoom: "Public", privateRoom: "Private", visibility: "Room type",
        noPublicRooms: "No public rooms are available yet.", joinPublic: "Join room", task: "Task",
      };

  const roomColumns = "id,code,name,owner_id,is_public,subject";

  const loadPublicRooms = useCallback(async () => {
    const { data } = await supabase
      .from("study_rooms")
      .select(roomColumns)
      .eq("is_active", true)
      .eq("is_public", true)
      .order("created_at", { ascending: false })
      .limit(12);
    setPublicRooms((data ?? []) as Room[]);
  }, []);

  useEffect(() => {
    (async () => {
      const { data } = await supabase.auth.getUser();
      const u = data.user;
      if (!u) return;
      setUserId(u.id);
      const { data: prof } = await supabase
        .from("profiles").select("display_name").eq("user_id", u.id).maybeSingle();
      setDisplayName(prof?.display_name || u.email?.split("@")[0] || "Student");
      const { data: adm } = await supabase.rpc("has_role", { _user_id: u.id, _role: "admin" });
      setIsAdmin(!!adm);
      const { data: canTake } = await (supabase.rpc as any)("can_take_study_room_ownership");
      setCanTakeOwnership(!!canTake);
    })();
  }, []);

  // Display name is fetched once on mount above — no live subscription needed.

  const loadRoom = useCallback(async (roomId: string) => {
    try {
    const [{ data: mem, error: memberError }, { data: msg }, { data: roomRow }] = await Promise.all([
      supabase.from("study_room_members").select("user_id,display_name").eq("room_id", roomId),
      supabase.from("study_room_messages")
        .select("id,user_id,display_name,body,created_at")
        .eq("room_id", roomId).order("created_at", { ascending: true }).limit(200),
      supabase.from("study_rooms").select(roomColumns).eq("id", roomId).maybeSingle(),
    ]);
    if (getActiveStudyRoomId() !== roomId) return;
    if (memberError) throw memberError;
    // Only replace the room object when something actually changed — a new
    // object identity on every refresh re-triggers effects and loops.
    if (roomRow) {
      setRoom((prev) =>
        prev &&
        prev.id === roomRow.id &&
        prev.code === roomRow.code &&
        prev.name === roomRow.name &&
        prev.owner_id === roomRow.owner_id &&
        prev.is_public === roomRow.is_public &&
        prev.subject === roomRow.subject
          ? prev
          : (roomRow as Room),
      );
    }
    const { data: banRows } = await supabase
      .from("study_room_bans").select("user_id,display_name").eq("room_id", roomId);
    setBans((banRows ?? []) as { user_id: string; display_name: string | null }[]);
    const base = (mem ?? []) as Member[];
    const rawMsgs = (msg ?? []) as Message[];
    // Always resolve names/avatars from the live profile, not the snapshot stored on the row.
    const allIds = Array.from(new Set([...base.map((m) => m.user_id), ...rawMsgs.map((m) => m.user_id)]));
    const profById = new Map<string, any>();
    if (allIds.length > 0) {
      const { rows: allProfs } = await selectInChunks("profiles", "user_id,display_name,gender,character", allIds);
      allProfs.forEach((p: any) => profById.set(p.user_id, p));
    }
    if (base.length > 0) {
      const ids = base.map((m) => m.user_id);
      const profs = ids.map((id) => profById.get(id)).filter(Boolean);
      const { rows: sess, failed: sessFailed } = await selectInChunks("active_sessions", "user_id,elapsed_seconds,is_running,last_seen_at,subject,mission", ids);
      if (getActiveStudyRoomId() !== roomId) return;
      if (!sessFailed) {
        setPresence((previous) => mergePresenceRows(sess, previous));
        setReportSnapshot({ key: roomId, updatedAt: Date.now(), failed: false });
      } else {
        setReportSnapshot(previous => ({ key: roomId, updatedAt: previous?.key === roomId ? previous.updatedAt : null, failed: true }));
      }
      const byId = new Map((profs ?? []).map((p: any) => [p.user_id, p]));
      setMembers(
        base.map((m) => {
          const p = byId.get(m.user_id);
          return {
            ...m,
            display_name: (p?.display_name || "").trim() || m.display_name,
            gender: (p?.gender === "female" ? "female" : "male") as Gender,
            character: (p?.character ?? null) as CharacterTraits | null,
          };
        }),
      );
    } else {
      if (getActiveStudyRoomId() !== roomId) return;
      setMembers(base);
      setPresence({});
      setReportSnapshot({ key: roomId, updatedAt: Date.now(), failed: false });
    }
    setRosterRoomId(roomId);
    setMessages(
      rawMsgs.map((m) => ({
        ...m,
        display_name: (profById.get(m.user_id)?.display_name || "").trim() || m.display_name,
      })),
    );
    } catch {
      // Transient network error ("Failed to fetch") — keep the current view, but
      // don't present an unsuccessful refresh as proof of current room activity.
      if (getActiveStudyRoomId() === roomId) {
        setReportSnapshot(previous => ({ key: roomId, updatedAt: previous?.key === roomId ? previous.updatedAt : null, failed: true }));
      }
    }
  }, []);

  useEffect(() => {
    if (!userId || room) return;
    loadPublicRooms();
  }, [userId, room, loadPublicRooms]);

  useEffect(() => {
    onRoomMembershipChange?.(!!room, room ?? undefined);
  }, [room, onRoomMembershipChange]);

  // Restore the account membership even if it was created on another device.
  useEffect(() => {
    if (!userId || activeRoomId === undefined) return;
    if (!activeRoomId) {
      setActiveStudyRoomId(undefined);
      setRoom(null); setMembers([]); setMessages([]);
      setRosterRoomId(null); setReportSnapshot(null); setPresence({});
      return;
    }
    let live = true;
    void (async () => {
      const { data, error } = await supabase.from("study_rooms")
        .select(roomColumns).eq("id", activeRoomId).maybeSingle();
      if (!live || error || !data) return;
      setActiveStudyRoomId(data.id);
      setRoom(data as Room);
      void loadRoom(data.id);
    })();
    return () => { live = false; };
  }, [userId, activeRoomId, loadRoom]);

  // Coalesce bursts of realtime events into a single refresh (stops flicker).
  const refreshTimer = useRef<number | null>(null);
  const queueRefresh = useCallback((roomId: string) => {
    if (refreshTimer.current) window.clearTimeout(refreshTimer.current);
    refreshTimer.current = window.setTimeout(() => {
      refreshTimer.current = null;
      loadRoom(roomId);
    }, 300);
  }, [loadRoom]);

  // Realtime chat + members (only while the tab is visible)
  useVisibilityGatedChannel(
    room
      ? () =>
          supabase
            .channel(`study_room_${room.id}`)
            .on("postgres_changes", { event: "*", schema: "public", table: "study_room_messages", filter: `room_id=eq.${room.id}` }, () => queueRefresh(room.id))
            .on("postgres_changes", { event: "*", schema: "public", table: "study_room_members", filter: `room_id=eq.${room.id}` }, () => queueRefresh(room.id))
            .subscribe()
      : null,
    [room?.id, queueRefresh],
    () => { if (room) loadRoom(room.id); },
  );

  // Keep our stored membership name in sync with the profile name.
  // Runs once per room/name change, and only when it actually differs, so it
  // can't bounce off its own realtime update.
  const syncedNameRef = useRef<string>("");
  useEffect(() => {
    const roomId = room?.id;
    if (!roomId || !userId || !displayName) return;
    const key = `${roomId}:${displayName}`;
    if (syncedNameRef.current === key) return;
    syncedNameRef.current = key;
    supabase
      .from("study_room_members")
      .update({ display_name: displayName })
      .eq("room_id", roomId)
      .eq("user_id", userId)
      .then(() => {}, () => {});
  }, [room?.id, userId, displayName]);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" });
  }, [messages.length]);

  useEffect(() => {
    setShowAllMembers(false);
  }, [room?.id]);

  // Derive the display from the heartbeat timestamp, so throttled tabs catch up.
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  // Presence changes do not emit room membership events. Refresh it on its own
  // so other members' pause, resume and stop are reflected without a chat event.
  const roomId = room?.id;
  const memberIds = members.map((m) => m.user_id).join(",");
  useEffect(() => {
    if (!roomId || rosterRoomId !== roomId || !memberIds) return;
    let active = true;
    let refreshing = false;
    const ids = memberIds.split(",");
    const refresh = async () => {
      if (document.visibilityState === "hidden" || refreshing) return;
      refreshing = true;
      try {
        const { rows, failed } = await selectInChunks("active_sessions", "user_id,elapsed_seconds,is_running,last_seen_at,subject,mission", ids);
        if (!active || getActiveStudyRoomId() !== roomId) return;
        if (failed) throw new Error("Room presence refresh failed");
        setPresence((previous) => mergePresenceRows(rows, previous));
        setReportSnapshot({ key: roomId, updatedAt: Date.now(), failed: false });
      } catch {
        if (active && getActiveStudyRoomId() === roomId) {
          setReportSnapshot(previous => ({ key: roomId, updatedAt: previous?.key === roomId ? previous.updatedAt : null, failed: true }));
        }
      } finally {
        refreshing = false;
      }
    };
    void refresh();
    const interval = window.setInterval(refresh, 5000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      active = false;
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [roomId, memberIds, rosterRoomId]);

  const createRoom = async () => {
    if (blockedReason || busy) return;
    if (!userId) { toast.error(L.signIn); return; }
    if (!roomName.trim()) { toast.error(L.needName); return; }
    if (!(await ensureFreshSession())) { toast.error(L.signIn); return; }
    setBusy(true);
    try {
      let created: Room | null = null;
      for (let i = 0; i < 5 && !created; i++) {
        const { data, error } = await studyActivityRpc("create_joined_study_room", {
          _code: makeCode(), _name: roomName.trim(), _is_public: roomVisibility === "public",
          _subject: subject, _display_name: displayName,
        });
        if (error && error.code !== "23505") throw new Error(error.message);
        if (!error) created = data;
      }
      if (!created) throw new Error("could not create room");
      setActiveStudyRoomId(created.id);
      setRoom(created);
      setRoomName("");
      setRoomVisibility("private");
      loadRoom(created.id);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Error";
      toast.error(studyActivityMessage(message, language) ?? message);
    } finally { setBusy(false); onActivityChanged?.(); }
  };

  const joinRoom = async () => {
    if (!userId) { toast.error(L.signIn); return; }
    const code = joinCode.trim().toUpperCase();
    if (!code) return;
    await joinByCode(code);
  };

  const joinByCode = async (code: string) => {
    if (blockedReason || busy) return;
    if (!userId) { toast.error(L.signIn); return; }
    if (!(await ensureFreshSession())) { toast.error(L.signIn); return; }
    setBusy(true);
    try {
      const { data } = await supabase.from("study_rooms")
        .select(roomColumns).eq("code", code).eq("is_active", true).maybeSingle();
      if (!data) { toast.error(L.notFound); return; }
      const { error } = await supabase.from("study_room_members")
        .upsert(
          { room_id: data.id, user_id: userId, display_name: displayName, last_seen_at: new Date().toISOString() },
          { onConflict: "room_id,user_id" },
        );
      if (error) {
        toast.error(studyActivityMessage(error.message, language) ?? (error.code === "42501" ? L.youBanned : error.message));
        return;
      }
      setActiveStudyRoomId(data.id);
      setRoom(data as Room);
      if (code === SESSION_ROOM_CODE && hasSessionRoomLink()) clearSessionRoomLink();
      setJoinCode("");
      loadRoom(data.id);
      toast.success(L.joined);
    } finally { setBusy(false); onActivityChanged?.(); }
  };

  // Auto-join from a shared invite link: /room?code=ABC123
  const autoJoined = useRef(false);
  useEffect(() => {
    if (!userId || autoJoined.current || blockedReason) return;
    const code = new URLSearchParams(window.location.search).get("code") ?? (hasSessionRoomLink() ? SESSION_ROOM_CODE : null);
    if (!code) return;
    autoJoined.current = true;
    setJoinCode(code.trim().toUpperCase());
    void joinByCode(code.trim().toUpperCase());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, blockedReason]);

  const isOwner = !!room && (room.owner_id === userId || isAdmin);
  // Students who are studying come first, so their timers are not hidden
  // behind "show more" in big rooms: you, then running timers, then paused ones.
  const memberRank = (m: Member) => {
    if (m.user_id === userId) return 0;
    const p = presence[m.user_id];
    const seconds = p ? displayedPresenceSeconds(p, now) : null;
    if (seconds === null) return 3;
    return p?.is_running ? 1 : 2;
  };
  const sortedMembers = members
    .map((m, i) => ({ m, i, r: memberRank(m) }))
    .sort((a, b) => a.r - b.r || a.i - b.i)
    .map((x) => x.m);
  const visibleMembers = showAllMembers ? sortedMembers : sortedMembers.slice(0, MEMBER_PREVIEW_LIMIT);

  const shareLink = () => {
    if (!room) return;
    // Keep production invitations on the canonical origin.
    const host = window.location.hostname;
    const origin =
      host.endsWith("tamyazak.site") || host.endsWith(".lovable.app")
        ? SITE_URL
        : window.location.origin;
    const url = `${origin}/room?code=${room.code}`;
    if (navigator.share) {
      navigator.share({ title: room.name, url }).catch(() => {
        navigator.clipboard?.writeText(url);
        toast.success(L.linkCopied);
      });
    } else {
      navigator.clipboard?.writeText(url);
      toast.success(L.linkCopied);
    }
  };

  const deleteMessage = async (id: string) => {
    if (!room) return;
    const { error } = await supabase.from("study_room_messages").delete().eq("id", id);
    if (error) { toast.error(error.message); return; }
    toast.success(L.deleted);
    loadRoom(room.id);
  };

  const banMember = async (m: Member) => {
    if (!room || !userId) return;
    if (!window.confirm(L.banConfirm)) return;
    // Removing a member is temporary: no ban row is created, so a valid
    // invitation link or room code can restore the membership immediately.
    const { error } = await supabase.from("study_room_members")
      .delete().eq("room_id", room.id).eq("user_id", m.user_id);
    if (error) { toast.error(error.message); return; }
    toast.success(L.banned);
    loadRoom(room.id);
  };

  const unbanMember = async (userIdToUnban: string) => {
    if (!room) return;
    const { error } = await supabase.from("study_room_bans")
      .delete().eq("room_id", room.id).eq("user_id", userIdToUnban);
    if (error) { toast.error(error.message); return; }
    toast.success(L.unbanned);
    loadRoom(room.id);
  };

  const transferOwnership = async (m: Member) => {
    if (!room || !userId) return;
    if (!window.confirm(L.transferConfirm)) return;
    const { error } = await supabase.from("study_rooms")
      .update({ owner_id: m.user_id }).eq("id", room.id);
    if (error) { toast.error(error.message); return; }
    toast.success(L.ownerChanged);
    loadRoom(room.id);
  };

  const takeOwnership = async () => {
    if (!room || !userId) return;
    if (!window.confirm(L.takeConfirm)) return;
    const { error } = await (supabase.rpc as any)("take_study_room_ownership", { _room: room.id });
    if (error) { toast.error(error.message); return; }
    toast.success(L.ownerChanged);
    loadRoom(room.id);
  };

  const leaveRoom = async () => {
    if (!room || !userId) return;
    const { error } = await supabase.from("study_room_members").delete().eq("room_id", room.id).eq("user_id", userId);
    if (error) { toast.error(error.message); return; }
    setActiveStudyRoomId(undefined);
    setRoom(null); setMembers([]); setMessages([]);
    setRosterRoomId(null); setReportSnapshot(null); setPresence({});
    loadPublicRooms();
    onActivityChanged?.();
  };

  // Auto-leave (not a ban) after a full hour in the room without the timer running.
  // The student can rejoin any time with the room code.
  const leaveRef = useRef(leaveRoom);
  leaveRef.current = leaveRoom;
  const timerActive = !!(timerStarted && timerRunning);
  useEffect(() => {
    if (!room?.id || !userId || timerActive) return;
    const id = window.setTimeout(() => {
      toast.info(language === "ar"
        ? "خرجت من الغرفة لأنك ما شغّلت المؤقت لمدة ساعة. تكدر ترجع بأي وقت."
        : "You left the room because your timer wasn't started for an hour. You can rejoin anytime.");
      leaveRef.current();
    }, 60 * 60 * 1000);
    return () => window.clearTimeout(id);
  }, [room?.id, userId, timerActive, language]);

  const send = async () => {
    if (!room || !userId) return;
    const body = draft.trim();
    if (!body) return;
    if (findBannedWords(body).length > 0) { toast.error(L.blocked); return; }
    if (!(await ensureFreshSession())) { toast.error(L.signIn); return; }
    setDraft("");
    // Optimistic render so the chat feels instant even on a flaky connection.
    const tempId = `temp-${Date.now()}`;
    setMessages((prev) => [
      ...prev,
      { id: tempId, user_id: userId, display_name: displayName, body, created_at: new Date().toISOString() },
    ]);
    let lastErr: string | null = null;
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const { error } = await supabase.from("study_room_messages")
          .insert({ room_id: room.id, user_id: userId, display_name: displayName, body });
        if (!error) { lastErr = null; break; }
        lastErr = error.message;
        // Permission / validation errors won't succeed on retry.
        if (!/fetch|network|timeout/i.test(error.message)) break;
      } catch (e: any) {
        lastErr = e?.message ?? "Network error";
      }
      await new Promise((r) => setTimeout(r, 400 * (attempt + 1)));
    }
    if (lastErr) {
      setMessages((prev) => prev.filter((m) => m.id !== tempId));
      setDraft(body);
      toast.error(ar ? "تعذّر إرسال الرسالة، تحقّق من الاتصال وحاول مجدداً." : "Couldn't send the message. Check your connection and try again.");
      return;
    }
    loadRoom(room.id);
  };

  const pinnedRooms = (
    <section className="mb-5" aria-label={ar ? "الغرف المثبتة" : "Pinned rooms"}>
      <h2 className="mb-3 flex items-center gap-2 text-sm font-bold text-foreground">
        <Crown className="h-4 w-4 text-primary" /> {ar ? "الغرف المثبتة" : "Pinned rooms"}
      </h2>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {PINNED_STUDY_ROOMS.map((pinned) => (
          <Button key={pinned.code} variant={room?.code === pinned.code ? "secondary" : "outline"}
            disabled={busy || !!blockedReason || room?.code === pinned.code}
            onClick={() => void joinByCode(pinned.code)}
            className="h-auto min-h-14 justify-start gap-2 whitespace-normal rounded-lg px-3 py-3 text-start">
            <Globe2 className="h-4 w-4 shrink-0 text-primary" />
            <span className="min-w-0 break-words">{ar ? pinned.ar : pinned.en}</span>
          </Button>
        ))}
      </div>
    </section>
  );

  if (!room) {
    return (
      <section className="mx-auto mb-8 w-full min-w-0 max-w-3xl rounded-2xl border border-primary/30 bg-secondary/90 p-3 sm:p-5" dir={ar ? "rtl" : "ltr"}>
        <div className="flex items-center gap-2 mb-1 text-primary font-semibold">
          <DoorOpen className="w-4 h-4" /> <span>{L.title}</span>
        </div>
        {blockedReason && <p role="status" className="mb-3 text-sm text-muted-foreground">{blockedReason}</p>}
        {pinnedRooms}
        <div className="mb-5">
          <div className="mb-2 flex items-center gap-2 text-sm font-semibold">
            <Globe2 className="h-4 w-4 text-primary" /> {L.publicRooms}
          </div>
          {publicRooms.length === 0 ? (
            <p className="rounded-xl border border-dashed border-border px-4 py-3 text-center text-xs text-muted-foreground">{L.noPublicRooms}</p>
          ) : (
            <div className="grid min-w-0 grid-cols-1 gap-2 sm:grid-cols-2">
              {publicRooms.filter((r) => !PINNED_STUDY_ROOMS.some((p) => p.code === r.code)).map((publicRoom) => (
                <button
                  key={publicRoom.id}
                  type="button"
                  disabled={busy || !!blockedReason}
                  onClick={() => joinByCode(publicRoom.code)}
                  className="flex items-center gap-3 rounded-xl border border-primary/25 bg-background/60 p-3 text-start transition hover:border-primary/60 hover:bg-primary/5 disabled:opacity-50"
                >
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary"><Globe2 className="h-4 w-4" /></span>
                  <span className="min-w-0 flex-1"><span className="block truncate text-sm font-bold">{publicRoom.name}</span><span className="block text-[11px] text-muted-foreground">{publicRoom.subject || L.publicRoom}</span></span>
                  <span className="text-xs font-semibold text-primary">{L.joinPublic}</span>
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="grid min-w-0 grid-cols-1 gap-3 lg:grid-cols-2">
          <div className="min-w-0 rounded-xl border border-primary/20 bg-background/40 p-3">
            <div className="mb-3 space-y-2">
              <span id={`${formId}-visibility`} className="block text-xs font-semibold text-muted-foreground">{L.visibility}</span>
              <div role="group" aria-labelledby={`${formId}-visibility`} className="grid min-w-0 grid-cols-2 gap-1 rounded-lg bg-muted p-1 text-sm">
                <button type="button" aria-pressed={roomVisibility === "private"} onClick={() => setRoomVisibility("private")} className={`flex min-h-11 min-w-0 items-center justify-center gap-1.5 rounded-md px-2 py-2 [overflow-wrap:anywhere] ${roomVisibility === "private" ? "bg-background font-bold shadow-sm" : "text-muted-foreground"}`}><Lock className="h-4 w-4 shrink-0" />{L.privateRoom}</button>
                <button type="button" aria-pressed={roomVisibility === "public"} onClick={() => setRoomVisibility("public")} className={`flex min-h-11 min-w-0 items-center justify-center gap-1.5 rounded-md px-2 py-2 [overflow-wrap:anywhere] ${roomVisibility === "public" ? "bg-primary font-bold text-primary-foreground shadow-sm" : "text-muted-foreground"}`}><Globe2 className="h-4 w-4 shrink-0" />{L.publicRoom}</button>
              </div>
            </div>
            <div className="grid min-w-0 gap-2">
              <label htmlFor={`${formId}-name`} className="text-xs font-semibold text-muted-foreground">{L.roomName}</label>
              <input id={`${formId}-name`} value={roomName} onChange={(e) => setRoomName(e.target.value)} placeholder={L.roomName}
                className="min-h-11 w-full min-w-0 rounded-xl bg-background/60 border border-primary/30 px-3 py-2 text-base" />
              <button onClick={createRoom} disabled={busy || !!blockedReason}
                className="flex min-h-11 w-full min-w-0 items-center justify-center gap-2 rounded-xl bg-primary px-3 py-2 text-sm font-semibold text-primary-foreground [overflow-wrap:anywhere] disabled:opacity-50">
                <Plus className="h-4 w-4 shrink-0" /> {L.create}
              </button>
            </div>
          </div>
          <div className="grid min-w-0 content-start gap-2 rounded-xl border border-primary/20 bg-background/40 p-3">
            <label htmlFor={`${formId}-code`} className="text-xs font-semibold text-muted-foreground">{L.code}</label>
            <input id={`${formId}-code`} dir="ltr" autoCapitalize="characters" autoCorrect="off" spellCheck={false} value={joinCode} onChange={(e) => setJoinCode(e.target.value.toUpperCase())} placeholder={L.enterCode}
              className="min-h-11 w-full min-w-0 rounded-xl bg-background/60 border border-primary/30 px-3 py-2 text-base font-mono tracking-widest" />
            <button onClick={joinRoom} disabled={busy || !!blockedReason}
              className="min-h-11 w-full min-w-0 rounded-xl border border-primary/50 px-3 py-2 text-sm font-semibold [overflow-wrap:anywhere] disabled:opacity-50">{L.join}</button>
          </div>
        </div>
        {children && <div className="mt-5 pt-5 border-t border-white/10">{children}</div>}
      </section>
    );
  }

  // Report all known members, not only the first 30 rendered as lounge avatars.
  // If the room has changed, withhold the previous room's roster while loading.
  const roomReportSnapshot = reportSnapshot?.key === room.id ? reportSnapshot : null;
  const reportNow = Math.max(now, Date.now());
  const reportFresh = rosterRoomId === room.id && reportSnapshotFresh(roomReportSnapshot, room.id, reportNow);
  const reportRows = (rosterRoomId === room.id ? members : []).map(member => {
    const isMe = member.user_id === userId;
    return {
      userId: member.user_id, name: member.display_name, isMe,
      ...roomMemberStatus({
        presence: presence[member.user_id],
        timer: roomTimers[member.user_id],
        local: isMe && timerStarted ? {
          started: true, running: !!timerRunning,
          displayRunning: !!(timerDisplayRunning ?? timerRunning),
          seconds: timerSeconds ?? 0, subject: room.subject ?? "general",
        } : undefined,
        now: reportNow,
        snapshotFresh: reportFresh,
      }),
    };
  });

  return (
    <section className="mx-auto mb-8 w-full min-w-0 max-w-3xl rounded-2xl border border-primary/30 bg-secondary/90 p-3 sm:p-5" dir={ar ? "rtl" : "ltr"}>
      {pinnedRooms}
      <div className="flex items-center gap-2 flex-wrap mb-3">
        <DoorOpen className="w-4 h-4 text-primary" />
        <span className="font-semibold">{room.name}</span>
        <button
          onClick={() => { navigator.clipboard?.writeText(room.code); toast.success(L.copied); }}
          className="ms-auto flex items-center gap-1 text-xs font-mono tracking-widest rounded-full border border-primary/40 bg-primary/10 px-3 py-1 text-primary">
          {room.code} <Copy className="w-3 h-3" />
        </button>
        <button onClick={leaveRoom} className="text-xs text-muted-foreground hover:text-foreground flex items-center gap-1">
          <LogOut className="w-3.5 h-3.5" /> {L.leave}
        </button>
      </div>

      {(isAdmin || canTakeOwnership) && room.owner_id !== userId && (
        <button onClick={takeOwnership}
          className="w-full mb-3 rounded-xl border border-primary/40 bg-primary/10 px-3 py-2 text-xs font-medium text-primary flex items-center justify-center gap-1.5">
          <Crown className="w-3.5 h-3.5" /> {L.takeOwner}
        </button>
      )}

      <button
        onClick={shareLink}
        className="w-full mb-3 rounded-xl border border-primary/40 bg-primary/10 px-3 py-2 text-xs font-medium text-primary flex items-center justify-center gap-1.5">
        <Link2 className="w-3.5 h-3.5" /> {L.share}
      </button>

      {userId && <StudyRoomActivity key={room.id} room={room.id} user={userId} members={memberIds} language={language} activity={roomActivity} />}

      {children && <div className="mb-5">{children}</div>}

      <RoomStatusReport key={room.id} language={language} rows={reportRows} snapshot={roomReportSnapshot}
        fresh={reportFresh} onProfile={setOpenProfile} />

      <div className="flex items-center gap-1.5 text-xs text-muted-foreground mb-2">
        <Users className="w-3.5 h-3.5" /> {L.members}: {members.length}
      </div>

      {/* Client-rendered focus lounge */}
      <JoinedLounge language={language} roomId={room.id} userId={userId}>
        <div className="tmz-lounge-people">
          {visibleMembers.map((m) => {
            const mine = m.user_id === userId;
            const roomOwner = m.user_id === room.owner_id;
            const memberPresence = presence[m.user_id];
            const roomTimer = roomTimers[m.user_id];
            const liveSeconds = memberPresence ? displayedStudyTimerSeconds(roomTimer, now) : null;
            const remoteSeconds = liveSeconds ?? (memberPresence ? displayedPresenceSeconds(memberPresence, now) : null);
            const liveTimer = liveSeconds !== null ? roomTimer : undefined;
            const hasLocalTimer = mine && timerStarted !== undefined;
            const reading = hasLocalTimer ? !!(timerStarted && timerRunning) : remoteSeconds !== null &&
              isStudyTimerFocusing(liveTimer, memberPresence?.is_running ?? false);
            const clockRunning = hasLocalTimer ? timerStarted && (timerDisplayRunning ?? timerRunning) :
              remoteSeconds !== null && (liveTimer?.isRunning ?? memberPresence?.is_running);
            const loungeState: LoungeState = reading ? "focus" : clockRunning ? "break" : "idle";
            return (
              <div key={m.user_id} className="tmz-seat flex flex-col items-center">
                <button
                  type="button"
                  onClick={() => setOpenProfile(m.user_id)}
                  aria-label={ar ? `عرض ملف ${m.display_name}` : `View ${m.display_name}'s profile`}
                  className="group flex flex-col items-center rounded-xl outline-none transition hover:-translate-y-0.5 focus-visible:ring-2 focus-visible:ring-primary"
                >
                  <div className={`mb-1 px-2 py-0.5 rounded-full backdrop-blur border text-[10px] font-medium max-w-[96px] truncate ${mine ? "bg-primary text-primary-foreground border-primary" : "bg-background/80 border-primary/30 group-hover:border-primary/60"}`}>
                    {mine ? (ar ? "أنت" : "You") : m.display_name}
                  </div>
                  {remoteSeconds !== null && !!memberPresence?.mission && (
                    <div className="mb-1 max-w-[96px] truncate rounded-full bg-background/75 px-2 py-0.5 text-[9px] text-muted-foreground" title={memberPresence.mission}>
                      {memberPresence.mission}
                    </div>
                  )}
                  <LoungeDesk state={loungeState}>
                    <CharacterAvatar gender={m.gender} traits={m.character} size={96} reading={reading} />
                  </LoungeDesk>
                  <LoungeStatus state={loungeState} language={language} />
                  {roomOwner && (
                    <span className="mt-1 text-[9px] px-1.5 py-0.5 rounded-full bg-primary/15 text-primary border border-primary/30">{L.owner}</span>
                  )}
                  <span dir="ltr" className={`mt-1 flex items-center gap-1 text-sm font-semibold font-mono tabular-nums px-2 py-1 rounded-full border ${clockRunning ? "bg-primary/15 text-primary border-primary/30" : "bg-background/60 text-muted-foreground border-white/10"}`}>
                    <Timer className="w-3 h-3" />
                    {hasLocalTimer
                      ? timerStarted ? fmtClock(timerSeconds ?? 0) : "--:--"
                      : remoteSeconds !== null ? fmtClock(remoteSeconds) : "--:--"}
                  </span>
                </button>
                {!mine && roomActivity.data && !roomActivity.failed && (
                  <EncourageStudyRoomMember room={room.id} user={m.user_id} name={m.display_name} language={language} />
                )}
                {isOwner && !mine && (
                  <div className="mt-1 flex flex-col items-center gap-0.5">
                    <button onClick={() => transferOwnership(m)} className="text-[10px] text-primary/90 hover:text-primary flex items-center gap-0.5">
                      <Crown className="w-3 h-3" /> {L.makeOwner}
                    </button>
                    <button onClick={() => banMember(m)} className="text-[10px] text-destructive/80 hover:text-destructive flex items-center gap-0.5">
                      <Ban className="w-3 h-3" /> {L.ban}
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
        {members.length > MEMBER_PREVIEW_LIMIT && (
          <div className="relative z-10 flex justify-center px-3 pb-4">
            <button
              type="button"
              onClick={() => setShowAllMembers((value) => !value)}
              aria-expanded={showAllMembers}
              className="inline-flex items-center gap-1.5 rounded-full border border-primary/35 bg-background/85 px-4 py-2 text-xs font-semibold text-primary shadow-sm transition hover:bg-primary/10"
            >
              {showAllMembers ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
              {showAllMembers ? L.showLess : `${L.showMore} (${members.length - MEMBER_PREVIEW_LIMIT})`}
            </button>
          </div>
        )}
      </JoinedLounge>

      {isOwner && (
        <div className="mb-3 rounded-xl border border-primary/20 bg-background/40 p-3">
          <div className="flex items-center gap-2 text-xs text-primary mb-2">
            <Ban className="w-3.5 h-3.5" /> {L.bannedList}
          </div>
          {bans.length === 0 ? (
            <p className="text-[11px] text-muted-foreground">{L.noBans}</p>
          ) : (
            <ul className="space-y-1.5">
              {bans.map((b) => (
                <li key={b.user_id} className="flex items-center justify-between gap-2">
                  <span className="text-xs truncate">{b.display_name || b.user_id.slice(0, 8)}</span>
                  <button
                    onClick={() => unbanMember(b.user_id)}
                    className="text-[11px] px-2 py-0.5 rounded-full border border-primary/30 text-primary hover:bg-primary/10"
                  >
                    {L.unban}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      <div className="flex items-center gap-2 text-xs text-primary mb-2">
        <MessageCircle className="w-3.5 h-3.5" /> {L.chat}
      </div>
      <div ref={listRef} className="h-56 overflow-y-auto rounded-xl border border-primary/20 bg-background/40 p-3 space-y-2 mb-3">
        {messages.length === 0 ? (
          <p className="text-xs text-muted-foreground text-center pt-16">{L.empty}</p>
        ) : messages.map((m) => {
          const mine = m.user_id === userId;
          return (
            <div key={m.id} className={`flex items-center gap-1 ${mine ? "justify-end" : "justify-start"}`}>
              {(isOwner || mine) && (
                <button onClick={() => deleteMessage(m.id)} aria-label={L.del} title={L.del}
                  className="order-first text-muted-foreground/60 hover:text-destructive shrink-0">
                  <Trash2 className="w-3 h-3" />
                </button>
              )}
              <div className={`max-w-[80%] rounded-2xl px-3 py-1.5 text-sm ${mine ? "bg-primary text-primary-foreground" : "bg-secondary border border-primary/20"}`}>
                {!mine && <div className="text-[10px] opacity-70 mb-0.5">{m.display_name}</div>}
                <div className="whitespace-pre-wrap break-words">{censorText(m.body)}</div>
              </div>
            </div>
          );
        })}
      </div>

      <div className="flex gap-2">
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } }}
          placeholder={L.placeholder} maxLength={500}
          className="flex-1 min-w-0 rounded-xl bg-background/60 border border-primary/30 px-3 py-2 text-sm" />
        <button onClick={send} className="rounded-xl bg-primary text-primary-foreground px-3 py-2 text-sm flex items-center gap-1">
          <Send className="w-4 h-4" /> {L.send}
        </button>
      </div>

      <StudentProfileDialog userId={openProfile} language={language} onClose={() => setOpenProfile(null)} />
    </section>
  );
}

