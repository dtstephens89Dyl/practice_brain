/** mm:ss for a countdown; "+m:ss" for overtime. */
export function formatClock(ms: number): string {
  const over = ms < 0;
  const total = over ? Math.floor(-ms / 1000) : Math.ceil(ms / 1000);
  const m = Math.floor(total / 60);
  const s = String(total % 60).padStart(2, '0');
  return `${over ? '+' : ''}${m}:${s}`;
}
