let audioCtx: AudioContext | null = null;
let noiseBuffer: AudioBuffer | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return null;
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!audioCtx) {
    audioCtx = new Ctor();
  }
  if (audioCtx.state === 'suspended') {
    void audioCtx.resume();
  }
  return audioCtx;
}

function getNoiseBuffer(ctx: AudioContext): AudioBuffer {
  if (noiseBuffer && noiseBuffer.sampleRate === ctx.sampleRate) {
    return noiseBuffer;
  }
  const length = Math.floor(ctx.sampleRate * 0.5);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i += 1) {
    data[i] = Math.random() * 2 - 1;
  }
  noiseBuffer = buffer;
  return buffer;
}

function playTone(
  freq: number,
  startOffsetSec: number,
  durationSec: number,
  gainPeak = 0.05,
  type: OscillatorType = 'triangle',
  endFreq?: number
) {
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime + startOffsetSec;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (endFreq !== undefined) {
    osc.frequency.exponentialRampToValueAtTime(endFreq, now + durationSec);
  }

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(now);
  osc.stop(now + durationSec + 0.02);
}

/**
 * Synthesizes an unmistakable whip sound ("wuuush... CTAR!"):
 * 1) Fast bandpass-filtered air whoosh sweep
 * 2) Sharp supersonic noise crack + high-punch transient snap
 */
export function playWhipCrack(pitchJitter = 1): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const buf = getNoiseBuffer(ctx);

  // Part 1: Fast air whoosh as the whip swings forward (0.00s -> 0.11s)
  const whooshSrc = ctx.createBufferSource();
  whooshSrc.buffer = buf;
  const whooshFilter = ctx.createBiquadFilter();
  whooshFilter.type = 'bandpass';
  whooshFilter.Q.setValueAtTime(2.6, now);
  whooshFilter.frequency.setValueAtTime(340 * pitchJitter, now);
  whooshFilter.frequency.exponentialRampToValueAtTime(2400 * pitchJitter, now + 0.1);

  const whooshGain = ctx.createGain();
  whooshGain.gain.setValueAtTime(0.001, now);
  whooshGain.gain.linearRampToValueAtTime(0.11, now + 0.07);
  whooshGain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);

  whooshSrc.connect(whooshFilter);
  whooshFilter.connect(whooshGain);
  whooshGain.connect(ctx.destination);
  whooshSrc.start(now);
  whooshSrc.stop(now + 0.13);

  // Part 2: Supersonic whip crack ("CTAR!") at +0.095s
  const crackTime = now + 0.095;
  const crackSrc = ctx.createBufferSource();
  crackSrc.buffer = buf;

  const crackHp = ctx.createBiquadFilter();
  crackHp.type = 'highpass';
  crackHp.frequency.setValueAtTime(1400 * pitchJitter, crackTime);

  const crackPeak = ctx.createBiquadFilter();
  crackPeak.type = 'peaking';
  crackPeak.frequency.setValueAtTime(3100 * pitchJitter, crackTime);
  crackPeak.gain.setValueAtTime(10, crackTime);
  crackPeak.Q.setValueAtTime(1.8, crackTime);

  const crackGain = ctx.createGain();
  crackGain.gain.setValueAtTime(0.001, crackTime);
  crackGain.gain.linearRampToValueAtTime(0.38, crackTime + 0.004);
  crackGain.gain.exponentialRampToValueAtTime(0.04, crackTime + 0.032);
  crackGain.gain.exponentialRampToValueAtTime(0.001, crackTime + 0.11);

  crackSrc.connect(crackHp);
  crackHp.connect(crackPeak);
  crackPeak.connect(crackGain);
  crackGain.connect(ctx.destination);
  crackSrc.start(crackTime);
  crackSrc.stop(crackTime + 0.12);

  // Part 3: Crisp snap transient body pop ("PLAK!")
  const snapOsc = ctx.createOscillator();
  snapOsc.type = 'triangle';
  snapOsc.frequency.setValueAtTime(980 * pitchJitter, crackTime);
  snapOsc.frequency.exponentialRampToValueAtTime(125 * pitchJitter, crackTime + 0.045);

  const snapGain = ctx.createGain();
  snapGain.gain.setValueAtTime(0.22, crackTime);
  snapGain.gain.exponentialRampToValueAtTime(0.001, crackTime + 0.05);

  snapOsc.connect(snapGain);
  snapGain.connect(ctx.destination);
  snapOsc.start(crackTime);
  snapOsc.stop(crackTime + 0.055);
}

export function playStartChime(): void {
  playTone(392.0, 0, 0.14, 0.045);
  playTone(523.25, 0.07, 0.18, 0.05);
}

export function playVictoryChime(): void {
  playTone(523.25, 0, 0.14, 0.045);
  playTone(659.25, 0.08, 0.16, 0.048);
  playTone(783.99, 0.16, 0.26, 0.055);
}

export function playRevealPop(): void {
  playTone(440.0, 0, 0.1, 0.038);
  playTone(587.33, 0.06, 0.15, 0.042);
}
