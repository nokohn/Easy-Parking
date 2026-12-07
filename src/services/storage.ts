import {
  AppSettings,
  ExpenseItem,
  PersistedState,
  RateOption,
  StaffMember,
  Ticket,
} from '../types';
import { toLocalDateISO, toTicketDatePrefix } from '../utils/format';

const STORAGE_KEY = 'easy_parking_laos_v1';

export const DEFAULT_RATES: RateOption[] = [
  { id: 'rate-moto-std', vehicleType: 'motorbike', label: 'ລົດຈັກ ທົ່ວໄປ', price: 5000 },
  { id: 'rate-moto-vip', vehicleType: 'motorbike', label: 'ລົດຈັກ ພິເສດ/ຄ້າງຄືນ', price: 7000 },
  { id: 'rate-car-std', vehicleType: 'car', label: 'ລົດໃຫຍ່ ທົ່ວໄປ', price: 15000 },
  { id: 'rate-car-vip', vehicleType: 'car', label: 'ລົດໃຫຍ່ VIP/ຄ້າງຄືນ', price: 25000 },
];

export const DEFAULT_STAFF: StaffMember[] = [
  { id: 'staff-1', name: 'ທ້າວ ສົມຊາຍ', role: 'ພະນັກງານກະເຊົ້າ' },
  { id: 'staff-2', name: 'ນາງ ຄຳຫຼ້າ', role: 'ພະນັກງານກະບ່າຍ' },
  { id: 'staff-3', name: 'ທ້າວ ບຸນມີ', role: 'ຫົວໜ້າລານຈອດ' },
];

export const DEFAULT_SETTINGS: AppSettings = {
  shopName: 'Easy Parking Demo',
  stationName: 'ປະຕູ A - ທາງເຂົ້າຫຼັກ',
  openingHours: '8:00-22:00',
  activeStaffId: 'staff-1',
  theme: 'light',
  accent: 'green',
  printer: {
    connectionType: 'bluetooth',
    selectedDeviceId: 'bt-q1-c49e',
    deviceName: 'Q1 Printer',
    deviceMac: 'C4:9E:8A:12:4F:0B',
    ipAddress: '192.168.1.100',
    ipPort: 9100,
    cutterMode: 'auto',
    paperSize: '58mm',
    textScale: 100,
    heightScale: 100,
    qrScale: 100,
    autoPrintOnEntry: false,
  },
  keyboard: {
    layout: 1,
    keyStyle: 'outline-white',
    tabBarColor: 'accent',
  },
  notifications: {
    enabled: false,
    maxParkedHours: 24,
    overdueSound: 'alert',
    entrySound: 'chime',
  },
};

function makeTimeToday(hour: number, minute: number, dayOffset = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + dayOffset);
  d.setHours(hour, minute, 0, 0);
  return d.toISOString();
}

function makeHoursAgo(hoursAgo: number): string {
  return new Date(Date.now() - hoursAgo * 60 * 60 * 1000).toISOString();
}

function createOvernightSeedTickets(): Ticket[] {
  const d1 = new Date(Date.now() - 29 * 60 * 60 * 1000);
  const d2 = new Date(Date.now() - 52 * 60 * 60 * 1000);
  return [
    {
      id: 't-seed-overnight-1',
      ticketNo: `${toTicketDatePrefix(d1)}-0018`,
      plate: 'ນວ 8104',
      vehicleType: 'car',
      rateId: 'rate-car-std',
      rateLabel: 'ລົດໃຫຍ່ ທົ່ວໄປ',
      price: 15000,
      penalty: 0,
      status: 'parked',
      entryTime: makeHoursAgo(29),
      staffId: 'staff-1',
      staffName: 'ທ້າວ ສົມຊາຍ',
      station: 'ປະຕູ A - ທາງເຂົ້າຫຼັກ',
    },
    {
      id: 't-seed-overnight-2',
      ticketNo: `${toTicketDatePrefix(d2)}-0009`,
      plate: 'ກມ 5520',
      vehicleType: 'motorbike',
      rateId: 'rate-moto-vip',
      rateLabel: 'ລົດຈັກ ພິເສດ/ຄ້າງຄືນ',
      price: 7000,
      penalty: 0,
      status: 'parked',
      entryTime: makeHoursAgo(52),
      staffId: 'staff-2',
      staffName: 'ນາງ ຄຳຫຼ້າ',
      station: 'ປະຕູ A - ທາງເຂົ້າຫຼັກ',
    },
  ];
}

