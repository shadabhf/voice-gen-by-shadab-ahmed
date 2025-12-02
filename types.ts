export enum ViewState {
  LIVE_AUDIO = 'LIVE_AUDIO',
  FAST_CHAT = 'FAST_CHAT',
  TRANSCRIPTION = 'TRANSCRIPTION',
  TTS = 'TTS'
}

export interface ChatMessage {
  role: 'user' | 'model';
  text: string;
  timestamp: number;
}

export interface VoiceOption {
  id: string;
  name: string;
  gender: 'Male' | 'Female';
}
