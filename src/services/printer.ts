import { BluetoothPrinterDevice, PaperSize, PrinterSettings, Ticket } from '../types';
import { formatDateShort, formatKip, formatTime } from '../utils/format';

export type PrintTarget =
  | { kind: 'ticket'; ticket: Ticket }
  | { kind: 'test' }
  | {
      kind: 'report';
      title: string;
      dateLabel: string;
      tickets: Ticket[];
    };

export interface PrintResult {
  ok: boolean;
  method: 'bluetooth' | 'browser-print';
  message: string;
}

type BrowserPrintHandler = (target: PrintTarget) => void;

const PRINTER_SERVICE_UUIDS = [
  '000018f0-0000-1000-8000-00805f9b34fb',
  '49535343-fe7d-4ae5-8fa9-9fafd205e455',
  'e7810a71-73ae-499d-8c15-faa9aef0c3f2',
  '0000ff00-0000-1000-8000-00805f9b34fb',
  '0000ffe0-0000-1000-8000-00805f9b34fb',
];

const CHUNK_SIZE = 64; // 20–100 bytes per GATT write packet

class PrinterServiceImpl {
  private activeDevice: BluetoothDevice | null = null;
  private activeCharacteristic: BluetoothRemoteGATTCharacteristic | null = null;
  private browserPrintHandler: BrowserPrintHandler | null = null;

  public registerBrowserPrintHandler(handler: BrowserPrintHandler | null) {
    this.browserPrintHandler = handler;
  }

  public isWebBluetoothSupported(): boolean {
    return typeof navigator !== 'undefined' && 'bluetooth' in navigator;
  }

  public hasLiveConnection(): boolean {
    return Boolean(this.activeDevice?.gatt?.connected && this.activeCharacteristic);
  }

  /**
   * Scan for a real BLE thermal printer via Web Bluetooth API.
   * Returns discovered device info, or throws with a Lao user-facing message.
   */
  public async scanAndConnectBluetooth(): Promise<BluetoothPrinterDevice> {
    if (!this.isWebBluetoothSupported() || !navigator.bluetooth) {
      throw new Error('ບຣາວເຊີນີ້ບໍ່ຮອງຮັບ Web Bluetooth — ຈະໃຊ້ການພິມຜ່ານລະບົບແທນ');
    }

    const device = await navigator.bluetooth.requestDevice({
      acceptAllDevices: true,
      optionalServices: PRINTER_SERVICE_UUIDS,
    });

    const macLike = this.deriveMacLabel(device.id);
    const info: BluetoothPrinterDevice = {
      id: device.id,
      name: device.name || 'Bluetooth Printer',
      mac: macLike,
    };

    if (device.gatt) {
      try {
        const server = await device.gatt.connect();
        const services = await server.getPrimaryServices();
        for (const service of services) {
          const chars = await service.getCharacteristics();
          const writable = chars.find(
            (c) => c.properties.writeWithoutResponse || c.properties.write
          );
          if (writable) {
            this.activeDevice = device;
            this.activeCharacteristic = writable;
            break;
          }
        }
      } catch {
        // Keep discovered metadata even if GATT characteristic probe was blocked
        this.activeDevice = device;
        this.activeCharacteristic = null;
      }
    }

    return info;
  }

  private deriveMacLabel(id: string): string {
    const clean = id.replace(/[^a-fA-F0-9]/g, '').toUpperCase();
    if (clean.length >= 12) {
      return clean.slice(0, 12).match(/.{1,2}/g)!.join(':');
    }
    // Deterministic short hex tag from device id
    let hash = 0;
    for (let i = 0; i < id.length; i++) {
      hash = (hash * 31 + id.charCodeAt(i)) & 0xffffff;
    }
    const hex = hash.toString(16).toUpperCase().padStart(6, '0');
    return `BT:${hex.slice(0, 2)}:${hex.slice(2, 4)}:${hex.slice(4, 6)}`;
  }

