// Synthesised sound: WebAudio oscillators only, no audio files, no network.
// One job: engine hum, scan ping, discovery chime and impact thud.
export function createAudio() {
  let ctx = null;
  let hum = null;
  let humGain = null;
  let enabled = false;

  /** Call from a user gesture: the browser only lets sound start then. */
  function ensure() {
    if (ctx) return;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return;
      ctx = new AudioContext();
      hum = ctx.createOscillator();
      hum.type = 'sawtooth';
      hum.frequency.value = 52;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 220;
      humGain = ctx.createGain();
      humGain.gain.value = 0;
      hum.connect(filter);
      filter.connect(humGain);
      humGain.connect(ctx.destination);
      hum.start();
      enabled = true;
    } catch {
      ctx = null;
      enabled = false;
    }
  }

  function blip(freq, dur, type, gainValue, when = 0) {
    if (!enabled || !ctx) return;
    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.value = freq;
      const start = ctx.currentTime + when;
      gain.gain.setValueAtTime(0, start);
      gain.gain.linearRampToValueAtTime(gainValue, start + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + dur + 0.05);
    } catch {
      // Sound is garnish: a failed blip never stops the game.
    }
  }

  return {
    ensure,
    /** Engine hum follows thrust: 0 is silent, 1 is full burn. */
    setThrust(level) {
      if (!enabled || !ctx || !humGain) return;
      try {
        humGain.gain.setTargetAtTime(level * 0.05, ctx.currentTime, 0.08);
        hum.frequency.setTargetAtTime(52 + level * 38, ctx.currentTime, 0.1);
      } catch {
        // Ignore.
      }
    },
    /** The scanner's answering ping. */
    ping() {
      blip(880, 0.5, 'sine', 0.12);
      blip(1320, 0.35, 'sine', 0.06, 0.07);
    },
    /** Two notes that land when a discovery is made. */
    chime() {
      blip(523.25, 0.4, 'triangle', 0.14);
      blip(783.99, 0.6, 'triangle', 0.14, 0.12);
    },
    /** A dull thud for an asteroid strike. */
    thud() {
      blip(90, 0.25, 'square', 0.16);
    },
  };
}
