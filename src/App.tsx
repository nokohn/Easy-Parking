import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  Bluetooth,
  LogOut,
  MoreVertical,
  Settings,
  Ticket as TicketIcon,
  Wifi,
  X,
} from 'lucide-react';
import { ToastBanner } from './components/Dialogs';
import { ThermalReportReceipt, ThermalTicketReceipt } from './components/ThermalReceipt';
import { EntryScreen } from './screens/EntryScreen';
import { ExitScreen } from './screens/ExitScreen';
import { ReportsScreen } from './screens/ReportsScreen';
import { SettingsScreen } from './screens/SettingsScreen';
import { NotificationService } from './services/notifications';
import { PrinterService, PrintTarget } from './services/printer';
import { SoundService } from './services/sound';
import { useParkingStore } from './store/useParkingStore';
import { ScreenId, Ticket } from './types';
import { isOverdueByHours } from './utils/format';

function getInitialScreen(): ScreenId {
  if (typeof window !== 'undefined') {
    const params = new URLSearchParams(window.location.search);
    const screen = params.get('screen');
    if (screen === 'exit' || screen === 'reports' || screen === 'settings' || screen === 'entry') {
      return screen;
    }
  }
  return 'entry';
}

export default function App() {
  const settings = useParkingStore((s) => s.settings);
  const tickets = useParkingStore((s) => s.tickets);

  const [activeScreen, setActiveScreen] = useState<ScreenId>(getInitialScreen);
  const [menuOpen, setMenuOpen] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [printTarget, setPrintTarget] = useState<PrintTarget | null>(null);
  const [clockTick, setClockTick] = useState(0);
  const [overdueBannerDismissed, setOverdueBannerDismissed] = useState(false);

  const parkedCount = tickets.filter((t) => t.status === 'parked').length;
  const maxParkedHours = Math.max(1, settings.notifications?.maxParkedHours || 24);
  const notificationsEnabled = Boolean(settings.notifications?.enabled);

  const overdueTickets = useMemo(() => {
    void clockTick;
    return tickets.filter(
      (t) => t.status === 'parked' && isOverdueByHours(t.entryTime, maxParkedHours)
    );
  }, [tickets, maxParkedHours, clockTick]);

  const showToast = (msg: string) => {
    setToastMsg(msg);
  };

  useEffect(() => {
    if (!toastMsg) return;
    const t = window.setTimeout(() => setToastMsg(null), 2600);
    return () => window.clearTimeout(t);
  }, [toastMsg]);

  // Apply Light / Dark / System theme + 8 Accent CSS variables
  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-accent', settings.accent);

    const applyDarkClass = (isDark: boolean) => {
      root.classList.toggle('dark', isDark);
    };

    if (settings.theme === 'dark') {
      applyDarkClass(true);
      return;
    }
    if (settings.theme === 'light') {
      applyDarkClass(false);
      return;
    }

    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    applyDarkClass(mq.matches);
    const onChange = (e: MediaQueryListEvent) => applyDarkClass(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, [settings.theme, settings.accent]);

  // Register browser window.print() fallback handler
  useEffect(() => {
    PrinterService.registerBrowserPrintHandler((target) => {
      setPrintTarget(target);
      window.setTimeout(() => {
        window.print();
      }, 120);
    });
    return () => PrinterService.registerBrowserPrintHandler(null);
  }, []);

  // Listen for Service Worker notification click messages to jump straight to ລົດອອກ
  useEffect(() => {
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
    const handleMessage = (event: MessageEvent) => {
      if (event.data && event.data.type === 'OPEN_EXIT_SCREEN') {
        setActiveScreen('exit');
      }
    };
    navigator.serviceWorker.addEventListener('message', handleMessage);
    return () => navigator.serviceWorker.removeEventListener('message', handleMessage);
  }, []);

  // Periodic clock tick (every 30s) to detect vehicles crossing the parked time threshold
  useEffect(() => {
    const id = window.setInterval(() => setClockTick((v) => v + 1), 30000);
    return () => window.clearInterval(id);
  }, []);

  // Trigger PWA Push Notification when parked vehicles exceed configured limit
  useEffect(() => {
    const parkedIds = new Set(tickets.filter((t) => t.status === 'parked').map((t) => t.id));
    NotificationService.pruneExitedTickets(parkedIds);

    if (!notificationsEnabled) return;

    const unnotified = NotificationService.findUnnotifiedOverdueTickets(
      tickets,
      maxParkedHours
    );
    if (unnotified.length === 0) return;

    NotificationService.markTicketsNotified(unnotified, maxParkedHours);
    setOverdueBannerDismissed(false);
    void SoundService.play(settings.notifications?.overdueSound || 'none');

    if (NotificationService.getPermissionStatus() === 'granted') {
      void NotificationService.showOverdueNotification({
        tickets: unnotified,
        maxParkedHours,
        shopName: settings.shopName,
        onClick: () => setActiveScreen('exit'),
      });
    }
  }, [tickets, notificationsEnabled, maxParkedHours, settings.shopName, clockTick]);

  const triggerTicketBrowserPrint = (ticket: Ticket) => {
    setPrintTarget({ kind: 'ticket', ticket });
    window.setTimeout(() => {
      window.print();
    }, 120);
  };

  const triggerReportBrowserPrint = (
    title: string,
    dateLabel: string,
    reportTickets: Ticket[]
  ) => {
    setPrintTarget({ kind: 'report', title, dateLabel, tickets: reportTickets });
    window.setTimeout(() => {
      window.print();
    }, 120);
  };

  const printerStatusLabel =
    settings.printer.connectionType === 'bluetooth'
      ? `Bluetooth: ${settings.printer.deviceName} · ${settings.printer.deviceMac.slice(0, 5)}`
      : `IP: ${settings.printer.ipAddress}:${settings.printer.ipPort}`;

  const screenTitles: Record<ScreenId, string> = {
    entry: 'Easy Parking',
    exit: 'ລົດອອກ',
    reports: 'ລາຍງານ',
    settings: 'ຕັ້ງຄ່າ',
  };

  return (
    <div className="min-h-dvh bg-slate-100 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex justify-center">
      {/* Centered max-width 480px mobile-first shell */}
      <div className="w-full max-w-[480px] min-h-dvh bg-slate-50 dark:bg-slate-950 shadow-xl flex flex-col relative">
        {/* Top Green/Accent Header Bar */}
        <header
          className="sticky top-0 z-30 pt-safe text-white shadow-sm"
          style={{ backgroundColor: 'var(--accent)' }}
        >
          <div className="h-[58px] px-4 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <h1 className="text-lg font-extrabold tracking-tight leading-tight truncate">
                {screenTitles[activeScreen]}
              </h1>
              <div className="flex items-center gap-1.5 text-[11px] text-white/90 truncate">
                {settings.printer.connectionType === 'bluetooth' ? (
                  <Bluetooth className="w-3 h-3 shrink-0" />
                ) : (
                  <Wifi className="w-3 h-3 shrink-0" />
                )}
                <span className="truncate">{printerStatusLabel}</span>
              </div>
            </div>

            {/* ⋮ Header Menu */}
            <div className="relative shrink-0">
              <button
                type="button"
                onClick={() => setMenuOpen((v) => !v)}
                aria-label="ເມນູຫຼັກ"
                className="min-w-[42px] min-h-[42px] -mr-1.5 rounded-full flex items-center justify-center hover:bg-white/15 active:bg-white/25 transition"
              >
                <MoreVertical className="w-5 h-5" />
              </button>

              {menuOpen && (
                <>
                  <div
                    className="fixed inset-0 z-40"
                    onClick={() => setMenuOpen(false)}
                    aria-hidden="true"
                  />
                  <div className="absolute right-0 mt-1.5 w-48 rounded-2xl bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 shadow-2xl z-50 py-1.5 text-sm font-semibold">
                    <button
                      type="button"
                      onClick={() => {
                        setActiveScreen('entry');
                        setMenuOpen(false);
                      }}
                      className="w-full px-4 py-2.5 text-left flex items-center gap-2.5 hover:bg-slate-50 dark:hover:bg-slate-800"
                    >
                      <TicketIcon className="w-4 h-4 text-emerald-600" />
                      <span>ຂາຍປີ້</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveScreen('exit');
                        setMenuOpen(false);
                      }}
                      className="w-full px-4 py-2.5 text-left flex items-center justify-between gap-2 hover:bg-slate-50 dark:hover:bg-slate-800"
                    >
                      <span className="flex items-center gap-2.5">
                        <LogOut className="w-4 h-4 text-emerald-600" />
                        <span>ລົດອອກ</span>
                      </span>
                      <span className="text-xs font-mono-num text-slate-500">
                        {parkedCount}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveScreen('reports');
                        setMenuOpen(false);
                      }}
                      className="w-full px-4 py-2.5 text-left flex items-center gap-2.5 hover:bg-slate-50 dark:hover:bg-slate-800"
                    >
                      <BarChart3 className="w-4 h-4 text-emerald-600" />
                      <span>ລາຍງານ</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveScreen('settings');
                        setMenuOpen(false);
                      }}
                      className="w-full px-4 py-2.5 text-left flex items-center gap-2.5 hover:bg-slate-50 dark:hover:bg-slate-800"
                    >
                      <Settings className="w-4 h-4 text-emerald-600" />
                      <span>ຕັ້ງຄ່າ</span>
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </header>

        {/* Active Screen Content */}
        <main className="flex-1">
          {notificationsEnabled &&
            !overdueBannerDismissed &&
            overdueTickets.length > 0 &&
            activeScreen !== 'exit' && (
              <div className="mx-4 mt-3 rounded-2xl bg-amber-50 dark:bg-amber-950/50 border border-amber-300 dark:border-amber-800 px-3.5 py-2.5 flex items-center justify-between gap-2.5 shadow-xs">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-xl bg-amber-500/15 text-amber-700 dark:text-amber-300 flex items-center justify-center shrink-0">
                    <AlertTriangle className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-amber-950 dark:text-amber-100 truncate">
                      ລົດຈອດເກີນ {maxParkedHours} ຊມ. ({overdueTickets.length} ຄັນ)
                    </div>
                    <div className="text-[11px] text-amber-800 dark:text-amber-300 truncate">
                      {overdueTickets
                        .slice(0, 2)
                        .map((t) => t.plate)
                        .join(', ')}
                      {overdueTickets.length > 2 ? ` +${overdueTickets.length - 2}` : ''}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => setActiveScreen('exit')}
                    className="min-h-[34px] px-3 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold transition active:scale-95"
                  >
                    ກວດສອບ
                  </button>
                  <button
                    type="button"
                    onClick={() => setOverdueBannerDismissed(true)}
                    aria-label="ປິດແຈ້ງເຕືອນ"
                    className="w-8 h-8 rounded-lg flex items-center justify-center text-amber-700 dark:text-amber-300 hover:bg-amber-200/50 dark:hover:bg-amber-900/50"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

          {activeScreen === 'entry' && (
            <EntryScreen
              onToast={showToast}
              onTriggerBrowserPrint={triggerTicketBrowserPrint}
            />
          )}
          {activeScreen === 'exit' && <ExitScreen onToast={showToast} />}
          {activeScreen === 'reports' && (
            <ReportsScreen
              onToast={showToast}
              onPrintThermalReport={triggerReportBrowserPrint}
            />
          )}
          {activeScreen === 'settings' && (
            <SettingsScreen
              onToast={showToast}
              onTriggerTestPrint={() => {
                setPrintTarget({ kind: 'test' });
                window.setTimeout(() => window.print(), 120);
              }}
              onOpenExitScreen={() => setActiveScreen('exit')}
            />
          )}
        </main>

        {/* Bottom Thumb Navigation Bar */}
        <nav
          aria-label="ແຖບນຳທາງຫຼັກ"
          className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-[480px] z-30 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 pb-safe"
        >
          <div className="grid grid-cols-4 h-[60px]">
            {(
              [
                { id: 'entry', label: 'ຂາຍປີ້', icon: TicketIcon },
                { id: 'exit', label: `ລົດອອກ (${parkedCount})`, icon: LogOut },
                { id: 'reports', label: 'ລາຍງານ', icon: BarChart3 },
                { id: 'settings', label: 'ຕັ້ງຄ່າ', icon: Settings },
              ] as Array<{ id: ScreenId; label: string; icon: React.ComponentType<{ className?: string }> }>
            ).map((tab) => {
              const Icon = tab.icon;
              const isActive = activeScreen === tab.id;
              const showOverdueDot =
                tab.id === 'exit' && notificationsEnabled && overdueTickets.length > 0;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveScreen(tab.id)}
                  className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition ${
                    isActive
                      ? ''
                      : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                  }`}
                  style={isActive ? { color: 'var(--accent)' } : undefined}
                >
                  <span className="relative">
                    <Icon className="w-5 h-5" />
                    {showOverdueDot && (
                      <span
                        className="absolute -top-0.5 -right-1 w-2 h-2 rounded-full bg-amber-500 ring-2 ring-white dark:ring-slate-900"
                        aria-hidden="true"
                      />
                    )}
                  </span>
                  <span className="truncate max-w-[90%]">{tab.label}</span>
                </button>
              );
            })}
          </div>
        </nav>

        <ToastBanner message={toastMsg} />
      </div>

      {/* Hidden Thermal Print Container used only during window.print() */}
      <div id="thermal-print-area" className="hidden print:block">
        {printTarget?.kind === 'ticket' && (
          <ThermalTicketReceipt
            ticket={printTarget.ticket}
            shopName={settings.shopName}
            openingHours={settings.openingHours}
            printer={settings.printer}
          />
        )}
        {printTarget?.kind === 'report' && (
          <ThermalReportReceipt
            title={printTarget.title}
            shopName={settings.shopName}
            dateLabel={printTarget.dateLabel}
            tickets={printTarget.tickets}
            paperSize={settings.printer.paperSize}
          />
        )}
        {printTarget?.kind === 'test' && (
          <div className="p-2 text-center text-xs text-black">
            <div className="font-bold text-sm">{settings.shopName}</div>
            <div>ທົດສອບເຄື່ອງພິມຄວາມຮ້ອນ</div>
            <div className="my-2 border-t border-dashed border-black" />
            <div>{settings.printer.deviceName}</div>
            <div>{PrinterService.getPrinterSizeLabel(settings.printer.paperSize)}</div>
            <div className="mt-2 font-bold">STATUS: OK</div>
          </div>
        )}
      </div>
    </div>
  );
}