export function createSeedState(): PersistedState {
  const now = new Date();
  const todayPrefix = toTicketDatePrefix(now);
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  const yesterdayPrefix = toTicketDatePrefix(yesterday);
  const todayISO = toLocalDateISO(now);
  const yesterdayISO = toLocalDateISO(yesterday);

  // Clamp hours so seeded entry times look realistic relative to early/late day
  const tickets: Ticket[] = [
    {
      id: 't-seed-1',
      ticketNo: `${todayPrefix}-0001`,
      plate: 'ລພ 6222',
      vehicleType: 'car',
      rateId: 'rate-car-std',
      rateLabel: 'ລົດໃຫຍ່ ທົ່ວໄປ',
      price: 15000,
      penalty: 0,
      status: 'parked',
      entryTime: makeTimeToday(8, 15),
      staffId: 'staff-1',
      staffName: 'ທ້າວ ສົມຊາຍ',
      station: 'ປະຕູ A - ທາງເຂົ້າຫຼັກ',
    },
    {
      id: 't-seed-2',
      ticketNo: `${todayPrefix}-0002`,
      plate: 'ກກ 1899',
      vehicleType: 'motorbike',
      rateId: 'rate-moto-vip',
      rateLabel: 'ລົດຈັກ ພິເສດ/ຄ້າງຄືນ',
      price: 7000,
      penalty: 0,
      status: 'parked',
      entryTime: makeTimeToday(8, 32),
      staffId: 'staff-1',
      staffName: 'ທ້າວ ສົມຊາຍ',
      station: 'ປະຕູ A - ທາງເຂົ້າຫຼັກ',
    },
    {
      id: 't-seed-3',
      ticketNo: `${todayPrefix}-0003`,
      plate: 'ນຄ 3308',
      vehicleType: 'car',
      rateId: 'rate-car-std',
      rateLabel: 'ລົດໃຫຍ່ ທົ່ວໄປ',
      price: 15000,
      penalty: 0,
      status: 'exited',
      entryTime: makeTimeToday(8, 45),
      exitTime: makeTimeToday(10, 20),
      staffId: 'staff-1',
      staffName: 'ທ້າວ ສົມຊາຍ',
      station: 'ປະຕູ A - ທາງເຂົ້າຫຼັກ',
    },
    {
      id: 't-seed-4',
      ticketNo: `${todayPrefix}-0004`,
      plate: 'ບກ 4052',
      vehicleType: 'motorbike',
      rateId: 'rate-moto-std',
      rateLabel: 'ລົດຈັກ ທົ່ວໄປ',
      price: 5000,
      penalty: 0,
      status: 'exited',
      entryTime: makeTimeToday(9, 10),
      exitTime: makeTimeToday(11, 5),
      staffId: 'staff-1',
      staffName: 'ທ້າວ ສົມຊາຍ',
      station: 'ປະຕູ A - ທາງເຂົ້າຫຼັກ',
    },
    {
      id: 't-seed-5',
      ticketNo: `${todayPrefix}-0005`,
      plate: 'ຈຈ 7711',
      vehicleType: 'car',
      rateId: 'rate-car-vip',
      rateLabel: 'ລົດໃຫຍ່ VIP/ຄ້າງຄືນ',
      price: 25000,
      penalty: 0,
      status: 'parked',
      entryTime: makeTimeToday(9, 28),
      staffId: 'staff-2',
      staffName: 'ນາງ ຄຳຫຼ້າ',
      station: 'ປະຕູ A - ທາງເຂົ້າຫຼັກ',
    },
    {
      id: 't-seed-6',
      ticketNo: `${todayPrefix}-0006`,
      plate: 'ສວ 9120',
      vehicleType: 'motorbike',
      rateId: 'rate-moto-vip',
      rateLabel: 'ລົດຈັກ ພິເສດ/ຄ້າງຄືນ',
      price: 7000,
      penalty: 0,
      status: 'parked',
      entryTime: makeTimeToday(9, 55),
      staffId: 'staff-2',
      staffName: 'ນາງ ຄຳຫຼ້າ',
      station: 'ປະຕູ A - ທາງເຂົ້າຫຼັກ',
    },
    {
      id: 't-seed-7',
      ticketNo: `${todayPrefix}-0007`,
      plate: 'ກຂ 5401',
      vehicleType: 'car',
      rateId: 'rate-car-std',
      rateLabel: 'ລົດໃຫຍ່ ທົ່ວໄປ',
      price: 15000,
      penalty: 0,
      status: 'exited',
      entryTime: makeTimeToday(10, 12),
      exitTime: makeTimeToday(12, 40),
      staffId: 'staff-2',
      staffName: 'ນາງ ຄຳຫຼ້າ',
      station: 'ປະຕູ A - ທາງເຂົ້າຫຼັກ',
    },
    {
      id: 't-seed-8',
      ticketNo: `${todayPrefix}-0008`,
      plate: 'ດຕ 2284',
      vehicleType: 'motorbike',
      rateId: 'rate-moto-std',
      rateLabel: 'ລົດຈັກ ທົ່ວໄປ',
      price: 5000,
      penalty: 0,
      status: 'cancelled',
      entryTime: makeTimeToday(10, 35),
      staffId: 'staff-2',
      staffName: 'ນາງ ຄຳຫຼ້າ',
      station: 'ປະຕູ A - ທາງເຂົ້າຫຼັກ',
      cancelReason: 'ພິມປ້າຍທະບຽນຜິດ',
      cancelledAt: makeTimeToday(10, 37),
      cancelledBy: 'ນາງ ຄຳຫຼ້າ',
    },
    {
      id: 't-seed-9',
      ticketNo: `${todayPrefix}-0009`,
      plate: 'ພນ 8845',
      vehicleType: 'car',
      rateId: 'rate-car-std',
      rateLabel: 'ລົດໃຫຍ່ ທົ່ວໄປ',
      price: 15000,
      penalty: 5000,
      status: 'exited',
      entryTime: makeTimeToday(11, 5),
      exitTime: makeTimeToday(14, 18),
      staffId: 'staff-3',
      staffName: 'ທ້າວ ບຸນມີ',
      station: 'ປະຕູ A - ທາງເຂົ້າຫຼັກ',
    },
    {
      id: 't-seed-10',
      ticketNo: `${todayPrefix}-0010`,
      plate: 'ຄມ 1029',
      vehicleType: 'motorbike',
      rateId: 'rate-moto-std',
      rateLabel: 'ລົດຈັກ ທົ່ວໄປ',
      price: 5000,
      penalty: 0,
      status: 'parked',
      entryTime: makeTimeToday(11, 42),
      staffId: 'staff-3',
      staffName: 'ທ້າວ ບຸນມີ',
      station: 'ປະຕູ A - ທາງເຂົ້າຫຼັກ',
    },
    {
      id: 't-seed-11',
      ticketNo: `${todayPrefix}-0011`,
      plate: 'ວຈ 6630',
      vehicleType: 'car',
      rateId: 'rate-car-std',
      rateLabel: 'ລົດໃຫຍ່ ທົ່ວໄປ',
      price: 15000,
      penalty: 0,
      status: 'parked',
      entryTime: makeTimeToday(12, 18),
      staffId: 'staff-3',
      staffName: 'ທ້າວ ບຸນມີ',
      station: 'ປະຕູ A - ທາງເຂົ້າຫຼັກ',
    },
    {
      id: 't-seed-12',
      ticketNo: `${todayPrefix}-0012`,
      plate: 'ອຮ 4912',
      vehicleType: 'motorbike',
      rateId: 'rate-moto-vip',
      rateLabel: 'ລົດຈັກ ພິເສດ/ຄ້າງຄືນ',
      price: 7000,
      penalty: 0,
      status: 'exited',
      entryTime: makeTimeToday(12, 50),
      exitTime: makeTimeToday(15, 10),
      staffId: 'staff-1',
      staffName: 'ທ້າວ ສົມຊາຍ',
      station: 'ປະຕູ A - ທາງເຂົ້າຫຼັກ',
    },
    // Yesterday records so multi-day reports have immediate comparisons
    {
      id: 't-seed-y1',
      ticketNo: `${yesterdayPrefix}-0001`,
      plate: 'ກນ 7410',
      vehicleType: 'car',
      rateId: 'rate-car-std',
      rateLabel: 'ລົດໃຫຍ່ ທົ່ວໄປ',
      price: 15000,
      penalty: 0,
      status: 'exited',
      entryTime: makeTimeToday(9, 20, -1),
      exitTime: makeTimeToday(13, 10, -1),
      staffId: 'staff-1',
      staffName: 'ທ້າວ ສົມຊາຍ',
      station: 'ປະຕູ A - ທາງເຂົ້າຫຼັກ',
    },
    {
      id: 't-seed-y2',
      ticketNo: `${yesterdayPrefix}-0002`,
      plate: 'ບລ 3190',
      vehicleType: 'motorbike',
      rateId: 'rate-moto-std',
      rateLabel: 'ລົດຈັກ ທົ່ວໄປ',
      price: 5000,
      penalty: 0,
      status: 'exited',
      entryTime: makeTimeToday(10, 40, -1),
      exitTime: makeTimeToday(14, 5, -1),
      staffId: 'staff-2',
      staffName: 'ນາງ ຄຳຫຼ້າ',
      station: 'ປະຕູ A - ທາງເຂົ້າຫຼັກ',
    },
    {
      id: 't-seed-y3',
      ticketNo: `${yesterdayPrefix}-0003`,
      plate: 'ລລ 9001',
      vehicleType: 'car',
      rateId: 'rate-car-vip',
      rateLabel: 'ລົດໃຫຍ່ VIP/ຄ້າງຄືນ',
      price: 25000,
      penalty: 0,
      status: 'exited',
      entryTime: makeTimeToday(15, 0, -1),
      exitTime: makeTimeToday(20, 30, -1),
      staffId: 'staff-3',
      staffName: 'ທ້າວ ບຸນມີ',
      station: 'ປະຕູ A - ທາງເຂົ້າຫຼັກ',
    },
    ...createOvernightSeedTickets(),
  ];

  const expenses: ExpenseItem[] = [
    {
      id: 'exp-1',
      date: todayISO,
      category: 'supplies',
      title: 'ເຈ້ຍພິມຄວາມຮ້ອນ 58mm (5 ມ້ວນ)',
      amount: 35000,
      createdAt: makeTimeToday(8, 5),
    },
    {
      id: 'exp-2',
      date: todayISO,
      category: 'electricity',
      title: 'ຄ່າໄຟຟ້າປ້ອມຍາມ',
      amount: 20000,
      createdAt: makeTimeToday(11, 0),
    },
    {
      id: 'exp-3',
      date: yesterdayISO,
      category: 'wage',
      title: 'ອາຫານທ່ຽງພະນັກງານ',
      amount: 45000,
      createdAt: makeTimeToday(12, 0, -1),
    },
  ];

  return {
    tickets,
    rates: DEFAULT_RATES,
    staff: DEFAULT_STAFF,
    expenses,
    settings: DEFAULT_SETTINGS,
    dailyCounters: {
      [todayPrefix]: 12,
      [yesterdayPrefix]: 3,
    },
  };
}

