import { ArrowLeft, ArrowRight, Ticket, Timer, UsersRound } from "lucide-react";
import CommunityChatMark from "@/components/CommunityChatMark";
import "@/components/home/homeCards.css";
import type { AppLanguage } from "@/components/LanguageGate";

const copy = {
  en: {
    title: "Community",
    sessions: "Sessions",
    sessionsDescription: "Track your study time and join a room to study together.",
    friends: "Friends",
    friendsDescription: "See your friends and add people by name.",
    chat: "Chat",
    chatDescription: "Share a post or reply to other students.",
    market: "Code marketplace", marketDescription: "Buy and sell study codes. Contact sellers on Telegram.",
  },
  ar: {
    title: "المجتمع",
    sessions: "الجلسات",
    sessionsDescription: "سجّل وقت دراستك وانضم لغرفة حتى تدرس ويّه غيرك.",
    friends: "الأصدقاء",
    friendsDescription: "شوف أصدقاءك وأضف غيرهم بالاسم.",
    chat: "الدردشة",
    chatDescription: "شارك بمنشور أو رد على الطلاب.",
    market: "بيع الكودات", marketDescription: "اعرض كودك للبيع وتواصل ويّه البائعين بالتليگرام.",
  },
} as const;

export default function Community({ language, onOpenSessions, onOpenFriends, onOpenChat, onOpenMarket, chatUnread = false }: {
  language: AppLanguage;
  onOpenSessions: () => void;
  onOpenFriends: () => void;
  onOpenChat: () => void;
  onOpenMarket: () => void;
  chatUnread?: boolean;
}) {
  const t = copy[language];
  const ar = language === "ar";
  const Arrow = ar ? ArrowLeft : ArrowRight;
  const focus = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2";
  const cardLayout = `home-illustrated-card grid min-h-[8.5rem] min-w-0 grid-cols-[minmax(0,1fr)_auto] grid-rows-[auto_1fr] items-start gap-x-2.5 gap-y-2 p-3 text-start sm:grid-cols-[auto_minmax(0,1fr)_auto] sm:grid-rows-1 sm:items-center sm:gap-x-3 sm:p-4 lg:gap-x-4 lg:p-5 motion-safe:transition-transform motion-safe:hover:-translate-y-0.5 ${focus}`;
  const cardBody = "col-span-2 col-start-1 row-start-2 min-w-0 break-words sm:col-span-1 sm:col-start-2 sm:row-start-1";
  const cardArrow = "col-start-2 row-start-1 self-center justify-self-end sm:col-start-3";

  return (
    <main dir={ar ? "rtl" : "ltr"} className="mx-auto w-full max-w-3xl px-4 pb-24 pt-7 sm:px-6 sm:pt-10">
      <h1 id="community-title" className="mb-5 text-3xl font-bold tracking-tight sm:mb-7 sm:text-4xl">{t.title}</h1>
      <section aria-labelledby="community-title" className="grid grid-cols-2 gap-2.5 sm:gap-4">
        <button type="button" data-community-destination="sessions" data-home-tone="league" onClick={onOpenSessions}
          className={`community-sessions rounded-[1.6rem] border ${cardLayout}`}>
          <span className="grid size-10 shrink-0 place-items-center rounded-xl border border-cyan-100/30 bg-cyan-300/15 text-cyan-100 sm:size-12 sm:rounded-2xl">
            <Timer className="size-5 sm:size-6" aria-hidden="true" />
          </span>
          <span className={cardBody}>
            <span className="block text-base font-bold leading-tight sm:text-lg">{t.sessions}</span>
            <span className="mt-1 block home-card-muted max-w-sm text-xs leading-relaxed sm:text-sm text-blue-100">{t.sessionsDescription}</span>
          </span>
          <Arrow className={`size-4 shrink-0 text-cyan-200 sm:size-5 ${cardArrow}`} aria-hidden="true" />
        </button>

        <button type="button" data-community-destination="friends" data-home-tone="challenge" onClick={onOpenFriends} className={`rounded-[1.4rem] border ${cardLayout}`}>
          <span className="grid size-10 shrink-0 place-items-center rounded-xl border border-violet-100/25 bg-violet-100/15 text-violet-50 sm:size-12 sm:rounded-2xl">
            <UsersRound className="size-5" aria-hidden="true" />
          </span>
          <span className={cardBody}>
            <span className="block text-base font-bold leading-tight sm:text-lg">{t.friends}</span>
            <span className="mt-1 home-card-muted block text-xs leading-relaxed sm:text-sm">{t.friendsDescription}</span>
          </span>
          <Arrow className={`size-4 shrink-0 text-violet-50 ${cardArrow}`} aria-hidden="true" />
        </button>

        <button type="button" data-community-destination="chat" data-home-tone="report" onClick={onOpenChat} aria-description={chatUnread ? (ar ? "نشاط جديد بالدردشة" : "New chat activity") : undefined}
          className={`rounded-[1.4rem] border ${cardLayout}`}>
          <CommunityChatMark unread={chatUnread} className="size-10 rounded-xl sm:size-12 sm:rounded-2xl" />
          <span className={cardBody}>
            <span className="block text-base font-extrabold leading-tight sm:text-lg">{t.chat}</span>
            <span className="mt-1 home-card-muted block text-xs leading-relaxed sm:text-sm">{t.chatDescription}</span>
          </span>
          <span className={`grid size-7 shrink-0 place-items-center rounded-full border border-teal-100/25 bg-teal-50/10 text-teal-50 sm:size-8 ${cardArrow}`}>
            <Arrow className="size-4" aria-hidden="true" />
          </span>
        </button>
        <button type="button" data-community-destination="market" data-home-tone="points" onClick={onOpenMarket} className={`rounded-[1.4rem] border ${cardLayout}`}>
          <span className="grid size-10 shrink-0 place-items-center rounded-xl border border-amber-200/30 bg-amber-200/15 sm:size-12 sm:rounded-2xl"><Ticket className="size-5 sm:size-6" aria-hidden="true"/></span>
          <span className={cardBody}><span className="block text-base font-extrabold leading-tight sm:text-lg">{t.market}</span><span className="mt-1 home-card-muted block text-xs leading-relaxed sm:text-sm">{t.marketDescription}</span></span><Arrow className={`size-4 shrink-0 text-amber-50 sm:size-5 ${cardArrow}`} aria-hidden="true" />
        </button>
      </section>
    </main>
  );
}
