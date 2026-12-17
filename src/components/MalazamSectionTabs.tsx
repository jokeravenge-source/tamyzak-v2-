import { BookMarked, BookOpen, GraduationCap } from "lucide-react";
import { malazamSections, type MalazamSection } from "@/lib/malazamSections";

const tabs = [
  { id: "malazam", icon: BookMarked, active: "border-primary bg-primary text-primary-foreground shadow-primary/20", idle: "hover:border-primary/40", iconColor: "bg-primary/10 text-primary" },
  { id: "curriculum_book", icon: GraduationCap, active: "border-emerald-800 bg-emerald-800 text-white shadow-emerald-900/20", idle: "hover:border-emerald-700/50", iconColor: "bg-emerald-500/15 text-emerald-800 dark:text-emerald-300" },
  { id: "marked_book", icon: BookOpen, active: "border-sky-700 bg-sky-700 text-white shadow-sky-700/20", idle: "hover:border-sky-500/50", iconColor: "bg-sky-500/10 text-sky-700 dark:text-sky-300" },
] as const;

export default function MalazamSectionTabs({ selected, onChange }: { selected: MalazamSection; onChange: (section: MalazamSection) => void }) {
  return <div className="grid gap-3 sm:grid-cols-3" role="tablist" aria-label="أقسام بنك تميّزك">
    {tabs.map(({ id, icon: Icon, active, idle, iconColor }) => {
      const isSelected = selected === id;
      return <button key={id} type="button" role="tab" aria-selected={isSelected} onClick={() => onChange(id)}
        className={`flex min-h-16 min-w-0 items-center gap-3 rounded-2xl border p-3 text-start font-black transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary sm:p-4 ${isSelected ? `shadow-lg ${active}` : `border-border bg-card ${idle}`}`}>
        <span className={`grid size-10 shrink-0 place-items-center rounded-xl ${isSelected ? "bg-white/15" : iconColor}`}><Icon className="size-5" aria-hidden="true" /></span>
        <span className="min-w-0 leading-snug">{malazamSections[id].title}</span>
      </button>;
    })}
  </div>;
}
