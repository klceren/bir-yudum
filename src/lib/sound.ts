let ctx: AudioContext | null = null

/** İki kısa damla sesi. Dosya gerekmez, çevrimdışı çalışır. */
export function playDrop() {
  try {
    ctx ??= new AudioContext()
    void ctx.resume()
    ;[
      [0, 520, 1150],
      [0.13, 700, 1500],
    ].forEach(([delay, from, to]) => {
      const t = ctx!.currentTime + delay
      const osc = ctx!.createOscillator()
      const gain = ctx!.createGain()
      osc.frequency.setValueAtTime(from, t)
      osc.frequency.exponentialRampToValueAtTime(to, t + 0.09)
      gain.gain.setValueAtTime(0.0001, t)
      gain.gain.exponentialRampToValueAtTime(0.18, t + 0.015)
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.2)
      osc.connect(gain).connect(ctx!.destination)
      osc.start(t)
      osc.stop(t + 0.22)
    })
  } catch {
    /* ses yoksa sessiz devam */
  }
}
