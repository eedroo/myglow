import { formatDayMonth, formatWeekdayShort, toDbDate, type DateISO } from '@/lib/dates';
import { intlLocale, type AppLocale } from '@/i18n/locales';

/** "Sábado" / "Saturday" (com maiúscula, para títulos). */
export function weekdayTitle(date: DateISO, locale: AppLocale): string {
  const s = new Intl.DateTimeFormat(intlLocale(locale), { weekday: 'long', timeZone: 'UTC' }).format(toDbDate(date));
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** "sáb, 5 dez" / "Sat, 5 Dec". */
export function shortDay(date: DateISO, locale: AppLocale): string {
  return `${formatWeekdayShort(date, locale)}, ${formatDayMonth(date, locale)}`;
}
