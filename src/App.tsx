import React, { useEffect, useState } from 'react';
import {
  BarChart3,
  Bluetooth,
  LogOut,
  MoreVertical,
  Settings,
  Ticket as TicketIcon,
  Wifi,
} from 'lucide-react';
import { ToastBanner } from './components/Dialogs';
import { ThermalReportReceipt, ThermalTicketReceipt } from './components/ThermalReceipt';
import { EntryScreen } from './screens/EntryScreen';
import { ExitScreen } from './screens/ExitScreen';
import { ReportsScreen } from './screens/ReportsScreen';
import { SettingsScreen } from './screens/SettingsScreen';
import { PrinterService, PrintTarget } from './services/printer';
import { useParkingStore } from './store/useParkingStore';
import { ScreenId, Ticket } from './types';

export default function App() {
  const settings = useParkingStore((s) => s.settings);
  const tickets = useParkingStore((s) => s.tickets);

  const [activeScreen, setActiveScreen] = useState<ScreenId>('entry');
  const [menuOpen, setMenuOpen] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [printTarget, setPrintTarget] = useState<PrintTarget | null>(null);

  const parkedCount = tickets.filter((t) => t.status === 'parked').length;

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
                  <Icon className="w-5 h-5" />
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
