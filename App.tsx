import React, { useState } from 'react';
import { AudioWaveform, Zap, Mic2, Speech } from 'lucide-react';
import LiveAudioView from './components/LiveAudioView';
import FastChatView from './components/FastChatView';
import TranscriptionView from './components/TranscriptionView';
import TTSView from './components/TTSView';
import { ViewState } from './types';

const App: React.FC = () => {
  const [currentView, setCurrentView] = useState<ViewState>(ViewState.LIVE_AUDIO);

  const renderView = () => {
    switch (currentView) {
      case ViewState.LIVE_AUDIO:
        return <LiveAudioView />;
      case ViewState.FAST_CHAT:
        return <FastChatView />;
      case ViewState.TRANSCRIPTION:
        return <TranscriptionView />;
      case ViewState.TTS:
        return <TTSView />;
      default:
        return <LiveAudioView />;
    }
  };

  return (
    <div className="min-h-screen bg-[#0f172a] text-slate-100 flex flex-col overflow-hidden">
      {/* Header */}
      <header className="h-16 border-b border-slate-800 bg-slate-900/80 backdrop-blur-md flex items-center justify-between px-6 shrink-0 z-10">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 bg-gradient-to-br from-blue-500 to-purple-600 rounded-lg flex items-center justify-center shadow-lg shadow-blue-500/20">
            <AudioWaveform className="text-white w-5 h-5" />
          </div>
          <h1 className="font-bold text-xl tracking-tight">"SA.HF"<span className="text-slate-400 font-light">Voice</span></h1>
        </div>
        <div className="text-xs text-slate-500 border border-slate-800 rounded-full px-3 py-1 bg-slate-900">
          v2.5 Flash & Live API
        </div>
      </header>

      {/* Main Layout */}
      <div className="flex-1 flex flex-col md:flex-row overflow-hidden">
        {/* Navigation Sidebar */}
        <nav className="w-full md:w-64 bg-slate-900 border-r border-slate-800 flex flex-col p-4 gap-2 shrink-0">
          <NavButton 
            active={currentView === ViewState.LIVE_AUDIO} 
            onClick={() => setCurrentView(ViewState.LIVE_AUDIO)}
            icon={<Mic2 size={18} />}
            label="Live Conversation"
            desc="Real-time voice"
          />
          <NavButton 
            active={currentView === ViewState.FAST_CHAT} 
            onClick={() => setCurrentView(ViewState.FAST_CHAT)}
            icon={<Zap size={18} />}
            label="Fast Chat"
            desc="Flash Lite model"
          />
          <NavButton 
            active={currentView === ViewState.TRANSCRIPTION} 
            onClick={() => setCurrentView(ViewState.TRANSCRIPTION)}
            icon={<AudioWaveform size={18} />}
            label="Transcription"
            desc="Audio to text"
          />
          <NavButton 
            active={currentView === ViewState.TTS} 
            onClick={() => setCurrentView(ViewState.TTS)}
            icon={<Speech size={18} />}
            label="Text to Speech"
            desc="Multilingual generation"
          />
        </nav>

        {/* Main Content Area */}
        <main className="flex-1 overflow-hidden relative bg-[url('https://grainy-gradients.vercel.app/noise.svg')] bg-opacity-20">
           <div className="absolute inset-0 bg-gradient-to-br from-blue-500/5 via-transparent to-purple-500/5 pointer-events-none" />
           {renderView()}
        </main>
      </div>
    </div>
  );
};

interface NavButtonProps {
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
  desc: string;
}

const NavButton: React.FC<NavButtonProps> = ({ active, onClick, icon, label, desc }) => (
  <button
    onClick={onClick}
    className={`w-full text-left p-3 rounded-xl transition-all duration-200 flex items-center gap-4 group ${
      active 
        ? 'bg-blue-600 text-white shadow-lg shadow-blue-900/20' 
        : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'
    }`}
  >
    <div className={`p-2 rounded-lg ${active ? 'bg-white/10' : 'bg-slate-800 group-hover:bg-slate-700'}`}>
      {icon}
    </div>
    <div>
      <div className="font-medium text-sm">{label}</div>
      <div className={`text-xs ${active ? 'text-blue-200' : 'text-slate-500'}`}>{desc}</div>
    </div>
  </button>
);

export default App;
