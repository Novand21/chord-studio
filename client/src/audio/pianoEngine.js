import * as Tone from 'tone';

// Module-level synth and timer list (kept outside React to avoid audio glitches)
let pianoSynth = null;
let scheduledTimers = [];

/**
 * Lazily creates a bright, piano-like PolySynth the first time a note is played.
 */
function getPianoSynth() {
  if (!pianoSynth) {
    pianoSynth = new Tone.PolySynth(Tone.Synth, {
      oscillator: { type: 'triangle' },
      envelope: {
        attack: 0.01,
        decay: 0.35,
        sustain: 0.25,
        release: 0.9,
      },
    }).toDestination();

    // Prevent audio clipping when several keys ring together
    pianoSynth.volume.value = -6;
  }
  return pianoSynth;
}

/**
 * Plays a single piano key immediately (e.g., "C4" or "F#4").
 */
export async function playPianoNote(note) {
  await Tone.start();
  getPianoSynth().triggerAttackRelease(note, '4n');
}

/**
 * Plays a list of notes either one-by-one (scale) or stacked together (chord),
 * and reports the currently sounding note back to React so the key lights up.
 */
export async function playTheoryPreview({ notes, mode, onActiveNote }) {
  if (!notes || notes.length === 0) return;

  stopPianoPlayback();
  await Tone.start();

  const synth = getPianoSynth();
  const now = Tone.now();

  if (mode === 'chord') {
    // Strike all chord notes at the exact same moment
    synth.triggerAttackRelease(notes, '2n', now);
    onActiveNote?.(notes);

    const endTimer = setTimeout(() => onActiveNote?.([]), 850);
    scheduledTimers.push(endTimer);
    return;
  }

  // Scale mode: step up through each note every 260ms
  const stepSeconds = 0.26;

  notes.forEach((note, index) => {
    const startTime = now + index * stepSeconds;
    synth.triggerAttackRelease(note, '8n', startTime);

    const highlightTimer = setTimeout(() => {
      onActiveNote?.([note]);
    }, index * stepSeconds * 1000);

    scheduledTimers.push(highlightTimer);
  });

  // Clear the active highlight once the final note finishes
  const finishTimer = setTimeout(() => {
    onActiveNote?.([]);
  }, notes.length * stepSeconds * 1000 + 250);

  scheduledTimers.push(finishTimer);
}

/**
 * Cancels pending highlight timers and silences any ringing piano notes.
 */
export function stopPianoPlayback() {
  scheduledTimers.forEach((timerId) => clearTimeout(timerId));
  scheduledTimers = [];

  if (pianoSynth) {
    pianoSynth.releaseAll();
  }
}