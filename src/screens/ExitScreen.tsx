import React, { useMemo, useRef, useState } from 'react';
import {
  Bike,
  Car,
  Check,
  CheckSquare,
  Clock,
  RefreshCw,
  Square,
  XCircle,
} from 'lucide-react';
import { BottomSheet, ConfirmDialog, SuccessDialog } from '../components/Dialogs';
import { LicensePlateBadge } from '../components/LicensePlateBadge';
import { QrScannerBox } from '../components/QrScannerBox';
import { useParkingStore } from '../store/useParkingStore';
import { Ticket } from '../types';
import {
  CANCEL_REASONS,
  formatDateTimeShort,
  formatKip,
  formatKipWord,
  formatTime,
} from '../utils/format';

interface ExitScreenProps {
  onToast: (msg: string) => void;
}

export const ExitScreen: React.FC<ExitScreenProps> = ({ onToast }) => {
  const tickets = useParkingStore((s) => s.tickets);
  const exitTicket = useParkingStore((s) => s.exitTicket);
  const exitMultipleTickets = useParkingStore((s) => s.exitMultipleTickets);
  const cancelTicket = useParkingStore((s) => s.cancelTicket);

  const parkedTickets = useMemo(
    () =>
      tickets
        .filter((t) => t.status === 'parked')
        .sort((a, b) => new Date(b.entryTime).getTime() - new Date(a.entryTime).getTime()),
    [tickets]
  );

  const [expandedTicketId, setExpandedTicketId] = useState<string | null>(null);
  const [detailTicket, setDetailTicket] = useState<Ticket | null>(null);
  const [penaltyInput, setPenaltyInput] = useState<string>('0');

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
    setPenaltyInput(String(ticket.penalty || 0));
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

  const handleConfirmSingleExit = (ticket: Ticket, penalty = 0) => {
    const done = exitTicket(ticket.id, penalty);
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

  const selectedGrandTotal = useMemo(
    () => selectedTickets.reduce((sum, t) => sum + t.price + t.penalty, 0),
    [selectedTickets]
  );

  const handleConfirmMultiExit = () => {
    const exited = exitMultipleTickets(selectedIds);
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

      {/* Counter & Actions Bar */}
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
          ລົດທີ່ຍັງບໍ່ອອກ ({parkedTickets.length})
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

      {/* Parked Ticket List */}
      {parkedTickets.length === 0 ? (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-8 text-center">
          <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
            ບໍ່ມີລົດທີ່ຍັງຄ້າງຢູ່ໃນລານ
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            ລົດທຸກຄັນໄດ້ອອກແລ້ວ ຫຼື ໄປທີ່ໜ້າຂາຍປີ້ເພື່ອຮັບລົດໃໝ່
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {parkedTickets.map((ticket) => {
            const isSelected = selectedIds.includes(ticket.id);
            const isExpanded = expandedTicketId === ticket.id;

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
                        {ticket.vehicleType === 'motorbike' ? (
                          <Bike className="w-3.5 h-3.5 shrink-0" />
                        ) : (
                          <Car className="w-3.5 h-3.5 shrink-0" />
                        )}
                        <span className="truncate">
                          {ticket.vehicleType === 'motorbike' ? 'ລົດຈັກ' : 'ລົດໃຫຍ່'}
                        </span>
                        <span aria-hidden="true">·</span>
                        <Clock className="w-3 h-3 shrink-0" />
                        <span className="font-mono-num">{formatTime(ticket.entryTime)}</span>
                      </div>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <div className="text-sm font-extrabold font-mono-num text-slate-900 dark:text-slate-100">
                      {formatKip(ticket.price)}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      ກົດເພື່ອຈັດການ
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
                        onClick={() => handleConfirmSingleExit(ticket, ticket.penalty)}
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
                onClick={() => handleConfirmSingleExit(detailTicket, parsedPenalty)}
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
            <div className="flex items-center justify-between">
              <LicensePlateBadge plate={detailTicket.plate} size="lg" />
              <div className="text-right">
                <div className="text-xs text-slate-500 dark:text-slate-400">ເລກທີປີ້</div>
                <div className="text-base font-extrabold font-mono-num text-slate-900 dark:text-slate-100">
                  {detailTicket.ticketNo}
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
                <span className="text-slate-500 dark:text-slate-400">ຄ່າບໍລິການປົກກະຕິ</span>
                <span className="font-mono-num font-semibold text-slate-900 dark:text-slate-100">
                  {formatKip(detailTicket.price)}
                </span>
              </div>
              <div className="pt-1 border-t border-slate-200/80 dark:border-slate-700">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-slate-500 dark:text-slate-400">ຄ່າປັບໃໝ (ຖ້າມີ)</span>
                  <input
                    type="number"
                    min={0}
                    step={1000}
                    value={penaltyInput}
                    onChange={(e) => setPenaltyInput(e.target.value)}
                    className="w-32 min-h-[38px] px-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-right font-mono-num font-bold text-slate-900 dark:text-slate-100"
                  />
                </div>
                <div className="flex items-center justify-end gap-1.5 mt-2">
                  {[0, 5000, 10000].map((amt) => (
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
            {selectedTickets.map((t) => (
              <div
                key={t.id}
                className="flex items-center justify-between px-3.5 py-2.5 gap-2"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <LicensePlateBadge plate={t.plate} size="sm" />
                  <span className="text-xs font-mono-num text-slate-600 dark:text-slate-400">
                    {t.ticketNo}
                  </span>
                </div>
                <span className="text-sm font-bold font-mono-num text-slate-900 dark:text-slate-100">
                  {formatKip(t.price + t.penalty)}
                </span>
              </div>
            ))}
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
    </div>
  );
};
