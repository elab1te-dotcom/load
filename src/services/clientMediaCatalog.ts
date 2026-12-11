import thumbAcousticSession from '../assets/images/thumb_acoustic_session_1795906734037.jpg';
import thumbAlpineDrone from '../assets/images/thumb_alpine_drone_1795906734457.jpg';
import thumbEspressoCraft from '../assets/images/thumb_espresso_craft_1795906734804.jpg';
import thumbLofiRain from '../assets/images/thumb_lofi_rain_1795906733082.jpg';
import thumbSpaceDoc from '../assets/images/thumb_space_doc_1795906734107.jpg';
import thumbTechKeynote from '../assets/images/thumb_tech_keynote_1795906734066.jpg';
import type { MediaItem } from '../types/media';

export interface SynthTrackSpec {
  id: string;
  youtubeId: string;
  title: string;
  channel: string;
  category: MediaItem['category'];
  durationSec: number;
  viewsLabel: string;
  rank: number;
  thumbnailUrl: string;
  description: string;
  chapters: Array<{ label: string; timeSec: number }>;
  chordProgression: number[][];
  tempoBpm: number;
  ambianceLevel: number;
}

const SAMPLE_RATE = 22050;
const CHANNELS = 2;
const BITS_PER_SAMPLE = 16;

export function getEstimatedSizeBytes(durationSec: number): number {
  const dataBytes = durationSec * SAMPLE_RATE * CHANNELS * (BITS_PER_SAMPLE / 8);
  return 44 + dataBytes;
}

