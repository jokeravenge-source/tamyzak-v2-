export const MUTAMAYIZ_DAILY_MESSAGES = 5;

export function mutamayizQuotaMessage(language: string): string {
  return language === "ar"
    ? `وصلت للحد اليومي من متميّز (${MUTAMAYIZ_DAILY_MESSAGES} رسائل). يتجدّد الحد بنص الليل بتوقيت بغداد.`
    : `You’ve reached the daily Mutamayiz limit of ${MUTAMAYIZ_DAILY_MESSAGES} messages. It resets at midnight Baghdad time.`;
}
