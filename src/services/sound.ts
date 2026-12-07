import { NotificationSoundId } from '../types';

export interface NotificationSoundOption {
  id: NotificationSoundId;
  label: string;
  hint: string;
}

export const NOTIFICATION_SOUND_OPTIONS: NotificationSoundOption[] = [
  { id: 'none', label: 'ປິດສຽງ (ງຽບ)', hint: 'ບໍ່ເປີດສຽງແຈ້ງເຕືອນ' },
  { id: 'chime', label: 'ສຽງກະດິ່ງອ່ອນ (Chime)', hint: 'ສຽງນຸ່ມນວນ ເໝາະສຳລັບລົດເຂົ້າໃໝ່' },
  { id: 'bell', label: 'ສຽງກະດິ່ງ POS (Bell)', hint: 'ສຽງກະດິ່ງຊັດເຈນ' },
  { id: 'alert', label: 'ສຽງເຕືອນດ່ວນ (Alert)', hint: 'ສຽງເຕືອນຫຼາຍຈັງຫວະ ເໝາະສຳລັບລົດເກີນເວລາ' },
  { id: 'beep', label: 'ສຽງບີບສັ້ນ (Beep)', hint: 'ສຽງສັນຍານສັ້ນກະທັດຮັດ' },
];

let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new Ctx();
  }
  return sharedAudioCtx;
}

function scheduleTone(
  ctx: AudioContext,
  freq: number,
  startOffsetSec: number,
  durationSec: number,
  type: OscillatorType = 'sine',
  peakGain = 0.22
) {
  const start = ctx.currentTime + startOffsetSec;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);

  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.linearRampToValueAtTime(peakGain, start + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + durationSec);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(start);
  osc.stop(start + durationSec + 0.02);
}

export const SoundService = {
  async play(soundId: NotificationSoundId): Promise<boolean> {
    if (!soundId || soundId === 'none') return false;
    try {
      const ctx = getAudioContext();
      if (!ctx) return false;
      if (ctx.state === 'suspended') {
        await ctx.resume();
      }

      switch (soundId) {
        case 'chime':
          scheduleTone(ctx, 523.25, 0, 0.16, 'sine', 0.2); // C5
          scheduleTone(ctx, 659.25, 0.11, 0.18, 'sine', 0.22); // E5
          scheduleTone(ctx, 783.99, 0.22, 0.26, 'sine', 0.2); // G5
          break;
        case 'bell':
          scheduleTone(ctx, 880, 0, 0.36, 'sine', 0.22); // A5
          scheduleTone(ctx, 1318.5, 0, 0.22, 'triangle', 0.09); // overtone
          scheduleTone(ctx, 880, 0.24, 0.36, 'sine', 0.16);
          break;
        case 'alert':
          scheduleTone(ctx, 740, 0, 0.13, 'triangle', 0.24);
          scheduleTone(ctx, 987.77, 0.14, 0.15, 'triangle', 0.26);
          scheduleTone(ctx, 740, 0.32, 0.13, 'triangle', 0.24);
          scheduleTone(ctx, 987.77, 0.46, 0.2, 'triangle', 0.26);
          break;
        case 'beep':
          scheduleTone(ctx, 1046.5, 0, 0.09, 'sine', 0.2);
          scheduleTone(ctx, 1318.5, 0.11, 0.12, 'sine', 0.22);
          break;
      }
      return true;
    } catch {
      return false;
    }
  },
};