export const CLIENT_TRACK_SPECS: SynthTrackSpec[] = [
  {
    id: 'lofi-tokyo-rain',
    youtubeId: 'jfKfPfyJRdk',
    title: 'Midnight Rain Over Shibuya — Analog Synth & Lo-Fi Beats',
    channel: 'Kissa Audio Club',
    category: 'Music & Focus',
    durationSec: 48,
    viewsLabel: '4.8M views',
    rank: 1,
    thumbnailUrl: thumbLofiRain,
    description:
      'Warm Rhodes voicings layered over filtered Tokyo rain texture. Pre-cached locally for instant start and uninterrupted lock-screen study playback.',
    chapters: [
      { label: 'Window Rain Intro', timeSec: 0 },
      { label: 'Shibuya Chord Drift', timeSec: 16 },
      { label: 'Late Tape Loop', timeSec: 32 },
    ],
    chordProgression: [
      [174.61, 220.0, 261.63, 329.63],
      [164.81, 196.0, 246.94, 293.66],
      [146.83, 174.61, 220.0, 261.63],
      [130.81, 164.81, 196.0, 246.94],
    ],
    tempoBpm: 72,
    ambianceLevel: 0.055,
  },
  {
    id: 'cassini-saturn-rings',
    youtubeId: '1w4S6A5d2K0',
    title: 'Cassini’s Grand Finale: Inside the Icy Rings of Saturn',
    channel: 'Deep Field Archive',
    category: 'Science & Space',
    durationSec: 56,
    viewsLabel: '3.2M views',
    rank: 2,
    thumbnailUrl: thumbSpaceDoc,
    description:
      'Deep harmonic soundscape documenting Cassini’s final orbital dives between Saturn’s cloud tops and its icy inner D-ring.',
    chapters: [
      { label: 'Ring Plane Crossing', timeSec: 0 },
      { label: 'Equatorial Shadow', timeSec: 20 },
      { label: 'Atmospheric Entry', timeSec: 40 },
    ],
    chordProgression: [
      [110.0, 164.81, 220.0, 277.18],
      [98.0, 146.83, 196.0, 246.94],
      [87.31, 130.81, 174.61, 220.0],
      [98.0, 146.83, 196.0, 261.63],
    ],
    tempoBpm: 56,
    ambianceLevel: 0.025,
  },
  {
    id: 'acoustic-tape-session',
    youtubeId: '9fT3g8B4xM1',
    title: 'Studio Tape Session #14: Warm Ribbon Mic & Fingerpicked Acoustic',
    channel: 'Maple Room Sessions',
    category: 'Music & Focus',
    durationSec: 52,
    viewsLabel: '2.1M views',
    rank: 3,
    thumbnailUrl: thumbAcousticSession,
    description:
      'Intimate late-evening recording tracked straight to quarter-inch magnetic tape with natural room decay.',
    chapters: [
      { label: 'Tape Roll & Tuning', timeSec: 0 },
      { label: 'Bridge Fingerpicking', timeSec: 18 },
      { label: 'Warm Fade Out', timeSec: 36 },
    ],
    chordProgression: [
      [196.0, 246.94, 293.66, 369.99],
      [164.81, 196.0, 246.94, 329.63],
      [130.81, 164.81, 196.0, 293.66],
      [146.83, 220.0, 261.63, 329.63],
    ],
    tempoBpm: 84,
    ambianceLevel: 0.015,
  },
  {
    id: 'hardware-design-keynote',
    youtubeId: '4cK7p2L9wQ8',
    title: 'Designing Zero-Latency Acoustics: Aether One Engineering Keynote',
    channel: 'Nordic Form Lab',
    category: 'Tech & Talks',
    durationSec: 44,
    viewsLabel: '1.9M views',
    rank: 4,
    thumbnailUrl: thumbTechKeynote,
    description:
      'Architectural lecture on tactile hardware acoustics, local-first DSP pipelines, and power-efficient background playback.',
    chapters: [
      { label: 'Acoustic Architecture', timeSec: 0 },
      { label: 'Local Buffer Engine', timeSec: 15 },
      { label: 'Low-Power Lock State', timeSec: 30 },
    ],
    chordProgression: [
      [146.83, 220.0, 293.66, 349.23],
      [130.81, 196.0, 261.63, 329.63],
      [116.54, 174.61, 233.08, 293.66],
      [130.81, 196.0, 261.63, 329.63],
    ],
    tempoBpm: 92,
    ambianceLevel: 0.012,
  },
  {
    id: 'dolomites-dawn-aerial',
    youtubeId: '7vR2m5N8zP3',
    title: 'Dolomites at First Light: High-Altitude Alpine Soundscape',
    channel: 'Terra Cinematography',
    category: 'Ambient & Nature',
    durationSec: 60,
    viewsLabel: '2.7M views',
    rank: 5,
    thumbnailUrl: thumbAlpineDrone,
    description:
      'Sunrise flight over misty limestone spires and emerald glacial lakes, scored with gentle alpine wind harmonics.',
    chapters: [
      { label: 'Valley Mist Ascent', timeSec: 0 },
      { label: 'Glacial Basin', timeSec: 22 },
      { label: 'Summit Horizon', timeSec: 42 },
    ],
    chordProgression: [
      [130.81, 196.0, 246.94, 329.63],
      [146.83, 220.0, 261.63, 349.23],
      [164.81, 246.94, 293.66, 392.0],
      [130.81, 196.0, 246.94, 293.66],
    ],
    tempoBpm: 60,
    ambianceLevel: 0.04,
  },
  {
    id: 'espresso-extraction-craft',
    youtubeId: '2xQ9d6W3jR5',
    title: '9 Bars at 93°C: Naked Portafilter Physics & Morning Café Ambience',
    channel: 'Roast Geometry',
    category: 'Craft & Studio',
    durationSec: 40,
    viewsLabel: '1.4M views',
    rank: 6,
    thumbnailUrl: thumbEspressoCraft,
    description:
      'Morning studio extraction study paired with mellow upright lounge chords and subtle espresso bar atmosphere.',
    chapters: [
      { label: 'Pre-Infusion', timeSec: 0 },
      { label: 'Crema Extraction', timeSec: 14 },
      { label: 'Tasting Notes', timeSec: 28 },
    ],
    chordProgression: [
      [155.56, 196.0, 233.08, 293.66],
      [146.83, 174.61, 207.65, 261.63],
      [130.81, 155.56, 196.0, 233.08],
      [116.54, 146.83, 174.61, 220.0],
    ],
    tempoBpm: 78,
    ambianceLevel: 0.032,
  },
];

