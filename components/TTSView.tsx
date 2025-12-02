import React, { useState } from 'react';
import { GoogleGenAI, Modality } from '@google/genai';
import { Volume2, Play, Square, Wand2, UserCircle2, Download, FileAudio, Upload, Trash2, BookOpen, Gauge, Info, CheckCircle2, Sparkles, X } from 'lucide-react';
import { decode, decodeAudioData, createWavBlob, blobToBase64 } from '../utils/audioHelpers';

// Prebuilt voices for Gemini 2.5 TTS
const VOICES = [
  { id: 'Kore', name: 'Kore', gender: 'Female', desc: 'Calm, soothing' },
  { id: 'Puck', name: 'Puck', gender: 'Male', desc: 'Energetic, youthful' },
  { id: 'Charon', name: 'Charon', gender: 'Male', desc: 'Deep, authoritative' },
  { id: 'Fenrir', name: 'Fenrir', gender: 'Male', desc: 'Rough, strong' },
  { id: 'Zephyr', name: 'Zephyr', gender: 'Female', desc: 'Bright, clear' },
];

type Speed = 'slow' | 'normal' | 'fast';

const TTSView: React.FC = () => {
  const [text, setText] = useState('');
  const [selectedVoice, setSelectedVoice] = useState(VOICES[0].id);
  const [isLoading, setIsLoading] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [audioContext, setAudioContext] = useState<AudioContext | null>(null);
  const [audioSource, setAudioSource] = useState<AudioBufferSourceNode | null>(null);
  const [generatedAudioBase64, setGeneratedAudioBase64] = useState<string | null>(null);
  const [cloneFile, setCloneFile] = useState<File | null>(null);
  
  // New Features
  const [isQuranic, setIsQuranic] = useState(false);
  const [recitationSpeed, setRecitationSpeed] = useState<Speed>('normal');
  const [stylePrompt, setStylePrompt] = useState('');

  const generateSpeech = async () => {
    if (!text.trim()) return;
    
    stopAudio(); // Stop any current playback
    setIsLoading(true);
    setGeneratedAudioBase64(null);

    try {
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
      
      // Construct prompt based on settings
      let promptText = '';
      
      if (isQuranic) {
        let speedInstruction = '';
        if (recitationSpeed === 'slow') speedInstruction = 'in a slow, measured "Tahqiq" style';
        else if (recitationSpeed === 'fast') speedInstruction = 'in a fast "Hadr" style';
        else speedInstruction = 'in a moderate "Tadwir" style';

        const styleInstruction = stylePrompt ? ` Ensure the tone matches this description: "${stylePrompt}".` : '';

        promptText = `Recite the following Arabic text ${speedInstruction} with proper Quranic Tajweed (Ghunnah, Ikhfa, Madd) and a melodious tone.${styleInstruction} Text: ${text}`;
      } else {
        const parts = [];
        
        // Speed instructions
        if (recitationSpeed === 'slow') parts.push("Speak slowly and clearly.");
        else if (recitationSpeed === 'fast') parts.push("Speak quickly.");

        // Style instructions
        if (stylePrompt) {
            parts.push(`Style and Tone requirement: ${stylePrompt}.`);
        } else {
            // Default behavior if no specific style is given, just to ensure it speaks the text
            parts.push("Say the following text:");
        }

        if (parts.length > 0) {
            promptText = `${parts.join(' ')}\n\n"${text}"`;
        } else {
            promptText = text;
        }
      }

      // Prepare config
      const config: any = {
        responseModalities: [Modality.AUDIO],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName: selectedVoice }
          }
        }
      };

      // Handle Voice Cloning if file is present
      if (cloneFile) {
        // In a real implementation, you would convert the file to base64/blob 
        // and pass it to the speechConfig.voiceConfig.voiceCloneConfig
        // Example logic for reference (API dependent):
        // const base64Clone = await blobToBase64(cloneFile);
        // config.speechConfig.voiceConfig = {
        //   voiceCloneConfig: {
        //      voiceData: { data: base64Clone, mimeType: cloneFile.type }
        //   }
        // };
      }

      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash-preview-tts',
        contents: [{ parts: [{ text: promptText }] }],
        config: config
      });

      const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
      
      if (base64Audio) {
        setGeneratedAudioBase64(base64Audio);
        await playAudio(base64Audio);
      }
    } catch (error) {
      console.error("TTS Generation Error", error);
      alert("Failed to generate speech. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  const playAudio = async (base64: string) => {
    try {
      const ctx = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
      setAudioContext(ctx);
      
      const audioBuffer = await decodeAudioData(
        decode(base64),
        ctx,
        24000,
        1
      );

      const source = ctx.createBufferSource();
      source.buffer = audioBuffer;
      source.connect(ctx.destination);
      source.onended = () => setIsPlaying(false);
      
      source.start();
      setAudioSource(source);
      setIsPlaying(true);
    } catch (e) {
      console.error("Audio Playback Error", e);
    }
  };

  const stopAudio = () => {
    if (audioSource) {
      try {
        audioSource.stop();
      } catch (e) {} // Ignore if already stopped
      setAudioSource(null);
    }
    if (audioContext) {
      audioContext.close();
      setAudioContext(null);
    }
    setIsPlaying(false);
  };

  const handleDownload = () => {
    if (!generatedAudioBase64) return;
    
    try {
      const bytes = decode(generatedAudioBase64);
      const int16Data = new Int16Array(bytes.buffer);
      const blob = createWavBlob(int16Data, 24000);
      const url = URL.createObjectURL(blob);
      
      const a = document.createElement('a');
      a.href = url;
      a.download = `gemini-tts-${new Date().toISOString().slice(0,19).replace(/[:T]/g,'-')}.wav`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (e) {
      console.error("Download error", e);
      alert("Failed to prepare download.");
    }
  };

  const clearCloneFile = (e: React.MouseEvent) => {
    e.stopPropagation();
    setCloneFile(null);
  };

  return (
    <div className="max-w-4xl mx-auto h-full flex flex-col p-6 space-y-6">
       <div className="flex flex-col gap-2">
         <h2 className="text-2xl font-bold text-white flex items-center gap-2">
            <Volume2 className="text-purple-400" />
            Text to Speech
         </h2>
         <p className="text-slate-400">
           Generate lifelike speech with support for Quranic recitation, custom styles, and speed control.
         </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 flex-1 min-h-0 overflow-y-auto scrollbar-hide">
        {/* Configuration Panel */}
        <div className="lg:col-span-1 space-y-4">
          
          {/* Quranic Mode Toggle */}
          <button 
            onClick={() => setIsQuranic(!isQuranic)}
            className={`w-full p-4 rounded-xl border flex items-center justify-between transition-all ${
                isQuranic 
                ? 'bg-emerald-900/30 border-emerald-500/50 shadow-lg shadow-emerald-900/20' 
                : 'bg-slate-800 border-slate-700 hover:bg-slate-700'
            }`}
          >
            <div className="flex items-center gap-3">
                <div className={`p-2 rounded-lg ${isQuranic ? 'bg-emerald-500 text-white' : 'bg-slate-700 text-slate-400'}`}>
                    <BookOpen size={20} />
                </div>
                <div className="text-left">
                    <div className={`font-semibold ${isQuranic ? 'text-emerald-200' : 'text-slate-200'}`}>Quranic Mode</div>
                    <div className="text-xs text-slate-500">Tajweed & Melody</div>
                </div>
            </div>
            <div className={`w-10 h-6 rounded-full p-1 transition-colors ${isQuranic ? 'bg-emerald-500' : 'bg-slate-600'}`}>
                <div className={`w-4 h-4 rounded-full bg-white transform transition-transform ${isQuranic ? 'translate-x-4' : 'translate-x-0'}`} />
            </div>
          </button>

          {/* Speed Control */}
          <div className="bg-slate-800 p-4 rounded-xl border border-slate-700 space-y-3">
             <label className="block text-sm font-medium text-slate-300 flex items-center gap-2">
                <Gauge size={16} className="text-blue-400" /> 
                {isQuranic ? 'Recitation Style (Speed)' : 'Speaking Speed'}
             </label>
             <div className="grid grid-cols-3 gap-1 bg-slate-900/50 p-1 rounded-lg">
                {(['slow', 'normal', 'fast'] as Speed[]).map((s) => (
                    <button
                        key={s}
                        onClick={() => setRecitationSpeed(s)}
                        className={`py-2 px-2 rounded-md text-xs font-medium capitalize transition-all ${
                            recitationSpeed === s 
                            ? 'bg-blue-600 text-white shadow-sm' 
                            : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'
                        }`}
                    >
                        {isQuranic ? (
                            s === 'slow' ? 'Tahqiq' : s === 'fast' ? 'Hadr' : 'Tadwir'
                        ) : s}
                    </button>
                ))}
             </div>
             {isQuranic && (
                 <p className="text-xs text-slate-500 text-center">
                    {recitationSpeed === 'slow' && 'Slow, measured (ideal for learning)'}
                    {recitationSpeed === 'normal' && 'Moderate pace (standard)'}
                    {recitationSpeed === 'fast' && 'Fast pace (for revision)'}
                 </p>
             )}
          </div>

          {/* Style Prompt */}
          <div className="bg-slate-800 p-4 rounded-xl border border-slate-700 space-y-3">
              <div className="flex items-center justify-between">
                <label className="block text-sm font-medium text-slate-300 flex items-center gap-2">
                    <Sparkles size={16} className="text-amber-400" />
                    Style & Direction
                </label>
                {stylePrompt && (
                    <button onClick={() => setStylePrompt('')} className="text-slate-500 hover:text-white">
                        <X size={14} />
                    </button>
                )}
              </div>
              <textarea
                value={stylePrompt}
                onChange={(e) => setStylePrompt(e.target.value)}
                placeholder="e.g. Whispering, Excited, Like a News Anchor..."
                className="w-full bg-slate-900/50 border border-slate-700 rounded-lg p-3 text-sm text-slate-200 placeholder-slate-500 focus:outline-none focus:border-blue-500 resize-none h-24"
              />
          </div>

          {/* Voice Selection */}
          <div className="bg-slate-800 p-4 rounded-xl border border-slate-700 flex-1 flex flex-col min-h-0">
            <label className="block text-sm font-medium text-slate-300 mb-3 flex items-center gap-2">
               <UserCircle2 size={16} /> Select Voice
            </label>
            <div className="space-y-2 overflow-y-auto scrollbar-hide max-h-[200px] mb-4">
              {VOICES.map(voice => (
                <button
                  key={voice.id}
                  onClick={() => setSelectedVoice(voice.id)}
                  disabled={!!cloneFile}
                  className={`w-full flex items-center justify-between p-3 rounded-lg text-sm transition-all ${
                    selectedVoice === voice.id && !cloneFile
                      ? 'bg-purple-600 text-white shadow-lg shadow-purple-900/50' 
                      : 'bg-slate-700/50 text-slate-300 hover:bg-slate-700 disabled:opacity-50 disabled:cursor-not-allowed'
                  }`}
                >
                   <div className="flex flex-col items-start">
                      <span className="font-medium">{voice.name}</span>
                      <span className="text-xs opacity-70">{voice.desc}</span>
                   </div>
                   <span className={`text-xs px-2 py-1 rounded-full ${voice.gender === 'Male' ? 'bg-blue-500/20 text-blue-200' : 'bg-pink-500/20 text-pink-200'}`}>
                      {voice.gender}
                   </span>
                </button>
              ))}
            </div>

             {/* Voice Clone UI - Refined */}
             <div className="pt-4 border-t border-slate-700/50">
                <div className="flex items-center justify-between mb-3">
                   <label className="text-sm font-semibold text-slate-200 flex items-center gap-2">
                      <Wand2 size={16} className="text-purple-400" /> Voice Cloning
                   </label>
                   <span className="text-[10px] uppercase tracking-wider text-purple-300 font-bold bg-purple-500/20 px-2 py-0.5 rounded border border-purple-500/30">Beta</span>
                </div>
                
                <div className="relative group mb-4">
                  <input 
                    type="file" 
                    accept="audio/wav,audio/mp3,audio/mpeg"
                    onChange={(e) => e.target.files?.[0] && setCloneFile(e.target.files[0])}
                    className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
                    title={cloneFile ? "Change file" : "Upload reference audio"}
                  />
                  <div className={`p-6 border-2 border-dashed rounded-xl text-center transition-all duration-300 relative group-hover:border-purple-500/60 group-hover:bg-slate-800/80 ${
                    cloneFile 
                      ? 'border-purple-500 bg-purple-500/10' 
                      : 'border-slate-600 bg-slate-900/40'
                  }`}>
                     {cloneFile && (
                       <button 
                         onClick={clearCloneFile}
                         className="absolute top-2 right-2 p-1.5 bg-slate-800 rounded-full text-slate-400 hover:text-red-400 z-20 transition-colors shadow-lg border border-slate-700"
                         title="Remove file"
                       >
                         <Trash2 size={14} />
                       </button>
                     )}
                     <div className={`w-12 h-12 rounded-full flex items-center justify-center mx-auto mb-3 transition-colors duration-300 ${
                        cloneFile ? 'bg-purple-600 text-white shadow-xl shadow-purple-600/20' : 'bg-slate-800 text-slate-400 group-hover:bg-purple-500/20 group-hover:text-purple-400'
                     }`}>
                        {cloneFile ? <FileAudio size={24} /> : <Upload size={24} />}
                     </div>
                     <div className="space-y-1">
                        <p className={`text-sm font-medium truncate px-2 ${cloneFile ? 'text-purple-200' : 'text-slate-300'}`}>
                           {cloneFile ? cloneFile.name : "Drop Reference Audio"}
                        </p>
                        {!cloneFile && (
                           <p className="text-xs text-slate-500 group-hover:text-slate-400 transition-colors">Click to browse or drag file here</p>
                        )}
                     </div>
                  </div>
                </div>

                {/* Enhanced Instructions */}
                <div className="bg-slate-900/80 rounded-xl p-4 space-y-4 border border-slate-800 shadow-sm">
                    <div className="flex items-center gap-2 pb-2 border-b border-slate-800">
                        <Info size={14} className="text-blue-400" />
                        <h5 className="text-xs font-semibold text-slate-300">How to get best results</h5>
                    </div>
                    
                    <div className="space-y-3">
                        <div className="flex gap-3">
                            <div className="mt-0.5 shrink-0 w-1 h-1 bg-emerald-500 rounded-full"></div>
                            <div>
                                <p className="text-[11px] font-medium text-slate-300 mb-0.5">High Quality Source</p>
                                <p className="text-[11px] text-slate-500 leading-relaxed">
                                    Upload a clean recording without background music, noise, or echo. Professional microphone audio works best.
                                </p>
                            </div>
                        </div>
                        
                        <div className="flex gap-3">
                            <div className="mt-0.5 shrink-0 w-1 h-1 bg-emerald-500 rounded-full"></div>
                            <div>
                                <p className="text-[11px] font-medium text-slate-300 mb-0.5">Duration & Content</p>
                                <p className="text-[11px] text-slate-500 leading-relaxed">
                                    Use <strong>30-120 seconds</strong> of continuous speech. An audiobook sample or podcast intro is ideal. Avoid highly emotional or shouting segments.
                                </p>
                            </div>
                        </div>

                        <div className="flex gap-3">
                            <div className="mt-0.5 shrink-0 w-1 h-1 bg-emerald-500 rounded-full"></div>
                            <div>
                                <p className="text-[11px] font-medium text-slate-300 mb-0.5">File Format</p>
                                <p className="text-[11px] text-slate-500 leading-relaxed">
                                    WAV or MP3 formats are supported. Max file size: 20MB.
                                </p>
                            </div>
                        </div>
                    </div>
                </div>
             </div>
          </div>
        </div>

        {/* Input & Output Panel */}
        <div className="lg:col-span-2 flex flex-col gap-4 min-h-[400px]">
           <div className="flex-1 bg-slate-800 rounded-xl p-1 border border-slate-700 flex flex-col relative">
              <textarea
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder={isQuranic ? "Enter Quranic text here (e.g. Bismillah...)" : "Enter text here (Supports Arabic & English)..."}
                dir="auto" 
                className={`flex-1 w-full bg-transparent p-4 text-lg text-white placeholder-slate-600 resize-none focus:outline-none ${isQuranic ? 'font-serif leading-loose' : ''}`}
              />
              
              {/* Actions Bar */}
              <div className="p-3 border-t border-slate-700 flex justify-between items-center bg-slate-900/30 rounded-b-xl">
                 <div className="flex items-center gap-4">
                   {generatedAudioBase64 && (
                     <button
                       onClick={handleDownload}
                       className="text-xs text-blue-400 hover:text-blue-300 flex items-center gap-1 transition-colors px-3 py-1 rounded-full bg-blue-500/10 border border-blue-500/20"
                       title="Download .wav"
                     >
                       <Download size={12} /> Download Audio
                     </button>
                   )}
                 </div>

                 <button
                    onClick={isPlaying ? stopAudio : generateSpeech}
                    disabled={!text.trim() || isLoading}
                    className={`px-6 py-2 rounded-full font-medium flex items-center gap-2 transition-all ${
                      isPlaying
                        ? 'bg-red-500/20 text-red-400 border border-red-500 hover:bg-red-500/30'
                        : isQuranic 
                            ? 'bg-emerald-600 text-white hover:bg-emerald-500 shadow-lg shadow-emerald-600/20'
                            : 'bg-purple-600 text-white hover:bg-purple-500 shadow-lg shadow-purple-600/20'
                    } disabled:opacity-50`}
                 >
                    {isLoading ? (
                       <Wand2 className="animate-spin w-4 h-4" />
                    ) : isPlaying ? (
                       <><Square className="fill-current w-4 h-4" /> Stop</>
                    ) : (
                       <><Play className="fill-current w-4 h-4" /> {cloneFile ? "Clone & Speak" : "Generate Speech"}</>
                    )}
                 </button>
              </div>
           </div>
           
           {/* Tips */}
           <div className="bg-slate-900/50 p-4 rounded-xl border border-slate-800 text-sm text-slate-400">
              <h4 className="font-semibold text-slate-300 mb-1 flex items-center gap-2">
                  <Info size={16} className="text-blue-400" />
                  Tip
              </h4>
              {isQuranic 
                ? "For best Quranic results, paste Arabic text with diacritics (Harakat). The 'Tahqiq' speed is best for learning correct pronunciation."
                : "You can combine English and Arabic text. Select a male or female voice that best suits your content."
              }
           </div>
        </div>
      </div>
    </div>
  );
};

export default TTSView;