import { useEffect, useMemo, useState } from 'react';
import { BookOpen, ChevronDown, ChevronUp, Play, Sparkles } from 'lucide-react';
import { Chord, Note, Scale } from 'tonal';
import {
  playPianoNote,
  playTheoryPreview,
  stopPianoPlayback,
} from '../audio/pianoEngine';
import { fetchLessons } from '../services/api';


const ROOT_NOTES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B']

const SCALE_TYPES = [
  { label: 'Major', value: 'major' },
  { label: 'Natural Minor', value: 'minor' },
  { label: 'Major Pentatonic', value: 'major pentatonic' },
  { label: 'Minor Pentatonic', value: 'minor pentatonic' },
  { label: 'Blues', value: 'blues' },
  { label: 'Dorian', value: 'dorian' },
  { label: 'Mixolydian', value: 'mixolydian' },
];

const CHORD_TYPES = [
  { label: 'Major', value: '' },
  { label: 'Minor', value: 'm' },
  { label: 'Dominant 7th', value: '7' },
  { label: 'Major 7th', value: 'maj7' },
  { label: 'Minor 7th', value: 'm7' },
  { label: 'Diminished', value: 'dim' },
  { label: 'Suspended 4th', value: 'sus4' },
];

// 14 white keys spanning two octaves (C4 to B5)
const WHITE_KEYS = [
  'C4', 'D4', 'E4', 'F4', 'G4', 'A4', 'B4',
  'C5', 'D5', 'E5', 'F5', 'G5', 'A5', 'B5',
];

// 10 black keys with their seam position (slot = index of the white key to their right)
const BLACK_KEYS = [
  { note: 'C#4', slot: 1 },
  { note: 'D#4', slot: 2 },
  { note: 'F#4', slot: 4 },
  { note: 'G#4', slot: 5 },
  { note: 'A#4', slot: 6 },
  { note: 'C#5', slot: 8 },
  { note: 'D#5', slot: 9 },
  { note: 'F#5', slot: 11 },
  { note: 'G#5', slot: 12 },
  { note: 'A#5', slot: 13 },
];

// Fallback starter lessons shown only if the Neon lessons table is empty or offline
const FALLBACK_LESSONS = [
  {
    id: 'starter-1',
    title: 'Building Major & Minor Triads',
    category: 'Chords',
    summary: 'Every basic triad stacks three notes: Root, 3rd, and 5th.',
    content:
      'A Major chord uses a root, a major 3rd (4 semitones up), and a perfect 5th (7 semitones up). Lowering the 3rd by just one semitone turns any bright Major chord into a darker Minor chord.',
    demo: { mode: 'chord', root: 'C', type: '' },
  },
  {
    id: 'starter-2',
    title: 'The Major Scale Formula',
    category: 'Scales',
    summary: 'Whole–Whole–Half–Whole–Whole–Whole–Half unlocks all 12 keys.',
    content:
      'Starting on C and playing only the white keys gives you C Major. Apply that exact same spacing of whole steps (2 semitones) and half steps (1 semitone) from any root note to build any major scale.',
    demo: { mode: 'scale', root: 'C', type: 'major' },
  },
  {
    id: 'starter-3',
    title: 'Why 7th Chords Sound Jazzy',
    category: 'Harmony',
    summary: 'Adding a fourth note on top of a triad introduces warmth and tension.',
    content:
      'Major 7th chords add a dreamy, lush color, while Dominant 7th chords (like G7) create strong harmonic tension that naturally wants to resolve back home to the root chord.',
    demo: { mode: 'chord', root: 'G', type: '7' },
  },
];

/**
 * Turns a list of pitch names (e.g., ["C", "E", "G"]) into ascending notes with octaves
 * starting in octave 4 so Tone.js can play them cleanly from left to right on our piano.
 */

function buildAscendingNotes(noteNames, addOctaveTop = false){
    let octave = 4
    let prevChroma = -1

    const pitched = noteNames.map((name) => {
        const chroma = Note.chroma(name)
        if (chroma !== undefined && chroma <= prevChroma){
            octave += 1
        }
        prevChroma = chroma ?? prevChroma
        return `${name}${octave}`
    })

    // For scales, include the root one octave higher at the end for a finished sound
    if (addOctaveTop & noteNames.length > 0){
        const topOctave = octave + (Note.chroma(noteNames[0]) <= prevChroma ? 1 : 0)
        pitched.push(`${noteNames[0]}${topOctave}`)
    }

    return pitched
}