export const CLIENT_POPULAR_CATALOG: MediaItem[] = CLIENT_TRACK_SPECS.map((spec) => ({
  id: spec.id,
  youtubeId: spec.youtubeId,
  title: spec.title,
  channel: spec.channel,
  category: spec.category,
  durationSec: spec.durationSec,
  viewsLabel: spec.viewsLabel,
  rank: spec.rank,
  thumbnailUrl: spec.thumbnailUrl,
  description: spec.description,
  chapters: spec.chapters,
  mediaUrl: `synth://${spec.id}`,
  sizeBytes: getEstimatedSizeBytes(spec.durationSec),
  mimeType: 'audio/wav',
  sourceType: 'popular',
}));

export function getClientTrackSpecById(id: string): SynthTrackSpec | undefined {
  return CLIENT_TRACK_SPECS.find((t) => t.id === id);
}

function writeAscii(view: DataView, offset: number, text: string) {
  for (let i = 0; i < text.length; i++) {
    view.setUint8(offset + i, text.charCodeAt(i));
  }
}

export function generateTrackWavBlob(track: SynthTrackSpec): Blob {
  const totalSamples = track.durationSec * SAMPLE_RATE;
  const blockAlign = CHANNELS * (BITS_PER_SAMPLE / 8);
  const dataBytes = totalSamples * blockAlign;
  const buffer = new ArrayBuffer(44 + dataBytes);
  const view = new DataView(buffer);

  writeAscii(view, 0, 'RIFF');
  view.setUint32(4, 36 + dataBytes, true);
  writeAscii(view, 8, 'WAVE');
  writeAscii(view, 12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, CHANNELS, true);
  view.setUint32(24, SAMPLE_RATE, true);
  view.setUint32(28, SAMPLE_RATE * blockAlign, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, BITS_PER_SAMPLE, true);
  writeAscii(view, 36, 'data');
  view.setUint32(40, dataBytes, true);

  const chords = track.chordProgression;
  const chordDurationSec = 4.0;
  const beatDurationSec = 60.0 / track.tempoBpm;

  let noiseState = 1234567;
  let pinkPrev = 0;

  for (let i = 0; i < totalSamples; i++) {
    const t = i / SAMPLE_RATE;
    const fadeIn = Math.min(1, t / 1.2);
    const fadeOut = Math.min(1, (track.durationSec - t) / 1.2);
    const masterEnv = fadeIn * fadeOut;

    const chordPos = t / chordDurationSec;
    const chordIdx = Math.floor(chordPos) % chords.length;
    const nextChordIdx = (chordIdx + 1) % chords.length;
    const chordFrac = chordPos - Math.floor(chordPos);
    const crossfade = chordFrac > 0.85 ? (chordFrac - 0.85) / 0.15 : 0;

    const currentNotes = chords[chordIdx];
    const nextNotes = chords[nextChordIdx];

    const beatFrac = (t % beatDurationSec) / beatDurationSec;
    const pulse = 0.68 + 0.32 * Math.exp(-beatFrac * 3.2);

    let left = 0;
    let right = 0;

    for (let n = 0; n < currentNotes.length; n++) {
      const freq = currentNotes[n] * (1 - crossfade) + nextNotes[n] * crossfade;
      const pan = (n / (currentNotes.length - 1)) * 0.6 - 0.3;
      const harmonic =
        Math.sin(2 * Math.PI * freq * t) * 0.58 +
        Math.sin(2 * Math.PI * freq * 2 * t) * 0.14 * Math.exp(-beatFrac * 2.5) +
        Math.sin(2 * Math.PI * (freq * 0.5) * t) * (n === 0 ? 0.25 : 0);

      left += harmonic * (1 - pan) * 0.16;
      right += harmonic * (1 + pan) * 0.16;
    }

    noiseState = (Math.imul(noiseState, 1664525) + 1013904223) >>> 0;
    const white = (noiseState / 0xffffffff) * 2 - 1;
    pinkPrev = pinkPrev * 0.92 + white * 0.08;
    const ambiance = pinkPrev * track.ambianceLevel;

    const lSample = Math.max(-0.95, Math.min(0.95, (left * pulse + ambiance) * masterEnv));
    const rSample = Math.max(-0.95, Math.min(0.95, (right * pulse + ambiance * 0.95) * masterEnv));

    const offset = 44 + i * 4;
    view.setInt16(offset, Math.round(lSample * 32767), true);
    view.setInt16(offset + 2, Math.round(rSample * 32767), true);
  }

  return new Blob([buffer], { type: 'audio/wav' });
}
