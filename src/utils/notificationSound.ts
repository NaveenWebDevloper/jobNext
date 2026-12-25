export type SoundCue = 'default' | 'success' | 'alert';

let audioCtx: AudioContext | null = null;
let unlockRegistered = false;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) {
    audioCtx = new Ctx();
  }
  return audioCtx;
}

export function initNotificationAudioUnlock(): void {
  if (typeof window === 'undefined' || unlockRegistered) return;
  unlockRegistered = true;
  const unlock = () => {
    const ctx = getAudioContext();
    if (ctx && ctx.state === 'suspended') {
      void ctx.resume().catch(() => {
        // ignore autoplay restrictions
      });
    }
  };
  window.addEventListener('pointerdown', unlock, { passive: true });
  window.addEventListener('keydown', unlock, { passive: true });
}

export function playNotificationSound(cue: SoundCue = 'default'): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  if (ctx.state === 'suspended') {
    void ctx.resume().catch(() => {
      // ignore if blocked before gesture
    });
  }

  try {
    const now = ctx.currentTime;
    const notes: { freq: number; start: number; dur: number; vol: number }[] =
      cue === 'success'
        ? [
            { freq: 587.33, start: 0, dur: 0.11, vol: 0.12 },
            { freq: 880.0, start: 0.08, dur: 0.18, vol: 0.14 },
          ]
        : cue === 'alert'
          ? [
              { freq: 783.99, start: 0, dur: 0.1, vol: 0.13 },
              { freq: 1046.5, start: 0.11, dur: 0.14, vol: 0.15 },
              { freq: 1046.5, start: 0.27, dur: 0.14, vol: 0.12 },
            ]
          : [
              { freq: 659.25, start: 0, dur: 0.1, vol: 0.11 },
              { freq: 987.77, start: 0.08, dur: 0.16, vol: 0.12 },
            ];

    for (const n of notes) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(n.freq, now + n.start);

      gain.gain.setValueAtTime(0.0001, now + n.start);
      gain.gain.exponentialRampToValueAtTime(n.vol, now + n.start + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + n.start + n.dur);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + n.start);
      osc.stop(now + n.start + n.dur + 0.02);
    }
  } catch {
    // ignore Web Audio failure
  }
}

