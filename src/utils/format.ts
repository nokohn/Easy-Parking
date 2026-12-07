import { AccentColorId, ExpenseCategory, TabBarColorId } from '../types';

/** Format number in Lao Kip, e.g. "7,000 ₭" */
export function formatKip(amount: number): string {
  return `${Math.round(amount).toLocaleString('en-US')} ₭`;
}

/** Format number in Lao Kip word form, e.g. "22,000 ກີບ" */
export function formatKipWord(amount: number): string {
  return `${Math.round(amount).toLocaleString('en-US')} ກີບ`;
}

/** Get local YYYY-MM-DD string */
export function toLocalDateISO(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** Get YYMMDD prefix from Date */
export function toTicketDatePrefix(date: Date = new Date()): string {
  const yy = String(date.getFullYear()).slice(-2);
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  return `${yy}${mm}${dd}`;
}

/** Format ISO timestamp as HH:MM */
export function formatTime(iso?: string): string {
  if (!iso) return '--:--';
  const d = new Date(iso);
  return d.toLocaleTimeString('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

/** Format ISO timestamp or YYYY-MM-DD as DD/MM/YYYY */
export function formatDateShort(dateInput: string | Date): string {
  const d =
    typeof dateInput === 'string'
      ? dateInput.length === 10
        ? new Date(`${dateInput}T00:00:00`)
        : new Date(dateInput)
      : dateInput;
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

export function formatDateTimeShort(iso?: string): string {
  if (!iso) return '-';
  return `${formatDateShort(iso)} ${formatTime(iso)}`;
}

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

export function getParkedDurationMs(entryTime: string, now: Date = new Date()): number {
  const start = new Date(entryTime).getTime();
  if (Number.isNaN(start)) return 0;
  return Math.max(0, now.getTime() - start);
}

export function isOvernightParked(entryTime: string, now: Date = new Date()): boolean {
  return getParkedDurationMs(entryTime, now) >= DAY_MS;
}

export function isOverdueByHours(
  entryTime: string,
  maxHours: number,
  now: Date = new Date()
): boolean {
  const safeHours = Math.max(1, maxHours);
  return getParkedDurationMs(entryTime, now) >= safeHours * HOUR_MS;
}

export function getOvernightNights(entryTime: string, now: Date = new Date()): number {
  const ms = getParkedDurationMs(entryTime, now);
  return Math.floor(ms / DAY_MS);
}

export function formatParkedDurationLao(entryTime: string, now: Date = new Date()): string {
  const ms = getParkedDurationMs(entryTime, now);
  const totalMinutes = Math.floor(ms / (60 * 1000));
  const days = Math.floor(totalMinutes / (24 * 60));
  const hours = Math.floor((totalMinutes % (24 * 60)) / 60);
  const minutes = totalMinutes % 60;

  if (days > 0) {
    return hours > 0 ? `${days} ມື້ ${hours} ຊົ່ວໂມງ` : `${days} ມື້`;
  }
  if (hours > 0) {
    return minutes > 0 ? `${hours} ຊົ່ວໂມງ ${minutes} ນາທີ` : `${hours} ຊົ່ວໂມງ`;
  }
  return `${Math.max(1, minutes)} ນາທີ`;
}

export function getSuggestedOvernightFee(
  entryTime: string,
  basePrice: number,
  now: Date = new Date()
): number {
  const nights = getOvernightNights(entryTime, now);
  return nights > 0 ? nights * basePrice : 0;
}

/** Standard Lao consonants used on Lao vehicle license plates */
export const LAO_CONSONANTS: string[] = [
  'ກ', 'ຂ', 'ຄ', 'ງ', 'ຈ', 'ສ', 'ຊ', 'ຍ',
  'ດ', 'ຕ', 'ຖ', 'ທ', 'ນ', 'ບ', 'ປ', 'ຜ',
  'ຝ', 'ພ', 'ຟ', 'ມ', 'ລ', 'ວ', 'ຫ', 'ອ',
  'ຮ', 'ຢ', 'ຫຼ', 'ໜ', 'ໝ',
];

export const LAO_DIGITS: string[] = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'];

export const ACCENT_COLORS: Array<{
  id: AccentColorId;
  label: string;
  hex: string;
}> = [
  { id: 'green', label: 'ຂຽວ (ຄ່າເລີ່ມຕົ້ນ)', hex: '#0E8F6B' },
  { id: 'blue', label: 'ຟ້າ', hex: '#1D6FE8' },
  { id: 'indigo', label: 'ຄາມ', hex: '#4F46E5' },
  { id: 'purple', label: 'ມ່ວງ', hex: '#7C3AED' },
  { id: 'teal', label: 'ຂຽວອົມຟ້າ', hex: '#0D9488' },
  { id: 'orange', label: 'ສົ້ມ', hex: '#EA580C' },
  { id: 'pink', label: 'ບົວ', hex: '#DB2777' },
  { id: 'slate', label: 'ເທົາເຂັ້ມ', hex: '#334155' },
];

export const TAB_BAR_COLORS: Array<{
  id: TabBarColorId;
  label: string;
  hex: string;
}> = [
  { id: 'accent', label: 'ຕາມສີຫຼັກ', hex: 'var(--accent)' },
  { id: 'green', label: 'ຂຽວເຂັ້ມ', hex: '#0E8F6B' },
  { id: 'blue', label: 'ຟ້າ', hex: '#1D6FE8' },
  { id: 'indigo', label: 'ຄາມ', hex: '#4F46E5' },
  { id: 'slate', label: 'ເທົາເຂັ້ມ', hex: '#334155' },
  { id: 'orange', label: 'ສົ້ມ', hex: '#EA580C' },
  { id: 'teal', label: 'ຂຽວອົມຟ້າ', hex: '#0D9488' },
];

export const EXPENSE_CATEGORY_LABELS: Record<ExpenseCategory, string> = {
  electricity: 'ຄ່າໄຟຟ້າ / ນ້ຳ',
  supplies: 'ເຈ້ຍພິມປີ້ / ອຸປະກອນ',
  maintenance: 'ສ້ອມແປງລານຈອດ',
  wage: 'ຄ່າແຮງງານ / ອາຫານ',
  other: 'ລາຍຈ່າຍອື່ນໆ',
};

export const CANCEL_REASONS: string[] = [
  'ພິມປ້າຍທະບຽນຜິດ',
  'ລູກຄ້າປ່ຽນໃຈບໍ່ຝາກ',
  'ເລືອກປະເພດລົດຜິດ',
  'ພິມປີ້ຊ້ຳ',
];
