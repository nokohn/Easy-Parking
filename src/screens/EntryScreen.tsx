import React, { useEffect, useMemo, useState } from 'react';
import { Printer, UserCheck, X } from 'lucide-react';
import { CustomKeyboard } from '../components/CustomKeyboard';
import { SuccessDialog } from '../components/Dialogs';
import { ThermalTicketReceipt } from '../components/ThermalReceipt';
import { VehicleIcon } from '../components/VehicleIcon';
import { PrinterService } from '../services/printer';
import { SoundService } from '../services/sound';
import { useParkingStore } from '../store/useParkingStore';
import { Ticket, VehicleType } from '../types';
import { formatKip } from '../utils/format';

interface EntryScreenProps {
  onToast: (msg: string) => void;
  onTriggerBrowserPrint: (ticket: Ticket) => void;
}

export const EntryScreen: React.FC<EntryScreenProps> = ({
  onToast,
  onTriggerBrowserPrint,
}) => {
  const rates = useParkingStore((s) => s.rates);
  const staff = useParkingStore((s) => s.staff);
  const settings = useParkingStore((s) => s.settings);
  const issueTicket = useParkingStore((s) => s.issueTicket);
  const setActiveStaff = useParkingStore((s) => s.setActiveStaff);

  const [vehicleType, setVehicleType] = useState<VehicleType>('motorbike');
  const filteredRates = useMemo(
    () => rates.filter((r) => r.vehicleType === vehicleType),
    [rates, vehicleType]
  );

  const [selectedRateId, setSelectedRateId] = useState<string>(
    filteredRates[0]?.id || ''
  );
  const [plate, setPlate] = useState('');
  const [issuedTicket, setIssuedTicket] = useState<Ticket | null>(null);
  const [printFeedback, setPrintFeedback] = useState<string>('');
  const [isPrinting, setIsPrinting] = useState(false);

  useEffect(() => {
    if (!filteredRates.some((r) => r.id === selectedRateId)) {
      setSelectedRateId(filteredRates[0]?.id || '');
    }
  }, [filteredRates, selectedRateId]);

  const activeStaff = staff.find((s) => s.id === settings.activeStaffId) || staff[0];
  const selectedRate =
    filteredRates.find((r) => r.id === selectedRateId) || filteredRates[0];

  const handlePrintTicket = async () => {
    if (!plate.trim() || isPrinting) return;
    setIsPrinting(true);

    const ticket = issueTicket({
      plate: plate.trim(),
      vehicleType,
      rateId: selectedRateId,
    });

    void SoundService.play(settings.notifications?.entrySound || 'none');

    const autoPrint = Boolean(settings.printer.autoPrintOnEntry);
    const res = await PrinterService.printTicket(
      ticket,
      settings.shopName,
      settings.openingHours,
      settings.printer,
      autoPrint
    );

    setPrintFeedback(res.message);
    setIssuedTicket(ticket);
    setPlate('');
    setIsPrinting(false);
    onToast(`ອອກປີ້ ${ticket.ticketNo} ສຳເລັດ`);
  };

  return (
    <div className="px-4 py-3.5 space-y-3 pb-24">
      {/* Segmented vehicle toggle + rate dropdown */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-3 shadow-xs space-y-3">
        <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
          <button
            type="button"
            onClick={() => setVehicleType('motorbike')}
            className={`min-h-[44px] rounded-lg font-semibold text-sm flex items-center justify-center gap-2 transition ${
              vehicleType === 'motorbike'
                ? 'text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
            style={
              vehicleType === 'motorbike'
                ? { backgroundColor: 'var(--accent)' }
                : undefined
            }
          >
            <VehicleIcon type="motorbike" size="md" />
            <span>ລົດຈັກ</span>
          </button>

          <button
            type="button"
            onClick={() => setVehicleType('car')}
            className={`min-h-[44px] rounded-lg font-semibold text-sm flex items-center justify-center gap-2 transition ${
              vehicleType === 'car'
                ? 'text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
            style={
              vehicleType === 'car'
                ? { backgroundColor: 'var(--accent)' }
                : undefined
            }
          >
            <VehicleIcon type="car" size="md" />
            <span>ລົດໃຫຍ່</span>
          </button>
        </div>

        <div className="grid grid-cols-1 gap-2">
          <div>
            <label
              htmlFor="rate-select"
              className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1"
            >
              ອັດຕາຄ່າຝາກ
            </label>
            <select
              id="rate-select"
              value={selectedRateId}
              onChange={(e) => setSelectedRateId(e.target.value)}
              className="w-full min-h-[44px] px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-semibold text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
            >
              {filteredRates.map((r) => (
                <option key={r.id} value={r.id}>
                  {formatKip(r.price)} — {r.label}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 pt-0.5">
            <div className="flex items-center gap-1.5 min-w-0">
              <UserCheck className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">ພະນັກງານ:</span>
              <select
                aria-label="ເລືອກພະນັກງານ"
                value={activeStaff?.id || ''}
                onChange={(e) => setActiveStaff(e.target.value)}
                className="bg-transparent font-semibold text-slate-700 dark:text-slate-200 focus:outline-none truncate"
              >
                {staff.map((s) => (
                  <option key={s.id} value={s.id} className="dark:bg-slate-900">
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
            <span className="font-mono-num font-bold text-slate-900 dark:text-slate-100 shrink-0">
              {selectedRate ? formatKip(selectedRate.price) : ''}
            </span>
          </div>
        </div>
      </div>

      {/* Read-only Lao Yellow License Plate Input Field */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-3 shadow-xs">
        <div className="flex items-center justify-between mb-1.5">
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
            ປ້າຍທະບຽນລົດ (ປ້ອນຜ່ານແປ້ນພິມດ້ານລຸ່ມ)
          </span>
          {plate && (
            <button
              type="button"
              onClick={() => setPlate('')}
              className="text-xs font-semibold text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 flex items-center gap-0.5"
            >
              <X className="w-3.5 h-3.5" />
              ລ້າງ
            </button>
          )}
        </div>

        <div className="relative flex items-center">
          <input
            type="text"
            readOnly
            inputMode="none"
            value={plate}
            placeholder="ກົດປ້ອນປ້າຍທະບຽນ ເຊັ່ນ ລພ 6222"
            aria-label="ປ້າຍທະບຽນລົດ"
            className="w-full min-h-[56px] px-4 rounded-xl bg-[#FACC15] border-2 border-slate-900 text-slate-950 text-center text-2xl font-extrabold tracking-wider placeholder:text-slate-800/45 placeholder:text-sm placeholder:font-semibold focus:outline-none shadow-xs"
          />
        </div>
      </div>

      {/* Custom In-App Keyboard */}
      <CustomKeyboard
        value={plate}
        onChange={setPlate}
        config={settings.keyboard}
      />

      {/* Primary CTA Button: ພິມປີ້ລົດ */}
      <button
        type="button"
        disabled={!plate.trim() || isPrinting}
        onClick={handlePrintTicket}
        className="w-full min-h-[52px] rounded-2xl text-white font-bold text-base flex items-center justify-center gap-2.5 shadow-md disabled:opacity-45 disabled:shadow-none transition active:scale-[0.98]"
        style={{ backgroundColor: 'var(--accent)' }}
      >
        <Printer className="w-5 h-5" />
        <span>ພິມປີ້ລົດ</span>
      </button>

      {/* Success Dialog with Receipt Preview */}
      <SuccessDialog
        open={Boolean(issuedTicket)}
        title="ພິມປີ້ລົດສຳເລັດ"
        message={printFeedback || undefined}
        onClose={() => setIssuedTicket(null)}
      >
        {issuedTicket && (
          <div className="space-y-3">
            <ThermalTicketReceipt
              ticket={issuedTicket}
              shopName={settings.shopName}
              openingHours={settings.openingHours}
              printer={settings.printer}
            />
            <button
              type="button"
              onClick={() => onTriggerBrowserPrint(issuedTicket)}
              className="w-full min-h-[40px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center justify-center gap-1.5"
            >
              <Printer className="w-4 h-4" />
              <span>ສັ່ງພິມຜ່ານເຄື່ອງພິມລະບົບ (Print)</span>
            </button>
          </div>
        )}
      </SuccessDialog>
    </div>
  );
};
