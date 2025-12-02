import React, { useEffect, useRef, useState } from 'react';
import { GoogleGenAI, LiveServerMessage, Modality } from '@google/genai';
import { Mic, MicOff, Activity, AlertCircle, Volume2 } from 'lucide-react';
import { createPCM16Blob, decode, decodeAudioData } from '../utils/audioHelpers';

const LiveAudioView: React.FC = () => {
  const [isConnected, setIsConnected] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [volume, setVolume] = useState(0);
  const [isTalking, setIsTalking] = useState(false);

  // Refs for audio context and session
  const audioContextRef = useRef<AudioContext | null>(null);
  const inputContextRef = useRef<AudioContext | null>(null);
  // Use 'any' for the session promise since LiveSession type is not exported
  const sessionPromiseRef = useRef<Promise<any> | null>(null);
  const nextStartTimeRef = useRef<number>(0);
  const sourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());
  
  // Cleanup function
  const cleanup = () => {
    if (sessionPromiseRef.current) {
      sessionPromiseRef.current.then(session => session.close());
      sessionPromiseRef.current = null;
    }
    
    sourcesRef.current.forEach(source => source.stop());
    sourcesRef.current.clear();

    if (audioContextRef.current) {
      audioContextRef.current.close();
      audioContextRef.current = null;
    }
    if (inputContextRef.current) {
      inputContextRef.current.close();
      inputContextRef.current = null;
    }
    
    setIsConnected(false);
    setIsTalking(false);
    setVolume(0);
  };

  useEffect(() => {
    return () => cleanup();
  }, []);

  const connect = async () => {
    try {
      setError(null);
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

      // Initialize Audio Contexts
      const outputCtx = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
      const inputCtx = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });
      
      audioContextRef.current = outputCtx;
      inputContextRef.current = inputCtx;
      nextStartTimeRef.current = outputCtx.currentTime;

      const outputNode = outputCtx.createGain();
      outputNode.connect(outputCtx.destination);

      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });

      // Connect to Gemini Live
      sessionPromiseRef.current = ai.live.connect({
        model: 'gemini-2.5-flash-native-audio-preview-09-2025',
        callbacks: {
          onopen: () => {
            setIsConnected(true);
            
            // Setup Input Stream
            const source = inputCtx.createMediaStreamSource(stream);
            const scriptProcessor = inputCtx.createScriptProcessor(4096, 1, 1);
            
            scriptProcessor.onaudioprocess = (e) => {
              const inputData = e.inputBuffer.getChannelData(0);
              
              // Simple volume visualization for input
              let sum = 0;
              for (let i = 0; i < inputData.length; i++) {
                sum += inputData[i] * inputData[i];
              }
              const rms = Math.sqrt(sum / inputData.length);
              setVolume(Math.min(rms * 5, 1)); // Scale up for visibility

              const pcmBlob = createPCM16Blob(inputData);
              
              if (sessionPromiseRef.current) {
                sessionPromiseRef.current.then(session => {
                  session.sendRealtimeInput({ media: pcmBlob });
                });
              }
            };

            source.connect(scriptProcessor);
            scriptProcessor.connect(inputCtx.destination);
          },
          onmessage: async (message: LiveServerMessage) => {
            const base64Audio = message.serverContent?.modelTurn?.parts[0]?.inlineData?.data;
            
            if (base64Audio && audioContextRef.current) {
              setIsTalking(true);
              
              // Ensure playback continuity
              const ctx = audioContextRef.current;
              nextStartTimeRef.current = Math.max(nextStartTimeRef.current, ctx.currentTime);
              
              try {
                const audioBuffer = await decodeAudioData(
                  decode(base64Audio),
                  ctx,
                  24000,
                  1
                );

                const source = ctx.createBufferSource();
                source.buffer = audioBuffer;
                source.connect(outputNode);
                
                source.addEventListener('ended', () => {
                  sourcesRef.current.delete(source);
                  if (sourcesRef.current.size === 0) {
                     setIsTalking(false);
                  }
                });

                source.start(nextStartTimeRef.current);
                nextStartTimeRef.current += audioBuffer.duration;
                sourcesRef.current.add(source);
              } catch (err) {
                console.error("Error decoding audio", err);
              }
            }

            if (message.serverContent?.interrupted) {
              sourcesRef.current.forEach(source => source.stop());
              sourcesRef.current.clear();
              nextStartTimeRef.current = 0;
              setIsTalking(false);
            }
          },
          onclose: () => {
            setIsConnected(false);
            cleanup();
          },
          onerror: (err) => {
            console.error(err);
            setError("Connection error occurred.");
            cleanup();
          }
        },
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: {
            voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Kore' } }
          }
        }
      });

    } catch (e: any) {
      setError(e.message || "Failed to connect");
      cleanup();
    }
  };

  return (
    <div className="flex flex-col items-center justify-center h-full p-8 text-center space-y-8">
      <div className="space-y-2">
        <h2 className="text-3xl font-bold text-white tracking-tight">Gemini Live</h2>
        <p className="text-slate-400 max-w-md mx-auto">
          Experience real-time, low-latency voice conversations powered by Gemini 2.5 Native Audio.
        </p>
      </div>

      <div className="relative group">
        <div className={`absolute inset-0 bg-blue-500 rounded-full blur-3xl opacity-20 transition-opacity duration-500 ${isConnected ? 'opacity-50' : 'opacity-0'}`}></div>
        
        <div className={`relative w-48 h-48 rounded-full border-4 flex items-center justify-center transition-all duration-300 ${isConnected ? 'border-blue-500 bg-blue-900/20' : 'border-slate-700 bg-slate-800/50'}`}>
          {isConnected ? (
            <div className="flex flex-col items-center space-y-4">
              {isTalking ? (
                <Volume2 className="w-16 h-16 text-blue-400 animate-pulse" />
              ) : (
                <div className="flex items-center gap-1 h-16">
                   {/* Visualizer bars */}
                   {[...Array(5)].map((_, i) => (
                      <div 
                        key={i} 
                        className="w-2 bg-blue-400 rounded-full transition-all duration-75"
                        style={{ 
                          height: `${Math.max(10, volume * 100 * (Math.random() + 0.5))}px`,
                          opacity: volume > 0.01 ? 1 : 0.3
                        }}
                      />
                   ))}
                </div>
              )}
              <span className="text-xs font-mono text-blue-300 uppercase tracking-widest">Live</span>
            </div>
          ) : (
            <MicOff className="w-16 h-16 text-slate-500" />
          )}
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-2 text-red-400 bg-red-900/20 px-4 py-2 rounded-lg">
          <AlertCircle size={18} />
          <span>{error}</span>
        </div>
      )}

      <button
        onClick={isConnected ? cleanup : connect}
        className={`px-8 py-4 rounded-full font-semibold text-lg transition-all duration-200 transform hover:scale-105 flex items-center gap-3 ${
          isConnected 
            ? 'bg-red-500/10 text-red-400 hover:bg-red-500/20 border border-red-500/50' 
            : 'bg-blue-600 text-white hover:bg-blue-500 shadow-lg shadow-blue-600/30'
        }`}
      >
        {isConnected ? (
          <>
            <Activity className="w-5 h-5" />
            End Session
          </>
        ) : (
          <>
            <Mic className="w-5 h-5" />
            Start Conversation
          </>
        )}
      </button>

      <div className="text-xs text-slate-500 max-w-sm">
        *Requires microphone access. Audio is streamed directly to Gemini 2.5 Live API.
      </div>
    </div>
  );
};

export default LiveAudioView;