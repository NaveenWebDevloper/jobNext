export type BrowserNotifPermission = NotificationPermission | 'unsupported';

export function getBrowserNotificationPermission(): BrowserNotifPermission {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return Notification.permission;
}

export async function requestBrowserNotificationPermission(): Promise<BrowserNotifPermission> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  if (Notification.permission === 'granted') return 'granted';
  if (Notification.permission === 'denied') return 'denied';
  try {
    return await Notification.requestPermission();
  } catch {
    return Notification.permission;
  }
}

export function showBrowserNotification(params: {
  title: string;
  body?: string;
  tag?: string;
  onClick?: () => void;
}): boolean {
  if (typeof window === 'undefined' || !('Notification' in window)) return false;
  if (Notification.permission !== 'granted') return false;

  try {
    const notif = new Notification(params.title, {
      body: params.body || '',
      tag: params.tag,
      silent: true, // Sound is handled cleanly by our Web Audio chime engine
    });
    notif.onclick = () => {
      try {
        window.focus();
        params.onClick?.();
      } finally {
        notif.close();
      }
    };
    setTimeout(() => {
      try {
        notif.close();
      } catch {
        // ignore
      }
    }, 6500);
    return true;
  } catch {
    return false;
  }
}

