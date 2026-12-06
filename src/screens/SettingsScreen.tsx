import React, { useState } from 'react';
import {
  ArrowLeft,
  Bluetooth,
  Check,
  CheckCircle2,
  ChevronRight,
  Keyboard,
  Palette,
  Printer,
  RefreshCw,
  RotateCcw,
  Ruler,
  Sliders,
  Wifi,
} from 'lucide-react';
import { CustomKeyboard } from '../components/CustomKeyboard';
import { ConfirmDialog, SuccessDialog } from '../components/Dialogs';
import { PWAInstallButton } from '../components/PWAInstallButton';
import { ThermalTicketReceipt } from '../components/ThermalReceipt';
import { PrinterService } from '../services/printer';
import { useParkingStore } from '../store/useParkingStore';
import {
  BluetoothPrinterDevice,
  CutterMode,
  KeyboardLayoutId,
  KeyButtonStyle,
  PaperSize,
  ThemeMode,
  Ticket,
} from '../types';
import { ACCENT_COLORS, TAB_BAR_COLORS } from '../utils/format';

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

export const SettingsScreen: React.FC<SettingsScreenProps> = ({
  onToast,
  onTriggerTestPrint,
}) => {
  const settings = useParkingStore((s) => s.settings);
  const updateSettings = useParkingStore((s) => s.updateSettings);
  const updatePrinterSettings = useParkingStore((s) => s.updatePrinterSettings);
  const updateKeyboardSettings = useParkingStore((s) => s.updateKeyboardSettings);
  const setTheme = useParkingStore((s) => s.setTheme);
  const setAccent = useParkingStore((s) => s.setAccent);
  const resetDemoData = useParkingStore((s) => s.resetDemoData);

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
  const [keyboardTestText, setKeyboardTestText] = useState('ລພ 6222');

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
