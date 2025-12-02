import React, { useState, useRef } from 'react';
import { GoogleGenAI, Modality } from '@google/genai';
import { Mic, StopCircle, FileAudio, ArrowRight, CheckCircle2, Loader2 } from 'lucide-react';
import { blobToBase64 } from '../utils/audioHelpers';

const TranscriptionView: React.FC = () => {
  const [isRecording, setIsRecording] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [transcription, setTranscription] = useState('');
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;
      audioChunksRef.current = [];

      mediaRecorder.ondataavailable = (event) => {
        audioChunksRef.current.push(event.data);
      };

      mediaRecorder.onstop = processAudio;
      mediaRecorder.start();
      setIsRecording(true);
      setTranscription('');
    } catch (err) {
      console.error("Error accessing microphone", err);
      alert("Could not access microphone");
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
      // Stop all tracks
      mediaRecorderRef.current.stream.getTracks().forEach(track => track.stop());
    }
  };

  const processAudio = async () => {
    setIsProcessing(true);
    try {
      const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
      const base64Audio = await blobToBase64(audioBlob);

      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
      
      // Use gemini-2.5-flash for transcription as requested
      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: {
            parts: [
                { inlineData: { mimeType: 'audio/webm', data: base64Audio } },
                { text: "Transcribe this audio exactly as spoken." }
            ]
        }
      });

      setTranscription(response.text || "No transcription generated.");

    } catch (error) {
      console.error("Transcription failed", error);
      setTranscription("Error: Failed to transcribe audio.");
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto h-full flex flex-col p-6 space-y-6">
      <div className="flex flex-col gap-2">
         <h2 className="text-2xl font-bold text-white flex items-center gap-2">
            <FileAudio className="text-emerald-400" />
            Audio Transcription
         </h2>
         <p className="text-slate-400">Record your voice and get instant text using Gemini 2.5 Flash.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8 flex-1 min-h-0">
        {/* Control Panel */}
        <div className="bg-slate-800/50 rounded-2xl p-8 border border-slate-700 flex flex-col items-center justify-center space-y-8">
          <div className={`relative w-48 h-48 rounded-full flex items-center justify-center transition-all duration-300 ${
            isRecording ? 'bg-red-500/10 border-4 border-red-500' : 'bg-emerald-500/10 border-4 border-slate-700'
          }`}>
            {isRecording ? (
              <div className="w-20 h-20 bg-red-500 rounded-lg animate-pulse" />
            ) : (
              <Mic className="w-24 h-24 text-slate-500" />
            )}
          </div>
          
          <button
            onClick={isRecording ? stopRecording : startRecording}
            disabled={isProcessing}
            className={`w-full py-4 rounded-xl font-bold text-lg transition-all ${
              isRecording 
                ? 'bg-slate-700 text-white hover:bg-slate-600'
                : 'bg-emerald-600 text-white hover:bg-emerald-500 shadow-lg shadow-emerald-600/20'
            } disabled:opacity-50 disabled:cursor-not-allowed`}
          >
            {isProcessing ? (
                <span className="flex items-center justify-center gap-2">
                    <Loader2 className="animate-spin" /> Processing...
                </span>
            ) : isRecording ? (
              <span className="flex items-center justify-center gap-2">
                 <StopCircle /> Stop Recording
              </span>
            ) : (
              <span className="flex items-center justify-center gap-2">
                 <Mic /> Start Recording
              </span>
            )}
          </button>
        </div>

        {/* Result Panel */}
        <div className="bg-slate-900 rounded-2xl p-6 border border-slate-800 flex flex-col relative overflow-hidden">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-slate-300 font-semibold flex items-center gap-2">
                Result
                {transcription && !isProcessing && <CheckCircle2 size={16} className="text-emerald-500" />}
            </h3>
          </div>
          
          <div className="flex-1 bg-slate-950 rounded-xl p-4 border border-slate-800/50 overflow-y-auto font-mono text-sm text-slate-300 leading-relaxed">
             {isProcessing ? (
                 <div className="h-full flex flex-col items-center justify-center text-slate-600 gap-3">
                    <Loader2 className="w-8 h-8 animate-spin text-emerald-600" />
                    <p>Transcribing audio...</p>
                 </div>
             ) : transcription ? (
                 transcription
             ) : (
                 <div className="h-full flex flex-col items-center justify-center text-slate-700">
                    <p>Transcription will appear here.</p>
                 </div>
             )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default TranscriptionView;