export const storageService = {
  load(): PersistedState {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        const seed = createSeedState();
        this.save(seed);
        return seed;
      }
      const parsed = JSON.parse(raw) as Partial<PersistedState>;
      const fallback = createSeedState();
      let tickets = Array.isArray(parsed.tickets) ? parsed.tickets : fallback.tickets;
      if (!localStorage.getItem('ep_overnight_seeded_v1')) {
        const existingIds = new Set(tickets.map((t) => t.id));
        const toAdd = createOvernightSeedTickets().filter((t) => !existingIds.has(t.id));
        if (toAdd.length > 0) {
          tickets = [...tickets, ...toAdd];
        }
        localStorage.setItem('ep_overnight_seeded_v1', '1');
      }
      const nextState: PersistedState = {
        tickets,
        rates: Array.isArray(parsed.rates) && parsed.rates.length ? parsed.rates : fallback.rates,
        staff: Array.isArray(parsed.staff) && parsed.staff.length ? parsed.staff : fallback.staff,
        expenses: Array.isArray(parsed.expenses) ? parsed.expenses : fallback.expenses,
        settings: {
          ...DEFAULT_SETTINGS,
          ...(parsed.settings || {}),
          printer: {
            ...DEFAULT_SETTINGS.printer,
            ...(parsed.settings?.printer || {}),
          },
          keyboard: {
            ...DEFAULT_SETTINGS.keyboard,
            ...(parsed.settings?.keyboard || {}),
          },
          notifications: {
            ...DEFAULT_SETTINGS.notifications,
            ...(parsed.settings?.notifications || {}),
          },
        },
        dailyCounters: parsed.dailyCounters || fallback.dailyCounters,
      };
      this.save(nextState);
      return nextState;
    } catch {
      const seed = createSeedState();
      this.save(seed);
      return seed;
    }
  },

  save(state: PersistedState): boolean {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      return true;
    } catch {
      return false;
    }
  },

  resetToSeed(): PersistedState {
    const seed = createSeedState();
    this.save(seed);
    return seed;
  },

  createBackupPayload(state: PersistedState): string {
    const payload = {
      app: 'easy-parking',
      version: 1,
      exportedAt: new Date().toISOString(),
      data: state,
    };
    return JSON.stringify(payload, null, 2);
  },

  parseAndSanitizeBackup(rawJson: string): {
    state: PersistedState;
    exportedAt?: string;
  } {
    let parsed: unknown;
    try {
      parsed = JSON.parse(rawJson);
    } catch {
      throw new Error('ໄຟລ໌ບໍ່ແມ່ນຮູບແບບ JSON ທີ່ຖືກຕ້ອງ');
    }

    if (!parsed || typeof parsed !== 'object') {
      throw new Error('ໂຄງສ້າງຂໍ້ມູນໃນໄຟລ໌ບໍ່ຖືກຕ້ອງ');
    }

    const root = parsed as Record<string, unknown>;
    const exportedAt =
      typeof root.exportedAt === 'string' ? root.exportedAt : undefined;
    const candidate =
      root.data && typeof root.data === 'object'
        ? (root.data as Partial<PersistedState>)
        : (root as Partial<PersistedState>);

    if (!Array.isArray(candidate.tickets)) {
      throw new Error('ບໍ່ພົບຂໍ້ມູນປີ້ລົດ (tickets) ໃນໄຟລ໌ສຳຮອງ');
    }

    const validTickets = candidate.tickets.filter(
      (t): t is Ticket =>
        Boolean(t) &&
        typeof t === 'object' &&
        typeof t.id === 'string' &&
        typeof t.ticketNo === 'string' &&
        typeof t.plate === 'string' &&
        typeof t.price === 'number' &&
        typeof t.entryTime === 'string' &&
        (t.status === 'parked' || t.status === 'exited' || t.status === 'cancelled')
    );

    if (candidate.tickets.length > 0 && validTickets.length === 0) {
      throw new Error('ຂໍ້ມູນປີ້ລົດໃນໄຟລ໌ບໍ່ສາມາດອ່ານໄດ້');
    }

    const sanitized: PersistedState = {
      tickets: validTickets,
      rates:
        Array.isArray(candidate.rates) && candidate.rates.length > 0
          ? candidate.rates
          : DEFAULT_RATES,
      staff:
        Array.isArray(candidate.staff) && candidate.staff.length > 0
          ? candidate.staff
          : DEFAULT_STAFF,
      expenses: Array.isArray(candidate.expenses) ? candidate.expenses : [],
      settings: {
        ...DEFAULT_SETTINGS,
        ...(candidate.settings || {}),
        printer: {
          ...DEFAULT_SETTINGS.printer,
          ...(candidate.settings?.printer || {}),
        },
        keyboard: {
          ...DEFAULT_SETTINGS.keyboard,
          ...(candidate.settings?.keyboard || {}),
        },
        notifications: {
          ...DEFAULT_SETTINGS.notifications,
          ...(candidate.settings?.notifications || {}),
        },
      },
      dailyCounters:
        candidate.dailyCounters && typeof candidate.dailyCounters === 'object'
          ? candidate.dailyCounters
          : {},
    };

    return { state: sanitized, exportedAt };
  },
};

