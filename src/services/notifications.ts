import { Ticket } from '../types';
import { formatParkedDurationLao, isOverdueByHours } from '../utils/format';

const NOTIFIED_STORAGE_KEY = 'ep_notified_overdue_v1';

export type NotificationSupportStatus = NotificationPermission | 'unsupported';

interface NotifiedEntry {
  thresholdHours: number;
  notifiedAt: number;
}

function readNotifiedMap(): Record<string, NotifiedEntry> {
  try {
    const raw = localStorage.getItem(NOTIFIED_STORAGE_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Record<string, NotifiedEntry>;
  } catch {
    return {};
  }
}

function writeNotifiedMap(map: Record<string, NotifiedEntry>) {
  try {
    localStorage.setItem(NOTIFIED_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota errors
  }
}

async function getReadyRegistration(timeoutMs = 1500): Promise<ServiceWorkerRegistration | null> {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
    return null;
  }
  try {
    const reg = await Promise.race([
      navigator.serviceWorker.ready,
      new Promise<null>((resolve) => window.setTimeout(() => resolve(null), timeoutMs)),
    ]);
    return reg;
  } catch {
    return null;
  }
}

async function dispatchSystemNotification(
  title: string,
  options: NotificationOptions & { vibrate?: number[] },
  onClick?: () => void
): Promise<boolean> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return false;
  }
  if (Notification.permission !== 'granted') {
    return false;
  }

  // Prefer Service Worker registration.showNotification for full PWA support
  const reg = await getReadyRegistration();
  if (reg && 'showNotification' in reg) {
    try {
      await reg.showNotification(title, options);
      return true;
    } catch {
      // Fall back to standard Web Notification API below
    }
  }

  try {
    const n = new Notification(title, options);
    n.onclick = () => {
      try {
        window.focus();
      } catch {
        // Ignore focus errors in sandboxed frames
      }
      onClick?.();
      n.close();
    };
    return true;
  } catch {
    return false;
  }
}

export const NotificationService = {
  isSupported(): boolean {
    return typeof window !== 'undefined' && 'Notification' in window;
  },

  isServiceWorkerSupported(): boolean {
    return typeof navigator !== 'undefined' && 'serviceWorker' in navigator;
  },

  isIOSBrowserTab(): boolean {
    if (typeof window === 'undefined') return false;
    const ua = window.navigator.userAgent.toLowerCase();
    const isIOS = /iphone|ipad|ipod/.test(ua);
    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    return isIOS && !isStandalone;
  },

  getPermissionStatus(): NotificationSupportStatus {
    if (!this.isSupported()) return 'unsupported';
    return Notification.permission;
  },

  async requestPermission(): Promise<NotificationSupportStatus> {
    if (!this.isSupported()) return 'unsupported';
    if (Notification.permission === 'granted') return 'granted';
    if (Notification.permission === 'denied') return 'denied';
    try {
      const result = await Notification.requestPermission();
      return result;
    } catch {
      return Notification.permission;
    }
  },

  clearNotifiedHistory(): void {
    try {
      localStorage.removeItem(NOTIFIED_STORAGE_KEY);
    } catch {
      // Ignore
    }
  },

  pruneExitedTickets(parkedTicketIds: Set<string>): void {
    const current = readNotifiedMap();
    let changed = false;
    for (const id of Object.keys(current)) {
      if (!parkedTicketIds.has(id)) {
        delete current[id];
        changed = true;
      }
    }
    if (changed) writeNotifiedMap(current);
  },

  findUnnotifiedOverdueTickets(tickets: Ticket[], maxParkedHours: number): Ticket[] {
    const safeHours = Math.max(1, maxParkedHours);
    const notifiedMap = readNotifiedMap();
    const now = new Date();
    return tickets.filter((t) => {
      if (t.status !== 'parked') return false;
      if (!isOverdueByHours(t.entryTime, safeHours, now)) return false;
      const entry = notifiedMap[t.id];
      return !entry || entry.thresholdHours !== safeHours;
    });
  },

  markTicketsNotified(tickets: Ticket[], maxParkedHours: number): void {
    const safeHours = Math.max(1, maxParkedHours);
    const map = readNotifiedMap();
    const now = Date.now();
    tickets.forEach((t) => {
      map[t.id] = { thresholdHours: safeHours, notifiedAt: now };
    });
    writeNotifiedMap(map);
  },

  async showOverdueNotification(params: {
    tickets: Ticket[];
    maxParkedHours: number;
    shopName: string;
    onClick?: () => void;
  }): Promise<boolean> {
    const { tickets, maxParkedHours, shopName, onClick } = params;
    if (tickets.length === 0) return false;

    const safeHours = Math.max(1, maxParkedHours);
    const title =
      tickets.length === 1
        ? `ແຈ້ງເຕືອນລົດຈອດເກີນ ${safeHours} ຊມ. · ${shopName}`
        : `ແຈ້ງເຕືອນລົດຈອດເກີນ ${safeHours} ຊມ. (${tickets.length} ຄັນ)`;

    const body =
      tickets.length === 1
        ? `ປ້າຍ ${tickets[0].plate} (${tickets[0].ticketNo}) ຈອດມາ ${formatParkedDurationLao(tickets[0].entryTime)} — ກົດເພື່ອກວດສອບ`
        : `${tickets
            .slice(0, 3)
            .map((t) => t.plate)
            .join(', ')}${tickets.length > 3 ? ` ແລະອີກ ${tickets.length - 3} ຄັນ` : ''} — ກົດເພື່ອກວດສອບທັນທີ`;

    return dispatchSystemNotification(
      title,
      {
        body,
        icon: '/pwa-192x192.png',
        badge: '/pwa-192x192.png',
        tag: tickets.length === 1 ? `overdue-${tickets[0].id}` : 'overdue-parking-batch',
        data: {
          url: '/?screen=exit',
          ticketId: tickets[0].id,
        },
        vibrate: [200, 100, 200],
      },
      onClick
    );
  },

  async sendTestNotification(params: {
    shopName: string;
    maxParkedHours: number;
    overdueCount: number;
    onClick?: () => void;
  }): Promise<boolean> {
    const { shopName, maxParkedHours, overdueCount, onClick } = params;
    const title = `ທົດສອບ Push Notification · ${shopName}`;
    const body =
      overdueCount > 0
        ? `ພົບລົດຈອດເກີນ ${maxParkedHours} ຊມ. ຈຳນວນ ${overdueCount} ຄັນ — ກົດເພື່ອກວດສອບ`
        : `ລະບົບແຈ້ງເຕືອນເມື່ອລົດຈອດເກີນ ${maxParkedHours} ຊົ່ວໂມງພ້ອມໃຊ້ງານແລ້ວ`;

    return dispatchSystemNotification(
      title,
      {
        body,
        icon: '/pwa-192x192.png',
        badge: '/pwa-192x192.png',
        tag: 'easy-parking-test-notification',
        data: { url: '/?screen=exit' },
        vibrate: [150, 80, 150],
      },
      onClick
    );
  },
};
