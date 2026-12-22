import { useState } from 'react';
import { BookOpen, Gauge, Music } from 'lucide-react';
import ChordPlayerPage from './pages/ChordPlayerPage';
import MetronomePage from './pages/MetronomePage';

export default function App() {
  // Tracks which tab is currently visible in the main workspace
  const [activeTab, setActiveTab] = useState('chords');

  const navItems = [
    { id: 'chords', label: 'Chord Player', icon: Music },
    { id: 'metronome', label: 'Metronome', icon: Gauge },
    { id: 'theory', label: 'Music Theory', icon: BookOpen },
  ];

  return (
    <div className="studio-page">
      {/* Sticky Top Navigation Bar */}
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

      {/* Main Content Area */}
      <main className="studio-main">
        {activeTab === 'chords' && <ChordPlayerPage />}
        {activeTab === 'metronome' && <MetronomePage />}
        {activeTab === 'theory' && (
          <div className="studio-placeholder">
            Music Theory Essentials workspace ready — interactive piano &amp; lessons coming up!
          </div>
        )}
      </main>
    </div>
  );
}