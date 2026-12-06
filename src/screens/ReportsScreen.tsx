import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  BadgeDollarSign,
  Ban,
  Calendar,
  CalendarDays,
  ChevronRight,
  Download,
  FileSpreadsheet,
  FileText,
  Layers,
  MoreVertical,
  Plus,
  Printer,
  Share2,
  Trash2,
  TrendingUp,
  Users,
  Wallet,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BottomSheet } from '../components/Dialogs';
import { LicensePlateBadge } from '../components/LicensePlateBadge';
import { ThermalReportReceipt } from '../components/ThermalReceipt';
import { exportService, ExportColumn, ExportSummaryItem } from '../services/export';
import { PrinterService } from '../services/printer';
import { useParkingStore } from '../store/useParkingStore';
import { ExpenseCategory, Ticket } from '../types';
import {
  EXPENSE_CATEGORY_LABELS,
  formatDateShort,
  formatKip,
  formatTime,
  toLocalDateISO,
} from '../utils/format';

type ReportSubPage =
  | null
  | 'daily'
  | 'by-date'
  | 'revenue'
  | 'by-service'
  | 'by-rate'
  | 'by-staff'
  | 'cancellations'
  | 'pnl'
  | 'expenses';

const CHART_PALETTE = ['#0E8F6B', '#1D6FE8', '#EA580C', '#7C3AED', '#0D9488', '#DB2777'];

interface ReportsScreenProps {
  onToast: (msg: string) => void;
  onPrintThermalReport: (title: string, dateLabel: string, tickets: Ticket[]) => void;
}

