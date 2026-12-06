import React from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { PrinterSettings, Ticket } from '../types';
import { formatDateShort, formatKip, formatTime } from '../utils/format';

interface ThermalTicketReceiptProps {
  ticket: Ticket;
  shopName: string;
  openingHours: string;
  printer: PrinterSettings;
}

/**
 * Thermal receipt preview styled like 58mm (32 chars) or 80mm thermal paper.
 * Scales text, height, and QR size from printer settings.
 */
export const ThermalTicketReceipt: React.FC<ThermalTicketReceiptProps> = ({
  ticket,
  shopName,
  openingHours,
  printer,
}) => {
  const widthClass = printer.paperSize === '80mm' ? 'max-w-[320px]' : 'max-w-[260px]';
  const textScale = printer.textScale / 100;
  const heightScale = printer.heightScale / 100;
  const qrPx = Math.round(104 * (printer.qrScale / 100));

  return (
    <div className={`w-full mx-auto ${widthClass} text-slate-950 select-none`}>
      <div className="h-1.5 w-full thermal-edge-top" />
      <div
        className="bg-white px-4 py-4 shadow-md border-x border-slate-200"
        style={{
          fontSize: `${12 * textScale}px`,
          lineHeight: `${1.45 * heightScale}`,
        }}
      >
        <div className="text-center border-b border-dashed border-slate-400 pb-2.5">
          <div
            className="font-extrabold tracking-tight"
            style={{ fontSize: `${17 * textScale}px` }}
          >
            ປີ້ຝາກລົດ
          </div>
          <div className="font-semibold text-slate-800 mt-0.5">{shopName}</div>
        </div>

        <div className="py-2.5 space-y-1 border-b border-dashed border-slate-400 text-[0.92em]">
          <div className="flex justify-between gap-2">
            <span className="text-slate-600">ເລກທີປີ້:</span>
            <span className="font-mono-num font-bold">{ticket.ticketNo}</span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-slate-600">ວັນທີ:</span>
            <span className="font-mono-num">{formatDateShort(ticket.entryTime)}</span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-slate-600">ເວລາເຂົ້າ:</span>
            <span className="font-mono-num font-semibold">{formatTime(ticket.entryTime)}</span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-slate-600">ພະນັກງານ:</span>
            <span className="truncate">{ticket.staffName}</span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-slate-600">ຈຸດຝາກ:</span>
            <span className="truncate">{ticket.station}</span>
          </div>
        </div>

        <div className="py-3 text-center border-b border-dashed border-slate-400">
          <div className="text-[0.85em] text-slate-600">
            {ticket.vehicleType === 'motorbike' ? 'ລົດຈັກ' : 'ລົດໃຫຍ່'}
          </div>
          <div
            className="font-extrabold tracking-wider my-1"
            style={{ fontSize: `${22 * textScale}px` }}
          >
            {ticket.plate}
          </div>
          <div
            className="font-bold font-mono-num"
            style={{ fontSize: `${16 * textScale}px` }}
          >
            {formatKip(ticket.price)}
          </div>
        </div>

        <div className="pt-3 flex flex-col items-center text-center">
          <QRCodeSVG
            value={ticket.ticketNo}
            size={qrPx}
            level="M"
            bgColor="#FFFFFF"
            fgColor="#0F172A"
          />
          <div className="font-mono-num text-[0.82em] text-slate-600 mt-1.5">
            {ticket.ticketNo}
          </div>
          <div className="mt-2 font-medium text-[0.9em]">
            ເວລາເປີດ-ປິດ {openingHours}
          </div>
          <div className="mt-1 font-semibold text-[0.9em]">
            ຂອບໃຈທີ່ໃຊ້ບໍລິການ
          </div>
        </div>
      </div>
      <div className="h-1.5 w-full thermal-edge-bottom" />
    </div>
  );
};

interface ThermalReportReceiptProps {
  title: string;
  shopName: string;
  dateLabel: string;
  tickets: Ticket[];
  paperSize: PrinterSettings['paperSize'];
}

/**
 * 58mm thermal report receipt ("ລາຍງານ ປະຫວັດການຂາຍ")
 */
export const ThermalReportReceipt: React.FC<ThermalReportReceiptProps> = ({
  title,
  shopName,
  dateLabel,
  tickets,
  paperSize,
}) => {
  const widthClass = paperSize === '80mm' ? 'max-w-[320px]' : 'max-w-[260px]';
  const validTickets = tickets.filter((t) => t.status !== 'cancelled');
  const totalRevenue = validTickets.reduce((sum, t) => sum + t.price + t.penalty, 0);

  return (
    <div className={`w-full mx-auto ${widthClass} text-slate-950 text-[11px] leading-snug`}>
      <div className="h-1.5 w-full thermal-edge-top" />
      <div className="bg-white px-3.5 py-4 shadow-md border-x border-slate-200">
        <div className="text-center border-b border-dashed border-slate-400 pb-2">
          <div className="text-sm font-extrabold">{title}</div>
          <div className="font-semibold mt-0.5">{shopName}</div>
          <div className="text-slate-600 mt-0.5">ວັນທີ: {dateLabel}</div>
        </div>

        <div className="py-2 border-b border-dashed border-slate-400 space-y-0.5">
          <div className="flex justify-between">
            <span>ຈຳນວນປີ້ທັງໝົດ:</span>
            <span className="font-mono-num font-bold">{tickets.length} ຄັນ</span>
          </div>
          <div className="flex justify-between">
            <span>ຍອດລາຍຮັບລວມ:</span>
            <span className="font-mono-num font-bold">{formatKip(totalRevenue)}</span>
          </div>
        </div>

        <div className="divide-y divide-dashed divide-slate-300">
          {tickets.map((t) => {
            const statusText =
              t.status === 'exited'
                ? 'ອອກແລ້ວ'
                : t.status === 'cancelled'
                  ? 'ຍົກເລີກ'
                  : 'ຍັງຝາກ';
            return (
              <div key={t.id} className="py-1.5 space-y-0.5">
                <div className="flex justify-between font-bold">
                  <span className="font-mono-num">{t.ticketNo}</span>
                  <span>{t.plate}</span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>
                    ເຂົ້າ {formatTime(t.entryTime)}
                    {t.exitTime ? ` · ອອກ ${formatTime(t.exitTime)}` : ''}
                  </span>
                  <span>{statusText}</span>
                </div>
                <div className="flex justify-between text-slate-700">
                  <span>{t.staffName}</span>
                  <span className="font-mono-num">
                    {formatKip(t.price)}
                    {t.penalty > 0 ? ` (+${formatKip(t.penalty)})` : ''}
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        <div className="pt-2.5 mt-1 border-t border-dashed border-slate-400 text-center text-[10px] text-slate-600">
          ພິມເມື່ອ {formatDateShort(new Date())} {formatTime(new Date().toISOString())}
        </div>
      </div>
      <div className="h-1.5 w-full thermal-edge-bottom" />
    </div>
  );
};