  /** Build ESC/POS byte stream for a parking ticket */
  public buildTicketEscPos(
    ticket: Ticket,
    shopName: string,
    openingHours: string,
    settings: PrinterSettings
  ): Uint8Array {
    const lineWidth = settings.paperSize === '80mm' ? 48 : 32;
    const sep = '-'.repeat(lineWidth);
    const bytes: number[] = [];

    const push = (...vals: number[]) => bytes.push(...vals);
    const encoder = new TextEncoder();
    const text = (str: string) => {
      const encoded = encoder.encode(str + '\n');
      encoded.forEach((b) => bytes.push(b));
    };

    // ESC @ (Initialize)
    push(0x1b, 0x40);
    // Center align
    push(0x1b, 0x61, 0x01);
    // Double height + bold for title
    push(0x1b, 0x45, 0x01);
    push(0x1d, 0x21, 0x11);
    text('PARKING TICKET');
    push(0x1d, 0x21, 0x00);
    text(shopName);
    push(0x1b, 0x45, 0x00);
    text(sep);

    // Left align metadata
    push(0x1b, 0x61, 0x00);
    text(`No: ${ticket.ticketNo}`);
    text(`Date: ${formatDateShort(ticket.entryTime)}  In: ${formatTime(ticket.entryTime)}`);
    text(`Staff: ${ticket.staffName}`);
    text(`Gate: ${ticket.station}`);
    text(sep);

    // Center big plate & price
    push(0x1b, 0x61, 0x01);
    push(0x1b, 0x45, 0x01);
    push(0x1d, 0x21, 0x11);
    text(ticket.plate);
    push(0x1d, 0x21, 0x01);
    text(formatKip(ticket.price));
    push(0x1d, 0x21, 0x00);
    push(0x1b, 0x45, 0x00);
    text(sep);

    // Native ESC/POS QR Code (GS ( k)
    const qrBytes = encoder.encode(ticket.ticketNo);
    const storeLen = qrBytes.length + 3;
    const pL = storeLen & 0xff;
    const pH = (storeLen >> 8) & 0xff;
    // Model 2
    push(0x1d, 0x28, 0x6b, 0x04, 0x00, 0x31, 0x41, 0x32, 0x00);
    // Module size
    const modSize = Math.max(4, Math.min(10, Math.round((settings.qrScale / 100) * 6)));
    push(0x1d, 0x28, 0x6b, 0x03, 0x00, 0x31, 0x43, modSize);
    // Error correction M
    push(0x1d, 0x28, 0x6b, 0x03, 0x00, 0x31, 0x45, 0x31);
    // Store data
    push(0x1d, 0x28, 0x6b, pL, pH, 0x31, 0x50, 0x30, ...qrBytes);
    // Print symbol
    push(0x1d, 0x28, 0x6b, 0x03, 0x00, 0x31, 0x51, 0x30);

    text('');
    text(`Open: ${openingHours}`);
    text('Thank you!');
    text('\n\n');

    // Feed and optional auto-cut
    if (settings.cutterMode === 'auto') {
      push(0x1d, 0x56, 0x42, 0x00);
    }

    return new Uint8Array(bytes);
  }

  /** Build ESC/POS byte stream for test print */
  public buildTestEscPos(settings: PrinterSettings, shopName: string): Uint8Array {
    const encoder = new TextEncoder();
    const bytes: number[] = [0x1b, 0x40, 0x1b, 0x61, 0x01, 0x1b, 0x45, 0x01];
    const lineWidth = settings.paperSize === '80mm' ? 48 : 32;
    const content = [
      shopName,
      'EASY PARKING TEST PRINT',
      '-'.repeat(lineWidth),
      `Printer: ${settings.deviceName}`,
      `Paper: ${settings.paperSize}`,
      `Cutter: ${settings.cutterMode === 'auto' ? 'Auto Cut' : 'Manual'}`,
      '-'.repeat(lineWidth),
      'Status: OK',
      '\n\n\n',
    ].join('\n');
    encoder.encode(content).forEach((b) => bytes.push(b));
    if (settings.cutterMode === 'auto') {
      bytes.push(0x1d, 0x56, 0x42, 0x00);
    }
    return new Uint8Array(bytes);
  }