export const ReportsScreen: React.FC<ReportsScreenProps> = ({
  onToast,
  onPrintThermalReport,
}) => {
  const tickets = useParkingStore((s) => s.tickets);
  const expenses = useParkingStore((s) => s.expenses);
  const settings = useParkingStore((s) => s.settings);
  const addExpense = useParkingStore((s) => s.addExpense);
  const deleteExpense = useParkingStore((s) => s.deleteExpense);

  const [subPage, setSubPage] = useState<ReportSubPage>(null);
  const [selectedDate, setSelectedDate] = useState<string>(toLocalDateISO());
  const [endDate, setEndDate] = useState<string>(toLocalDateISO());
  const [showMenu, setShowMenu] = useState(false);
  const [showReceiptPreview, setShowReceiptPreview] = useState(false);

  // Expense form state
  const [expCategory, setExpCategory] = useState<ExpenseCategory>('supplies');
  const [expTitle, setExpTitle] = useState('');
  const [expAmount, setExpAmount] = useState('');

  const isRangeReport = subPage === 'by-date' || subPage === 'revenue' || subPage === 'pnl';

  // Filter tickets by selected date or date range
  const filteredTickets = useMemo(() => {
    const start = selectedDate <= endDate ? selectedDate : endDate;
    const end = selectedDate <= endDate ? endDate : selectedDate;

    return tickets
      .filter((t) => {
        const d = toLocalDateISO(new Date(t.entryTime));
        if (isRangeReport) {
          return d >= start && d <= end;
        }
        return d === selectedDate;
      })
      .sort((a, b) => new Date(b.entryTime).getTime() - new Date(a.entryTime).getTime());
  }, [tickets, selectedDate, endDate, isRangeReport]);

  const validTickets = useMemo(
    () => filteredTickets.filter((t) => t.status !== 'cancelled'),
    [filteredTickets]
  );

  const cancelledTickets = useMemo(
    () => filteredTickets.filter((t) => t.status === 'cancelled'),
    [filteredTickets]
  );

  const filteredExpenses = useMemo(() => {
    const start = selectedDate <= endDate ? selectedDate : endDate;
    const end = selectedDate <= endDate ? endDate : selectedDate;
    return expenses.filter((e) =>
      isRangeReport ? e.date >= start && e.date <= end : e.date === selectedDate
    );
  }, [expenses, selectedDate, endDate, isRangeReport]);

  const totalRevenue = useMemo(
    () => validTickets.reduce((s, t) => s + t.price + t.penalty, 0),
    [validTickets]
  );

  const totalExpenses = useMemo(
    () => filteredExpenses.reduce((s, e) => s + e.amount, 0),
    [filteredExpenses]
  );

  // Aggregations
  const byRateData = useMemo(() => {
    const map = new Map<string, { label: string; price: number; count: number; total: number }>();
    validTickets.forEach((t) => {
      const key = `${t.rateLabel} (${formatKip(t.price)})`;
      const prev = map.get(key) || { label: key, price: t.price, count: 0, total: 0 };
      prev.count += 1;
      prev.total += t.price + t.penalty;
      map.set(key, prev);
    });
    return Array.from(map.values()).sort((a, b) => b.total - a.total);
  }, [validTickets]);

  const byStaffData = useMemo(() => {
    const map = new Map<string, { name: string; count: number; total: number }>();
    validTickets.forEach((t) => {
      const prev = map.get(t.staffName) || { name: t.staffName, count: 0, total: 0 };
      prev.count += 1;
      prev.total += t.price + t.penalty;
      map.set(t.staffName, prev);
    });
    return Array.from(map.values()).sort((a, b) => b.total - a.total);
  }, [validTickets]);

  const byServiceData = useMemo(() => {
    const moto = validTickets.filter((t) => t.vehicleType === 'motorbike');
    const car = validTickets.filter((t) => t.vehicleType === 'car');
    return [
      {
        name: 'ລົດຈັກ',
        count: moto.length,
        total: moto.reduce((s, t) => s + t.price + t.penalty, 0),
      },
      {
        name: 'ລົດໃຫຍ່',
        count: car.length,
        total: car.reduce((s, t) => s + t.price + t.penalty, 0),
      },
    ];
  }, [validTickets]);

  const byDateData = useMemo(() => {
    const map = new Map<string, { date: string; label: string; count: number; total: number }>();
    validTickets.forEach((t) => {
      const d = toLocalDateISO(new Date(t.entryTime));
      const prev = map.get(d) || { date: d, label: formatDateShort(d).slice(0, 5), count: 0, total: 0 };
      prev.count += 1;
      prev.total += t.price + t.penalty;
      map.set(d, prev);
    });
    return Array.from(map.values()).sort((a, b) => a.date.localeCompare(b.date));
  }, [validTickets]);

  const expenseByCategoryData = useMemo(() => {
    const map = new Map<ExpenseCategory, { category: ExpenseCategory; name: string; total: number; count: number }>();
    filteredExpenses.forEach((e) => {
      const prev = map.get(e.category) || {
        category: e.category,
        name: EXPENSE_CATEGORY_LABELS[e.category],
        total: 0,
        count: 0,
      };
      prev.count += 1;
      prev.total += e.amount;
      map.set(e.category, prev);
    });
    return Array.from(map.values()).sort((a, b) => b.total - a.total);
  }, [filteredExpenses]);

  const reportTitles: Record<Exclude<ReportSubPage, null>, string> = {
    daily: 'ລາຍງານປະຈຳວັນ',
    'by-date': 'ລາຍງານແຍກຕາມວັນທີ',
    revenue: 'ລາຍງານລາຍຮັບ',
    'by-service': 'ລາຍງານແຍກຕາມບໍລິການ',
    'by-rate': 'ລາຍງານແຍກຕາມລາຄາ',
    'by-staff': 'ລາຍງານແຍກຕາມພະນັກງານ',
    cancellations: 'ປະຫວັດການຍົກເລີກ',
    pnl: 'ສະຫຼຸບລາຍຮັບ-ລາຍຈ່າຍ',
    expenses: 'ລາຍຈ່າຍແຍກປະເພດ',
  };

  const dateLabel = isRangeReport
    ? `${formatDateShort(selectedDate)} - ${formatDateShort(endDate)}`
    : formatDateShort(selectedDate);

  // Build dynamic export payload based on active report
  const buildExportPayload = (): {
    fileName: string;
    title: string;
    summary: ExportSummaryItem[];
    columns: ExportColumn[];
    rows: Array<Record<string, string | number>>;
  } => {
    const title = subPage ? reportTitles[subPage] : 'ລາຍງານ';
    const fileName = `easy-parking-${subPage || 'report'}-${selectedDate}`;

    if (subPage === 'by-rate') {
      return {
        fileName,
        title,
        summary: [
          { label: 'ລາຍຮັບລວມ', value: formatKip(totalRevenue) },
          { label: 'ຈຳນວນປີ້', value: `${validTickets.length} ຄັນ` },
        ],
        columns: [
          { key: 'label', header: 'ອັດຕາຄ່າຝາກ' },
          { key: 'count', header: 'ຈຳນວນ', align: 'right' },
          { key: 'total', header: 'ຍອດລວມ', align: 'right' },
        ],
        rows: byRateData.map((r) => ({
          label: r.label,
          count: `${r.count} ຄັນ`,
          total: formatKip(r.total),
        })),
      };
    }

    if (subPage === 'by-staff') {
      return {
        fileName,
        title,
        summary: [
          { label: 'ລາຍຮັບລວມ', value: formatKip(totalRevenue) },
          { label: 'ຈຳນວນປີ້', value: `${validTickets.length} ຄັນ` },
        ],
        columns: [
          { key: 'name', header: 'ພະນັກງານ' },
          { key: 'count', header: 'ຈຳນວນປີ້', align: 'right' },
          { key: 'total', header: 'ຍອດລວມ', align: 'right' },
        ],
        rows: byStaffData.map((s) => ({
          name: s.name,
          count: `${s.count} ຄັນ`,
          total: formatKip(s.total),
        })),
      };
    }

    if (subPage === 'expenses') {
      return {
        fileName,
        title,
        summary: [
          { label: 'ລາຍຈ່າຍລວມ', value: formatKip(totalExpenses) },
          { label: 'ຈຳນວນລາຍການ', value: `${filteredExpenses.length}` },
        ],
        columns: [
          { key: 'date', header: 'ວັນທີ' },
          { key: 'category', header: 'ປະເພດ' },
          { key: 'title', header: 'ລາຍການ' },
          { key: 'amount', header: 'ຈຳນວນເງິນ', align: 'right' },
        ],
        rows: filteredExpenses.map((e) => ({
          date: formatDateShort(e.date),
          category: EXPENSE_CATEGORY_LABELS[e.category],
          title: e.title,
          amount: formatKip(e.amount),
        })),
      };
    }

    if (subPage === 'cancellations') {
      return {
        fileName,
        title,
        summary: [
          { label: 'ປີ້ຍົກເລີກທັງໝົດ', value: `${cancelledTickets.length} ຄັນ` },
          {
            label: 'ມູນຄ່າທີ່ຍົກເລີກ',
            value: formatKip(cancelledTickets.reduce((s, t) => s + t.price, 0)),
          },
        ],
        columns: [
          { key: 'ticketNo', header: 'ເລກທີປີ້' },
          { key: 'plate', header: 'ປ້າຍທະບຽນ' },
          { key: 'reason', header: 'ເຫດຜົນ' },
          { key: 'staff', header: 'ພະນັກງານ' },
        ],
        rows: cancelledTickets.map((t) => ({
          ticketNo: t.ticketNo,
          plate: t.plate,
          reason: t.cancelReason || '-',
          staff: t.cancelledBy || t.staffName,
        })),
      };
    }

    // Default ticket-level export (daily, by-date, revenue, by-service, pnl)
    return {
      fileName,
      title,
      summary: [
        { label: 'ລາຍຮັບລວມ', value: formatKip(totalRevenue) },
        { label: 'ຈຳນວນປີ້', value: `${validTickets.length} ຄັນ` },
      ],
      columns: [
        { key: 'ticketNo', header: 'ເລກທີປີ້' },
        { key: 'plate', header: 'ປ້າຍລົດ' },
        { key: 'entry', header: 'ເຂົ້າ' },
        { key: 'status', header: 'ສະຖານະ' },
        { key: 'amount', header: 'ຈຳນວນເງິນ', align: 'right' },
      ],
      rows: filteredTickets.map((t) => ({
        ticketNo: t.ticketNo,
        plate: t.plate,
        entry: formatTime(t.entryTime),
        status:
          t.status === 'exited'
            ? 'ອອກແລ້ວ'
            : t.status === 'cancelled'
              ? 'ຍົກເລີກ'
              : 'ຍັງຝາກ',
        amount: formatKip(t.price + t.penalty),
      })),
    };
  };

  const handleExport = async (
    action: 'thermal' | 'pdf' | 'excel' | 'share-pdf' | 'share-excel'
  ) => {
    setShowMenu(false);
    const payload = buildExportPayload();

    if (action === 'thermal') {
      setShowReceiptPreview(true);
      const res = await PrinterService.printReport(
        'ລາຍງານ ປະຫວັດການຂາຍ',
        dateLabel,
        filteredTickets,
        settings.printer
      );
      if (res.method === 'bluetooth') {
        onToast(res.message);
      }
      return;
    }

    if (action === 'pdf') {
      exportService.exportPDF(
        payload.fileName,
        settings.shopName,
        payload.title,
        dateLabel,
        payload.summary,
        payload.columns,
        payload.rows
      );
      onToast('ສົ່ງອອກໄຟລ໌ PDF ສຳເລັດ');
      return;
    }

    if (action === 'excel') {
      exportService.exportExcel(
        payload.fileName,
        payload.title,
        payload.columns,
        payload.rows
      );
      onToast('ສົ່ງອອກໄຟລ໌ Excel ສຳເລັດ');
      return;
    }

    const res = await exportService.shareReport(
      action === 'share-pdf' ? 'pdf' : 'excel',
      payload.fileName,
      settings.shopName,
      payload.title,
      dateLabel,
      payload.summary,
      payload.columns,
      payload.rows
    );
    onToast(res.message);
  };

  const handleAddExpense = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(expAmount);
    if (!expTitle.trim() || !amt || amt <= 0) {
      onToast('ກະລຸນາປ້ອນຊື່ລາຍຈ່າຍ ແລະ ຈຳນວນເງິນໃຫ້ຖືກຕ້ອງ');
      return;
    }
    addExpense({
      date: selectedDate,
      category: expCategory,
      title: expTitle,
      amount: amt,
    });
    setExpTitle('');
    setExpAmount('');
    onToast('ບັນທຶກລາຍຈ່າຍແລ້ວ');
  };

  // Menu View
  if (!subPage) {
    const group1: Array<{
      id: Exclude<ReportSubPage, null>;
      label: string;
      desc: string;
      icon: React.ReactNode;
    }> = [
      { id: 'daily', label: 'ປະຈຳວັນ', desc: 'ລາຍການປີ້ເຂົ້າ-ອອກທັງໝົດໃນມື້', icon: <Calendar className="w-5 h-5" /> },
      { id: 'by-date', label: 'ແຍກຕາມວັນທີ', desc: 'ສະຫຼຸບຍອດຂາຍຕາມຊ່ວງວັນທີ', icon: <CalendarDays className="w-5 h-5" /> },
      { id: 'revenue', label: 'ລາຍຮັບ', desc: 'ລວມຄ່າຝາກ ແລະ ຄ່າປັບໃໝ', icon: <TrendingUp className="w-5 h-5" /> },
      { id: 'by-service', label: 'ແຍກຕາມບໍລິການ', desc: 'ລົດຈັກ ທຽບກັບ ລົດໃຫຍ່', icon: <Layers className="w-5 h-5" /> },
      { id: 'by-rate', label: 'ແຍກຕາມລາຄາ', desc: 'ກຣາຟຍອດຂາຍແຕ່ລະອັດຕາລາຄາ', icon: <BadgeDollarSign className="w-5 h-5" /> },
      { id: 'by-staff', label: 'ແຍກຕາມພະນັກງານ', desc: 'ຜົນງານ ແລະ ຍອດເກັບເງິນລາຍຄົນ', icon: <Users className="w-5 h-5" /> },
      { id: 'cancellations', label: 'ປະຫວັດການຍົກເລີກ', desc: 'ລາຍການປີ້ທີ່ຖືກຍົກເລີກພ້ອມເຫດຜົນ', icon: <Ban className="w-5 h-5" /> },
    ];

    const group2: Array<{
      id: Exclude<ReportSubPage, null>;
      label: string;
      desc: string;
      icon: React.ReactNode;
    }> = [
      { id: 'pnl', label: 'ສະຫຼຸບລາຍຮັບ-ລາຍຈ່າຍ', desc: 'ກຳໄລສຸດທິປະຈຳຊ່ວງເວລາ', icon: <Wallet className="w-5 h-5" /> },
      { id: 'expenses', label: 'ລາຍຈ່າຍແຍກປະເພດ', desc: 'ບັນທຶກ ແລະ ສະຫຼຸບລາຍຈ່າຍປະຈຳວັນ', icon: <FileText className="w-5 h-5" /> },
    ];

    return (
      <div className="px-4 py-4 space-y-5 pb-24">
        <section className="space-y-2">
          <h2 className="text-xs font-bold text-slate-500 dark:text-slate-400 px-1">
            ລາຍງານ
          </h2>
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800 overflow-hidden shadow-xs">
            {group1.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setSubPage(item.id)}
                className="w-full flex items-center justify-between gap-3 px-4 py-3.5 text-left hover:bg-slate-50 dark:hover:bg-slate-800/60 transition"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                    style={{
                      backgroundColor: 'var(--accent-soft)',
                      color: 'var(--accent-soft-text)',
                    }}
                  >
                    {item.icon}
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-slate-900 dark:text-slate-100">
                      {item.label}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                      {item.desc}
                    </div>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
              </button>
            ))}
          </div>
        </section>

        <section className="space-y-2">
          <h2 className="text-xs font-bold text-slate-500 dark:text-slate-400 px-1">
            ລາຍຮັບ-ລາຍຈ່າຍ
          </h2>
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800 overflow-hidden shadow-xs">
            {group2.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setSubPage(item.id)}
                className="w-full flex items-center justify-between gap-3 px-4 py-3.5 text-left hover:bg-slate-50 dark:hover:bg-slate-800/60 transition"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                    style={{
                      backgroundColor: 'var(--accent-soft)',
                      color: 'var(--accent-soft-text)',
                    }}
                  >
                    {item.icon}
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-slate-900 dark:text-slate-100">
                      {item.label}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                      {item.desc}
                    </div>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
              </button>
            ))}
          </div>
        </section>
      </div>
    );
  }

  // Subpage Report Detail View
  return (
    <div className="px-4 py-3 space-y-3.5 pb-24">
      {/* Subpage toolbar */}
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => {
            setShowMenu(false);
            setSubPage(null);
          }}
          className="min-h-[40px] px-2.5 -ml-2 rounded-xl flex items-center gap-1.5 text-sm font-bold text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{reportTitles[subPage]}</span>
        </button>

        <div className="relative">
          <button
            type="button"
            onClick={() => setShowMenu((v) => !v)}
            aria-label="ເມນູສົ່ງອອກລາຍງານ"
            className="min-h-[40px] px-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1"
          >
            <Download className="w-3.5 h-3.5" />
            <span>ສົ່ງອອກ</span>
            <MoreVertical className="w-3.5 h-3.5" />
          </button>

          {showMenu && (
            <>
              <div
                className="fixed inset-0 z-30"
                onClick={() => setShowMenu(false)}
                aria-hidden="true"
              />
              <div className="absolute right-0 mt-1.5 w-56 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-xl z-40 py-1.5 text-sm">
                <button
                  type="button"
                  onClick={() => void handleExport('thermal')}
                  className="w-full px-4 py-2.5 text-left flex items-center gap-2.5 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100"
                >
                  <Printer className="w-4 h-4 text-emerald-600" />
                  <span>ພິມຜ່ານເຄື່ອງພິມຄວາມຮ້ອນ</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleExport('pdf')}
                  className="w-full px-4 py-2.5 text-left flex items-center gap-2.5 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100"
                >
                  <FileText className="w-4 h-4 text-rose-600" />
                  <span>ສົ່ງອອກ PDF</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleExport('excel')}
                  className="w-full px-4 py-2.5 text-left flex items-center gap-2.5 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100"
                >
                  <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
                  <span>ສົ່ງອອກ Excel (.xlsx)</span>
                </button>
                <div className="my-1 border-t border-slate-100 dark:border-slate-800" />
                <button
                  type="button"
                  onClick={() => void handleExport('share-pdf')}
                  className="w-full px-4 py-2.5 text-left flex items-center gap-2.5 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100"
                >
                  <Share2 className="w-4 h-4 text-blue-600" />
                  <span>ແຊໄຟລ໌ PDF</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleExport('share-excel')}
                  className="w-full px-4 py-2.5 text-left flex items-center gap-2.5 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100"
                >
                  <Share2 className="w-4 h-4 text-teal-600" />
                  <span>ແຊໄຟລ໌ Excel</span>
                </button>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Date Picker */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-3 shadow-xs">
        <div className={`grid gap-2.5 ${isRangeReport ? 'grid-cols-2' : 'grid-cols-1'}`}>
          <div>
            <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
              {isRangeReport ? 'ຈາກວັນທີ' : 'ເລືອກວັນທີ'}
            </label>
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="w-full min-h-[40px] px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-mono-num text-slate-900 dark:text-slate-100"
            />
          </div>
          {isRangeReport && (
            <div>
              <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                ຫາວັນທີ
              </label>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full min-h-[40px] px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-mono-num text-slate-900 dark:text-slate-100"
              />
            </div>
          )}
        </div>
      </div>

      {/* Summary Card */}
      <div
        className="rounded-2xl p-4 text-white shadow-sm"
        style={{ backgroundColor: 'var(--accent)' }}
      >
        <div className="text-xs text-white/80">
          {subPage === 'expenses'
            ? 'ຍອດລາຍຈ່າຍລວມ'
            : subPage === 'pnl'
              ? 'ກຳໄລສຸດທິ (ລາຍຮັບ - ລາຍຈ່າຍ)'
              : subPage === 'cancellations'
                ? 'ປີ້ທີ່ຖືກຍົກເລີກ'
                : 'ຍອດລາຍຮັບລວມ'}
        </div>
        <div className="mt-1 flex items-baseline justify-between gap-2">
          <div className="text-2xl font-extrabold font-mono-num">
            {subPage === 'expenses'
              ? formatKip(totalExpenses)
              : subPage === 'pnl'
                ? formatKip(totalRevenue - totalExpenses)
                : subPage === 'cancellations'
                  ? `${cancelledTickets.length} ຄັນ`
                  : formatKip(totalRevenue)}
          </div>
          <div className="text-sm font-semibold font-mono-num text-white/90">
            {subPage === 'expenses'
              ? `${filteredExpenses.length} ລາຍການ`
              : `${validTickets.length} ຄັນ`}
          </div>
        </div>
      </div>

      {/* 1. ປະຈຳວັນ */}
      {subPage === 'daily' && (
        <div className="space-y-2">
          {filteredTickets.length === 0 ? (
            <div className="rounded-2xl bg-white dark:bg-slate-900 p-6 text-center text-sm text-slate-500">
              ບໍ່ມີລາຍການປີ້ໃນວັນທີນີ້
            </div>
          ) : (
            filteredTickets.map((t) => {
              const statusLabel =
                t.status === 'exited'
                  ? 'ອອກແລ້ວ'
                  : t.status === 'cancelled'
                    ? 'ຍົກເລີກ'
                    : 'ຍັງຝາກ';
              const statusClass =
                t.status === 'exited'
                  ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                  : t.status === 'cancelled'
                    ? 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                    : 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300';

              return (
                <div
                  key={t.id}
                  className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-3.5 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <LicensePlateBadge plate={t.plate} size="sm" />
                    <div className="min-w-0">
                      <div className="text-xs font-mono-num font-bold text-slate-900 dark:text-slate-100">
                        {t.ticketNo}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 font-mono-num">
                        {formatTime(t.entryTime)}
                        {t.exitTime ? ` → ${formatTime(t.exitTime)}` : ''}
                      </div>
                    </div>
                  </div>
                  <div className="text-right shrink-0 space-y-1">
                    <div className="text-sm font-bold font-mono-num text-slate-900 dark:text-slate-100">
                      {formatKip(t.price + t.penalty)}
                    </div>
                    <span
                      className={`inline-block px-2 py-0.5 rounded-md text-[11px] font-semibold ${statusClass}`}
                    >
                      {statusLabel}
                    </span>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* 2. ແຍກຕາມວັນທີ */}
      {subPage === 'by-date' && (
        <div className="space-y-3">
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-3.5">
            <div className="text-xs font-bold text-slate-700 dark:text-slate-200 mb-2">
              ລາຍຮັບແຍກຕາມວັນ
            </div>
            <div className="h-52 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={byDateData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 10 }} width={46} />
                  <Tooltip formatter={(v) => formatKip(Number(v))} />
                  <Bar dataKey="total" fill="#0E8F6B" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
            {byDateData.map((d) => (
              <div key={d.date} className="px-4 py-3 flex items-center justify-between">
                <div>
                  <div className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    {formatDateShort(d.date)}
                  </div>
                  <div className="text-xs text-slate-500">{d.count} ຄັນ</div>
                </div>
                <div className="text-sm font-extrabold font-mono-num text-slate-900 dark:text-slate-100">
                  {formatKip(d.total)}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 3. ລາຍຮັບ */}
      {subPage === 'revenue' && (
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-2.5">
            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-3.5">
              <div className="text-xs text-slate-500">ຄ່າຝາກປົກກະຕິ</div>
              <div className="text-lg font-extrabold font-mono-num text-slate-900 dark:text-slate-100 mt-1">
                {formatKip(validTickets.reduce((s, t) => s + t.price, 0))}
              </div>
            </div>
            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-3.5">
              <div className="text-xs text-slate-500">ຄ່າປັບໃໝ</div>
              <div className="text-lg font-extrabold font-mono-num text-amber-600 mt-1">
                {formatKip(validTickets.reduce((s, t) => s + t.penalty, 0))}
              </div>
            </div>
          </div>
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-3.5">
            <div className="text-xs font-bold text-slate-700 dark:text-slate-200 mb-2">
              ແນວໂນ້ມລາຍຮັບ
            </div>
            <div className="h-52 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={byDateData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 10 }} width={46} />
                  <Tooltip formatter={(v) => formatKip(Number(v))} />
                  <Bar dataKey="total" fill="#1D6FE8" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      {/* 4. ແຍກຕາມບໍລິການ */}
      {subPage === 'by-service' && (
        <div className="space-y-3">
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-3.5">
            <div className="h-52 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={byServiceData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 10 }} width={48} />
                  <Tooltip formatter={(v) => formatKip(Number(v))} />
                  <Bar dataKey="total" radius={[8, 8, 0, 0]}>
                    {byServiceData.map((_, i) => (
                      <Cell key={i} fill={CHART_PALETTE[i % CHART_PALETTE.length]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
            {byServiceData.map((item, idx) => (
              <div key={item.name} className="px-4 py-3.5 flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <span
                    className="w-3 h-3 rounded-xs shrink-0"
                    style={{ backgroundColor: CHART_PALETTE[idx] }}
                  />
                  <div>
                    <div className="text-sm font-bold text-slate-900 dark:text-slate-100">
                      {item.name}
                    </div>
                    <div className="text-xs text-slate-500">{item.count} ຄັນ</div>
                  </div>
                </div>
                <div className="text-sm font-extrabold font-mono-num text-slate-900 dark:text-slate-100">
                  {formatKip(item.total)}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 5. ແຍກຕາມລາຄາ (Bar chart + legend list) */}
      {subPage === 'by-rate' && (
        <div className="space-y-3">
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-3.5">
            <div className="text-xs font-bold text-slate-700 dark:text-slate-200 mb-2">
              ຍອດຂາຍແຍກຕາມອັດຕາລາຄາ
            </div>
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={byRateData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis
                    dataKey="price"
                    tickFormatter={(v) => formatKip(Number(v))}
                    tick={{ fontSize: 10 }}
                  />
                  <YAxis tick={{ fontSize: 10 }} width={48} />
                  <Tooltip formatter={(v) => formatKip(Number(v))} />
                  <Bar dataKey="total" radius={[8, 8, 0, 0]}>
                    {byRateData.map((_, i) => (
                      <Cell key={i} fill={CHART_PALETTE[i % CHART_PALETTE.length]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
            {byRateData.length === 0 ? (
              <div className="p-5 text-center text-sm text-slate-500">ບໍ່ມີຂໍ້ມູນ</div>
            ) : (
              byRateData.map((r, i) => (
                <div key={r.label} className="px-4 py-3 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className="w-3 h-3 rounded-xs shrink-0"
                      style={{ backgroundColor: CHART_PALETTE[i % CHART_PALETTE.length] }}
                    />
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {r.label}
                      </div>
                      <div className="text-xs text-slate-500">{r.count} ຄັນ</div>
                    </div>
                  </div>
                  <div className="text-sm font-extrabold font-mono-num text-slate-900 dark:text-slate-100 shrink-0">
                    {formatKip(r.total)}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* 6. ແຍກຕາມພະນັກງານ */}
      {subPage === 'by-staff' && (
        <div className="space-y-3">
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
            {byStaffData.length === 0 ? (
              <div className="p-5 text-center text-sm text-slate-500">ບໍ່ມີຂໍ້ມູນ</div>
            ) : (
              byStaffData.map((s) => (
                <div key={s.name} className="px-4 py-3.5 flex items-center justify-between">
                  <div>
                    <div className="text-sm font-bold text-slate-900 dark:text-slate-100">
                      {s.name}
                    </div>
                    <div className="text-xs text-slate-500">{s.count} ຄັນ</div>
                  </div>
                  <div className="text-sm font-extrabold font-mono-num text-slate-900 dark:text-slate-100">
                    {formatKip(s.total)}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* 7. ປະຫວັດການຍົກເລີກ */}
      {subPage === 'cancellations' && (
        <div className="space-y-2.5">
          {cancelledTickets.length === 0 ? (
            <div className="rounded-2xl bg-white dark:bg-slate-900 p-6 text-center text-sm text-slate-500">
              ບໍ່ມີປະຫວັດການຍົກເລີກປີ້ໃນວັນທີນີ້
            </div>
          ) : (
            cancelledTickets.map((t) => (
              <div
                key={t.id}
                className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-3.5 space-y-2"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <LicensePlateBadge plate={t.plate} size="sm" />
                    <span className="text-xs font-mono-num font-bold text-slate-900 dark:text-slate-100">
                      {t.ticketNo}
                    </span>
                  </div>
                  <span className="text-xs font-mono-num font-bold text-rose-600">
                    {formatKip(t.price)}
                  </span>
                </div>
                <div className="text-xs text-slate-600 dark:text-slate-300 bg-rose-50/70 dark:bg-rose-950/30 rounded-xl px-3 py-2">
                  ເຫດຜົນ: {t.cancelReason || '-'} · ໂດຍ {t.cancelledBy || t.staffName}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* 8. ສະຫຼຸບລາຍຮັບ-ລາຍຈ່າຍ */}
      {subPage === 'pnl' && (
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-2.5">
            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-3.5">
              <div className="text-xs text-slate-500">ລາຍຮັບທັງໝົດ</div>
              <div className="text-lg font-extrabold font-mono-num text-emerald-600 mt-1">
                {formatKip(totalRevenue)}
              </div>
            </div>
            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-3.5">
              <div className="text-xs text-slate-500">ລາຍຈ່າຍທັງໝົດ</div>
              <div className="text-lg font-extrabold font-mono-num text-rose-600 mt-1">
                {formatKip(totalExpenses)}
              </div>
            </div>
          </div>

          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-3.5">
            <div className="h-48 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={[
                    { name: 'ລາຍຮັບ', amount: totalRevenue },
                    { name: 'ລາຍຈ່າຍ', amount: totalExpenses },
                    { name: 'ຄົງເຫຼືອ', amount: Math.max(0, totalRevenue - totalExpenses) },
                  ]}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 10 }} width={48} />
                  <Tooltip formatter={(v) => formatKip(Number(v))} />
                  <Bar dataKey="amount" radius={[8, 8, 0, 0]}>
                    <Cell fill="#0E8F6B" />
                    <Cell fill="#E11D48" />
                    <Cell fill="#1D6FE8" />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      {/* 9. ລາຍຈ່າຍແຍກປະເພດ */}
      {subPage === 'expenses' && (
        <div className="space-y-3.5">
          <form
            onSubmit={handleAddExpense}
            className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-3.5 space-y-2.5"
          >
            <div className="text-xs font-bold text-slate-700 dark:text-slate-200">
              ເພີ່ມລາຍຈ່າຍໃໝ່
            </div>
            <select
              value={expCategory}
              onChange={(e) => setExpCategory(e.target.value as ExpenseCategory)}
              className="w-full min-h-[40px] px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100"
            >
              {Object.entries(EXPENSE_CATEGORY_LABELS).map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
            </select>
            <input
              type="text"
              value={expTitle}
              onChange={(e) => setExpTitle(e.target.value)}
              placeholder="ຊື່ລາຍການລາຍຈ່າຍ..."
              className="w-full min-h-[40px] px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100"
            />
            <div className="flex gap-2">
              <input
                type="number"
                min={0}
                step={1000}
                value={expAmount}
                onChange={(e) => setExpAmount(e.target.value)}
                placeholder="ຈຳນວນເງິນ (₭)"
                className="flex-1 min-h-[40px] px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-mono-num text-slate-900 dark:text-slate-100"
              />
              <button
                type="submit"
                className="min-h-[40px] px-4 rounded-xl text-white text-sm font-semibold flex items-center gap-1"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                <Plus className="w-4 h-4" />
                <span>ເພີ່ມ</span>
              </button>
            </div>
          </form>

          {expenseByCategoryData.length > 0 && (
            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
              {expenseByCategoryData.map((c) => (
                <div key={c.category} className="px-4 py-3 flex items-center justify-between">
                  <div>
                    <div className="text-sm font-bold text-slate-900 dark:text-slate-100">
                      {c.name}
                    </div>
                    <div className="text-xs text-slate-500">{c.count} ລາຍການ</div>
                  </div>
                  <div className="text-sm font-extrabold font-mono-num text-rose-600">
                    {formatKip(c.total)}
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="space-y-2">
            {filteredExpenses.map((item) => (
              <div
                key={item.id}
                className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 px-3.5 py-3 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                    {item.title}
                  </div>
                  <div className="text-xs text-slate-500">
                    {EXPENSE_CATEGORY_LABELS[item.category]}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-sm font-bold font-mono-num text-rose-600">
                    {formatKip(item.amount)}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      deleteExpense(item.id);
                      onToast('ລຶບລາຍຈ່າຍແລ້ວ');
                    }}
                    aria-label="ລຶບລາຍຈ່າຍ"
                    className="min-w-[34px] min-h-[34px] rounded-lg flex items-center justify-center text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 58mm Thermal Report Receipt Preview Sheet */}
      <BottomSheet
        open={showReceiptPreview}
        title="ຕົວຢ່າງໃບລາຍງານ 58mm"
        onClose={() => setShowReceiptPreview(false)}
        footer={
          <button
            type="button"
            onClick={() => {
              setShowReceiptPreview(false);
              onPrintThermalReport('ລາຍງານ ປະຫວັດການຂາຍ', dateLabel, filteredTickets);
            }}
            className="w-full min-h-[46px] rounded-xl text-white font-bold text-sm flex items-center justify-center gap-2"
            style={{ backgroundColor: 'var(--accent)' }}
          >
            <Printer className="w-4 h-4" />
            <span>ພິມໃບລາຍງານ (Print)</span>
          </button>
        }
      >
        <div className="rounded-2xl bg-slate-100 dark:bg-slate-950 p-3">
          <ThermalReportReceipt
            title="ລາຍງານ ປະຫວັດການຂາຍ"
            shopName={settings.shopName}
            dateLabel={dateLabel}
            tickets={filteredTickets}
            paperSize={settings.printer.paperSize}
          />
        </div>
      </BottomSheet>
    </div>
  );
};
