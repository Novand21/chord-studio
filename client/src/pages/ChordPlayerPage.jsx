import { useEffect, useRef, useState } from 'react';
import { Play, Plus, Save, Square, Trash2, Volume2, X } from 'lucide-react';
import {
  getChordNoteLabels,
  playSingleChord,
  setChordBpm,
  startChordProgression,
  stopChordProgression,
} from '../audio/chordEngine';
import {
  deleteProgression,
  fetchProgressions,
  saveProgression,
} from '../services/api';

// Available root notes and chord qualities for the chord builder
const ROOT_NOTES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
const CHORD_QUALITIES = [
  { label: 'Major', suffix: '' },
  { label: 'Minor', suffix: 'm' },
  { label: '7th', suffix: '7' },
  { label: 'Maj7', suffix: 'maj7' },
  { label: 'm7', suffix: 'm7' },
  { label: 'sus4', suffix: 'sus4' },
  { label: 'dim', suffix: 'dim' },
];

export default function ChordPlayerPage() {
  // Active chord progression state inside the editor
  const [chords, setChords] = useState(['C', 'G', 'Am', 'F']);
  const [bpm, setBpm] = useState(100);
  const [isPlaying, setIsPlaying] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);

  // Chord builder dropdown selections
  const [selectedRoot, setSelectedRoot] = useState('C');
  const [selectedQuality, setSelectedQuality] = useState('');

  // Cloud database state (presets + user-saved progressions)
  const [library, setLibrary] = useState([]);
  const [apiStatus, setApiStatus] = useState('loading');
  const [saveTitle, setSaveTitle] = useState('');
  const [saveMessage, setSaveMessage] = useState('');

  const toggleRef = useRef(null);

    // Load presets and saved progressions from Express/Neon when the page opens
    useEffect(() => {
        fetchProgressions()
        .then((data) => {
            setLibrary(data);
            setApiStatus('connected');
        })
        .catch((err) => {
            // Print the exact failure reason in F12 -> Console for easier debugging
            console.error('Failed to connect to API:', err);
            setApiStatus('error');
        });
    }, []);

  // Helper to stop playback cleanly whenever chords are edited or swapped
  const stopPlayback = () => {
    stopChordProgression();
    setIsPlaying(false);
    setActiveIndex(-1);
  };

  // Start or stop looping through the current chord grid
  const togglePlayback = async () => {
    if (isPlaying) {
      stopPlayback();
    } else if (chords.length > 0) {
      await startChordProgression({
        chords,
        bpm,
        onChordChange: setActiveIndex,
      });
      setIsPlaying(true);
    }
  };

  toggleRef.current = togglePlayback;

  // Spacebar shortcut + cleanup audio when switching to another tab
  useEffect(() => {
    const handleKeyDown = (event) => {
      const tag = event.target.tagName;
      if (event.code === 'Space' && !['INPUT', 'SELECT', 'TEXTAREA', 'BUTTON'].includes(tag)) {
        event.preventDefault();
        toggleRef.current?.();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      stopChordProgression();
    };
  }, []);

  // Update BPM live without stopping the chord loop
  const handleBpmChange = (nextValue) => {
    const clamped = setChordBpm(nextValue);
    setBpm(clamped);
  };

  // Append a new chord to the progression and preview its sound
  const handleAddChord = () => {
    if (chords.length >= 16) return; // Cap grid at 16 chords for a clean layout
    stopPlayback();
    const newSymbol = `${selectedRoot}${selectedQuality}`;
    setChords([...chords, newSymbol]);
    playSingleChord(newSymbol);
  };

  // Remove a single chord slot by index
  const handleRemoveChord = (indexToRemove, event) => {
    event.stopPropagation(); // Prevent triggering card click preview
    if (chords.length <= 1) return; // Keep at least one chord in the grid
    stopPlayback();
    setChords(chords.filter((_, index) => index !== indexToRemove));
  };

  // Load a preset or saved progression from the cloud list into the player
  const handleLoadProgression = (item) => {
    stopPlayback();
    setChords(item.chords);
    handleBpmChange(item.bpm);
    playSingleChord(item.chords[0]);
  };

  // Save the current progression to Neon PostgreSQL via Express
  const handleSave = async (event) => {
    event.preventDefault();
    if (!saveTitle.trim()) return;

    setSaveMessage('Saving...');
    try {
      const created = await saveProgression({
        title: saveTitle,
        key: chords[0],
        bpm,
        chords,
      });
      // Add the new saved row to the top of our local library list
      setLibrary([created, ...library]);
      setSaveTitle('');
      setSaveMessage('Saved to cloud!');
      setTimeout(() => setSaveMessage(''), 2500);
    } catch (err) {
      setSaveMessage(err.message);
    }
  };

  // Delete a user-saved progression from Neon PostgreSQL
  const handleDeleteSaved = async (id, event) => {
    event.stopPropagation();
    try {
      await deleteProgression(id);
      setLibrary(library.filter((item) => item.id !== id));
    } catch (err) {
      console.error(err);
    }
  };

  const presets = library.filter((item) => item.is_preset);
  const savedItems = library.filter((item) => !item.is_preset);

  const statusConfig = {
    connected: { text: 'Cloud DB Connected', style: 'status-connected' },
    error: { text: 'API Offline (start server/)', style: 'status-error' },
    loading: { text: 'Connecting...', style: 'status-loading' },
  };
  const currentStatus = statusConfig[apiStatus];

  return (
    <div className="space-y-8">
      {/* Page Header & Connection Badge */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Chord Player</h1>
          <p className="text-sm text-slate-400">
            Click any chord to hear it, press Play (or Spacebar) to loop, and save to the cloud
          </p>
        </div>
        <span className={`status-badge ${currentStatus.style}`}>{currentStatus.text}</span>
      </div>

      {/* Playback Controls & Chord Builder Toolbar */}
      <div className="player-toolbar">
        {/* Play / Stop + BPM */}
        <div className="flex flex-wrap items-center gap-4">
          <button
            type="button"
            onClick={togglePlayback}
            className={`px-5 py-2.5 rounded-xl font-semibold text-white flex items-center gap-2 transition cursor-pointer ${
              isPlaying ? 'bg-rose-600 hover:bg-rose-500' : 'bg-indigo-600 hover:bg-indigo-500'
            }`}
          >
            {isPlaying ? <Square className="w-4 h-4" /> : <Play className="w-4 h-4" />}
            {isPlaying ? 'Stop' : 'Play Loop'}
          </button>

          <div className="flex items-center gap-3">
            <span className="bpm-badge">{bpm} BPM</span>
            <input
              type="range"
              min="40"
              max="200"
              value={bpm}
              onChange={(event) => handleBpmChange(event.target.value)}
              className="w-28 sm:w-36 accent-indigo-500 cursor-pointer"
              aria-label="Chord progression BPM"
            />
          </div>
        </div>

        {/* Add Chord Picker */}
        <div className="flex items-center gap-2">
          <select
            value={selectedRoot}
            onChange={(event) => setSelectedRoot(event.target.value)}
            className="metro-select"
            aria-label="Chord root note"
          >
            {ROOT_NOTES.map((note) => (
              <option key={note} value={note}>
                {note}
              </option>
            ))}
          </select>

          <select
            value={selectedQuality}
            onChange={(event) => setSelectedQuality(event.target.value)}
            className="metro-select"
            aria-label="Chord quality"
          >
            {CHORD_QUALITIES.map((q) => (
              <option key={q.label} value={q.suffix}>
                {q.label}
              </option>
            ))}
          </select>

          <button type="button" onClick={handleAddChord} className="btn-secondary">
            <Plus className="w-4 h-4" />
            Add
          </button>
        </div>
      </div>

      {/* Active Chord Progression Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {chords.map((chord, index) => {
          const isCurrent = index === activeIndex;
          return (
            <div
              key={`${chord}-${index}`}
              onClick={() => playSingleChord(chord)}
              className={`chord-slot ${isCurrent ? 'chord-slot-active' : 'chord-slot-idle'}`}
            >
              {/* Delete slot button (disabled when only 1 chord remains) */}
              {chords.length > 1 && (
                <button
                  type="button"
                  onClick={(event) => handleRemoveChord(index, event)}
                  className="chord-remove-btn"
                  aria-label={`Remove ${chord}`}
                >
                  <X className="w-4 h-4" />
                </button>
              )}

              <div className="text-xs text-slate-500 font-mono mb-1">Bar {index + 1}</div>
              <div className="text-2xl font-bold text-slate-100">{chord}</div>
              <div className="text-xs font-mono text-indigo-300 mt-1.5 flex items-center justify-center gap-1">
                <Volume2 className="w-3 h-3 opacity-60" />
                {getChordNoteLabels(chord)}
              </div>
            </div>
          );
        })}
      </div>

      {/* Save Current Progression to Cloud Database */}
      <form onSubmit={handleSave} className="player-toolbar">
        <div className="flex flex-wrap items-center gap-3 flex-1">
          <input
            type="text"
            value={saveTitle}
            onChange={(event) => setSaveTitle(event.target.value)}
            placeholder="Name your progression (e.g. Lo-Fi Sunset)..."
            className="studio-input flex-1 min-w-55"
          />
          <button type="submit" className="btn-primary flex items-center gap-2">
            <Save className="w-4 h-4" />
            Save to Cloud
          </button>
        </div>
        {saveMessage && <span className="text-sm text-emerald-400">{saveMessage}</span>}
      </form>

      {/* Saved Progressions from Neon (only shown once the user has saved at least one) */}
      {savedItems.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-lg font-semibold">Your Saved Progressions</h2>
          <div className="grid sm:grid-cols-2 gap-4">
            {savedItems.map((item) => (
              <div
                key={item.id}
                onClick={() => handleLoadProgression(item)}
                className="studio-card cursor-pointer"
              >
                <div className="flex items-center justify-between mb-2">
                  <h3 className="font-semibold">{item.title}</h3>
                  <div className="flex items-center gap-2">
                    <span className="bpm-badge">{item.bpm} BPM</span>
                    <button
                      type="button"
                      onClick={(event) => handleDeleteSaved(item.id, event)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-slate-800 transition cursor-pointer"
                      aria-label={`Delete ${item.title}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2 mt-2">
                  {item.chords.map((chord, i) => (
                    <span key={i} className="chord-pill">
                      {chord}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Built-in Starter Presets from Neon */}
      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Starter Presets</h2>
        <div className="grid sm:grid-cols-2 gap-4">
          {presets.map((preset) => (
            <div
              key={preset.id}
              onClick={() => handleLoadProgression(preset)}
              className="studio-card cursor-pointer"
            >
              <div className="flex items-center justify-between mb-2">
                <h3 className="font-semibold">{preset.title}</h3>
                <span className="bpm-badge">{preset.bpm} BPM</span>
              </div>
              <p className="text-xs text-slate-400 mb-3">
                Key of {preset.key} · Click to load
              </p>
              <div className="flex flex-wrap gap-2">
                {preset.chords.map((chord, i) => (
                  <span key={i} className="chord-pill">
                    {chord}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}