export type VehicleType = 'motorbike' | 'car';

export type TicketStatus = 'parked' | 'exited' | 'cancelled';

export type ScreenId = 'entry' | 'exit' | 'reports' | 'settings';

export type ThemeMode = 'light' | 'dark' | 'system';

export type AccentColorId =
  | 'green'
  | 'blue'
  | 'indigo'
  | 'purple'
  | 'teal'
  | 'orange'
  | 'pink'
  | 'slate';

export type KeyboardLayoutId = 1 | 2 | 3 | 4;

export type KeyButtonStyle =
  | 'outline-white'
  | 'soft-green'
  | 'light-grey'
  | 'dark'
  | 'filled-accent';

export type TabBarColorId =
  | 'accent'
  | 'green'
  | 'blue'
  | 'indigo'
  | 'slate'
  | 'orange'
  | 'teal';

export type PaperSize = '58mm' | '80mm';
export type PrinterConnectionType = 'bluetooth' | 'ip';
export type CutterMode = 'auto' | 'manual';

export interface RateOption {
  id: string;
  vehicleType: VehicleType;
  label: string;
  price: number;
}

export interface StaffMember {
  id: string;
  name: string;
  role: string;
}

export interface TicketPhotos {
  front?: string;
  rear?: string;
  capturedAt?: string;
}

export interface Ticket {
  id: string;
  ticketNo: string; // YYMMDD-NNNN
  plate: string;
  vehicleType: VehicleType;
  rateId: string;
  rateLabel: string;
  price: number;
  penalty: number;
  status: TicketStatus;
  entryTime: string; // ISO string
  exitTime?: string; // ISO string
  staffId: string;
  staffName: string;
  station: string;
  note?: string;
  photos?: TicketPhotos;
  cancelReason?: string;
  cancelledAt?: string;
  cancelledBy?: string;
}

export type ExpenseCategory =
  | 'electricity'
  | 'supplies'
  | 'maintenance'
  | 'wage'
  | 'other';

export interface ExpenseItem {
  id: string;
  date: string; // YYYY-MM-DD
  category: ExpenseCategory;
  title: string;
  amount: number;
  note?: string;
  createdAt: string;
}

export interface BluetoothPrinterDevice {
  id: string;
  name: string;
  mac: string;
}

export interface PrinterSettings {
  connectionType: PrinterConnectionType;
  selectedDeviceId: string;
  deviceName: string;
  deviceMac: string;
  ipAddress: string;
  ipPort: number;
  cutterMode: CutterMode;
  paperSize: PaperSize;
  textScale: number; // 100 - 200 (%)
  heightScale: number; // 100 - 160 (%)
  qrScale: number; // 80 - 160 (%)
  autoPrintOnEntry: boolean;
}

export interface KeyboardSettings {
  layout: KeyboardLayoutId;
  keyStyle: KeyButtonStyle;
  tabBarColor: TabBarColorId;
}

export type NotificationSoundId = 'none' | 'chime' | 'bell' | 'alert' | 'beep';

export interface NotificationSettings {
  enabled: boolean;
  maxParkedHours: number;
  overdueSound: NotificationSoundId;
  entrySound: NotificationSoundId;
}

export interface AppSettings {
  shopName: string;
  stationName: string;
  openingHours: string;
  activeStaffId: string;
  theme: ThemeMode;
  accent: AccentColorId;
  printer: PrinterSettings;
  keyboard: KeyboardSettings;
  notifications: NotificationSettings;
}

export interface PersistedState {
  tickets: Ticket[];
  rates: RateOption[];
  staff: StaffMember[];
  expenses: ExpenseItem[];
  settings: AppSettings;
  dailyCounters: Record<string, number>; // YYMMDD -> last seq
}
