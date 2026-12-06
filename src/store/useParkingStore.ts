import { create } from 'zustand';
import {
  AccentColorId,
  AppSettings,
  ExpenseCategory,
  ExpenseItem,
  KeyboardSettings,
  PersistedState,
  PrinterSettings,
  Ticket,
  ThemeMode,
  VehicleType,
} from '../types';
import { storageService } from '../services/storage';
import { toLocalDateISO, toTicketDatePrefix } from '../utils/format';

interface ParkingStore extends PersistedState {
  // Actions
  issueTicket: (input: {
    plate: string;
    vehicleType: VehicleType;
    rateId: string;
  }) => Ticket;
  exitTicket: (ticketId: string, penalty?: number) => Ticket | null;
  exitMultipleTickets: (ticketIds: string[]) => Ticket[];
  cancelTicket: (ticketId: string, reason: string) => Ticket | null;
  addExpense: (input: {
    date: string;
    category: ExpenseCategory;
    title: string;
    amount: number;
    note?: string;
  }) => ExpenseItem;
  deleteExpense: (id: string) => void;
  updateSettings: (patch: Partial<AppSettings>) => void;
  updatePrinterSettings: (patch: Partial<PrinterSettings>) => void;
  updateKeyboardSettings: (patch: Partial<KeyboardSettings>) => void;
  setTheme: (theme: ThemeMode) => void;
  setAccent: (accent: AccentColorId) => void;
  setActiveStaff: (staffId: string) => void;
  resetDemoData: () => void;
}

const initialState = storageService.load();

function persist(state: ParkingStore) {
  storageService.save({
    tickets: state.tickets,
    rates: state.rates,
    staff: state.staff,
    expenses: state.expenses,
    settings: state.settings,
    dailyCounters: state.dailyCounters,
  });
}

export const useParkingStore = create<ParkingStore>((set, get) => ({
  ...initialState,

  issueTicket: ({ plate, vehicleType, rateId }) => {
    const state = get();
    const rate =
      state.rates.find((r) => r.id === rateId) ||
      state.rates.find((r) => r.vehicleType === vehicleType) ||
      state.rates[0];
    const staffMember =
      state.staff.find((s) => s.id === state.settings.activeStaffId) ||
      state.staff[0];

    const now = new Date();
    const prefix = toTicketDatePrefix(now);
    const nextSeq = (state.dailyCounters[prefix] || 0) + 1;
    const ticketNo = `${prefix}-${String(nextSeq).padStart(4, '0')}`;

    const newTicket: Ticket = {
      id: `t-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      ticketNo,
      plate: plate.trim(),
      vehicleType,
      rateId: rate.id,
      rateLabel: rate.label,
      price: rate.price,
      penalty: 0,
      status: 'parked',
      entryTime: now.toISOString(),
      staffId: staffMember.id,
      staffName: staffMember.name,
      station: state.settings.stationName,
    };

    set((prev) => {
      const next: ParkingStore = {
        ...prev,
        tickets: [newTicket, ...prev.tickets],
        dailyCounters: {
          ...prev.dailyCounters,
          [prefix]: nextSeq,
        },
      };
      persist(next);
      return next;
    });

    return newTicket;
  },

  exitTicket: (ticketId, penalty = 0) => {
    let updated: Ticket | null = null;
    const nowIso = new Date().toISOString();
    set((prev) => {
      const tickets = prev.tickets.map((t) => {
        if (t.id === ticketId && t.status === 'parked') {
          updated = {
            ...t,
            status: 'exited',
            penalty: Math.max(0, penalty),
            exitTime: nowIso,
          };
          return updated;
        }
        return t;
      });
      const next = { ...prev, tickets };
      persist(next);
      return next;
    });
    return updated;
  },

  exitMultipleTickets: (ticketIds) => {
    const idSet = new Set(ticketIds);
    const nowIso = new Date().toISOString();
    const exited: Ticket[] = [];
    set((prev) => {
      const tickets = prev.tickets.map((t) => {
        if (idSet.has(t.id) && t.status === 'parked') {
          const item: Ticket = {
            ...t,
            status: 'exited',
            exitTime: nowIso,
          };
          exited.push(item);
          return item;
        }
        return t;
      });
      const next = { ...prev, tickets };
      persist(next);
      return next;
    });
    return exited;
  },

  cancelTicket: (ticketId, reason) => {
    const state = get();
    const staffMember =
      state.staff.find((s) => s.id === state.settings.activeStaffId) ||
      state.staff[0];
    let updated: Ticket | null = null;
    const nowIso = new Date().toISOString();

    set((prev) => {
      const tickets = prev.tickets.map((t) => {
        if (t.id === ticketId && t.status === 'parked') {
          updated = {
            ...t,
            status: 'cancelled',
            cancelReason: reason.trim() || 'ຍົກເລີກໂດຍພະນັກງານ',
            cancelledAt: nowIso,
            cancelledBy: staffMember.name,
          };
          return updated;
        }
        return t;
      });
      const next = { ...prev, tickets };
      persist(next);
      return next;
    });
    return updated;
  },

  addExpense: ({ date, category, title, amount, note }) => {
    const newItem: ExpenseItem = {
      id: `exp-${Date.now()}`,
      date: date || toLocalDateISO(),
      category,
      title: title.trim(),
      amount: Math.max(0, amount),
      note: note?.trim(),
      createdAt: new Date().toISOString(),
    };
    set((prev) => {
      const next = {
        ...prev,
        expenses: [newItem, ...prev.expenses],
      };
      persist(next);
      return next;
    });
    return newItem;
  },

  deleteExpense: (id) => {
    set((prev) => {
      const next = {
        ...prev,
        expenses: prev.expenses.filter((e) => e.id !== id),
      };
      persist(next);
      return next;
    });
  },

  updateSettings: (patch) => {
    set((prev) => {
      const next = {
        ...prev,
        settings: { ...prev.settings, ...patch },
      };
      persist(next);
      return next;
    });
  },

  updatePrinterSettings: (patch) => {
    set((prev) => {
      const next = {
        ...prev,
        settings: {
          ...prev.settings,
          printer: { ...prev.settings.printer, ...patch },
        },
      };
      persist(next);
      return next;
    });
  },

  updateKeyboardSettings: (patch) => {
    set((prev) => {
      const next = {
        ...prev,
        settings: {
          ...prev.settings,
          keyboard: { ...prev.settings.keyboard, ...patch },
        },
      };
      persist(next);
      return next;
    });
  },

  setTheme: (theme) => {
    set((prev) => {
      const next = {
        ...prev,
        settings: { ...prev.settings, theme },
      };
      persist(next);
      return next;
    });
  },

  setAccent: (accent) => {
    set((prev) => {
      const next = {
        ...prev,
        settings: { ...prev.settings, accent },
      };
      persist(next);
      return next;
    });
  },

  setActiveStaff: (activeStaffId) => {
    set((prev) => {
      const next = {
        ...prev,
        settings: { ...prev.settings, activeStaffId },
      };
      persist(next);
      return next;
    });
  },

  resetDemoData: () => {
    const fresh = storageService.resetToSeed();
    set((prev) => ({
      ...prev,
      ...fresh,
    }));
  },
}));
