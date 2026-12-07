import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  Check,
  CheckSquare,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  RefreshCw,
  Search,
  Square,
  StickyNote,
  Trash2,
  X,
  XCircle,
  ZoomIn,
} from 'lucide-react';
import { BottomSheet, ConfirmDialog, SuccessDialog } from '../components/Dialogs';
import { LicensePlateBadge } from '../components/LicensePlateBadge';
import { QrScannerBox } from '../components/QrScannerBox';
import { VehicleCameraModal } from '../components/VehicleCameraModal';
import { VehicleIcon } from '../components/VehicleIcon';
import { useParkingStore } from '../store/useParkingStore';
import { Ticket } from '../types';
import {
  CANCEL_REASONS,
  formatDateTimeShort,
  formatKip,
  formatKipWord,
  formatParkedDurationLao,
  formatTime,
  getOvernightNights,
  getSuggestedOvernightFee,
  isOverdueByHours,
  isOvernightParked,
} from '../utils/format';

interface ExitScreenProps {
  onToast: (msg: string) => void;
}

export const ExitScreen: React.FC<ExitScreenProps> = ({ onToast }) => {
  const tickets = useParkingStore((s) => s.tickets);
  const exitTicket = useParkingStore((s) => s.exitTicket);
  const exitMultipleTickets = useParkingStore((s) => s.exitMultipleTickets);
  const cancelTicket = useParkingStore((s) => s.cancelTicket);
  const updateTicketNote = useParkingStore((s) => s.updateTicketNote);
  const updateTicketPhoto = useParkingStore((s) => s.updateTicketPhoto);
  const notificationSettings = useParkingStore((s) => s.settings.notifications);

  const parkedTickets = useMemo(
    () =>
      tickets
        .filter((t) => t.status === 'parked')
        .sort((a, b) => new Date(b.entryTime).getTime() - new Date(a.entryTime).getTime()),
    [tickets]
  );

  const overnightTickets = useMemo(
    () =>
      parkedTickets
        .filter((t) => isOvernightParked(t.entryTime))
        .sort((a, b) => new Date(a.entryTime).getTime() - new Date(b.entryTime).getTime()),
    [parkedTickets]
  );

  const customOverdueHours = Math.max(1, notificationSettings?.maxParkedHours || 24);
  const customOverdueTickets = useMemo(() => {
    if (!notificationSettings?.enabled || customOverdueHours >= 24) return [];
    return parkedTickets
      .filter(
        (t) =>
          isOverdueByHours(t.entryTime, customOverdueHours) &&
          !isOvernightParked(t.entryTime)
      )
      .sort((a, b) => new Date(a.entryTime).getTime() - new Date(b.entryTime).getTime());
  }, [parkedTickets, notificationSettings?.enabled, customOverdueHours]);

  const [filterMode, setFilterMode] = useState<'all' | 'overnight'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [alertsExpanded, setAlertsExpanded] = useState(true);
  const [expandedTicketId, setExpandedTicketId] = useState<string | null>(null);
  const [detailTicket, setDetailTicket] = useState<Ticket | null>(null);
  const [penaltyInput, setPenaltyInput] = useState<string>('0');
  const [noteInput, setNoteInput] = useState<string>('');
  const [copiedTicketNo, setCopiedTicketNo] = useState(false);
  const [cameraSide, setCameraSide] = useState<'front' | 'rear' | null>(null);
  const [previewPhoto, setPreviewPhoto] = useState<{
    side: 'front' | 'rear';
    src: string;
  } | null>(null);

  const visibleTickets = useMemo(() => {
    const base = filterMode === 'overnight' ? overnightTickets : parkedTickets;
    const raw = searchQuery.trim().toLowerCase();
    if (!raw) return base;
    const compact = raw.replace(/\s+/g, '');
    return base.filter((t) => {
      const plateNorm = t.plate.toLowerCase();
      const plateCompact = plateNorm.replace(/\s+/g, '');
      const ticketNorm = t.ticketNo.toLowerCase();
      return (
        plateNorm.includes(raw) ||
        plateCompact.includes(compact) ||
        ticketNorm.includes(raw)
      );
    });
  }, [filterMode, overnightTickets, parkedTickets, searchQuery]);

  // Multi-select mode state
  const [multiMode, setMultiMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [showMultiSheet, setShowMultiSheet] = useState(false);

  // Cancel confirmation state
  const [cancelTarget, setCancelTarget] = useState<Ticket | null>(null);
  const [cancelReason, setCancelReason] = useState<string>(CANCEL_REASONS[0]);

  // Success dialog state
  const [successMsg, setSuccessMsg] = useState<{ title: string; message: string } | null>(
    null
  );

  const longPressTimerRef = useRef<number | null>(null);
  const longPressTriggeredRef = useRef(false);

  const handleScanCode = (rawCode: string) => {
    const query = rawCode.trim().toLowerCase();
    if (!query) return;

    const match = parkedTickets.find(
      (t) =>
        t.ticketNo.toLowerCase() === query ||
        t.plate.toLowerCase().includes(query) ||
        t.ticketNo.toLowerCase().endsWith(query)
    );

    if (match) {
      setExpandedTicketId(match.id);
      setMultiMode(false);
      setSelectedIds([]);
      onToast(`ພົບປີ້ ${match.ticketNo} (${match.plate})`);
    } else {
      const anyTicket = tickets.find(
        (t) => t.ticketNo.toLowerCase() === query || t.plate.toLowerCase() === query
      );
      if (anyTicket && anyTicket.status === 'exited') {
        onToast(`ປີ້ ${anyTicket.ticketNo} ຢືນຢັນລົດອອກແລ້ວ`);
      } else if (anyTicket && anyTicket.status === 'cancelled') {
        onToast(`ປີ້ ${anyTicket.ticketNo} ຖືກຍົກເລີກແລ້ວ`);
      } else {
        onToast('ບໍ່ພົບຂໍ້ມູນລົດທີ່ຍັງຝາກຢູ່');
      }
    }
  };

  const openDetail = (ticket: Ticket) => {
    setDetailTicket(ticket);
    setCopiedTicketNo(false);
    const suggested = getSuggestedOvernightFee(ticket.entryTime, ticket.price);
    const initialExtra = ticket.penalty > 0 ? ticket.penalty : suggested;
    setPenaltyInput(String(initialExtra));
    setNoteInput(ticket.note || '');
  };

  const handleCopyTicketNo = async (ticketNo: string) => {
    try {
      await navigator.clipboard.writeText(ticketNo);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = ticketNo;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
    setCopiedTicketNo(true);
    onToast(`ຄັດລອກເລກປີ້ ${ticketNo} ແລ້ວ`);
    window.setTimeout(() => setCopiedTicketNo(false), 1800);
  };

  const toggleSelectId = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handlePointerDown = (id: string) => {
    longPressTriggeredRef.current = false;
    if (longPressTimerRef.current) window.clearTimeout(longPressTimerRef.current);
    longPressTimerRef.current = window.setTimeout(() => {
      longPressTriggeredRef.current = true;
      setMultiMode(true);
      setSelectedIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
    }, 450);
  };

  const clearLongPress = () => {
    if (longPressTimerRef.current) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  };

  const handleCardClick = (ticket: Ticket) => {
    if (longPressTriggeredRef.current) {
      longPressTriggeredRef.current = false;
      return;
    }
    if (multiMode) {
      toggleSelectId(ticket.id);
    } else {
      openDetail(ticket);
    }
  };

  const handleConfirmSingleExit = (ticket: Ticket, penalty = 0, note?: string) => {
    const done = exitTicket(ticket.id, penalty, note);
    setDetailTicket(null);
    setExpandedTicketId(null);
    if (done) {
      setSuccessMsg({
        title: 'ຢືນຢັນລົດອອກສຳເລັດ',
        message: `ປ້າຍທະບຽນ ${done.plate} · ລວມ ${formatKip(done.price + done.penalty)}`,
      });
      onToast(`ລົດ ${done.plate} ອອກແລ້ວ`);
    }
  };

  const handleSaveNoteOnly = () => {
    if (!detailTicket) return;
    const updated = updateTicketNote(detailTicket.id, noteInput);
    if (updated) {
      setDetailTicket(updated);
    }
    onToast(noteInput.trim() ? 'ບັນທຶກໝາຍເຫດແລ້ວ' : 'ລຶບໝາຍເຫດແລ້ວ');
  };

  const handleSavePhoto = (side: 'front' | 'rear', dataUrl: string | null) => {
    if (!detailTicket) return;
    const result = updateTicketPhoto(detailTicket.id, side, dataUrl);
    if (!result.saved) {
      onToast('ພື້ນທີ່ຈັດເກັບ LocalStorage ເຕັມ — ກະລຸນາລຶບຮູບເກົ່າ ຫຼື ສຳຮອງຂໍ້ມູນກ່ອນ');
      return;
    }
    if (result.ticket) {
      setDetailTicket(result.ticket);
    }
    const sideLabel = side === 'front' ? 'ດ້ານໜ້າ' : 'ດ້ານຫຼັງ';
    onToast(dataUrl ? `ບັນທຶກຮູບ${sideLabel}ແລ້ວ` : `ລຶບຮູບ${sideLabel}ແລ້ວ`);
  };

  const handleConfirmCancel = () => {
    if (!cancelTarget) return;
    const done = cancelTicket(cancelTarget.id, cancelReason);
    setCancelTarget(null);
    setDetailTicket(null);
    setExpandedTicketId(null);
    if (done) {
      setSuccessMsg({
        title: 'ຍົກເລີກປີ້ສຳເລັດ',
        message: `ປີ້ ${done.ticketNo} (${done.plate}) ຖືກບັນທຶກໄວ້ໃນປະຫວັດການຍົກເລີກແລ້ວ`,
      });
      onToast(`ຍົກເລີກປີ້ ${done.ticketNo} ແລ້ວ`);
    }
  };

  const selectedTickets = useMemo(
    () => parkedTickets.filter((t) => selectedIds.includes(t.id)),
    [parkedTickets, selectedIds]
  );

  const selectedPenaltiesMap = useMemo(() => {
    const map: Record<string, number> = {};
    selectedTickets.forEach((t) => {
      const suggested = getSuggestedOvernightFee(t.entryTime, t.price);
      map[t.id] = t.penalty > 0 ? t.penalty : suggested;
    });
    return map;
  }, [selectedTickets]);

  const selectedGrandTotal = useMemo(
    () =>
      selectedTickets.reduce(
        (sum, t) => sum + t.price + (selectedPenaltiesMap[t.id] || 0),
        0
      ),
    [selectedTickets, selectedPenaltiesMap]
  );

  const handleConfirmMultiExit = () => {
    const exited = exitMultipleTickets(selectedIds, selectedPenaltiesMap);
    setShowMultiSheet(false);
    setMultiMode(false);
    setSelectedIds([]);
    if (exited.length > 0) {
      const total = exited.reduce((s, t) => s + t.price + t.penalty, 0);
      setSuccessMsg({
        title: `ຢືນຢັນລົດອອກ ${exited.length} ຄັນສຳເລັດ`,
        message: `ຍອດລວມທັງໝົດ ${formatKipWord(total)}`,
      });
      onToast(`ຢືນຢັນລົດອອກ ${exited.length} ຄັນແລ້ວ`);
    }
  };

  const parsedPenalty = Math.max(0, Number(penaltyInput) || 0);

  return (
    <div className="px-4 py-3.5 space-y-3.5 pb-28">
      {/* QR Scan Section */}
      <QrScannerBox onScanCode={handleScanCode} onToast={onToast} />

      {/* Overnight Parking Alerts (>24h) */}
      {overnightTickets.length > 0 && (
        <div className="rounded-2xl bg-amber-50 dark:bg-amber-950/35 border border-amber-300/80 dark:border-amber-800/80 overflow-hidden shadow-xs">
          <button
            type="button"
            onClick={() => setAlertsExpanded((v) => !v)}
            className="w-full px-3.5 py-3 flex items-center justify-between gap-2 text-left"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-amber-500/15 text-amber-700 dark:text-amber-300 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-bold text-amber-950 dark:text-amber-100 truncate">
                  ການແຈ້ງເຕືອນລົດຄ້າງຄືນ ({overnightTickets.length})
                </div>
                <div className="text-xs text-amber-800/85 dark:text-amber-300/90 truncate">
                  ຈອດເກີນ 24 ຊົ່ວໂມງ — ກົດເພື່ອຄິດໄລ່ຄ່າຝາກເພີ່ມ
                </div>
              </div>
            </div>
            {alertsExpanded ? (
              <ChevronUp className="w-4 h-4 text-amber-700 dark:text-amber-300 shrink-0" />
            ) : (
              <ChevronDown className="w-4 h-4 text-amber-700 dark:text-amber-300 shrink-0" />
            )}
          </button>

          {alertsExpanded && (
            <div className="px-3.5 pb-3 space-y-2 border-t border-amber-200/80 dark:border-amber-800/60 pt-2.5">
              {overnightTickets.map((ticket) => {
                const suggestedExtra = getSuggestedOvernightFee(ticket.entryTime, ticket.price);
                return (
                  <div
                    key={ticket.id}
                    className="rounded-xl bg-white dark:bg-slate-900 border border-amber-200 dark:border-amber-800/60 p-2.5 flex items-center justify-between gap-2.5"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <LicensePlateBadge plate={ticket.plate} size="sm" />
                      <div className="min-w-0">
                        <div className="text-xs font-mono-num font-bold text-slate-900 dark:text-slate-100">
                          {ticket.ticketNo}
                        </div>
                        <div className="text-[11px] font-semibold text-amber-700 dark:text-amber-300 truncate">
                          ຈອດມາ {formatParkedDurationLao(ticket.entryTime)} · ເພີ່ມ +{formatKip(suggestedExtra)}
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => openDetail(ticket)}
                      className="min-h-[36px] px-3 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold shrink-0 transition active:scale-95"
                    >
                      ຄິດໄລ່ຄ່າຝາກ
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Custom Time-Threshold Overdue Alerts (<24h configured in Settings) */}
      {customOverdueTickets.length > 0 && (
        <div className="rounded-2xl bg-orange-50 dark:bg-orange-950/35 border border-orange-300/80 dark:border-orange-800/80 p-3.5 space-y-2.5 shadow-xs">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-orange-500/15 text-orange-700 dark:text-orange-300 flex items-center justify-center shrink-0">
              <Clock className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-bold text-orange-950 dark:text-orange-100 truncate">
                ແຈ້ງເຕືອນຈອດເກີນ {customOverdueHours} ຊົ່ວໂມງ ({customOverdueTickets.length})
              </div>
              <div className="text-xs text-orange-800/85 dark:text-orange-300/90 truncate">
                ເກີນເວລາທີ່ຕັ້ງໄວ້ໃນຕັ້ງຄ່າ — ກົດເພື່ອກວດສອບ
              </div>
            </div>
          </div>

          <div className="space-y-2">
            {customOverdueTickets.map((ticket) => (
              <div
                key={ticket.id}
                className="rounded-xl bg-white dark:bg-slate-900 border border-orange-200 dark:border-orange-800/60 p-2.5 flex items-center justify-between gap-2.5"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <LicensePlateBadge plate={ticket.plate} size="sm" />
                  <div className="min-w-0">
                    <div className="text-xs font-mono-num font-bold text-slate-900 dark:text-slate-100">
                      {ticket.ticketNo}
                    </div>
                    <div className="text-[11px] font-semibold text-orange-700 dark:text-orange-300 truncate">
                      ຈອດມາ {formatParkedDurationLao(ticket.entryTime)}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => openDetail(ticket)}
                  className="min-h-[36px] px-3 rounded-lg bg-orange-600 hover:bg-orange-700 text-white text-xs font-bold shrink-0 transition active:scale-95"
                >
                  ກວດສອບ
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Counter & Actions Bar */}
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
            {searchQuery.trim()
              ? `ຜົນການຄົ້ນຫາ (${visibleTickets.length})`
              : `ລົດທີ່ຍັງບໍ່ອອກ (${parkedTickets.length})`}
          </h2>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                if (multiMode) {
                  setMultiMode(false);
                  setSelectedIds([]);
                } else {
                  setMultiMode(true);
                }
              }}
              className={`min-h-[38px] px-3 rounded-xl text-xs font-semibold flex items-center gap-1.5 border transition ${
                multiMode
                  ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 border-slate-900 dark:border-slate-100'
                  : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700'
              }`}
            >
              <CheckSquare className="w-3.5 h-3.5" />
              <span>{multiMode ? 'ຍົກເລີກເລືອກ' : 'ເລືອກຫຼາຍຄັນ'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setExpandedTicketId(null);
                onToast('ອັບເດດລາຍການລົດແລ້ວ');
              }}
              aria-label="ໂຫຼດຂໍ້ມູນໃໝ່"
              className="min-h-[38px] min-w-[38px] rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-700 dark:text-slate-200 active:scale-95"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Filter tabs: ທັງໝົດ / ຄ້າງຄືນ (>24 ຊມ.) */}
        <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-200/70 dark:bg-slate-800">
          <button
            type="button"
            onClick={() => setFilterMode('all')}
            className={`min-h-[36px] rounded-lg text-xs font-semibold transition ${
              filterMode === 'all'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            ທັງໝົດ ({parkedTickets.length})
          </button>
          <button
            type="button"
            onClick={() => setFilterMode('overnight')}
            className={`min-h-[36px] rounded-lg text-xs font-semibold transition ${
              filterMode === 'overnight'
                ? 'bg-white dark:bg-slate-900 text-amber-700 dark:text-amber-300 shadow-xs'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            ຄ້າງຄືນ &gt;24ຊມ. ({overnightTickets.length})
          </button>
        </div>

        {/* Live License Plate Search Bar */}
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="ຄົ້ນຫາປ້າຍທະບຽນລົດ ເຊັ່ນ ລພ 6222 ຫຼື 6222..."
            aria-label="ຄົ້ນຫາປ້າຍທະບຽນລົດ"
            className="w-full min-h-[44px] pl-10 pr-10 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 shadow-xs focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="ລ້າງຄຳຄົ້ນຫາ"
              className="w-8 h-8 rounded-full flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 absolute right-1.5 top-1/2 -translate-y-1/2"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Parked Ticket List */}
      {visibleTickets.length === 0 ? (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-8 text-center space-y-2">
          <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
            {searchQuery.trim()
              ? `ບໍ່ພົບລົດທີ່ກົງກັບ "${searchQuery.trim()}"`
              : filterMode === 'overnight'
                ? 'ບໍ່ມີລົດຄ້າງຄືນເກີນ 24 ຊົ່ວໂມງ'
                : 'ບໍ່ມີລົດທີ່ຍັງຄ້າງຢູ່ໃນລານ'}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {searchQuery.trim()
              ? 'ລອງກວດສອບຕົວເລກ ຫຼື ປ້າຍທະບຽນອີກຄັ້ງ'
              : filterMode === 'overnight'
                ? 'ລົດທຸກຄັນຍັງຈອດຢູ່ພາຍໃນ 24 ຊົ່ວໂມງ'
                : 'ລົດທຸກຄັນໄດ້ອອກແລ້ວ ຫຼື ໄປທີ່ໜ້າຂາຍປີ້ເພື່ອຮັບລົດໃໝ່'}
          </p>
          {searchQuery.trim() && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="mt-1 px-4 min-h-[38px] rounded-xl text-xs font-semibold text-white"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              ລ້າງການຄົ້ນຫາ
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-2.5">
          {visibleTickets.map((ticket) => {
            const isSelected = selectedIds.includes(ticket.id);
            const isExpanded = expandedTicketId === ticket.id;
            const overnight = isOvernightParked(ticket.entryTime);

            return (
              <div
                key={ticket.id}
                onPointerDown={() => handlePointerDown(ticket.id)}
                onPointerUp={clearLongPress}
                onPointerCancel={clearLongPress}
                onPointerMove={clearLongPress}
                onClick={() => handleCardClick(ticket)}
                className={`rounded-2xl bg-white dark:bg-slate-900 border transition p-3.5 cursor-pointer select-none ${
                  isSelected
                    ? 'border-emerald-500 ring-2 ring-emerald-500/25'
                    : isExpanded
                      ? 'border-emerald-500 shadow-md'
                      : 'border-slate-200/80 dark:border-slate-800 shadow-xs hover:border-slate-300 dark:hover:border-slate-700'
                }`}
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    {multiMode && (
                      <div className="shrink-0 text-emerald-600 dark:text-emerald-400">
                        {isSelected ? (
                          <CheckSquare className="w-5 h-5" />
                        ) : (
                          <Square className="w-5 h-5 text-slate-400" />
                        )}
                      </div>
                    )}

                    <LicensePlateBadge plate={ticket.plate} size="md" />

                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 text-xs font-mono-num font-bold text-slate-900 dark:text-slate-100">
                        <span>{ticket.ticketNo}</span>
                      </div>
                      <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        <VehicleIcon type={ticket.vehicleType} size="sm" />
                        <span className="truncate">
                          {ticket.vehicleType === 'motorbike' ? 'ລົດຈັກ' : 'ລົດໃຫຍ່'}
                        </span>
                        <span aria-hidden="true">·</span>
                        <Clock className="w-3 h-3 shrink-0" />
                        <span className="font-mono-num">{formatTime(ticket.entryTime)}</span>
                      </div>
                      {overnight ? (
                        <div className="flex items-center gap-1 text-[11px] font-semibold text-amber-700 dark:text-amber-300 mt-0.5">
                          <AlertTriangle className="w-3 h-3 shrink-0" />
                          <span>ຄ້າງຄືນ · {formatParkedDurationLao(ticket.entryTime)}</span>
                        </div>
                      ) : (
                        notificationSettings?.enabled &&
                        isOverdueByHours(ticket.entryTime, customOverdueHours) && (
                          <div className="flex items-center gap-1 text-[11px] font-semibold text-orange-700 dark:text-orange-300 mt-0.5">
                            <Clock className="w-3 h-3 shrink-0" />
                            <span>
                              ເກີນ {customOverdueHours} ຊມ. · {formatParkedDurationLao(ticket.entryTime)}
                            </span>
                          </div>
                        )
                      )}
                      {ticket.note && (
                        <div className="flex items-center gap-1 text-[11px] text-slate-600 dark:text-slate-300 mt-0.5 truncate">
                          <StickyNote className="w-3 h-3 shrink-0 text-slate-400" />
                          <span className="truncate">{ticket.note}</span>
                        </div>
                      )}
                      {(ticket.photos?.front || ticket.photos?.rear) && (
                        <div className="flex items-center gap-1 text-[11px] font-medium text-emerald-700 dark:text-emerald-300 mt-0.5">
                          <Camera className="w-3 h-3 shrink-0" />
                          <span>
                            ຮູບຫຼັກຖານ ({(ticket.photos?.front ? 1 : 0) + (ticket.photos?.rear ? 1 : 0)}/2)
                          </span>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <div className="text-sm font-extrabold font-mono-num text-slate-900 dark:text-slate-100">
                      {formatKip(ticket.price)}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      {overnight
                        ? `+${formatKip(getSuggestedOvernightFee(ticket.entryTime, ticket.price))} ຄ້າງຄືນ`
                        : 'ກົດເພື່ອຈັດການ'}
                    </div>
                  </div>
                </div>

                {/* Expanded QR-matched card with direct exit button */}
                {isExpanded && !multiMode && (
                  <div
                    className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2.5"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="grid grid-cols-2 gap-2 text-xs text-slate-600 dark:text-slate-300">
                      <div>
                        <span className="text-slate-400">ອັດຕາ: </span>
                        {ticket.rateLabel}
                      </div>
                      <div className="text-right">
                        <span className="text-slate-400">ພະນັກງານ: </span>
                        {ticket.staffName}
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => openDetail(ticket)}
                        className="min-h-[42px] rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200"
                      >
                        ລາຍລະອຽດ / ປັບໃໝ
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          handleConfirmSingleExit(
                            ticket,
                            ticket.penalty > 0
                              ? ticket.penalty
                              : getSuggestedOvernightFee(ticket.entryTime, ticket.price)
                          )
                        }
                        className="min-h-[42px] rounded-xl text-xs font-bold text-white flex items-center justify-center gap-1.5"
                        style={{ backgroundColor: 'var(--accent)' }}
                      >
                        <Check className="w-4 h-4" />
                        <span>ຢືນຢັນລົດອອກ</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Multi-select sticky bottom bar */}
      {multiMode && selectedTickets.length > 0 && (
        <div className="fixed bottom-[72px] left-1/2 -translate-x-1/2 w-full max-w-[480px] px-4 z-30">
          <button
            type="button"
            onClick={() => setShowMultiSheet(true)}
            className="w-full min-h-[50px] px-4 rounded-2xl text-white font-bold text-sm flex items-center justify-between shadow-xl transition active:scale-[0.98]"
            style={{ backgroundColor: 'var(--accent)' }}
          >
            <span>ຢືນຢັນລົດອອກ {selectedTickets.length} ຄັນ</span>
            <span className="font-mono-num">{formatKipWord(selectedGrandTotal)}</span>
          </button>
        </div>
      )}

      {/* Single Ticket Detail Bottom Sheet: ລາຍລະອຽດລົດ */}
      <BottomSheet
        open={Boolean(detailTicket)}
        title="ລາຍລະອຽດລົດ"
        onClose={() => setDetailTicket(null)}
        footer={
          detailTicket && (
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setCancelReason(CANCEL_REASONS[0]);
                  setCancelTarget(detailTicket);
                }}
                className="min-h-[46px] rounded-xl border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400 font-semibold text-sm flex items-center justify-center gap-1.5"
              >
                <XCircle className="w-4 h-4" />
                <span>ຍົກເລີກປີ້</span>
              </button>
              <button
                type="button"
                onClick={() => handleConfirmSingleExit(detailTicket, parsedPenalty, noteInput)}
                className="min-h-[46px] rounded-xl text-white font-bold text-sm flex items-center justify-center gap-1.5"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                <Check className="w-4 h-4" />
                <span>ຢືນຢັນລົດອອກ</span>
              </button>
            </div>
          )
        }
      >
        {detailTicket && (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <LicensePlateBadge plate={detailTicket.plate} size="lg" />
              <div className="text-right min-w-0">
                <div className="text-xs text-slate-500 dark:text-slate-400">ເລກທີປີ້</div>
                <div className="flex items-center justify-end gap-1.5 mt-0.5">
                  <span className="text-base font-extrabold font-mono-num text-slate-900 dark:text-slate-100">
                    {detailTicket.ticketNo}
                  </span>
                  <button
                    type="button"
                    onClick={() => void handleCopyTicketNo(detailTicket.ticketNo)}
                    aria-label="ຄັດລອກເລກປີ້"
                    className={`min-h-[34px] px-2.5 rounded-lg border text-xs font-semibold flex items-center gap-1 transition active:scale-95 shrink-0 ${
                      copiedTicketNo
                        ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300'
                        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700'
                    }`}
                  >
                    {copiedTicketNo ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>ຄັດລອກແລ້ວ</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>ຄັດລອກເລກປີ້</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>

            <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/60 p-3.5 space-y-2.5 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-500 dark:text-slate-400">ປະເພດ / ອັດຕາ</span>
                <span className="font-semibold text-slate-900 dark:text-slate-100">
                  {detailTicket.rateLabel}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500 dark:text-slate-400">ເວລາເຂົ້າ</span>
                <span className="font-mono-num font-semibold text-slate-900 dark:text-slate-100">
                  {formatDateTimeShort(detailTicket.entryTime)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500 dark:text-slate-400">ໄລຍະເວລາຈອດ</span>
                <span
                  className={`font-semibold ${
                    isOvernightParked(detailTicket.entryTime)
                      ? 'text-amber-700 dark:text-amber-300'
                      : 'text-slate-900 dark:text-slate-100'
                  }`}
                >
                  {formatParkedDurationLao(detailTicket.entryTime)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500 dark:text-slate-400">ຄ່າບໍລິການປົກກະຕິ</span>
                <span className="font-mono-num font-semibold text-slate-900 dark:text-slate-100">
                  {formatKip(detailTicket.price)}
                </span>
              </div>

              {isOvernightParked(detailTicket.entryTime) && (
                <div className="rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 px-3 py-2 text-xs text-amber-900 dark:text-amber-200 flex items-center justify-between gap-2">
                  <span>
                    ຈອດຄ້າງຄືນ {getOvernightNights(detailTicket.entryTime)} ຄືນ (ແນະນຳ{' '}
                    <strong className="font-mono-num">
                      +{formatKip(getSuggestedOvernightFee(detailTicket.entryTime, detailTicket.price))}
                    </strong>
                    )
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setPenaltyInput(
                        String(getSuggestedOvernightFee(detailTicket.entryTime, detailTicket.price))
                      )
                    }
                    className="px-2 py-1 rounded-lg bg-amber-600 text-white font-semibold shrink-0"
                  >
                    ຄິດໄລ່ອັດຕະໂນມັດ
                  </button>
                </div>
              )}

              <div className="pt-1 border-t border-slate-200/80 dark:border-slate-700">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-slate-500 dark:text-slate-400">
                    {isOvernightParked(detailTicket.entryTime)
                      ? 'ຄ່າຝາກເພີ່ມ / ຄ້າງຄືນ'
                      : 'ຄ່າປັບໃໝ (ຖ້າມີ)'}
                  </span>
                  <input
                    type="number"
                    min={0}
                    step={1000}
                    value={penaltyInput}
                    onChange={(e) => setPenaltyInput(e.target.value)}
                    className="w-32 min-h-[38px] px-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-right font-mono-num font-bold text-slate-900 dark:text-slate-100"
                  />
                </div>
                <div className="flex items-center justify-end flex-wrap gap-1.5 mt-2">
                  {[0, 5000, 10000, ...(isOvernightParked(detailTicket.entryTime) ? [detailTicket.price] : [])]
                    .filter((v, idx, arr) => arr.indexOf(v) === idx)
                    .map((amt) => (
                      <button
                        key={amt}
                        type="button"
                        onClick={() => setPenaltyInput(String(amt))}
                        className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-mono-num font-medium text-slate-700 dark:text-slate-200"
                      >
                        {amt === 0 ? 'ບໍ່ມີ' : `+${formatKip(amt)}`}
                      </button>
                    ))}
                </div>
              </div>
            </div>

            {/* Ticket Note Editor */}
            <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/60 p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                  <StickyNote className="w-3.5 h-3.5 text-slate-500" />
                  <span>ໝາຍເຫດປະຈຳປີ້ (Note)</span>
                </span>
                <button
                  type="button"
                  onClick={handleSaveNoteOnly}
                  className="px-2.5 py-1 rounded-lg text-xs font-semibold text-white transition active:scale-95"
                  style={{ backgroundColor: 'var(--accent)' }}
                >
                  {noteInput.trim() !== (detailTicket.note || '')
                    ? 'ບັນທຶກໝາຍເຫດ'
                    : detailTicket.note
                      ? 'ອັບເດດໝາຍເຫດ'
                      : 'ບັນທຶກໝາຍເຫດ'}
                </button>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {[
                  'ກັນຊົນມີຮອຍຂີດ',
                  'ຕ້ອງການລ້າງລົດ',
                  'ລືມກະແຈໄວ້',
                  'ລົດມີຮອຍບຸບກ່ອນເຂົ້າ',
                ].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setNoteInput(preset)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border transition ${
                      noteInput === preset
                        ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 border-slate-900 dark:border-slate-100'
                        : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    {preset}
                  </button>
                ))}
              </div>

              <div className="relative">
                <input
                  type="text"
                  maxLength={120}
                  value={noteInput}
                  onChange={(e) => setNoteInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleSaveNoteOnly();
                    }
                  }}
                  aria-label="ໝາຍເຫດປະຈຳປີ້"
                  placeholder="ພິມໝາຍເຫດສັ້ນໆ ເຊັ່ນ ກັນຊົນມີຮອຍຂີດ, ຕ້ອງການລ້າງລົດ..."
                  className="w-full min-h-[40px] pl-3 pr-9 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400"
                />
                {noteInput && (
                  <button
                    type="button"
                    onClick={() => setNoteInput('')}
                    aria-label="ລ້າງໝາຍເຫດ"
                    className="w-7 h-7 rounded-full flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 absolute right-1.5 top-1/2 -translate-y-1/2"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            {/* Vehicle Evidence Photos (Front & Rear) */}
            <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/60 p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                  <Camera className="w-3.5 h-3.5 text-slate-500" />
                  <span>ຮູບຖ່າຍຫຼັກຖານລົດ (ໜ້າ / ຫຼັງ)</span>
                </span>
                <span className="text-[11px] font-mono-num font-semibold text-slate-500 dark:text-slate-400">
                  {(detailTicket.photos?.front ? 1 : 0) + (detailTicket.photos?.rear ? 1 : 0)}/2 ຮູບ
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                {(
                  [
                    { side: 'front' as const, label: 'ດ້ານໜ້າລົດ' },
                    { side: 'rear' as const, label: 'ດ້ານຫຼັງລົດ' },
                  ]
                ).map(({ side, label }) => {
                  const photoSrc = detailTicket.photos?.[side];
                  return (
                    <div
                      key={side}
                      className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 overflow-hidden"
                    >
                      {photoSrc ? (
                        <div className="space-y-1.5 p-1.5">
                          <button
                            type="button"
                            onClick={() => setPreviewPhoto({ side, src: photoSrc })}
                            className="relative w-full h-24 rounded-lg overflow-hidden bg-slate-100 dark:bg-slate-800 group block"
                            aria-label={`ເບິ່ງຮູບ${label}`}
                          >
                            <img
                              src={photoSrc}
                              alt={`${label} ${detailTicket.plate}`}
                              className="w-full h-full object-cover"
                            />
                            <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded-md bg-black/60 text-white text-[10px] font-bold">
                              {label}
                            </span>
                            <span className="absolute bottom-1.5 right-1.5 w-6 h-6 rounded-full bg-black/60 text-white flex items-center justify-center">
                              <ZoomIn className="w-3.5 h-3.5" />
                            </span>
                          </button>

                          <div className="grid grid-cols-2 gap-1">
                            <button
                              type="button"
                              onClick={() => setCameraSide(side)}
                              className="min-h-[30px] rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-semibold text-slate-700 dark:text-slate-200 flex items-center justify-center gap-1 hover:bg-slate-50 dark:hover:bg-slate-800"
                            >
                              <Camera className="w-3 h-3" />
                              <span>ຖ່າຍໃໝ່</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleSavePhoto(side, null)}
                              aria-label={`ລຶບຮູບ${label}`}
                              className="min-h-[30px] rounded-lg border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 text-[11px] font-semibold text-rose-600 dark:text-rose-400 flex items-center justify-center gap-1"
                            >
                              <Trash2 className="w-3 h-3" />
                              <span>ລຶບ</span>
                            </button>
                          </div>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setCameraSide(side)}
                          className="w-full min-h-[118px] p-3 flex flex-col items-center justify-center gap-1.5 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition"
                        >
                          <div
                            className="w-9 h-9 rounded-xl flex items-center justify-center"
                            style={{
                              backgroundColor: 'var(--accent-soft)',
                              color: 'var(--accent-soft-text)',
                            }}
                          >
                            <Camera className="w-4 h-4" />
                          </div>
                          <span className="text-xs font-bold">{label}</span>
                          <span className="text-[10px] text-slate-400">ກົດເພື່ອຖ່າຍຮູບ</span>
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>

              {detailTicket.photos?.capturedAt && (
                <div className="text-[11px] text-slate-400 text-right">
                  ອັບເດດຫຼັກຖານເມື່ອ {formatDateTimeShort(detailTicket.photos.capturedAt)}
                </div>
              )}
            </div>

            <div className="flex items-center justify-between px-1 pt-1">
              <span className="text-sm font-bold text-slate-700 dark:text-slate-200">
                ລວມເປັນເງິນທັງໝົດ
              </span>
              <span
                className="text-xl font-extrabold font-mono-num"
                style={{ color: 'var(--accent)' }}
              >
                {formatKip(detailTicket.price + parsedPenalty)}
              </span>
            </div>
          </div>
        )}
      </BottomSheet>

      {/* Multi-Select Confirmation Bottom Sheet */}
      <BottomSheet
        open={showMultiSheet}
        title={`ຢືນຢັນລົດອອກ ${selectedTickets.length} ຄັນ`}
        onClose={() => setShowMultiSheet(false)}
        footer={
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => setShowMultiSheet(false)}
              className="min-h-[46px] rounded-xl border border-slate-200 dark:border-slate-700 font-semibold text-sm text-slate-700 dark:text-slate-200"
            >
              ຍົກເລີກ
            </button>
            <button
              type="button"
              onClick={handleConfirmMultiExit}
              className="min-h-[46px] rounded-xl text-white font-bold text-sm"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              ຢືນຢັນທັງໝົດ
            </button>
          </div>
        }
      >
        <div className="space-y-3">
          <div className="divide-y divide-slate-100 dark:divide-slate-800 rounded-2xl border border-slate-200 dark:border-slate-800">
            {selectedTickets.map((t) => {
              const extra = selectedPenaltiesMap[t.id] || 0;
              return (
                <div
                  key={t.id}
                  className="flex items-center justify-between px-3.5 py-2.5 gap-2"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <LicensePlateBadge plate={t.plate} size="sm" />
                    <div className="min-w-0">
                      <div className="text-xs font-mono-num text-slate-600 dark:text-slate-400">
                        {t.ticketNo}
                      </div>
                      {extra > 0 && (
                        <div className="text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                          ລວມຄ່າຄ້າງຄືນ +{formatKip(extra)}
                        </div>
                      )}
                    </div>
                  </div>
                  <span className="text-sm font-bold font-mono-num text-slate-900 dark:text-slate-100">
                    {formatKip(t.price + extra)}
                  </span>
                </div>
              );
            })}
          </div>

          <div className="flex items-center justify-between px-2 pt-1">
            <span className="text-sm font-bold text-slate-700 dark:text-slate-200">
              ຍອດລວມທັງໝົດ
            </span>
            <span
              className="text-lg font-extrabold font-mono-num"
              style={{ color: 'var(--accent)' }}
            >
              {formatKipWord(selectedGrandTotal)}
            </span>
          </div>
        </div>
      </BottomSheet>

      {/* Cancel Ticket Confirm Dialog with Reason */}
      <ConfirmDialog
        open={Boolean(cancelTarget)}
        title="ຢືນຢັນການຍົກເລີກປີ້"
        message={
          cancelTarget
            ? `ຕ້ອງການຍົກເລີກປີ້ ${cancelTarget.ticketNo} (${cancelTarget.plate}) ຫຼືບໍ່?`
            : undefined
        }
        confirmLabel="ຢືນຢັນຍົກເລີກ"
        cancelLabel="ກັບຄືນ"
        destructive
        onConfirm={handleConfirmCancel}
        onCancel={() => setCancelTarget(null)}
      >
        <div className="space-y-2.5">
          <div className="text-xs font-semibold text-slate-600 dark:text-slate-300">
            ເຫດຜົນການຍົກເລີກ:
          </div>
          <div className="flex flex-wrap gap-1.5">
            {CANCEL_REASONS.map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setCancelReason(r)}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border transition ${
                  cancelReason === r
                    ? 'bg-rose-600 text-white border-rose-600'
                    : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700'
                }`}
              >
                {r}
              </button>
            ))}
          </div>
          <input
            type="text"
            value={cancelReason}
            onChange={(e) => setCancelReason(e.target.value)}
            placeholder="ລະບຸເຫດຜົນອື່ນໆ..."
            className="w-full min-h-[40px] px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100"
          />
        </div>
      </ConfirmDialog>

      {/* Success Dialog */}
      <SuccessDialog
        open={Boolean(successMsg)}
        title={successMsg?.title || ''}
        message={successMsg?.message}
        onClose={() => setSuccessMsg(null)}
      />

      {/* Vehicle Camera Capture Modal */}
      {detailTicket && cameraSide && (
        <VehicleCameraModal
          open={Boolean(cameraSide)}
          side={cameraSide}
          plate={detailTicket.plate}
          onCapture={(dataUrl) => {
            const side = cameraSide;
            setCameraSide(null);
            handleSavePhoto(side, dataUrl);
          }}
          onClose={() => setCameraSide(null)}
          onError={(msg) => onToast(msg)}
        />
      )}

      {/* Full-Screen Photo Lightbox Preview */}
      {detailTicket && previewPhoto && (
        <div
          className="fixed inset-0 z-50 bg-black/90 flex flex-col justify-between p-4"
          onClick={() => setPreviewPhoto(null)}
          role="dialog"
          aria-modal="true"
          aria-label="ເບິ່ງຮູບຫຼັກຖານລົດ"
        >
          <div className="flex items-center justify-between text-white pt-safe">
            <div>
              <div className="text-sm font-extrabold">
                {previewPhoto.side === 'front' ? 'ຮູບດ້ານໜ້າລົດ' : 'ຮູບດ້ານຫຼັງລົດ'} ·{' '}
                {detailTicket.plate}
              </div>
              <div className="text-xs text-white/70 font-mono-num">
                {detailTicket.ticketNo}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setPreviewPhoto(null)}
              aria-label="ປິດຮູບພາບ"
              className="w-10 h-10 rounded-full bg-white/15 flex items-center justify-center"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div
            className="flex-1 flex items-center justify-center my-4"
            onClick={(e) => e.stopPropagation()}
          >
            <img
              src={previewPhoto.src}
              alt={`${previewPhoto.side} ${detailTicket.plate}`}
              className="max-w-full max-h-[75dvh] rounded-2xl object-contain border border-white/15"
            />
          </div>

          <div
            className="grid grid-cols-2 gap-2 pb-safe"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => {
                const side = previewPhoto.side;
                setPreviewPhoto(null);
                setCameraSide(side);
              }}
              className="min-h-[44px] rounded-xl bg-white/15 text-white text-xs font-bold flex items-center justify-center gap-1.5"
            >
              <Camera className="w-4 h-4" />
              <span>ຖ່າຍໃໝ່</span>
            </button>
            <button
              type="button"
              onClick={() => {
                const side = previewPhoto.side;
                setPreviewPhoto(null);
                handleSavePhoto(side, null);
              }}
              className="min-h-[44px] rounded-xl bg-rose-600 text-white text-xs font-bold flex items-center justify-center gap-1.5"
            >
              <Trash2 className="w-4 h-4" />
              <span>ລຶບຮູບນີ້</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
