import { useEffect, useRef, useState } from 'react';
import { Minus, Play, Plus, Square } from 'lucide-react';
import {
  parseTimeSignature,
  setMetronomeBpm,
  startMetronome,
  stopMetronome,
  updateMetronomeSignature,
} from '../audio/metronomeEngine';

export default function MetronomePage() {
  // React state: updating any of these values automatically re-renders the UI
  const [bpm, setBpm] = useState(100);
  const [timeSignature, setTimeSignature] = useState('4/4');
  const [isPlaying, setIsPlaying] = useState(false);
  const [activeBeat, setActiveBeat] = useState(-1); // -1 means no beat dot is lit

  // Keeps a live reference to togglePlayback so the Spacebar listener always calls the latest version
  const toggleRef = useRef(null);

  // Determine how many beat dots to render (e.g., 4 for "4/4", 6 for "6/8")
  const { beatsPerBar } = parseTimeSignature(timeSignature);

  // Clamps the BPM (40–240), updates Tone.js, and updates the display
  const handleBpmChange = (nextValue) => {
    const clamped = setMetronomeBpm(nextValue);
    setBpm(clamped);
  };

  // Updates the selected time signature and restarts the audio loop if currently playing
  const handleTimeSignatureChange = (event) => {
    const nextSig = event.target.value;
    setTimeSignature(nextSig);
    setActiveBeat(-1);
    updateMetronomeSignature({
      timeSignature: nextSig,
      onBeat: setActiveBeat,
    });
  };

  // Starts or stops Tone.js playback and toggles the button state
  const togglePlayback = async () => {
    if (isPlaying) {
      stopMetronome();
      setIsPlaying(false);
      setActiveBeat(-1);
    } else {
      await startMetronome({
        bpm,
        timeSignature,
        onBeat: setActiveBeat, // Lets the audio engine light up each beat dot on time
      });
      setIsPlaying(true);
    }
  };

  // Refresh the ref on every render so the keyboard listener never uses outdated state
  toggleRef.current = togglePlayback;

  // Sets up the Spacebar shortcut and stops audio cleanly if you leave the Metronome tab
  useEffect(() => {
    const handleKeyDown = (event) => {
      const tag = event.target.tagName;

      // Ignore Spacebar if the user is focused on an input, dropdown, or button
      if (event.code === 'Space' && !['INPUT', 'SELECT', 'TEXTAREA', 'BUTTON'].includes(tag)) {
        event.preventDefault(); // Prevent the browser from scrolling down
        toggleRef.current?.();
      }
    };

    window.addEventListener('keydown', handleKeyDown);

    // Cleanup runs automatically when switching away from the Metronome tab
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      stopMetronome();
    };
  }, []);

  return (
    <section className="metronome-card">
      {/* Header Title */}
      <div className="text-center space-y-1">
        <h1 className="text-2xl font-bold tracking-tight">Metronome</h1>
        <p className="text-sm text-slate-400">
          Click Start or press Spacebar to toggle playback
        </p>
      </div>

      {/* Beat Indicator Dots */}
      <div className="flex justify-center gap-3 py-2">
        {Array.from({ length: beatsPerBar }).map((_, index) => {
          const isCurrent = index === activeBeat;

          // Beat 0 glows amber (downbeat), other active beats glow indigo, rest stay dim
          const dotStyle = isCurrent
            ? index === 0
              ? 'beat-dot-accent'
              : 'beat-dot-active'
            : 'beat-dot-idle';

          return <span key={index} className={`beat-dot ${dotStyle}`} />;
        })}
      </div>

      {/* BPM Counter & Minus / Plus Stepper Buttons */}
      <div className="flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={() => handleBpmChange(bpm - 1)}
          className="bpm-step-btn"
          aria-label="Decrease BPM"
        >
          <Minus className="w-5 h-5" />
        </button>

        <div className="text-center">
          {/* tabular-nums keeps digits aligned so numbers don't jump horizontally */}
          <div className="text-5xl font-extrabold tabular-nums">{bpm}</div>
          <div className="text-xs uppercase tracking-widest text-slate-400">BPM</div>
        </div>

        <button
          type="button"
          onClick={() => handleBpmChange(bpm + 1)}
          className="bpm-step-btn"
          aria-label="Increase BPM"
        >
          <Plus className="w-5 h-5" />
        </button>
      </div>

      {/* BPM Range Slider */}
      <input
        type="range"
        min="40"
        max="240"
        value={bpm}
        onChange={(event) => handleBpmChange(event.target.value)}
        className="w-full accent-indigo-500 cursor-pointer"
      />

      {/* Time Signature Dropdown */}
      <div className="flex items-center justify-between">
        <label htmlFor="time-signature" className="text-sm font-medium text-slate-300">
          Time Signature
        </label>
        <select
          id="time-signature"
          value={timeSignature}
          onChange={handleTimeSignatureChange}
          className="metro-select"
        >
          <option value="4/4">4/4</option>
          <option value="3/4">3/4</option>
          <option value="2/4">2/4</option>
          <option value="6/8">6/8</option>
        </select>
      </div>

      {/* Main Play / Stop Toggle Button */}
      <button
        type="button"
        onClick={togglePlayback}
        className={`metronome-toggle ${isPlaying ? 'metronome-stop' : 'metronome-start'}`}
      >
        {isPlaying ? <Square className="w-4 h-4" /> : <Play className="w-4 h-4" />}
        {isPlaying ? 'Stop' : 'Start'}
      </button>
    </section>
  );
}