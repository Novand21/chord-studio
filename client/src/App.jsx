import { useEffect, useState } from 'react';
import { Music, Gauge, BookOpen } from 'lucide-react';

export default function App() {
  const [activeTab, setActiveTab] = useState('chords');
  const [presets, setPresets] = useState([]);
  const [apiStatus, setApiStatus] = useState('loading');

  useEffect(() => {
    fetch(`${import.meta.env.VITE_API_URL}/api/presets`)
      .then((res) => {
        if (!res.ok) throw new Error('API request failed');
        return res.json();
      })
      .then((data) => {
        setPresets(data);
        setApiStatus('connected');
      })
      .catch(() => setApiStatus('error'));
  }, []);

  const navItems = [
    { id: 'chords', label: 'Chord Player', icon: Music },
    { id: 'metronome', label: 'Metronome', icon: Gauge },
    { id: 'theory', label: 'Music Theory', icon: BookOpen },
  ];

  const statusConfig = {
    connected: { text: 'API Connected', style: 'status-connected' },
    error: { text: 'API Offline', style: 'status-error' },
    loading: { text: 'Connecting...', style: 'status-loading' },
  };

  const currentStatus = statusConfig[apiStatus];

  return (
    <div className="studio-page">
      {/* Top Navigation Bar */}
      <header className="studio-header">
        <div className="studio-header-inner">
          <div className="flex items-center gap-2.5">
            <div className="studio-logo-box">
              <Music className="w-5 h-5 text-white" />
            </div>
            <span className="font-bold text-lg tracking-tight">Chord Studio</span>
          </div>

          <nav className="studio-nav">
            {navItems.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                onClick={() => setActiveTab(id)}
                className={`nav-tab ${activeTab === id ? 'nav-tab-active' : 'nav-tab-idle'}`}
              >
                <Icon className="w-4 h-4" />
                <span className="hidden sm:inline">{label}</span>
              </button>
            ))}
          </nav>
        </div>
      </header>

      {/* Main Workspace */}
      <main className="studio-main">
        {activeTab === 'chords' && (
          <section className="space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <h1 className="text-2xl font-bold">Chord Player</h1>
                <p className="text-sm text-slate-400">
                  Connected presets loaded live from your Node.js API
                </p>
              </div>

              <span className={`status-badge ${currentStatus.style}`}>
                {currentStatus.text}
              </span>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              {presets.map((preset) => (
                <div key={preset.id} className="studio-card">
                  <div className="flex items-center justify-between mb-3">
                    <h2 className="font-semibold text-lg">{preset.title}</h2>
                    <span className="bpm-badge">{preset.bpm} BPM</span>
                  </div>

                  <p className="text-xs text-slate-400 mb-3">Key of {preset.key}</p>

                  <div className="flex flex-wrap gap-2">
                    {preset.chords.map((chord, index) => (
                      <span key={index} className="chord-pill">
                        {chord}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {activeTab === 'metronome' && (
          <div className="studio-placeholder">
            Metronome workspace ready — we will plug in Tone.js here next!
          </div>
        )}

        {activeTab === 'theory' && (
          <div className="studio-placeholder">
            Music Theory Essentials workspace ready — interactive piano &amp; lessons coming up!
          </div>
        )}
      </main>
    </div>
  );
}