  /** Send raw ESC/POS bytes in 20–100 byte chunks over BLE GATT */
  private async writeEscPosChunks(data: Uint8Array): Promise<void> {
    if (!this.activeCharacteristic) {
      throw new Error('No active Bluetooth GATT characteristic');
    }
    for (let offset = 0; offset < data.length; offset += CHUNK_SIZE) {
      const slice = data.slice(offset, offset + CHUNK_SIZE);
      if (this.activeCharacteristic.properties.writeWithoutResponse && this.activeCharacteristic.writeValueWithoutResponse) {
        await this.activeCharacteristic.writeValueWithoutResponse(slice);
      } else if (this.activeCharacteristic.writeValueWithResponse) {
        await this.activeCharacteristic.writeValueWithResponse(slice);
      } else {
        await this.activeCharacteristic.writeValue(slice);
      }
      await new Promise((r) => setTimeout(r, 25));
    }
  }

  private async printEscPosOrFallback(
    bytes: Uint8Array,
    target: PrintTarget,
    settings: PrinterSettings,
    triggerBrowserPrint = true
  ): Promise<PrintResult> {
    if (settings.connectionType === 'bluetooth' && this.hasLiveConnection()) {
      try {
        await this.writeEscPosChunks(bytes);
        return {
          ok: true,
          method: 'bluetooth',
          message: `ສົ່ງຂໍ້ມູນພິມໄປທີ່ ${settings.deviceName} ສຳເລັດ`,
        };
      } catch {
        // Fall through to browser print fallback
      }
    }

    if (triggerBrowserPrint && this.browserPrintHandler) {
      this.browserPrintHandler(target);
    }

    const reason = !this.isWebBluetoothSupported()
      ? 'ບຣາວເຊີບໍ່ຮອງຮັບ Web Bluetooth — ພິມຜ່ານຮູບແບບໜ້າເຈ້ຍແທນ'
      : settings.connectionType === 'ip'
        ? 'ການພິມຜ່ານ IP/LAN ໂດຍກົງຕ້ອງໃຊ້ Print Bridge — ໃຊ້ການພິມໜ້າເຈ້ຍແທນ'
        : 'ຍັງບໍ່ໄດ້ເຊື່ອມຕໍ່ Bluetooth ຈິງ — ເປີດໜ້າຕ່າງພິມແບບໃບບິນແທນ';

    return {
      ok: true,
      method: 'browser-print',
      message: reason,
    };
  }

  public async printTicket(
    ticket: Ticket,
    shopName: string,
    openingHours: string,
    settings: PrinterSettings,
    autoTriggerBrowserPrint = false
  ): Promise<PrintResult> {
    const bytes = this.buildTicketEscPos(ticket, shopName, openingHours, settings);
    return this.printEscPosOrFallback(
      bytes,
      { kind: 'ticket', ticket },
      settings,
      autoTriggerBrowserPrint
    );
  }

  public async printTest(settings: PrinterSettings, shopName: string): Promise<PrintResult> {
    const bytes = this.buildTestEscPos(settings, shopName);
    return this.printEscPosOrFallback(bytes, { kind: 'test' }, settings, true);
  }

  public async printReport(
    title: string,
    dateLabel: string,
    tickets: Ticket[],
    settings: PrinterSettings
  ): Promise<PrintResult> {
    const encoder = new TextEncoder();
    const lineWidth = settings.paperSize === '80mm' ? 48 : 32;
    const lines = [
      title,
      `Date: ${dateLabel}`,
      `Total: ${tickets.length}`,
      '-'.repeat(lineWidth),
      ...tickets.map(
        (t) =>
          `${t.ticketNo} | ${t.plate} | ${formatKip(t.price + t.penalty)} | ${t.status}`
      ),
      '\n\n',
    ].join('\n');
    const bytes = new Uint8Array([0x1b, 0x40, ...encoder.encode(lines)]);
    return this.printEscPosOrFallback(
      bytes,
      { kind: 'report', title, dateLabel, tickets },
      settings,
      true
    );
  }

  public getPrinterSizeLabel(paperSize: PaperSize): string {
    return paperSize === '58mm' ? '58 mm (32 ຕົວອັກສອນ)' : '80 mm (48 ຕົວອັກສອນ)';
  }
}

export const PrinterService = new PrinterServiceImpl();
