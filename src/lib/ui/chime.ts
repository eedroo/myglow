/** Sino suave (Web Audio, sem ficheiros) e vibração curta. */
export function chime() {
  try {
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (Ctx) {
      const ctx = new Ctx();
      for (const [freq, delay] of [[528, 0], [792, 0.18]] as const) {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = 'sine';
        o.frequency.value = freq;
        g.gain.setValueAtTime(0.0001, ctx.currentTime + delay);
        g.gain.exponentialRampToValueAtTime(0.25, ctx.currentTime + delay + 0.05);
        g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + delay + 2.4);
        o.connect(g).connect(ctx.destination);
        o.start(ctx.currentTime + delay);
        o.stop(ctx.currentTime + delay + 2.5);
      }
    }
  } catch {
    // sem som: fica a vibração
  }
  navigator.vibrate?.([120, 80, 120]);
}
