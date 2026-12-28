import { useCallback, useEffect, useRef, useState } from "react";
import { BookMarked, Copy, ExternalLink, Eye, EyeOff, FileText, Loader2, Plus, RefreshCw, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { malzamaUrl } from "@/lib/malazamLinks";
import { malazamSections, type MalazamSection } from "@/lib/malazamSections";
import MalazamSectionTabs from "@/components/MalazamSectionTabs";

type Malzama = {
  id: string;
  subject: string;
  topic: string;
  name: string;
  cover_path: string;
  file_path: string;
  is_published: boolean;
  sort_order: number;
  created_at: string;
  library_section: MalazamSection;
};

const SUBJECTS = [
  ["physics", "الفيزياء"],
  ["chemistry", "الكيمياء"],
  ["biology", "الأحياء"],
  ["math", "الرياضيات"],
  ["arabic", "اللغة العربية"],
  ["english", "اللغة الإنكليزية"],
  ["french", "اللغة الفرنسية"],
  ["islamic", "التربية الإسلامية"],
  ["revision", "المراجعة المركزة"],
] as const;

const subjectName = (code: string) => SUBJECTS.find(([value]) => value === code)?.[1] ?? code;
const MAX_MALAZAM_PDF_BYTES = 1024 * 1024 * 1024;
const safeExtension = (file: File, fallback: string) => {
  const extension = file.name.split(".").pop()?.toLowerCase().replace(/[^a-z0-9]/g, "");
  return extension && extension.length <= 5 ? extension : fallback;
};

export default function AdminMalazamTab() {
  const formRef = useRef<HTMLFormElement>(null);
  const [items, setItems] = useState<Malzama[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [saving, setSaving] = useState(false);
  const [actionId, setActionId] = useState<string | null>(null);
  const [coverName, setCoverName] = useState("");
  const [pdfName, setPdfName] = useState("");
  const [activeSection, setActiveSection] = useState<MalazamSection>("malazam");
  const [form, setForm] = useState({ subject: "physics", topic: "", name: "", published: true });

  const { title: sectionTitle, uploadLabel: itemLabel } = malazamSections[activeSection];

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(false);
    try {
      const { data, error } = await supabase
        .from("malazam")
        .select("id, subject, topic, name, cover_path, file_path, is_published, sort_order, created_at, library_section")
        .order("sort_order")
        .order("created_at", { ascending: false });
      if (error) throw error;
      setItems((data ?? []) as Malzama[]);
    } catch {
      setLoadError(true);
      setItems([]);
      toast.error("تعذر تحميل قائمة الملازم");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const create = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const cover = data.get("cover") as File | null;
    const pdf = data.get("pdf") as File | null;
    const topic = form.topic.trim();
    const name = form.name.trim();

    if (!name || !topic || !cover?.size || !pdf?.size) {
      toast.error("اكتب الاسم والموضوع واختر الغلاف وملف الـ PDF");
      return;
    }
    if (!cover.type.startsWith("image/") || cover.size > 5 * 1024 * 1024) {
      toast.error("الغلاف يجب أن يكون صورة وحجمه أقل من 5 MB");
      return;
    }
    if (pdf.type !== "application/pdf" && !pdf.name.toLowerCase().endsWith(".pdf")) {
      toast.error("ملف الملزمة يجب أن يكون PDF");
      return;
    }
    if (pdf.size > MAX_MALAZAM_PDF_BYTES) {
      toast.error("حجم ملف الملزمة يجب ألا يتجاوز 1 GB");
      return;
    }

    setSaving(true);
    const key = crypto.randomUUID();
    const coverPath = `${activeSection}/${form.subject}/${key}.${safeExtension(cover, "webp")}`;
    const filePath = `${activeSection}/${form.subject}/${key}.pdf`;
    let coverUploaded = false;
    let fileUploaded = false;
    try {
      const { error: coverError } = await supabase.storage
        .from("malazam-covers")
        .upload(coverPath, cover, { contentType: cover.type, upsert: false });
      if (coverError) throw coverError;
      coverUploaded = true;

      const { error: fileError } = await supabase.storage
        .from("malazam-files")
        .upload(filePath, pdf, { contentType: "application/pdf", upsert: false });
      if (fileError) throw fileError;
      fileUploaded = true;

      const { error: insertError } = await supabase.from("malazam").insert({
        subject: form.subject,
        topic,
        name,
        cover_path: coverPath,
        file_path: filePath,
        is_published: form.published,
        library_section: activeSection,
      });
      if (insertError) throw insertError;

      toast.success(`تمت إضافة ${itemLabel}`);
      setForm({ subject: "physics", topic: "", name: "", published: true });
      setCoverName("");
      setPdfName("");
      formRef.current?.reset();
      await load();
    } catch (error) {
      if (fileUploaded) await supabase.storage.from("malazam-files").remove([filePath]);
      if (coverUploaded) await supabase.storage.from("malazam-covers").remove([coverPath]);
      toast.error(error instanceof Error ? error.message : `تعذرت إضافة ${itemLabel}`);
    } finally {
      setSaving(false);
    }
  };

  // Keep the record ID and slug stable for shared links and search results.
  const replacePdf = async (item: Malzama, pdf?: File) => {
    if (!pdf || actionId || saving) return;
    if (!pdf.size || pdf.size > MAX_MALAZAM_PDF_BYTES || !/\.pdf$/i.test(pdf.name) ||
        !(await pdf.slice(0, 5).text().catch(() => "")).startsWith("%PDF-")) {
      toast.error("اختر ملف PDF صالحاً بحجم لا يتجاوز 1 GB");
      return;
    }
    if (!window.confirm(`تحديث «${item.name}» بملف «${pdf.name}» مع إبقاء الرابط نفسه؟`)) return;
    setActionId(item.id);
    const path = `${item.library_section}/${item.subject}/${crypto.randomUUID()}.pdf`;
    try {
      const bucket = supabase.storage.from("malazam-files");
      const { error: uploadError } = await bucket.upload(path, pdf, { contentType: "application/pdf", upsert: false });
      if (uploadError) throw uploadError;
      // Do not overwrite a concurrent edit, or delete a file on an uncertain network response.
      const { data, error } = await supabase.from("malazam").update({ file_path: path })
        .eq("id", item.id).eq("file_path", item.file_path).select("id").maybeSingle();
      if (error) throw error;
      if (!data) {
        await bucket.remove([path]);
        throw new Error("تغيّر الملف أثناء الرفع. حدّث القائمة وحاول مرة ثانية.");
      }
      setItems(current => current.map(row => row.id === item.id ? { ...row, file_path: path } : row));
      toast.success("تم تحديث الملف بنفس الرابط");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "تعذّر تأكيد التحديث. حدّث القائمة قبل المحاولة مجدداً.");
    } finally {
      setActionId(null);
    }
  };

  const togglePublished = async (item: Malzama) => {
    setActionId(item.id);
    const { error } = await supabase.from("malazam").update({ is_published: !item.is_published }).eq("id", item.id);
    if (error) toast.error(error.message);
    else {
      setItems((current) => current.map((row) => row.id === item.id ? { ...row, is_published: !row.is_published } : row));
      toast.success(item.is_published ? "تم إخفاء الملزمة" : "تم نشر الملزمة");
    }
    setActionId(null);
  };

  const remove = async (item: Malzama) => {
    if (!window.confirm(`حذف «${item.name}» نهائياً؟`)) return;
    setActionId(item.id);
    const { error } = await supabase.from("malazam").delete().eq("id", item.id);
    if (error) {
      toast.error(error.message);
      setActionId(null);
      return;
    }
    await Promise.all([
      supabase.storage.from("malazam-covers").remove([item.cover_path]),
      supabase.storage.from("malazam-files").remove([item.file_path]),
    ]);
    setItems((current) => current.filter((row) => row.id !== item.id));
    setActionId(null);
    toast.success("تم حذف الملزمة");
  };

  const coverUrl = (path: string) => supabase.storage.from("malazam-covers").getPublicUrl(path).data.publicUrl;

  const copyLink = async (item: Malzama) => {
    try {
      await navigator.clipboard.writeText(malzamaUrl(item));
      toast.success("تم نسخ رابط الملزمة");
    } catch {
      toast.error("تعذر نسخ الرابط");
    }
  };

  const visibleItems = items.filter((item) => item.library_section === activeSection);
  const nameExample = {
    malazam: "مثال: معلمي بالفيزياء — الأستاذ عمار الربيعي",
    marked_book: "مثال: كتاب الفيزياء المؤشّر بتميّزك",
    curriculum_book: "مثال: كتاب الفيزياء للسادس العلمي",
  }[activeSection];

  return (
    <section className="space-y-6" dir="rtl">
      <MalazamSectionTabs selected={activeSection} onChange={setActiveSection} />

      <div className="rounded-3xl border border-border bg-card p-5 shadow-sm md:p-7">
        <div className="mb-6 flex items-center gap-3">
          <span className="grid size-11 place-items-center rounded-2xl bg-primary/10 text-primary"><BookMarked className="size-5" /></span>
          <div>
            <h2 className="text-xl font-black">إضافة {itemLabel}</h2>
            <p className="text-sm text-muted-foreground">حدد المادة والموضوع، ثم ارفع الغلاف وملف PDF إلى قسم {sectionTitle}.</p>
          </div>
        </div>

        <form ref={formRef} onSubmit={create} className="grid gap-4 md:grid-cols-2">
          <label className="space-y-2 text-sm font-bold">
            <span>المادة</span>
            <select value={form.subject} onChange={(event) => setForm((current) => ({ ...current, subject: event.target.value }))} className="min-h-12 w-full rounded-xl border border-border bg-background px-3">
              {SUBJECTS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
          <label className="space-y-2 text-sm font-bold">
            <span>الموضوع أو الفصل</span>
            <input value={form.topic} onChange={(event) => setForm((current) => ({ ...current, topic: event.target.value }))} maxLength={120} placeholder="مثال: الفصول الرابع إلى الثامن" className="min-h-12 w-full rounded-xl border border-border bg-background px-3" />
          </label>
          <label className="space-y-2 text-sm font-bold md:col-span-2">
            <span>اسم {itemLabel}</span>
            <input value={form.name} onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))} maxLength={180} placeholder={nameExample} className="min-h-12 w-full rounded-xl border border-border bg-background px-3" />
          </label>
          <label className="space-y-2 text-sm font-bold">
            <span>صورة الغلاف</span>
            <span className="flex min-h-12 cursor-pointer items-center gap-2 rounded-xl border border-dashed border-primary/40 bg-primary/5 px-4 text-primary"><Upload className="size-4 shrink-0" /><span className="truncate">{coverName || "اختر صورة"}</span><input name="cover" type="file" accept="image/png,image/jpeg,image/webp" onChange={(event) => setCoverName(event.target.files?.[0]?.name ?? "")} className="sr-only" required /></span>
          </label>
          <label className="space-y-2 text-sm font-bold">
            <span>ملف {itemLabel} <span className="font-medium text-muted-foreground">— الحد الأقصى 1 GB</span></span>
            <span className="flex min-h-12 cursor-pointer items-center gap-2 rounded-xl border border-dashed border-primary/40 bg-primary/5 px-4 text-primary"><FileText className="size-4 shrink-0" /><span className="truncate">{pdfName || "اختر PDF"}</span><input name="pdf" type="file" accept="application/pdf,.pdf" onChange={(event) => setPdfName(event.target.files?.[0]?.name ?? "")} className="sr-only" required /></span>
          </label>
          <label className="flex items-center gap-2 text-sm font-bold md:col-span-2">
            <input type="checkbox" checked={form.published} onChange={(event) => setForm((current) => ({ ...current, published: event.target.checked }))} className="size-4 accent-primary" /> نشرها للطلاب مباشرة
          </label>
          <button type="submit" disabled={saving} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-primary px-5 font-black text-primary-foreground disabled:opacity-60 md:col-span-2">
            {saving ? <Loader2 className="size-5 animate-spin" /> : <Plus className="size-5" />}
            {saving ? `جارٍ رفع ${itemLabel}…` : `إضافة ${itemLabel}`}
          </button>
        </form>
      </div>

      <div>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-xl font-black">{sectionTitle} المضافة</h2>
          <span className="rounded-full bg-secondary px-3 py-1 text-xs font-bold">{loading ? "جاري التحميل…" : loadError ? "تعذر التحميل" : `${visibleItems.length} ${itemLabel}`}</span>
        </div>
        {loading ? (
          <div className="grid min-h-40 place-items-center"><Loader2 className="size-6 animate-spin text-primary" /></div>
        ) : loadError ? (
          <div role="alert" className="rounded-2xl border border-amber-500/40 p-6 text-center">
            <p className="font-bold">تعذر تحميل الملازم، ولا يمكن تأكيد أن القائمة فارغة.</p>
            <button type="button" onClick={() => void load()} className="mx-auto mt-4 inline-flex min-h-11 items-center gap-2 rounded-xl border border-primary/30 px-4 font-bold text-primary"><RefreshCw className="size-4" />إعادة المحاولة</button>
          </div>
        ) : visibleItems.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border p-10 text-center text-muted-foreground">{activeSection === "malazam" ? "ماكو ملازم مضافة حالياً." : "ماكو كتب مضافة حالياً. ارفع أول كتاب من النموذج أعلاه."}</div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {visibleItems.map((item) => (
              <article key={item.id} className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
                <img src={coverUrl(item.cover_path)} alt={`غلاف ${item.name}`} className="aspect-[4/3] w-full bg-secondary object-cover" loading="lazy" />
                <div className="p-4">
                  <div className="flex flex-wrap gap-2 text-xs font-bold">
                    <span className="rounded-full bg-primary/10 px-2.5 py-1 text-primary">{subjectName(item.subject)}</span>
                    <span className={`rounded-full px-2.5 py-1 ${item.is_published ? "bg-emerald-500/10 text-emerald-600" : "bg-amber-500/10 text-amber-600"}`}>{item.is_published ? "منشورة" : "مخفية"}</span>
                  </div>
                  <h3 className="mt-3 font-black leading-7">{item.name}</h3>
                  <p className="mt-1 text-sm text-muted-foreground">{item.topic}</p>
                  <div className="mt-4 grid grid-cols-2 gap-2">
                    <label className="col-span-2 flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl border border-primary/30 px-3 text-sm font-bold text-primary hover:bg-primary/5 focus-within:ring-2 focus-within:ring-primary">
                      {actionId === item.id ? <Loader2 className="size-4 motion-safe:animate-spin" /> : <Upload className="size-4" />}
                      تحديث PDF بنفس الرابط
                      <input type="file" accept="application/pdf,.pdf" className="sr-only" disabled={!!actionId || saving}
                        aria-label={`تحديث PDF بنفس الرابط لملف ${item.name}`}
                        onChange={event => {
                          const pdf = event.currentTarget.files?.[0];
                          event.currentTarget.value = "";
                          void replacePdf(item, pdf);
                        }} />
                    </label>
                    <button type="button" onClick={() => void copyLink(item)} className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-primary/30 px-3 text-xs font-bold text-primary hover:bg-primary/5">
                      <Copy className="size-4" />نسخ الرابط
                    </button>
                    <a href={malzamaUrl(item)} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-border px-3 text-xs font-bold hover:bg-secondary">
                      <ExternalLink className="size-4" />فتح الصفحة
                    </a>
                    <button type="button" disabled={!!actionId} onClick={() => void togglePublished(item)} className="inline-flex min-h-10 flex-1 items-center justify-center gap-2 rounded-xl border border-border px-3 text-xs font-bold hover:bg-secondary disabled:opacity-50">
                      {item.is_published ? <EyeOff className="size-4" /> : <Eye className="size-4" />}{item.is_published ? "إخفاء" : "نشر"}
                    </button>
                    <button type="button" disabled={!!actionId} onClick={() => void remove(item)} className="inline-flex min-h-10 items-center justify-center rounded-xl border border-destructive/30 px-3 text-destructive hover:bg-destructive/10 disabled:opacity-50" aria-label={`حذف ${item.name}`}><Trash2 className="size-4" /></button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
