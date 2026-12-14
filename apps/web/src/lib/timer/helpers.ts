/** Small helpers shared by the full timer and the global mini player. */

export function playAlarm() {
  try {
    const ctx = new AudioContext();
    const now = ctx.currentTime;

    const playTone = (start: number, freq: number, dur: number) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.3, start);
      gain.gain.exponentialRampToValueAtTime(0.01, start + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + dur);
    };

    for (let i = 0; i < 4; i++) {
      playTone(now + i * 0.5, 800 + i * 100, 0.4);
    }

    setTimeout(() => ctx.close(), 3000);
  } catch {
    // Audio not supported
  }
}

export async function requestNotificationPermission(): Promise<NotificationPermission | 'unsupported'> {
  try {
    if (typeof Notification === 'undefined') return 'unsupported';
    if (Notification.permission !== 'default') {
      return Notification.permission;
    }
    return await Notification.requestPermission();
  } catch {
    // Notifications not supported
    return 'unsupported';
  }
}

export function notifySessionFinished() {
  try {
    if (typeof Notification === 'undefined' || Notification.permission !== 'granted') {
      return;
    }
    new Notification('Focus session complete', {
      body: 'Nice work — time for a break.',
    });
  } catch {
    // Notifications not supported
  }
}
