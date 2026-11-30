/** The optional time-up click. Off by default; never the only cue. */
export const SOUND_STORAGE_KEY = 'practice-brain:sound';

export function readSoundOn(): boolean {
  try {
    return localStorage.getItem(SOUND_STORAGE_KEY) === 'on';
  } catch {
    return false;
  }
}

export function writeSoundOn(on: boolean): void {
  try {
    if (on) localStorage.setItem(SOUND_STORAGE_KEY, 'on');
    else localStorage.removeItem(SOUND_STORAGE_KEY);
  } catch {
    // Storage blocked: the choice lasts for this visit only.
  }
}

/** One short, soft click. Does nothing where Web Audio is missing. */
export function playClick(): void {
  if (typeof AudioContext === 'undefined') return;
  const ctx = new AudioContext();
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.frequency.value = 1000;
  gain.gain.setValueAtTime(0.2, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.08);
  osc.connect(gain).connect(ctx.destination);
  osc.start();
  osc.stop(ctx.currentTime + 0.08);
  osc.onended = () => void ctx.close();
}
