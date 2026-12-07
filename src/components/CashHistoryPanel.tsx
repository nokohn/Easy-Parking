import React, { useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpDown,
  ArrowUpRight,
  Banknote,
  FileSpreadsheet,
  FileText,
  Pencil,
} from 'lucide-react';
import { ExpenseItem, Ticket } from '../types';
import {
  EXPENSE_CATEGORY_LABELS,
  formatDateShort,
  formatKip,
  formatTime,
  toLocalDateISO,
} from '../utils/format';

export type CashFlowType = 'in' | 'out';
export type CashEntrySource = 'entry' | 'penalty' | 'cancel' | 'expense';

export interface CashLedgerEntry {
  id: string;
  timestamp: string;
  timeLabel: string;
  type: CashFlowType;
  source: CashEntrySource;
  categoryLabel: string;
  title: string;
  subtitle: string;
  amount: number;
  runningBalance: number;
  sortTieBreaker: number;
}

export interface DailyCashLedger {
  date: string;
  openingCash: number;
  entries: CashLedgerEntry[];
  totalIn: number;
  totalOut: number;
  inCount: number;
  outCount: number;
  netChange: number;
  closingBalance: number;
}

export function buildDailyCashLedger(
  date: string,
  tickets: Ticket[],
  expenses: ExpenseItem[],
  openingCash = 0
): DailyCashLedger {
  const safeOpening = Number.isFinite(openingCash) ? Math.max(0, Math.round(openingCash)) : 0;
  const rawEntries: Array<Omit<CashLedgerEntry, 'runningBalance'>> = [];

  tickets.forEach((t) => {
    // 1. Entry fee collected upfront when ticket is created
    if (toLocalDateISO(new Date(t.entryTime)) === date && t.price > 0) {
      rawEntries.push({
        id: `cash-in-${t.id}`,
        timestamp: t.entryTime,
        timeLabel: formatTime(t.entryTime),
        type: 'in',
        source: 'entry',
        categoryLabel: 'ຄ່າຝາກລົດ',
        title: `${t.plate} · ${t.rateLabel}`,
        subtitle: `${t.ticketNo} · ໂດຍ ${t.staffName}`,
        amount: t.price,
        sortTieBreaker: 1,
      });
    }

    // 2. Exit penalty / overnight fee collected at exit time
    if (
      t.status === 'exited' &&
      t.penalty > 0 &&
      t.exitTime &&
      toLocalDateISO(new Date(t.exitTime)) === date
    ) {
      rawEntries.push({
        id: `cash-penalty-${t.id}`,
        timestamp: t.exitTime,
        timeLabel: formatTime(t.exitTime),
        type: 'in',
        source: 'penalty',
        categoryLabel: 'ຄ່າປັບໃໝ / ຄ້າງຄືນ',
        title: `${t.plate} · ຄ່າປັບໃໝລົດອອກ`,
        subtitle: `${t.ticketNo} · ອອກເວລາ ${formatTime(t.exitTime)}`,
        amount: t.penalty,
        sortTieBreaker: 2,
      });
    }

    // 3. Refund paid out when a ticket is cancelled
    if (t.status === 'cancelled' && t.price > 0) {
      const cancelIso = t.cancelledAt || t.entryTime;
      if (toLocalDateISO(new Date(cancelIso)) === date) {
        rawEntries.push({
          id: `cash-cancel-${t.id}`,
          timestamp: cancelIso,
          timeLabel: formatTime(cancelIso),
          type: 'out',
          source: 'cancel',
          categoryLabel: 'ຄືນເງິນຍົກເລີກປີ້',
          title: `${t.plate} · ຍົກເລີກປີ້`,
          subtitle: `${t.ticketNo}${t.cancelReason ? ` · ${t.cancelReason}` : ''}${
            t.cancelledBy ? ` · ໂດຍ ${t.cancelledBy}` : ''
          }`,
          amount: t.price,
          sortTieBreaker: 3,
        });
      }
    }
  });

  // 4. Daily expenses paid out of drawer
  expenses.forEach((e) => {
    if (e.date === date && e.amount > 0) {
      const sameDayCreated = toLocalDateISO(new Date(e.createdAt)) === date;
      const timestamp = sameDayCreated ? e.createdAt : `${date}T23:59:59`;
      rawEntries.push({
        id: `cash-exp-${e.id}`,
        timestamp,
        timeLabel: sameDayCreated ? formatTime(e.createdAt) : '--:--',
        type: 'out',
        source: 'expense',
        categoryLabel: EXPENSE_CATEGORY_LABELS[e.category],
        title: e.title,
        subtitle: `ລາຍຈ່າຍ · ${EXPENSE_CATEGORY_LABELS[e.category]}`,
        amount: e.amount,
        sortTieBreaker: 0,
      });
    }
  });

  rawEntries.sort((a, b) => {
    const diff = new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime();
    if (diff !== 0) return diff;
    return a.sortTieBreaker - b.sortTieBreaker;
  });

  let running = safeOpening;
  let totalIn = 0;
  let totalOut = 0;
  let inCount = 0;
  let outCount = 0;

  const entries: CashLedgerEntry[] = rawEntries.map((item) => {
    if (item.type === 'in') {
      running += item.amount;
      totalIn += item.amount;
      inCount += 1;
    } else {
      running -= item.amount;
      totalOut += item.amount;
      outCount += 1;
    }
    return {
      ...item,
      runningBalance: running,
    };
  });

  const netChange = totalIn - totalOut;
  return {
    date,
    openingCash: safeOpening,
    entries,
    totalIn,
    totalOut,
    inCount,
    outCount,
    netChange,
    closingBalance: safeOpening + netChange,
  };
}

