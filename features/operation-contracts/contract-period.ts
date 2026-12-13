import { z } from "zod";

export const CONTRACT_MONTHS_MAX = 60;
export const CONFIRM_RENT_MAX_KRW = 100_000_000;
// API와 같은 규칙: n개월 뒤 전날(포함), 그 날짜가 없는 달은 말일.
export function plannedEndDateFor(
  startDate: string,
  months: number,
): string | null {
  if (
    !z.iso.date().safeParse(startDate).success ||
    !Number.isInteger(months) ||
    months < 1 ||
    months > CONTRACT_MONTHS_MAX
  )
    return null;
  const start = new Date(`${startDate}T00:00:00Z`);
  const year = start.getUTCFullYear();
  const month = start.getUTCMonth() + months;
  const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const end = new Date(
    Date.UTC(year, month, Math.min(start.getUTCDate() - 1, lastDay)),
  )
    .toISOString()
    .slice(0, 10);
  return z.iso.date().safeParse(end).success ? end : null;
}
export const todayInSeoul = (now = new Date()) =>
  new Date(now.getTime() + 9 * 3_600_000).toISOString().slice(0, 10);
