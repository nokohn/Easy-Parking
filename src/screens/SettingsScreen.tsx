import React, { useRef, useState } from 'react';
import {
  ArrowLeft,
  Bell,
  Bluetooth,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock,
  Copy,
  Database,
  Download,
  Keyboard,
  Palette,
  Printer,
  QrCode,
  RefreshCw,
  RotateCcw,
  Ruler,
  Sliders,
  Upload,
  Volume2,
  Wifi,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { CustomKeyboard } from '../components/CustomKeyboard';
import { ConfirmDialog, SuccessDialog } from '../components/Dialogs';
import { PWAInstallButton } from '../components/PWAInstallButton';
import { ThermalTicketReceipt } from '../components/ThermalReceipt';
import { NotificationService, NotificationSupportStatus } from '../services/notifications';
import { PrinterService } from '../services/printer';
import { NOTIFICATION_SOUND_OPTIONS, SoundService } from '../services/sound';
import { storageService } from '../services/storage';
import { useParkingStore } from '../store/useParkingStore';
import {
  BluetoothPrinterDevice,
  CutterMode,
  KeyboardLayoutId,
  KeyButtonStyle,
  NotificationSoundId,
  PaperSize,
  PersistedState,
  ThemeMode,
  Ticket,
} from '../types';
import { ACCENT_COLORS, formatDateTimeShort, TAB_BAR_COLORS } from '../utils/format';

type SettingsSubPage =
  | null
  | 'printer-connection'
  | 'paper-size'
  | 'ticket-format'
  | 'appearance'
  | 'keyboard';

interface SettingsScreenProps {
  onToast: (msg: string) => void;
  onTriggerTestPrint: () => void;
  onOpenExitScreen?: () => void;
}

const INITIAL_BT_DEVICES: BluetoothPrinterDevice[] = [
  { id: 'bt-q1-c49e', name: 'Q1 Printer', mac: 'C4:9E:8A:12:4F:0B' },
  { id: 'bt-pos-5802', name: 'POS-5802DD', mac: '00:11:22:33:44:55' },
  { id: 'bt-xp-p300', name: 'Xprinter P300', mac: 'DC:0D:30:9A:11:C2' },
];

const KEY_STYLES: Array<{ id: KeyButtonStyle; label: string }> = [
  { id: 'outline-white', label: 'ຂອບຂາວ' },
  { id: 'soft-green', label: 'ຂຽວອ່ອນ' },
  { id: 'light-grey', label: 'ເທົາອ່ອນ' },
  { id: 'dark', label: 'ໂທນມືດ' },
  { id: 'filled-accent', label: 'ສີຫຼັກເຕັມ' },
];

const OVERDUE_HOUR_PRESETS = [1, 2, 4, 8, 12, 24, 48];

export const SettingsScreen: React.FC<SettingsScreenProps> = ({
  onToast,
  onTriggerTestPrint,
  onOpenExitScreen,
}) => {
  const settings = useParkingStore((s) => s.settings);
  const tickets = useParkingStore((s) => s.tickets);
  const rates = useParkingStore((s) => s.rates);
  const staff = useParkingStore((s) => s.staff);
  const expenses = useParkingStore((s) => s.expenses);
  const dailyCounters = useParkingStore((s) => s.dailyCounters);
  const updateSettings = useParkingStore((s) => s.updateSettings);
  const updatePrinterSettings = useParkingStore((s) => s.updatePrinterSettings);
  const updateKeyboardSettings = useParkingStore((s) => s.updateKeyboardSettings);
  const updateNotificationSettings = useParkingStore((s) => s.updateNotificationSettings);
  const setTheme = useParkingStore((s) => s.setTheme);
  const setAccent = useParkingStore((s) => s.setAccent);
  const resetDemoData = useParkingStore((s) => s.resetDemoData);
  const restoreState = useParkingStore((s) => s.restoreState);

  const [notifPermission, setNotifPermission] = useState<NotificationSupportStatus>(() =>
    NotificationService.getPermissionStatus()
  );
  const [hoursInput, setHoursInput] = useState<string>(
    String(settings.notifications?.maxParkedHours || 24)
  );

  const [subPage, setSubPage] = useState<SettingsSubPage>(null);
  const [devices, setDevices] = useState<BluetoothPrinterDevice[]>(INITIAL_BT_DEVICES);
  const [isScanning, setIsScanning] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);

  // Local draft for Printer Connection subpage so "ບັນທຶກ" commits cleanly
  const [connType, setConnType] = useState(settings.printer.connectionType);
  const [selectedDevId, setSelectedDevId] = useState(settings.printer.selectedDeviceId);
  const [ipAddr, setIpAddr] = useState(settings.printer.ipAddress);
  const [ipPort, setIpPort] = useState(String(settings.printer.ipPort));
  const [cutterMode, setCutterMode] = useState<CutterMode>(settings.printer.cutterMode);

  const [printerSavedOpen, setPrinterSavedOpen] = useState(false);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const [pendingRestore, setPendingRestore] = useState<{
    state: PersistedState;
    exportedAt?: string;
    fileName: string;
  } | null>(null);
  const [keyboardTestText, setKeyboardTestText] = useState('ລພ 6222');

  const PUBLIC_APP_URL = 'https://easy-parking-p8q.pages.dev';
  const [shareUrl, setShareUrl] = useState(PUBLIC_APP_URL);
  const qrWrapRef = useRef<HTMLDivElement | null>(null);
  const restoreInputRef = useRef<HTMLInputElement | null>(null);

  const handleBackupDownload = () => {
    const json = storageService.createBackupPayload({
      tickets,
      rates,
      staff,
      expenses,
      settings,
      dailyCounters,
    });
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const now = new Date();
    const stamp = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
      now.getDate()
    ).padStart(2, '0')}_${String(now.getHours()).padStart(2, '0')}${String(
      now.getMinutes()
    ).padStart(2, '0')}`;
    const a = document.createElement('a');
    a.href = url;
    a.download = `easy-parking-backup-${stamp}.json`;
    a.click();
    URL.revokeObjectURL(url);
    onToast(`ສຳຮອງຂໍ້ມູນ ${tickets.length} ປີ້ ລົງເຄື່ອງແລ້ວ`);
  };

  const handleRestoreFileSelected = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      const text = await file.text();
      const parsed = storageService.parseAndSanitizeBackup(text);
      setPendingRestore({
        state: parsed.state,
        exportedAt: parsed.exportedAt,
        fileName: file.name,
      });
    } catch (err) {
      const msg =
        err instanceof Error && err.message
          ? err.message
          : 'ບໍ່ສາມາດອ່ານໄຟລ໌ສຳຮອງຂໍ້ມູນໄດ້';
      onToast(msg);
    }
  };

  const handleCopyShareUrl = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      onToast('ສຳເນົາລິ້ງແລ້ວ');
    } catch {
      onToast(shareUrl);
    }
  };

  const handleDownloadQrPng = () => {
    const svg = qrWrapRef.current?.querySelector('svg');
    if (!svg) return;
    const serialized = new XMLSerializer().serializeToString(svg);
    const img = new Image();
    const svgBlob = new Blob([serialized], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(svgBlob);
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = 512;
      canvas.height = 512;
      const ctx = canvas.getContext('2d')!;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, 512, 512);
      ctx.drawImage(img, 36, 36, 440, 440);
      URL.revokeObjectURL(url);
      const a = document.createElement('a');
      a.href = canvas.toDataURL('image/png');
      a.download = 'easy-parking-qr.png';
      a.click();
      onToast('ດາວໂຫຼດຮູບ QR Code ແລ້ວ');
    };
    img.src = url;
  };

  const sampleTicket: Ticket = {
    id: 'preview-ticket',
    ticketNo: '261206-0001',
    plate: 'ລພ 6222',
    vehicleType: 'car',
    rateId: 'rate-car-std',
    rateLabel: 'ລົດໃຫຍ່ ທົ່ວໄປ',
    price: 15000,
    penalty: 0,
    status: 'parked',
    entryTime: new Date().toISOString(),
    staffId: 'staff-1',
    staffName: 'ທ້າວ ສົມຊາຍ',
    station: settings.stationName,
  };

  const openPrinterConnection = () => {
    setConnType(settings.printer.connectionType);
    setSelectedDevId(settings.printer.selectedDeviceId);
    setIpAddr(settings.printer.ipAddress);
    setIpPort(String(settings.printer.ipPort));
    setCutterMode(settings.printer.cutterMode);
    setScanError(null);
    setSubPage('printer-connection');
  };

  const handleScanBluetooth = async () => {
    setIsScanning(true);
    setScanError(null);
    try {
      const discovered = await PrinterService.scanAndConnectBluetooth();
      setDevices((prev) => {
        const exists = prev.some((d) => d.id === discovered.id);
        return exists ? prev : [discovered, ...prev];
      });
      setSelectedDevId(discovered.id);
      onToast(`ພົບເຄື່ອງພິມ ${discovered.name}`);
    } catch (err) {
      const msg =
        err instanceof Error && err.message
          ? err.message
          : 'ການຄົ້ນຫາ Bluetooth ຖືກຍົກເລີກ ຫຼື ອຸປະກອນບໍ່ຮອງຮັບ';
      setScanError(msg);
    } finally {
      setIsScanning(false);
    }
  };

  const handleSavePrinter = () => {
    const dev = devices.find((d) => d.id === selectedDevId) || devices[0];
    updatePrinterSettings({
      connectionType: connType,
      selectedDeviceId: dev.id,
      deviceName: dev.name,
      deviceMac: dev.mac,
      ipAddress: ipAddr.trim() || '192.168.1.100',
      ipPort: Math.max(1, Number(ipPort) || 9100),
      cutterMode,
    });
    setPrinterSavedOpen(true);
  };

  const handleTestPrinter = async () => {
    const dev = devices.find((d) => d.id === selectedDevId) || devices[0];
    const testCfg = {
      ...settings.printer,
      connectionType: connType,
      selectedDeviceId: dev.id,
      deviceName: dev.name,
      deviceMac: dev.mac,
      ipAddress: ipAddr,
      ipPort: Number(ipPort) || 9100,
      cutterMode,
    };
    const res = await PrinterService.printTest(testCfg, settings.shopName);
    if (res.method === 'browser-print') {
      onTriggerTestPrint();
    }
    onToast(res.message);
  };

  const currentAccentLabel =
    ACCENT_COLORS.find((a) => a.id === settings.accent)?.label || 'ຂຽວ';
  const currentThemeLabel =
    settings.theme === 'light'
      ? 'ແຈ້ງ (Light)'
      : settings.theme === 'dark'
        ? 'ມືດ (Dark)'
        : 'ຕາມລະບົບ';

  // Main Settings Menu
  if (!subPage) {
    const printerSummary =
      settings.printer.connectionType === 'bluetooth'
        ? `Bluetooth: ${settings.printer.deviceName} · ${settings.printer.deviceMac.slice(0, 5)}`
        : `IP/LAN: ${settings.printer.ipAddress}:${settings.printer.ipPort}`;

    return (
      <div className="px-4 py-4 space-y-5 pb-24">
        {/* a) ເຄື່ອງພິມ ແລະ ປີ້ */}
        <section className="space-y-2">
          <h2 className="text-xs font-bold text-slate-500 dark:text-slate-400 px-1">
            ເຄື່ອງພິມ ແລະ ປີ້
          </h2>
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800 overflow-hidden shadow-xs">
            <button
              type="button"
              onClick={openPrinterConnection}
              className="w-full flex items-center justify-between gap-3 px-4 py-3.5 text-left hover:bg-slate-50 dark:hover:bg-slate-800/60"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                  style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-soft-text)' }}
                >
                  <Bluetooth className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    ການເຊື່ອມຕໍ່ເຄື່ອງພິມ
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                    {printerSummary}
                  </div>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
            </button>

            <button
              type="button"
              onClick={() => setSubPage('paper-size')}
              className="w-full flex items-center justify-between gap-3 px-4 py-3.5 text-left hover:bg-slate-50 dark:hover:bg-slate-800/60"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                  style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-soft-text)' }}
                >
                  <Ruler className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    ຂະໜາດເຈ້ຍ
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    {settings.printer.paperSize === '58mm'
                      ? '58 mm (32 ຕົວອັກສອນ)'
                      : '80 mm (48 ຕົວອັກສອນ)'}
                  </div>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
            </button>

            <button
              type="button"
              onClick={() => setSubPage('ticket-format')}
              className="w-full flex items-center justify-between gap-3 px-4 py-3.5 text-left hover:bg-slate-50 dark:hover:bg-slate-800/60"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                  style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-soft-text)' }}
                >
                  <Sliders className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    ຮູບແບບປີ້
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    ຕົວອັກສອນ {settings.printer.textScale}% · QR {settings.printer.qrScale}%
                  </div>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
            </button>

            <div className="w-full flex items-center justify-between gap-3 px-4 py-3.5">
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                  style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-soft-text)' }}
                >
                  <Printer className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    ພິມປີ້ອັດຕະໂນມັດ (Auto-Print on Entry)
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    {settings.printer.autoPrintOnEntry
                      ? 'ເປີດ: ເປີດໜ້າຕ່າງພິມທັນທີຫຼັງອອກປີ້ລົດສຳເລັດ'
                      : 'ປິດ: ກົດສັ່ງພິມເອງໃນໜ້າຕ່າງໃບບິນ'}
                  </div>
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={Boolean(settings.printer.autoPrintOnEntry)}
                aria-label="ພິມປີ້ອັດຕະໂນມັດ (Auto-Print on Entry)"
                onClick={() => {
                  const next = !settings.printer.autoPrintOnEntry;
                  updatePrinterSettings({ autoPrintOnEntry: next });
                  onToast(
                    next
                      ? 'ເປີດພິມປີ້ອັດຕະໂນມັດແລ້ວ'
                      : 'ປິດພິມປີ້ອັດຕະໂນມັດແລ້ວ'
                  );
                }}
                className="min-w-[52px] min-h-[44px] flex items-center justify-end shrink-0"
              >
                <span
                  className={`relative inline-flex h-7 w-12 items-center rounded-full transition-colors ${
                    settings.printer.autoPrintOnEntry
                      ? ''
                      : 'bg-slate-300 dark:bg-slate-700'
                  }`}
                  style={
                    settings.printer.autoPrintOnEntry
                      ? { backgroundColor: 'var(--accent)' }
                      : undefined
                  }
                >
                  <span
                    className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition-transform ${
                      settings.printer.autoPrintOnEntry ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </span>
              </button>
            </div>
          </div>
        </section>

        {/* b) ການແຈ້ງເຕືອນ PWA (Push Notification) */}
        <section className="space-y-2">
          <h2 className="text-xs font-bold text-slate-500 dark:text-slate-400 px-1 flex items-center gap-1.5">
            <Bell className="w-3.5 h-3.5" />
            <span>ການແຈ້ງເຕືອນ PWA (Push Notification)</span>
          </h2>
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800 overflow-hidden shadow-xs">
            {/* Enable/Disable Push Notification */}
            <div className="w-full flex items-center justify-between gap-3 px-4 py-3.5">
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                  style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-soft-text)' }}
                >
                  <Bell className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    ແຈ້ງເຕືອນລົດຈອດເກີນເວລາ
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    {settings.notifications?.enabled
                      ? notifPermission === 'granted'
                        ? `ເປີດ Push Notification — ເກີນ ${settings.notifications.maxParkedHours} ຊົ່ວໂມງ`
                        : notifPermission === 'denied'
                          ? 'ເປີດແຈ້ງເຕືອນໃນແອັບ (ບຣາວເຊີປິດສິດ Push)'
                          : `ເປີດໃຊ້ງານ — ເກີນ ${settings.notifications.maxParkedHours} ຊົ່ວໂມງ`
                      : 'ປິດ: ກົດເປີດເພື່ອແຈ້ງເຕືອນທັນທີເມື່ອຈອດເກີນກຳນົດ'}
                  </div>
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={Boolean(settings.notifications?.enabled)}
                aria-label="ແຈ້ງເຕືອນລົດຈອດເກີນເວລາ"
                onClick={async () => {
                  const next = !settings.notifications?.enabled;
                  if (next) {
                    const perm = await NotificationService.requestPermission();
                    setNotifPermission(perm);
                    NotificationService.clearNotifiedHistory();
                    updateNotificationSettings({ enabled: true });
                    if (perm === 'granted') {
                      onToast('ເປີດການແຈ້ງເຕືອນ Push Notification ແລ້ວ');
                    } else if (perm === 'denied') {
                      onToast('ເປີດແຈ້ງເຕືອນໃນແອັບແລ້ວ (ກະລຸນາອະນຸຍາດສິດໃນບຣາວເຊີ)');
                    } else {
                      onToast('ເປີດການແຈ້ງເຕືອນແລ້ວ');
                    }
                  } else {
                    updateNotificationSettings({ enabled: false });
                    onToast('ປິດການແຈ້ງເຕືອນລົດຈອດເກີນເວລາແລ້ວ');
                  }
                }}
                className="min-w-[52px] min-h-[44px] flex items-center justify-end shrink-0"
              >
                <span
                  className={`relative inline-flex h-7 w-12 items-center rounded-full transition-colors ${
                    settings.notifications?.enabled
                      ? ''
                      : 'bg-slate-300 dark:bg-slate-700'
                  }`}
                  style={
                    settings.notifications?.enabled
                      ? { backgroundColor: 'var(--accent)' }
                      : undefined
                  }
                >
                  <span
                    className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition-transform ${
                      settings.notifications?.enabled ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </span>
              </button>
            </div>

            {/* Max parked hours configuration */}
            <div className="px-4 py-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-200">
                  <Clock className="w-4 h-4 text-slate-400" />
                  <span>ກຳນົດເວລາຈອດສູງສຸດ (ຊົ່ວໂມງ)</span>
                </div>
                <span
                  className="text-xs font-mono-num font-bold px-2 py-0.5 rounded-lg"
                  style={{
                    backgroundColor: 'var(--accent-soft)',
                    color: 'var(--accent-soft-text)',
                  }}
                >
                  {settings.notifications?.maxParkedHours || 24} ຊມ.
                </span>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {OVERDUE_HOUR_PRESETS.map((h) => {
                  const active = (settings.notifications?.maxParkedHours || 24) === h;
                  return (
                    <button
                      key={h}
                      type="button"
                      onClick={() => {
                        setHoursInput(String(h));
                        NotificationService.clearNotifiedHistory();
                        updateNotificationSettings({ maxParkedHours: h });
                        onToast(`ຕັ້ງເວລາແຈ້ງເຕືອນເປັນ ${h} ຊົ່ວໂມງແລ້ວ`);
                      }}
                      className={`min-h-[36px] px-2.5 rounded-xl text-xs font-bold border transition ${
                        active
                          ? 'text-white border-transparent shadow-xs'
                          : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700'
                      }`}
                      style={active ? { backgroundColor: 'var(--accent)' } : undefined}
                    >
                      {h} ຊມ.
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min={1}
                  max={720}
                  value={hoursInput}
                  onChange={(e) => setHoursInput(e.target.value)}
                  onBlur={() => {
                    const parsed = Math.max(1, Math.min(720, Math.round(Number(hoursInput) || 24)));
                    setHoursInput(String(parsed));
                    if (parsed !== settings.notifications?.maxParkedHours) {
                      NotificationService.clearNotifiedHistory();
                      updateNotificationSettings({ maxParkedHours: parsed });
                    }
                  }}
                  aria-label="ກຳນົດເວລາເປັນຊົ່ວໂມງ"
                  className="w-24 min-h-[40px] px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono-num text-sm font-bold text-slate-900 dark:text-slate-100"
                />
                <span className="text-xs text-slate-500 dark:text-slate-400">ຊົ່ວໂມງ</span>
                <button
                  type="button"
                  onClick={() => {
                    const parsed = Math.max(1, Math.min(720, Math.round(Number(hoursInput) || 24)));
                    setHoursInput(String(parsed));
                    NotificationService.clearNotifiedHistory();
                    updateNotificationSettings({ maxParkedHours: parsed });
                    onToast(`ບັນທຶກເວລາແຈ້ງເຕືອນ ${parsed} ຊົ່ວໂມງແລ້ວ`);
                  }}
                  className="ml-auto min-h-[40px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  ນຳໃຊ້
                </button>
              </div>

              {/* Permission status + Test Push button */}
              <div className="pt-1 flex flex-col gap-2">
                <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                  <span>
                    ສະຖານະສິດ:{' '}
                    <strong className="text-slate-700 dark:text-slate-200">
                      {notifPermission === 'granted'
                        ? 'ອະນຸຍາດແລ້ວ (PWA Ready)'
                        : notifPermission === 'denied'
                          ? 'ຖືກບລັອກໃນບຣາວເຊີ'
                          : notifPermission === 'default'
                            ? 'ຍັງບໍ່ໄດ້ຂໍສິດ'
                            : 'ບໍ່ຮອງຮັບໃນບຣາວເຊີນີ້'}
                    </strong>
                  </span>
                </div>

                {NotificationService.isIOSBrowserTab() && (
                  <div className="rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 p-2.5 text-[11px] text-amber-800 dark:text-amber-300 leading-relaxed">
                    ສຳລັບ iPhone / iPad: ກະລຸນາຕິດຕັ້ງແອັບຜ່ານ <strong>Share → Add to Home Screen</strong> ແລ້ວເປີດຈາກໜ້າຈໍຫຼັກເພື່ອຮັບ Push Notification.
                  </div>
                )}

                <button
                  type="button"
                  onClick={async () => {
                    const perm = await NotificationService.requestPermission();
                    setNotifPermission(perm);
                    if (perm !== 'granted') {
                      onToast(
                        perm === 'denied'
                          ? 'ບຣາວເຊີປິດສິດ Push Notification — ກະລຸນາອະນຸຍາດໃນຕັ້ງຄ່າເວັບ'
                          : 'ບໍ່ສາມາດສົ່ງ Push Notification ໄດ້ໃນຂະນະນີ້'
                      );
                      return;
                    }
                    const threshold = settings.notifications?.maxParkedHours || 24;
                    const cutoffMs = threshold * 60 * 60 * 1000;
                    const overdueCount = tickets.filter(
                      (t) =>
                        t.status === 'parked' &&
                        Date.now() - new Date(t.entryTime).getTime() >= cutoffMs
                    ).length;

                    const ok = await NotificationService.sendTestNotification({
                      shopName: settings.shopName,
                      maxParkedHours: threshold,
                      overdueCount,
                      onClick: onOpenExitScreen,
                    });
                    void SoundService.play(settings.notifications?.overdueSound || 'none');
                    onToast(
                      ok
                        ? 'ສົ່ງ Push Notification ທົດສອບແລ້ວ'
                        : 'ບໍ່ສາມາດສະແດງ Notification ໃນອຸປະກອນນີ້'
                    );
                  }}
                  className="w-full min-h-[42px] rounded-xl text-xs font-bold text-white flex items-center justify-center gap-1.5 shadow-xs transition active:scale-[0.98]"
                  style={{ backgroundColor: 'var(--accent)' }}
                >
                  <Bell className="w-4 h-4" />
                  <span>
                    {notifPermission === 'granted'
                      ? 'ທົດສອບສົ່ງ Push Notification'
                      : 'ອະນຸຍາດ ແລະ ທົດສອບ Push Notification'}
                  </span>
                </button>
              </div>
            </div>

            {/* Notification Sound Settings */}
            <div className="px-4 py-3.5 space-y-3">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-200">
                <Volume2 className="w-4 h-4 text-slate-400 shrink-0" />
                <span>ສຽງແຈ້ງເຕືອນ (Notification Sound)</span>
              </div>

              {/* Sound for overdue vehicles */}
              <div className="space-y-1.5">
                <label
                  htmlFor="overdue-sound-select"
                  className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400"
                >
                  ເມື່ອມີລົດຈອດເກີນເວລາ
                </label>
                <div className="flex items-center gap-2">
                  <select
                    id="overdue-sound-select"
                    value={settings.notifications?.overdueSound || 'alert'}
                    onChange={(e) => {
                      const sound = e.target.value as NotificationSoundId;
                      updateNotificationSettings({ overdueSound: sound });
                      void SoundService.play(sound);
                      const label =
                        NOTIFICATION_SOUND_OPTIONS.find((o) => o.id === sound)?.label || sound;
                      onToast(`ຕັ້ງສຽງລົດເກີນເວລາ: ${label}`);
                    }}
                    className="flex-1 min-h-[40px] px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-900 dark:text-slate-100"
                  >
                    {NOTIFICATION_SOUND_OPTIONS.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => {
                      const sound = settings.notifications?.overdueSound || 'alert';
                      if (sound === 'none') {
                        onToast('ປິດສຽງແຈ້ງເຕືອນລົດເກີນເວລາຢູ່');
                      } else {
                        void SoundService.play(sound);
                      }
                    }}
                    aria-label="ທົດສອບສຽງລົດຈອດເກີນເວລາ"
                    className="min-h-[40px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1 shrink-0 hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                    <span>ຟັງ</span>
                  </button>
                </div>
              </div>

              {/* Sound for new vehicle entry */}
              <div className="space-y-1.5">
                <label
                  htmlFor="entry-sound-select"
                  className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400"
                >
                  ເມື່ອມີລາຍການລົດໃໝ່ (ຂາຍປີ້)
                </label>
                <div className="flex items-center gap-2">
                  <select
                    id="entry-sound-select"
                    value={settings.notifications?.entrySound || 'chime'}
                    onChange={(e) => {
                      const sound = e.target.value as NotificationSoundId;
                      updateNotificationSettings({ entrySound: sound });
                      void SoundService.play(sound);
                      const label =
                        NOTIFICATION_SOUND_OPTIONS.find((o) => o.id === sound)?.label || sound;
                      onToast(`ຕັ້ງສຽງລາຍການລົດໃໝ່: ${label}`);
                    }}
                    className="flex-1 min-h-[40px] px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-900 dark:text-slate-100"
                  >
                    {NOTIFICATION_SOUND_OPTIONS.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => {
                      const sound = settings.notifications?.entrySound || 'chime';
                      if (sound === 'none') {
                        onToast('ປິດສຽງລາຍການລົດໃໝ່ຢູ່');
                      } else {
                        void SoundService.play(sound);
                      }
                    }}
                    aria-label="ທົດສອບສຽງລາຍການລົດໃໝ່"
                    className="min-h-[40px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1 shrink-0 hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                    <span>ຟັງ</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* c & d) ໜ້າຕາແອັບ ແລະ ແປ້ນພິມ */}
        <section className="space-y-2">
          <h2 className="text-xs font-bold text-slate-500 dark:text-slate-400 px-1">
            ໜ້າຕາແອັບ ແລະ ແປ້ນພິມ
          </h2>
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800 overflow-hidden shadow-xs">
            <button
              type="button"
              onClick={() => setSubPage('appearance')}
              className="w-full flex items-center justify-between gap-3 px-4 py-3.5 text-left hover:bg-slate-50 dark:hover:bg-slate-800/60"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                  style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-soft-text)' }}
                >
                  <Palette className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    ໜ້າຕາແອັບ
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                    {currentThemeLabel} · ສີ{currentAccentLabel}
                  </div>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
            </button>

            <button
              type="button"
              onClick={() => setSubPage('keyboard')}
              className="w-full flex items-center justify-between gap-3 px-4 py-3.5 text-left hover:bg-slate-50 dark:hover:bg-slate-800/60"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                  style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-soft-text)' }}
                >
                  <Keyboard className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    ແປ້ນພິມຂາຍປີ້
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    ແບບທີ {settings.keyboard.layout} ·{' '}
                    {KEY_STYLES.find((k) => k.id === settings.keyboard.keyStyle)?.label}
                  </div>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
            </button>
          </div>
        </section>

        {/* Shop Info & Offline App */}
        <section className="space-y-2">
          <h2 className="text-xs font-bold text-slate-500 dark:text-slate-400 px-1">
            ຂໍ້ມູນສະຖານທີ່ ແລະ ລະບົບ
          </h2>
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4 space-y-3 shadow-xs">
            <div>
              <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1">
                ຊື່ຮ້ານ / ລານຈອດລົດ
              </label>
              <input
                type="text"
                value={settings.shopName}
                onChange={(e) => updateSettings({ shopName: e.target.value })}
                className="w-full min-h-[40px] px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-semibold text-slate-900 dark:text-slate-100"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1">
                ຊື່ຈຸດບໍລິການ (ປະຕູ)
              </label>
              <input
                type="text"
                value={settings.stationName}
                onChange={(e) => updateSettings({ stationName: e.target.value })}
                className="w-full min-h-[40px] px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-semibold text-slate-900 dark:text-slate-100"
              />
            </div>

            <PWAInstallButton />

            <button
              type="button"
              onClick={() => setConfirmResetOpen(true)}
              className="w-full min-h-[42px] rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 flex items-center justify-center gap-1.5"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>ຣີເຊັດຂໍ້ມູນຕົວຢ່າງ (Demo)</span>
            </button>
          </div>
        </section>

        {/* Backup & Restore JSON */}
        <section className="space-y-2">
          <h2 className="text-xs font-bold text-slate-500 dark:text-slate-400 px-1 flex items-center gap-1.5">
            <Database className="w-3.5 h-3.5" />
            <span>ສຳຮອງ ແລະ ກູ້ຄືນຂໍ້ມູນ (Backup & Restore)</span>
          </h2>
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4 space-y-3 shadow-xs">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-500 dark:text-slate-400">ຖານຂໍ້ມູນປັດຈຸບັນ</span>
              <span className="font-mono-num font-bold text-slate-900 dark:text-slate-100">
                {tickets.length} ປີ້ · {expenses.length} ລາຍຈ່າຍ
              </span>
            </div>

            <input
              ref={restoreInputRef}
              type="file"
              accept=".json,application/json"
              onChange={(e) => void handleRestoreFileSelected(e)}
              className="hidden"
              aria-label="ເລືອກໄຟລ໌ JSON ສຳລັບນຳເຂົ້າຂໍ້ມູນ"
            />

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handleBackupDownload}
                className="min-h-[44px] rounded-xl text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-xs transition active:scale-[0.98]"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                <Download className="w-4 h-4 shrink-0" />
                <span>ສຳຮອງຂໍ້ມູນ</span>
              </button>

              <button
                type="button"
                onClick={() => restoreInputRef.current?.click()}
                className="min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold text-slate-800 dark:text-slate-100 flex items-center justify-center gap-1.5 hover:bg-slate-100 dark:hover:bg-slate-700 transition active:scale-[0.98]"
              >
                <Upload className="w-4 h-4 shrink-0" />
                <span>ນຳເຂົ້າຂໍ້ມູນ</span>
              </button>
            </div>

            <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
              ດາວໂຫຼດຂໍ້ມູນປີ້ລົດ, ລາຍຈ່າຍ ແລະ ການຕັ້ງຄ່າທັງໝົດເປັນໄຟລ໌ JSON ເພື່ອເກັບຮັກສາ ຫຼື ຍ້າຍໄປໃຊ້ໃນເຄື່ອງອື່ນ.
            </p>
          </div>
        </section>

        {/* Link & QR Code for opening/sharing the app */}
        <section className="space-y-2">
          <h2 className="text-xs font-bold text-slate-500 dark:text-slate-400 px-1 flex items-center gap-1.5">
            <QrCode className="w-3.5 h-3.5" />
            <span>ລິ້ງ ແລະ QR Code ເປີດແອັບ</span>
          </h2>
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4 space-y-3 shadow-xs">
            <div className="flex flex-col items-center text-center space-y-2.5">
              <div
                ref={qrWrapRef}
                className="p-3 rounded-2xl bg-white border border-slate-200 shadow-xs"
              >
                <QRCodeSVG
                  value={shareUrl || PUBLIC_APP_URL}
                  size={176}
                  level="M"
                  bgColor="#FFFFFF"
                  fgColor="#0F172A"
                />
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                ສະແກນ QR Code ດ້ວຍກ້ອງມືຖືເພື່ອເປີດ Easy Parking
              </div>
            </div>

            <input
              type="url"
              value={shareUrl}
              onChange={(e) => setShareUrl(e.target.value)}
              aria-label="ລິ້ງເວັບແອັບ"
              className="w-full min-h-[40px] px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono-num text-slate-900 dark:text-slate-100"
            />

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => void handleCopyShareUrl()}
                className="min-h-[42px] rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center justify-center gap-1.5"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>ສຳເນົາລິ້ງ</span>
              </button>
              <button
                type="button"
                onClick={handleDownloadQrPng}
                className="min-h-[42px] rounded-xl text-white text-xs font-bold flex items-center justify-center gap-1.5"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                <Download className="w-3.5 h-3.5" />
                <span>ດາວໂຫຼດ QR</span>
              </button>
            </div>
          </div>
        </section>

        <ConfirmDialog
          open={confirmResetOpen}
          title="ຣີເຊັດຂໍ້ມູນຕົວຢ່າງ?"
          message="ຂໍ້ມູນປີ້ ແລະ ລາຍຈ່າຍທັງໝົດຈະກັບຄືນສູ່ຄ່າເລີ່ມຕົ້ນ."
          confirmLabel="ຣີເຊັດ"
          cancelLabel="ຍົກເລີກ"
          destructive
          onConfirm={() => {
            resetDemoData();
            setConfirmResetOpen(false);
            onToast('ຣີເຊັດຂໍ້ມູນສຳເລັດ');
          }}
          onCancel={() => setConfirmResetOpen(false)}
        />

        <ConfirmDialog
          open={Boolean(pendingRestore)}
          title="ຢືນຢັນການນຳເຂົ້າຂໍ້ມູນ (Restore)?"
          message={
            pendingRestore
              ? `ໄຟລ໌ "${pendingRestore.fileName}" ມີ ${pendingRestore.state.tickets.length} ປີ້ ແລະ ${pendingRestore.state.expenses.length} ລາຍຈ່າຍ${
                  pendingRestore.exportedAt
                    ? ` (ສຳຮອງເມື່ອ ${formatDateTimeShort(pendingRestore.exportedAt)})`
                    : ''
                }. ຂໍ້ມູນປັດຈຸບັນຈະຖືກແທນທີ່ດ້ວຍຂໍ້ມູນຈາກໄຟລ໌ນີ້.`
              : undefined
          }
          confirmLabel="ຢືນຢັນນຳເຂົ້າ"
          cancelLabel="ຍົກເລີກ"
          onConfirm={() => {
            if (!pendingRestore) return;
            const restored = pendingRestore.state;
            restoreState(restored);
            NotificationService.clearNotifiedHistory();
            setHoursInput(String(restored.settings.notifications?.maxParkedHours || 24));
            setPendingRestore(null);
            onToast(`ກູ້ຄືນຂໍ້ມູນ ${restored.tickets.length} ປີ້ ສຳເລັດ`);
          }}
          onCancel={() => setPendingRestore(null)}
        />
      </div>
    );
  }

  // Subpage wrapper
  const subPageTitles: Record<Exclude<SettingsSubPage, null>, string> = {
    'printer-connection': 'ການເຊື່ອມຕໍ່ເຄື່ອງພິມ',
    'paper-size': 'ຂະໜາດເຈ້ຍ',
    'ticket-format': 'ຮູບແບບປີ້',
    appearance: 'ໜ້າຕາແອັບ',
    keyboard: 'ແປ້ນພິມຂາຍປີ້',
  };

  return (
    <div className="px-4 py-3 space-y-4 pb-24">
      <button
        type="button"
        onClick={() => setSubPage(null)}
        className="min-h-[40px] px-2.5 -ml-2 rounded-xl flex items-center gap-1.5 text-sm font-bold text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>{subPageTitles[subPage]}</span>
      </button>

      {/* 4b: ການເຊື່ອມຕໍ່ເຄື່ອງພິມ */}
      {subPage === 'printer-connection' && (
        <div className="space-y-4">
          {/* Tabs: Bluetooth / IP/LAN */}
          <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-200/70 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => setConnType('bluetooth')}
              className={`min-h-[42px] rounded-lg text-sm font-semibold flex items-center justify-center gap-1.5 transition ${
                connType === 'bluetooth'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              <Bluetooth className="w-4 h-4" />
              <span>Bluetooth</span>
            </button>
            <button
              type="button"
              onClick={() => setConnType('ip')}
              className={`min-h-[42px] rounded-lg text-sm font-semibold flex items-center justify-center gap-1.5 transition ${
                connType === 'ip'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              <Wifi className="w-4 h-4" />
              <span>IP/LAN</span>
            </button>
          </div>

          {connType === 'bluetooth' ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
                  ອຸປະກອນ Bluetooth
                </span>
                <button
                  type="button"
                  disabled={isScanning}
                  onClick={() => void handleScanBluetooth()}
                  className="min-h-[36px] px-3 rounded-xl text-xs font-semibold text-white flex items-center gap-1.5 disabled:opacity-50"
                  style={{ backgroundColor: 'var(--accent)' }}
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isScanning ? 'animate-spin' : ''}`} />
                  <span>{isScanning ? 'ກຳລັງຄົ້ນຫາ...' : 'ຄົ້ນຫາໃໝ່'}</span>
                </button>
              </div>

              {scanError && (
                <div className="rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 p-3 text-xs text-amber-800 dark:text-amber-300">
                  {scanError}
                </div>
              )}

              <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
                {devices.map((dev) => {
                  const selected = selectedDevId === dev.id;
                  return (
                    <button
                      key={dev.id}
                      type="button"
                      onClick={() => setSelectedDevId(dev.id)}
                      className="w-full px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/60"
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-slate-900 dark:text-slate-100">
                          {dev.name}
                        </div>
                        <div className="text-xs font-mono-num text-slate-500 dark:text-slate-400">
                          {dev.mac}
                        </div>
                      </div>
                      {selected && (
                        <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="rounded-xl bg-slate-100 dark:bg-slate-800/70 p-3 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                ໝາຍເຫດ: ສຳລັບຜູ້ໃຊ້ Android ຕ້ອງຈັບຄູ່ (Pair) ເຄື່ອງພິມໃນການຕັ້ງຄ່າ Bluetooth ຂອງລະບົບກ່ອນ ຈຶ່ງຈະເຊື່ອມຕໍ່ໄດ້.
              </div>
            </div>
          ) : (
            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4 space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
                  IP Address ຂອງເຄື່ອງພິມ
                </label>
                <input
                  type="text"
                  value={ipAddr}
                  onChange={(e) => setIpAddr(e.target.value)}
                  placeholder="192.168.1.100"
                  className="w-full min-h-[42px] px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono-num text-sm text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
                  Port (ຄ່າເລີ່ມຕົ້ນ 9100)
                </label>
                <input
                  type="number"
                  value={ipPort}
                  onChange={(e) => setIpPort(e.target.value)}
                  className="w-full min-h-[42px] px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono-num text-sm text-slate-900 dark:text-slate-100"
                />
              </div>
            </div>
          )}

          {/* Cutter mode dropdown */}
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4">
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">
              ຮູບແບບການຕັດເຈ້ຍ (Cutter Mode)
            </label>
            <select
              value={cutterMode}
              onChange={(e) => setCutterMode(e.target.value as CutterMode)}
              className="w-full min-h-[42px] px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-semibold text-slate-900 dark:text-slate-100"
            >
              <option value="auto">ຕັດເຈ້ຍອັດຕະໂນມັດ (Auto Cut)</option>
              <option value="manual">ຈີກດ້ວຍມື (Manual Tear)</option>
            </select>
          </div>

          <div className="grid grid-cols-2 gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => void handleTestPrinter()}
              className="min-h-[48px] rounded-2xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-bold text-sm text-slate-800 dark:text-slate-100 flex items-center justify-center gap-2"
            >
              <Printer className="w-4 h-4" />
              <span>ທົດສອບ</span>
            </button>
            <button
              type="button"
              onClick={handleSavePrinter}
              className="min-h-[48px] rounded-2xl text-white font-bold text-sm"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              ບັນທຶກ
            </button>
          </div>

          <SuccessDialog
            open={printerSavedOpen}
            title="ບັນທຶກເຄື່ອງພິມແລ້ວ"
            message={`ເລືອກໃຊ້ ${
              connType === 'bluetooth'
                ? devices.find((d) => d.id === selectedDevId)?.name || 'Bluetooth'
                : `${ipAddr}:${ipPort}`
            }`}
            onClose={() => setPrinterSavedOpen(false)}
          />
        </div>
      )}

      {/* Paper Size */}
      {subPage === 'paper-size' && (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
          {(
            [
              { id: '58mm', title: '58 mm', desc: 'ເຈ້ຍຄວາມຮ້ອນມາດຕະຖານພົກພາ (32 ຕົວອັກສອນ)' },
              { id: '80mm', title: '80 mm', desc: 'ເຈ້ຍຄວາມຮ້ອນຂະໜາດໃຫຍ່ (48 ຕົວອັກສອນ)' },
            ] as Array<{ id: PaperSize; title: string; desc: string }>
          ).map((opt) => {
            const active = settings.printer.paperSize === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  updatePrinterSettings({ paperSize: opt.id });
                  onToast(`ຕັ້ງຂະໜາດເຈ້ຍ ${opt.title} ແລ້ວ`);
                }}
                className="w-full px-4 py-4 flex items-center justify-between text-left"
              >
                <div>
                  <div className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    {opt.title}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">{opt.desc}</div>
                </div>
                {active && <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />}
              </button>
            );
          })}
        </div>
      )}

      {/* Ticket Format */}
      {subPage === 'ticket-format' && (
        <div className="space-y-4">
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4 space-y-4">
            <div>
              <div className="flex justify-between text-xs font-semibold mb-1">
                <span>ຂະໜາດຕົວອັກສອນ</span>
                <span className="font-mono-num">{settings.printer.textScale}%</span>
              </div>
              <input
                type="range"
                min={100}
                max={200}
                step={10}
                value={settings.printer.textScale}
                onChange={(e) =>
                  updatePrinterSettings({ textScale: Number(e.target.value) })
                }
                className="w-full accent-emerald-600"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs font-semibold mb-1">
                <span>ຄວາມສູງແຖວ</span>
                <span className="font-mono-num">{settings.printer.heightScale}%</span>
              </div>
              <input
                type="range"
                min={100}
                max={160}
                step={10}
                value={settings.printer.heightScale}
                onChange={(e) =>
                  updatePrinterSettings({ heightScale: Number(e.target.value) })
                }
                className="w-full accent-emerald-600"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs font-semibold mb-1">
                <span>ຂະໜາດ QR Code</span>
                <span className="font-mono-num">{settings.printer.qrScale}%</span>
              </div>
              <input
                type="range"
                min={80}
                max={160}
                step={10}
                value={settings.printer.qrScale}
                onChange={(e) =>
                  updatePrinterSettings({ qrScale: Number(e.target.value) })
                }
                className="w-full accent-emerald-600"
              />
            </div>
          </div>

          <div className="rounded-2xl bg-slate-200/60 dark:bg-slate-950 p-4">
            <div className="text-xs font-bold text-slate-500 text-center mb-2">
              ຕົວຢ່າງປີ້ຕົວຈິງ
            </div>
            <ThermalTicketReceipt
              ticket={sampleTicket}
              shopName={settings.shopName}
              openingHours={settings.openingHours}
              printer={settings.printer}
            />
          </div>
        </div>
      )}

      {/* 4c: ໜ້າຕາແອັບ */}
      {subPage === 'appearance' && (
        <div className="space-y-4">
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
            {(
              [
                { id: 'light', label: 'ແຈ້ງ (Light)' },
                { id: 'dark', label: 'ມືດ (Dark)' },
                { id: 'system', label: 'ຕາມລະບົບ (System)' },
              ] as Array<{ id: ThemeMode; label: string }>
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setTheme(opt.id)}
                className="w-full px-4 py-3.5 flex items-center justify-between text-left"
              >
                <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {opt.label}
                </span>
                <span
                  className={`w-5 h-5 rounded-full border-2 flex items-center justify-center ${
                    settings.theme === opt.id
                      ? 'border-emerald-600 bg-emerald-600 text-white'
                      : 'border-slate-300 dark:border-slate-600'
                  }`}
                >
                  {settings.theme === opt.id && <Check className="w-3 h-3" />}
                </span>
              </button>
            ))}
          </div>

          {/* 8 Accent Colors */}
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4 space-y-3">
            <div className="text-xs font-bold text-slate-600 dark:text-slate-300">
              ເລືອກສີຫຼັກຂອງແອັບ (8 ສີ)
            </div>
            <div className="grid grid-cols-4 gap-2.5">
              {ACCENT_COLORS.map((c) => {
                const active = settings.accent === c.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setAccent(c.id)}
                    className={`flex flex-col items-center gap-1.5 p-2 rounded-xl border transition ${
                      active
                        ? 'border-slate-900 dark:border-white bg-slate-50 dark:bg-slate-800'
                        : 'border-transparent hover:bg-slate-50 dark:hover:bg-slate-800/50'
                    }`}
                  >
                    <span
                      className="w-8 h-8 rounded-full flex items-center justify-center text-white shadow-xs"
                      style={{ backgroundColor: c.hex }}
                    >
                      {active && <Check className="w-4 h-4" />}
                    </span>
                    <span className="text-[11px] font-medium text-slate-700 dark:text-slate-300 truncate max-w-full">
                      {c.label.split(' ')[0]}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Live Preview Card */}
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 overflow-hidden shadow-xs">
            <div
              className="px-4 py-3 text-white font-bold text-sm flex items-center justify-between"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              <span>ຕົວຢ່າງແຖບຫົວຂໍ້ (App Bar)</span>
              <span className="text-xs opacity-90">Easy Parking</span>
            </div>
            <div className="p-4 flex items-center justify-between gap-3">
              <span
                className="px-3 py-1.5 rounded-lg text-xs font-bold"
                style={{
                  backgroundColor: 'var(--accent-soft)',
                  color: 'var(--accent-soft-text)',
                }}
              >
                ລົດຈັກ 7,000 ₭
              </span>
              <button
                type="button"
                className="min-h-[40px] px-5 rounded-xl text-white text-sm font-bold"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                ເພີ່ມ
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 4d: ແປ້ນພິມຂາຍປີ້ */}
      {subPage === 'keyboard' && (
        <div className="space-y-4">
          {/* 4 Layouts Tabs */}
          <div className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-slate-200/70 dark:bg-slate-800">
            {([1, 2, 3, 4] as KeyboardLayoutId[]).map((layoutId) => (
              <button
                key={layoutId}
                type="button"
                onClick={() => updateKeyboardSettings({ layout: layoutId })}
                className={`min-h-[38px] rounded-lg text-xs font-bold transition ${
                  settings.keyboard.layout === layoutId
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                ແບບ {layoutId}
              </button>
            ))}
          </div>

          {/* Key Button Style (5 options) */}
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-3.5 space-y-2.5">
            <div className="text-xs font-bold text-slate-600 dark:text-slate-300">
              ຮູບແບບປຸ່ມກົດ (5 ແບບ)
            </div>
            <div className="flex flex-wrap gap-1.5">
              {KEY_STYLES.map((st) => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => updateKeyboardSettings({ keyStyle: st.id })}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition ${
                    settings.keyboard.keyStyle === st.id
                      ? 'text-white border-transparent'
                      : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700'
                  }`}
                  style={
                    settings.keyboard.keyStyle === st.id
                      ? { backgroundColor: 'var(--accent)' }
                      : undefined
                  }
                >
                  {st.label}
                </button>
              ))}
            </div>

            <div className="text-xs font-bold text-slate-600 dark:text-slate-300 pt-2">
              ສີແຖບສະຫຼັບແປ້ນພິມ (7 ສີ)
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              {TAB_BAR_COLORS.map((tc) => {
                const active = settings.keyboard.tabBarColor === tc.id;
                return (
                  <button
                    key={tc.id}
                    type="button"
                    onClick={() => updateKeyboardSettings({ tabBarColor: tc.id })}
                    title={tc.label}
                    className={`w-8 h-8 rounded-full flex items-center justify-center text-white border-2 ${
                      active ? 'border-slate-900 dark:border-white scale-110' : 'border-transparent'
                    }`}
                    style={{ backgroundColor: tc.hex }}
                  >
                    {active && <Check className="w-4 h-4" />}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Live Test Field */}
          <div className="space-y-2">
            <div className="text-xs font-bold text-slate-500 dark:text-slate-400">
              ຊ່ອງທົດລອງພິມ
            </div>
            <input
              type="text"
              readOnly
              value={keyboardTestText}
              placeholder="ທົດລອງກົດປຸ່ມດ້ານລຸ່ມ..."
              className="w-full min-h-[50px] px-4 rounded-xl bg-[#FACC15] border-2 border-slate-900 text-slate-950 text-center text-xl font-extrabold tracking-wider"
            />
            <CustomKeyboard
              value={keyboardTestText}
              onChange={setKeyboardTestText}
              config={settings.keyboard}
            />
          </div>
        </div>
      )}
    </div>
  );
};
