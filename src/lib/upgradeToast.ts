import { toast } from "sonner";
import { aiErrorNotice } from "@/lib/aiErrorNotice";

export function handleAiError(error: unknown, opts?: { language?: "en" | "ar" }) {
  toast.error(aiErrorNotice(error, opts?.language).message);
}
