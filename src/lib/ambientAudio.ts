import type { AmbientTrack } from '../types';

/**
 * Ambient background sound engine.
 *
 * - Built-in tracks (waves, rain, white-noise, ...) are real recordings
 *   played back from local files under public/sounds/, taken from the
 *   open-source project Moodist: https://github.com/remvze/moodist
 *   (MIT-licensed code; the audio itself is CC0 / Pixabay Content License —
 *   see public/sounds/SOURCE.md for the exact source file per track and the
 *   license terms). Nothing is fetched from GitHub at runtime — the files
 *   are downloaded once into this repo and served locally.
 * - If a built-in track is ever missing its file (no `url`), this falls
 *   back to a live Web Audio synthesis so playback never breaks.
 * - A track the user uploads themselves (via the "add your own sound"
 *   button) is played back with a normal <audio> element from a data: URL
 *   that lives only in their own browser's localStorage — never uploaded
 *   anywhere.
 */

let ctx: AudioContext | null = null;
function getCtx(): AudioContext {
  if (!ctx) ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

function makeNoiseBuffer(audio: AudioContext, color: 'white' | 'brown' | 'pink') {
  const bufferSize = 2 * audio.sampleRate;
  const buffer = audio.createBuffer(1, bufferSize, audio.sampleRate);
  const data = buffer.getChannelData(0);
  if (color === 'white') {
    for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;
  } else if (color === 'brown') {
    let lastOut = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      lastOut = (lastOut + 0.02 * white) / 1.02;
      data[i] = lastOut * 3.5;
    }
  } else {
    // pink noise (Paul Kellet's refined method)
    let b0 = 0,
      b1 = 0,
      b2 = 0,
      b3 = 0,
      b4 = 0,
      b5 = 0,
      b6 = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.969 * b2 + white * 0.153852;
      b3 = 0.8665 * b3 + white * 0.3104856;
      b4 = 0.55 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.016898;
      const pink = b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362;
      b6 = white * 0.115926;
      data[i] = pink * 0.11;
    }
  }
  return buffer;
}

type SynthRecipe = {
  color: 'white' | 'brown' | 'pink';
  filterType: BiquadFilterType;
  frequency: number;
  q?: number;
  wobbleHz?: number; // if set, an LFO gently modulates the filter frequency
  wobbleDepth?: number;
};

// One recipe per built-in track — different noise colors and filters give
// each a distinct character while staying entirely synthesized.
const RECIPES: Record<string, SynthRecipe> = {
  waves: { color: 'brown', filterType: 'lowpass', frequency: 900, wobbleHz: 0.08, wobbleDepth: 500 },
  rain: { color: 'white', filterType: 'bandpass', frequency: 3200, q: 0.6, wobbleHz: 0.2, wobbleDepth: 900 },
  'white-noise': { color: 'white', filterType: 'lowpass', frequency: 9000 },
  library: { color: 'pink', filterType: 'lowpass', frequency: 1500 },
  'forest-wind': { color: 'brown', filterType: 'bandpass', frequency: 600, q: 0.4, wobbleHz: 0.1, wobbleDepth: 300 },
  'mountain-river': { color: 'white', filterType: 'lowpass', frequency: 2200, wobbleHz: 0.3, wobbleDepth: 400 },
  'evening-thunder': { color: 'brown', filterType: 'lowpass', frequency: 400, wobbleHz: 0.05, wobbleDepth: 150 },
  coffeehouse: { color: 'pink', filterType: 'bandpass', frequency: 1200, q: 0.5 },
  'train-ride': { color: 'brown', filterType: 'bandpass', frequency: 200, q: 0.7, wobbleHz: 2.2, wobbleDepth: 60 },
  'pink-noise': { color: 'pink', filterType: 'lowpass', frequency: 8000 },
  'wind-chimes': { color: 'white', filterType: 'highpass', frequency: 3500, q: 1.2 },
  campfire: { color: 'white', filterType: 'bandpass', frequency: 2500, q: 0.3, wobbleHz: 3, wobbleDepth: 800 },
  waterfall: { color: 'white', filterType: 'lowpass', frequency: 4500 },
  underwater: { color: 'brown', filterType: 'lowpass', frequency: 300 },
  temple: { color: 'pink', filterType: 'lowpass', frequency: 700 },
  'night-village': { color: 'pink', filterType: 'bandpass', frequency: 2000, q: 0.8 },
  jungle: { color: 'pink', filterType: 'bandpass', frequency: 1800, q: 0.6, wobbleHz: 0.4, wobbleDepth: 500 },
};

type Handle = { stop: () => void; setVolume: (v: number) => void };

let current: Handle | null = null;

function playSynth(id: string, volume: number): Handle {
  const audio = getCtx();
  const recipe = RECIPES[id] ?? RECIPES['white-noise'];
  const gain = audio.createGain();
  gain.gain.value = volume;
  gain.connect(audio.destination);

  const source = audio.createBufferSource();
  source.buffer = makeNoiseBuffer(audio, recipe.color);
  source.loop = true;

  const filter = audio.createBiquadFilter();
  filter.type = recipe.filterType;
  filter.frequency.value = recipe.frequency;
  if (recipe.q) filter.Q.value = recipe.q;

  let lfo: OscillatorNode | null = null;
  let lfoGain: GainNode | null = null;
  if (recipe.wobbleHz) {
    lfo = audio.createOscillator();
    lfoGain = audio.createGain();
    lfo.frequency.value = recipe.wobbleHz;
    lfoGain.gain.value = recipe.wobbleDepth ?? 200;
    lfo.connect(lfoGain).connect(filter.frequency);
    lfo.start();
  }

  source.connect(filter).connect(gain);
  source.start();

  return {
    stop: () => {
      try {
        source.stop();
        lfo?.stop();
      } catch {
        /* already stopped */
      }
    },
    setVolume: (v: number) => {
      gain.gain.value = v;
    },
  };
}

function playFile(url: string, volume: number): Handle {
  const el = new Audio(url);
  el.loop = true;

  // iOS Safari does not allow JavaScript to change HTMLMediaElement.volume.
  // Route recordings through Web Audio instead, so the in-app slider controls
  // their gain on phones as well as on desktop browsers.
  const audio = getCtx();
  const gain = audio.createGain();
  gain.gain.value = Math.min(Math.max(volume, 0), 1);
  const source = audio.createMediaElementSource(el);
  source.connect(gain).connect(audio.destination);

  el.play().catch(() => {
    /* autoplay can be blocked until a user gesture — harmless */
  });
  return {
    stop: () => {
      el.pause();
      el.src = '';
      source.disconnect();
      gain.disconnect();
    },
    setVolume: (v: number) => {
      gain.gain.value = Math.min(Math.max(v, 0), 1);
    },
  };
}

export function stopAmbient() {
  current?.stop();
  current = null;
}

/** volume is 0..1 */
export function playAmbient(track: AmbientTrack, volume: number) {
  stopAmbient();
  current = track.url ? playFile(track.url, volume) : playSynth(track.id, volume);
}

export function setAmbientVolume(volume: number) {
  current?.setVolume(volume);
}
