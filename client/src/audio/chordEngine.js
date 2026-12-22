import * as Tone from 'tone';
import { Chord, Note } from 'tonal';

// Module-level audio state (kept outside React so re-renders never glitch playback)
let chordSynth = null
let loopEventId = null
let currentIndex = 0


/**
 * Lazily creates a PolySynth capable of playing 4–5 notes simultaneously.
 * Triangle waves + gentle release give a warm electric-piano tone.
 */

function getChordSynth(){
    if(!chordSynth){
        chordSynth = new Tone.PolySynth(Tone.Synth, {
            oscillator: { type: 'triangle' },
            envelope: {
                attack: 0.02,
                decay: 0.3,
                sustain: 0.4,
                release: 0.8,
            }
        }).toDestination()
        // lower the volume slightly so it doesn't distort other notes
        chordSynth.volume.value = -8
    }
    return chordSynth
}

/**
 * Uses Tonal to convert a chord symbol (e.g., "G7") into playable notes with octaves.
 * Example: "G7" -> ["G3", "G4", "B4", "D5", "F5"]
 */

export function getChordNotes(symbol) {
  const info = Chord.get(symbol);
  if (!info.notes || info.notes.length === 0) return [];

  let octave = 4;
  let prevChroma = -1;

  // Stack chord notes upward so each note sits higher than the previous one
  const trebleNotes = info.notes.map((noteName) => {
    const chroma = Note.chroma(noteName);
    if (chroma !== undefined && chroma <= prevChroma) {
      octave += 1;
    }
    prevChroma = chroma ?? prevChroma;
    return `${noteName}${octave}`;
  });

  // Add a deeper root bass note one octave lower for warmth
  const bassNote = `${info.notes[0]}3`;
  return [bassNote, ...trebleNotes];
}

/**
 * Returns clean note names without octaves for display on chord cards (e.g., "C · E · G").
 */
export function getChordNoteLabels(symbol) {
  const info = Chord.get(symbol);
  return info.notes ? info.notes.join(' · ') : '';
}

/**
 * Clamps BPM safely and updates Tone's global tempo clock live.
 */
export function setChordBpm(bpm) {
  const clamped = Math.min(200, Math.max(40, Math.round(Number(bpm))));
  Tone.getTransport().bpm.value = clamped;
  return clamped;
}

/**
 * Plays a single chord immediately (used when clicking a chord card to preview it).
 */
export async function playSingleChord(symbol) {
  await Tone.start();
  const notes = getChordNotes(symbol);
  if (notes.length > 0) {
    getChordSynth().triggerAttackRelease(notes, '2n');
  }
}

/**
 * Loops through an array of chords, playing each chord for 1 full bar ('1m').
 */
export async function startChordProgression({ chords, bpm, onChordChange }) {
  if (!chords || chords.length === 0) return;

  // Clear any existing loop first so tracks never overlap
  stopChordProgression();
  await Tone.start();

  setChordBpm(bpm);
  currentIndex = 0;

  const transport = Tone.getTransport();
  const draw = Tone.getDraw();

  loopEventId = transport.scheduleRepeat((time) => {
    const index = currentIndex;
    const notes = getChordNotes(chords[index]);

    if (notes.length > 0) {
      // Hold each chord for 3 beats ('2n.') inside a 4-beat bar for a natural strum breath
      getChordSynth().triggerAttackRelease(notes, '2n.', time);
    }

    // Highlight the active chord card in React in sync with the audio clock
    draw.schedule(() => {
      onChordChange(index);
    }, time);

    currentIndex = (currentIndex + 1) % chords.length;
  }, '1m');

  transport.start();
}

/**
 * Stops playback, clears the loop, and releases any ringing notes.
 */
export function stopChordProgression() {
  const transport = Tone.getTransport();
  if (loopEventId !== null) {
    transport.clear(loopEventId);
    loopEventId = null;
  }
  if (transport.state === 'started') {
    transport.stop();
  }
  if (chordSynth) {
    chordSynth.releaseAll();
  }
  currentIndex = 0;
}