export default function TheoryPage() {
  // Explorer mode & selection state
  const [mode, setMode] = useState('scale'); // 'scale' or 'chord'
  const [root, setRoot] = useState('C');
  const [scaleType, setScaleType] = useState('major');
  const [chordType, setChordType] = useState('');

  // Tracks which piano keys are currently sounding (for green playback flash)
  const [playingNotes, setPlayingNotes] = useState([]);

  // Lessons fetched from Neon PostgreSQL
  const [lessons, setLessons] = useState([]);
  const [openLessonId, setOpenLessonId] = useState(null);
  const [lessonsSource, setLessonsSource] = useState('loading');

  // Load lessons from Express/Neon when the page mounts, and silence audio on exit
  useEffect(() => {
    fetchLessons()
      .then((rows) => {
        if (Array.isArray(rows) && rows.length > 0) {
          setLessons(rows);
          setOpenLessonId(rows[0].id);
          setLessonsSource('cloud');
        } else {
          setLessons(FALLBACK_LESSONS);
          setOpenLessonId(FALLBACK_LESSONS[0].id);
          setLessonsSource('local');
        }
      })
      .catch(() => {
        setLessons(FALLBACK_LESSONS);
        setOpenLessonId(FALLBACK_LESSONS[0].id);
        setLessonsSource('local');
      });

    return () => stopPianoPlayback();
  }, []);

  // Ask Tonal for the active scale or chord notes & intervals whenever controls change
  const theoryData = useMemo(() => {
    if (mode === 'scale') {
      const info = Scale.get(`${root} ${scaleType}`);
      return {
        label: `${root} ${SCALE_TYPES.find((s) => s.value === scaleType)?.label || scaleType}`,
        notes: info.notes || [],
        intervals: info.intervals || [],
        playableNotes: buildAscendingNotes(info.notes || [], true),
      };
    }

    const info = Chord.get(`${root}${chordType}`);
    return {
      label: `${root}${chordType || ' Major'}`,
      notes: info.notes || [],
      intervals: info.intervals || [],
      playableNotes: buildAscendingNotes(info.notes || [], false),
    };
  }, [mode, root, scaleType, chordType]);

  // Store note chromas (0–11) so enharmonics like Eb and D# match the same piano key
  const rootChroma = Note.chroma(root);
  const highlightedChromas = useMemo(
    () => new Set(theoryData.notes.map((n) => Note.chroma(n))),
    [theoryData.notes]
  );

  // Convert currently sounding notes (e.g., "Eb4") to "chroma-octave" keys for exact matching
  const playingKeyIds = useMemo(
    () => new Set(playingNotes.map((n) => `${Note.chroma(n)}-${Note.octave(n)}`)),
    [playingNotes]
  );

  // Trigger a single piano key click with brief visual feedback
  const handleKeyPress = (note) => {
    playPianoNote(note);
    setPlayingNotes([note]);
    setTimeout(() => {
      setPlayingNotes((current) => current.filter((n) => n !== note));
    }, 260);
  };

  // Play the full selected scale or chord aloud
  const handlePlayPreview = () => {
    playTheoryPreview({
      notes: theoryData.playableNotes,
      mode,
      onActiveNote: setPlayingNotes,
    });
  };

  // Picks the right Tailwind class for each white or black piano key
  const getKeyClass = (note, isBlack) => {
    const chroma = Note.chroma(note);
    const keyId = `${chroma}-${Note.octave(note)}`;
    const prefix = isBlack ? 'piano-black' : 'piano-white';

    if (playingKeyIds.has(keyId)) return `${prefix}-key ${prefix}-playing`;
    if (chroma === rootChroma) return `${prefix}-key ${prefix}-root`;
    if (highlightedChromas.has(chroma)) return `${prefix}-key ${prefix}-scale`;
    return `${prefix}-key ${prefix}-idle`;
  };

  // Allows a lesson card with a demo preset to load straight onto the keyboard
  const handleLoadLessonDemo = (demo) => {
    setMode(demo.mode);
    setRoot(demo.root);
    if (demo.mode === 'scale') setScaleType(demo.type);
    if (demo.mode === 'chord') setChordType(demo.type);
  };

  return (
    <div className="space-y-8">
      {/* Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Music Theory Essentials</h1>
          <p className="text-sm text-slate-400">
            Explore scales and chords on the interactive piano, then review the core lessons below
          </p>
        </div>
        <span
          className={`status-badge ${
            lessonsSource === 'cloud' ? 'status-connected' : 'status-loading'
          }`}
        >
          {lessonsSource === 'cloud' ? 'Lessons from Cloud DB' : 'Built-in Lessons'}
        </span>
      </div>

      {/* Scale & Chord Explorer Toolbar */}
      <div className="player-toolbar">
        <div className="flex flex-wrap items-center gap-3">
          {/* Scale vs Chord Mode Switch */}
          <div className="mode-toggle-group">
            <button
              type="button"
              onClick={() => setMode('scale')}
              className={`mode-toggle-btn ${
                mode === 'scale' ? 'mode-toggle-active' : 'mode-toggle-idle'
              }`}
            >
              Scales
            </button>
            <button
              type="button"
              onClick={() => setMode('chord')}
              className={`mode-toggle-btn ${
                mode === 'chord' ? 'mode-toggle-active' : 'mode-toggle-idle'
              }`}
            >
              Chords
            </button>
          </div>

          {/* Root Note Picker */}
          <select
            value={root}
            onChange={(event) => setRoot(event.target.value)}
            className="metro-select"
            aria-label="Root note"
          >
            {ROOT_NOTES.map((note) => (
              <option key={note} value={note}>
                {note}
              </option>
            ))}
          </select>

          {/* Scale or Chord Quality Picker */}
          {mode === 'scale' ? (
            <select
              value={scaleType}
              onChange={(event) => setScaleType(event.target.value)}
              className="metro-select"
              aria-label="Scale type"
            >
              {SCALE_TYPES.map((scale) => (
                <option key={scale.value} value={scale.value}>
                  {scale.label}
                </option>
              ))}
            </select>
          ) : (
            <select
              value={chordType}
              onChange={(event) => setChordType(event.target.value)}
              className="metro-select"
              aria-label="Chord type"
            >
              {CHORD_TYPES.map((chord) => (
                <option key={chord.label} value={chord.value}>
                  {chord.label}
                </option>
              ))}
            </select>
          )}
        </div>

        {/* Play Scale / Chord Aloud Button */}
        <button
          type="button"
          onClick={handlePlayPreview}
          className="btn-primary flex items-center gap-2"
        >
          <Play className="w-4 h-4" />
          Play {mode === 'scale' ? 'Scale' : 'Chord'}
        </button>
      </div>

      {/* Active Scale / Chord Breakdown Bar */}
      <div className="studio-card flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="text-xs uppercase tracking-wider text-slate-400">
            Selected {mode === 'scale' ? 'Scale' : 'Chord'}
          </div>
          <div className="text-xl font-bold text-slate-100">{theoryData.label}</div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {theoryData.notes.map((note, idx) => (
            <div
              key={`${note}-${idx}`}
              className={`px-3 py-1.5 rounded-lg text-center font-mono ${
                idx === 0
                  ? 'bg-amber-400/20 border border-amber-400/50 text-amber-300'
                  : 'bg-indigo-500/15 border border-indigo-500/40 text-indigo-200'
              }`}
            >
              <div className="text-sm font-bold">{note}</div>
              <div className="text-[10px] opacity-75">{theoryData.intervals[idx]}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Interactive 2-Octave Piano Keyboard (C4 to B5) */}
      <div className="piano-frame space-y-3">
        {/* Color Legend */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
          <span>Click any key to hear it</span>
          <div className="flex items-center gap-4">
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-amber-400" />
              Root Note
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-indigo-500" />
              {mode === 'scale' ? 'Scale Tone' : 'Chord Tone'}
            </span>
          </div>
        </div>

        {/* Piano Keys Container */}
        <div className="relative flex min-w-150 select-none">
          {/* Render the 14 White Keys */}
          {WHITE_KEYS.map((note) => (
            <button
              key={note}
              type="button"
              onClick={() => handleKeyPress(note)}
              className={getKeyClass(note, false)}
              aria-label={`Piano key ${note}`}
            >
              {note}
            </button>
          ))}

          {/* Render the 10 Black Keys positioned precisely over white-key seams */}
          {BLACK_KEYS.map(({ note, slot }) => (
            <button
              key={note}
              type="button"
              onClick={() => handleKeyPress(note)}
              style={{ left: `calc(${slot} * (100% / 14))` }}
              className={getKeyClass(note, true)}
              aria-label={`Piano key ${note}`}
            >
              {note.replace(/[0-9]/g, '')}
            </button>
          ))}
        </div>
      </div>

      {/* Expandable Music Theory Lessons */}
      <section className="space-y-3">
        <div className="flex items-center gap-2">
          <BookOpen className="w-5 h-5 text-indigo-400" />
          <h2 className="text-lg font-semibold">Theory Lessons</h2>
        </div>

        <div className="space-y-3">
          {lessons.map((lesson) => {
            const isOpen = openLessonId === lesson.id;
            // Support common column names from PostgreSQL (summary/description, content/body)
            const category = lesson.category || lesson.level || 'Theory';
            const summary = lesson.summary || lesson.description || '';
            const body = lesson.content || lesson.body || summary;

            return (
              <div key={lesson.id} className="studio-card">
                <button
                  type="button"
                  onClick={() => setOpenLessonId(isOpen ? null : lesson.id)}
                  className="w-full flex items-center justify-between gap-4 text-left cursor-pointer"
                >
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <span className="bpm-badge">{category}</span>
                      <h3 className="font-semibold text-slate-100">{lesson.title}</h3>
                    </div>
                    {summary && <p className="text-sm text-slate-400">{summary}</p>}
                  </div>
                  {isOpen ? (
                    <ChevronUp className="w-5 h-5 text-slate-400 shrink-0" />
                  ) : (
                    <ChevronDown className="w-5 h-5 text-slate-400 shrink-0" />
                  )}
                </button>

                {isOpen && (
                  <div className="mt-4 pt-4 border-t border-slate-800 space-y-3">
                    <p className="text-sm leading-relaxed text-slate-300 whitespace-pre-line">
                      {body}
                    </p>

                    {lesson.demo && (
                      <button
                        type="button"
                        onClick={() => handleLoadLessonDemo(lesson.demo)}
                        className="btn-secondary"
                      >
                        <Sparkles className="w-4 h-4 text-amber-400" />
                        Highlight on Piano
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}