interface CashHistoryPanelProps {
  selectedDate: string;
  onDateChange: (date: string) => void;
  tickets: Ticket[];
  expenses: ExpenseItem[];
  openingCash: number;
  onOpeningCashChange: (amount: number) => void;
  hideDatePicker?: boolean;
  onExportQuick?: (type: 'pdf' | 'excel') => void;
}

export const CashHistoryPanel: React.FC<CashHistoryPanelProps> = ({
  selectedDate,
  onDateChange,
  tickets,
  expenses,
  openingCash,
  onOpeningCashChange,
  hideDatePicker = false,
  onExportQuick,
}) => {
  const [flowFilter, setFlowFilter] = useState<'all' | 'in' | 'out'>('all');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');
  const [editingOpening, setEditingOpening] = useState(false);
  const [openingInput, setOpeningInput] = useState(String(openingCash || ''));

  const ledger = useMemo(
    () => buildDailyCashLedger(selectedDate, tickets, expenses, openingCash),
    [selectedDate, tickets, expenses, openingCash]
  );

  const visibleEntries = useMemo(() => {
    const filtered =
      flowFilter === 'all'
        ? ledger.entries
        : ledger.entries.filter((e) => e.type === flowFilter);
    return sortOrder === 'asc' ? filtered : [...filtered].reverse();
  }, [ledger.entries, flowFilter, sortOrder]);

  const todayISO = toLocalDateISO();

  const handleDateSelect = (nextDate: string) => {
    setEditingOpening(false);
    onDateChange(nextDate);
  };

  const handleSaveOpening = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = Number(openingInput);
    onOpeningCashChange(Number.isFinite(parsed) && parsed > 0 ? Math.round(parsed) : 0);
    setEditingOpening(false);
  };

  return (
    <div className="space-y-3.5">
      {/* Date Picker & Quick Export */}
      {!hideDatePicker && (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-3 shadow-xs space-y-2.5">
          <div className="flex items-end gap-2">
            <div className="flex-1 min-w-0">
              <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                ເລືອກວັນທີກວດສອບລິ້ນຊັກ
              </label>
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => handleDateSelect(e.target.value)}
                className="w-full min-h-[40px] px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-mono-num text-slate-900 dark:text-slate-100"
              />
            </div>

            {selectedDate !== todayISO && (
              <button
                type="button"
                onClick={() => handleDateSelect(todayISO)}
                className="min-h-[40px] px-3 rounded-xl text-xs font-bold shrink-0 transition"
                style={{
                  backgroundColor: 'var(--accent-soft)',
                  color: 'var(--accent-soft-text)',
                }}
              >
                ມື້ນີ້
              </button>
            )}

            {onExportQuick && (
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => onExportQuick('pdf')}
                  aria-label="ສົ່ງອອກ PDF"
                  title="ສົ່ງອອກ PDF"
                  className="min-h-[40px] min-w-[40px] px-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-rose-600 flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-700 transition"
                >
                  <FileText className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onExportQuick('excel')}
                  aria-label="ສົ່ງອອກ Excel"
                  title="ສົ່ງອອກ Excel"
                  className="min-h-[40px] min-w-[40px] px-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-emerald-600 flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-700 transition"
                >
                  <FileSpreadsheet className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Cash Drawer Summary Card */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4 shadow-xs space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-500 dark:text-slate-400">
              <Banknote className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>ຍອດເງິນສົດຄົງເຫຼືອໃນລິ້ນຊັກ ({formatDateShort(selectedDate)})</span>
            </div>
            <div
              className={`text-2xl font-extrabold font-mono-num mt-1 ${
                ledger.closingBalance < 0
                  ? 'text-rose-600 dark:text-rose-400'
                  : 'text-slate-900 dark:text-slate-100'
              }`}
            >
              {formatKip(ledger.closingBalance)}
            </div>
          </div>
          <div className="text-right shrink-0">
            <div className="text-[11px] text-slate-500 dark:text-slate-400">ການເຄື່ອນໄຫວສຸດທິ</div>
            <div
              className={`text-xs font-extrabold font-mono-num mt-0.5 ${
                ledger.netChange >= 0
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-rose-600 dark:text-rose-400'
              }`}
            >
              {ledger.netChange >= 0 ? '+' : ''}
              {formatKip(ledger.netChange)}
            </div>
          </div>
        </div>

        {/* Cash In / Cash Out tiles */}
        <div className="grid grid-cols-2 gap-2.5">
          <div className="rounded-xl bg-emerald-50/80 dark:bg-emerald-950/30 border border-emerald-100 dark:border-emerald-900/50 px-3 py-2.5">
            <div className="flex items-center gap-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
              <ArrowDownLeft className="w-3.5 h-3.5 shrink-0" />
              <span>ເງິນສົດເຂົ້າ</span>
            </div>
            <div className="text-sm font-extrabold font-mono-num text-emerald-700 dark:text-emerald-300 mt-0.5">
              +{formatKip(ledger.totalIn)}
            </div>
            <div className="text-[11px] text-emerald-600/80 dark:text-emerald-400/80">
              {ledger.inCount} ລາຍການ
            </div>
          </div>

          <div className="rounded-xl bg-rose-50/80 dark:bg-rose-950/30 border border-rose-100 dark:border-rose-900/50 px-3 py-2.5">
            <div className="flex items-center gap-1 text-[11px] font-semibold text-rose-700 dark:text-rose-300">
              <ArrowUpRight className="w-3.5 h-3.5 shrink-0" />
              <span>ເງິນສົດອອກ</span>
            </div>
            <div className="text-sm font-extrabold font-mono-num text-rose-700 dark:text-rose-300 mt-0.5">
              -{formatKip(ledger.totalOut)}
            </div>
            <div className="text-[11px] text-rose-600/80 dark:text-rose-400/80">
              {ledger.outCount} ລາຍການ
            </div>
          </div>
        </div>

        {/* Optional Opening Drawer Float */}
        <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
          {!editingOpening ? (
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="text-slate-500 dark:text-slate-400">
                ເງິນທອນຕັ້ງຕົ້ນລິ້ນຊັກ (ເປີດກະ):{' '}
                <strong className="font-mono-num text-slate-800 dark:text-slate-100">
                  {formatKip(ledger.openingCash)}
                </strong>
              </span>
              <button
                type="button"
                onClick={() => {
                  setOpeningInput(openingCash > 0 ? String(openingCash) : '');
                  setEditingOpening(true);
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 transition"
              >
                <Pencil className="w-3 h-3" />
                <span>{openingCash > 0 ? 'ແກ້ໄຂ' : 'ໃສ່ເງິນທອນ'}</span>
              </button>
            </div>
          ) : (
            <form onSubmit={handleSaveOpening} className="flex items-center gap-2">
              <input
                type="number"
                min={0}
                step={5000}
                value={openingInput}
                onChange={(e) => setOpeningInput(e.target.value)}
                placeholder="ເງິນທອນຕັ້ງຕົ້ນ (₭)"
                className="flex-1 min-h-[38px] px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono-num text-slate-900 dark:text-slate-100"
                autoFocus
              />
              <button
                type="submit"
                className="min-h-[38px] px-3 rounded-xl text-white text-xs font-bold shrink-0"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                ບັນທຶກ
              </button>
              <button
                type="button"
                onClick={() => setEditingOpening(false)}
                className="min-h-[38px] px-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold text-slate-600 dark:text-slate-300 shrink-0"
              >
                ຍົກເລີກ
              </button>
            </form>
          )}
        </div>
      </div>

      {/* Filter & Sort Controls */}
      <div className="flex items-center justify-between gap-2">
        <div className="inline-flex rounded-xl bg-slate-200/70 dark:bg-slate-800 p-0.5">
          <button
            type="button"
            onClick={() => setFlowFilter('all')}
            className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition ${
              flowFilter === 'all'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            ທັງໝົດ ({ledger.entries.length})
          </button>
          <button
            type="button"
            onClick={() => setFlowFilter('in')}
            className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition ${
              flowFilter === 'in'
                ? 'bg-white dark:bg-slate-900 text-emerald-600 dark:text-emerald-400 shadow-xs'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            ເຂົ້າ ({ledger.inCount})
          </button>
          <button
            type="button"
            onClick={() => setFlowFilter('out')}
            className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition ${
              flowFilter === 'out'
                ? 'bg-white dark:bg-slate-900 text-rose-600 dark:text-rose-400 shadow-xs'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            ອອກ ({ledger.outCount})
          </button>
        </div>

        <button
          type="button"
          onClick={() => setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'))}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 text-[11px] font-bold text-slate-700 dark:text-slate-200 shadow-xs shrink-0"
        >
          <ArrowUpDown className="w-3.5 h-3.5" />
          <span>{sortOrder === 'asc' ? 'ເຊົ້າ → ຄ່ຳ' : 'ລ່າສຸດກ່ອນ'}</span>
        </button>
      </div>

      {/* Ledger Timeline List */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800 overflow-hidden shadow-xs">
        {ledger.openingCash > 0 && flowFilter === 'all' && sortOrder === 'asc' && (
          <div className="px-3.5 py-3 bg-slate-50/80 dark:bg-slate-800/40 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-xs font-bold text-slate-800 dark:text-slate-100">
                ຍອດເງິນທອນຕັ້ງຕົ້ນລິ້ນຊັກ
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                ເປີດລິ້ນຊັກວັນທີ {formatDateShort(selectedDate)}
              </div>
            </div>
            <div className="text-right shrink-0">
              <div className="text-xs font-bold font-mono-num text-slate-700 dark:text-slate-200">
                {formatKip(ledger.openingCash)}
              </div>
              <div className="text-[11px] font-mono-num text-slate-500 dark:text-slate-400">
                ສະສົມ: {formatKip(ledger.openingCash)}
              </div>
            </div>
          </div>
        )}

        {visibleEntries.length === 0 ? (
          <div className="p-6 text-center text-sm text-slate-500 dark:text-slate-400">
            ບໍ່ມີລາຍການເຄື່ອນໄຫວເງິນສົດໃນວັນທີນີ້
          </div>
        ) : (
          visibleEntries.map((item) => {
            const isIn = item.type === 'in';
            return (
              <div
                key={item.id}
                className="px-3.5 py-3 flex items-center justify-between gap-3"
              >
                <div className="flex items-start gap-2.5 min-w-0">
                  <div
                    className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${
                      isIn
                        ? 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400'
                        : 'bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400'
                    }`}
                  >
                    {isIn ? (
                      <ArrowDownLeft className="w-4 h-4" />
                    ) : (
                      <ArrowUpRight className="w-4 h-4" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-[11px] font-mono-num font-bold text-slate-500 dark:text-slate-400">
                        {item.timeLabel}
                      </span>
                      <span
                        className={`px-1.5 py-0.5 rounded-md text-[10px] font-bold ${
                          isIn
                            ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                            : item.source === 'cancel'
                              ? 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300'
                              : 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                        }`}
                      >
                        {item.categoryLabel}
                      </span>
                    </div>
                    <div className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate mt-0.5">
                      {item.title}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {item.subtitle}
                    </div>
                  </div>
                </div>

                <div className="text-right shrink-0 space-y-0.5">
                  <div
                    className={`text-sm font-extrabold font-mono-num ${
                      isIn
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-rose-600 dark:text-rose-400'
                    }`}
                  >
                    {isIn ? '+' : '-'}
                    {formatKip(item.amount)}
                  </div>
                  <div
                    className={`text-[11px] font-bold font-mono-num ${
                      item.runningBalance < 0
                        ? 'text-rose-600 dark:text-rose-400'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    ສະສົມ: {formatKip(item.runningBalance)}
                  </div>
                </div>
              </div>
            );
          })
        )}

        {visibleEntries.length > 0 && (
          <div className="px-3.5 py-3 bg-slate-50/90 dark:bg-slate-800/50 flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
              ຍອດເງິນສົດໃນລິ້ນຊັກ ({formatDateShort(selectedDate)})
            </span>
            <span
              className={`text-sm font-extrabold font-mono-num ${
                ledger.closingBalance < 0
                  ? 'text-rose-600 dark:text-rose-400'
                  : 'text-emerald-600 dark:text-emerald-400'
              }`}
            >
              {formatKip(ledger.closingBalance)}
            </span>
          </div>
        )}
      </div>
    </div>
  );
};
