const JELLY_SOUND_STORAGE_KEY = "gallery:jelly-sound";

export function readJellySoundPreference(): boolean {
  if (typeof window === "undefined") return true;
  try {
    return window.localStorage.getItem(JELLY_SOUND_STORAGE_KEY) !== "off";
  } catch {
    return true;
  }
}

export function writeJellySoundPreference(enabled: boolean): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      JELLY_SOUND_STORAGE_KEY,
      enabled ? "on" : "off",
    );
  } catch {
    // Ignore storage quota or private-browsing failures.
  }
}

export interface JellySoundPlayer {
  play: (strength: number) => void;
  destroy: () => void;
}

/**
 * Synthesizes a subtle rising pop on grab (strength = 0) and a springy boing on
 * release (0 < strength <= 1) using Web Audio API.
 */
export function createJellySoundPlayer(): JellySoundPlayer {
  let audio: AudioContext | null = null;

  const play = (strength: number) => {
    if (typeof window === "undefined") return;
    const AudioCtx = window.AudioContext;
    if (!AudioCtx) return;

    try {
      audio ??= new AudioCtx();
      if (audio.state === "suspended") {
        audio.resume().catch(() => {
          // Ignore autoplay restrictions before user gesture.
        });
      }

      const clamped = Math.max(0, Math.min(1, strength));
      const wave = audio.createOscillator();
      const gain = audio.createGain();
      const t = audio.currentTime;
      const end = t + (clamped ? 0.23 + clamped * 0.13 : 0.09);
      const pitch = 310 + clamped * 175;

      wave.frequency.setValueAtTime(clamped ? pitch : 240, t);
      if (clamped) {
        wave.frequency.exponentialRampToValueAtTime(pitch * 0.43, t + 0.055);
        wave.frequency.exponentialRampToValueAtTime(pitch * 0.88, t + 0.12);
        wave.frequency.exponentialRampToValueAtTime(pitch * 0.58, end);
      } else {
        wave.frequency.exponentialRampToValueAtTime(490, end);
      }

      gain.gain.setValueAtTime(0, t);
      gain.gain.linearRampToValueAtTime(0.07 + clamped * 0.06, t + 0.009);
      gain.gain.exponentialRampToValueAtTime(0.0001, end);

      wave.connect(gain).connect(audio.destination);
      wave.start(t);
      wave.stop(end);
    } catch {
      // Ignore AudioContext playback failures on unsupported browsers.
    }
  };

  const destroy = () => {
    if (audio && audio.state !== "closed") {
      audio.close().catch(() => {
        // Ignore close errors.
      });
    }
    audio = null;
  };

  return { play, destroy };
}
