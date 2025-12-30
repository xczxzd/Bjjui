export interface Candle {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
}

export interface ChatMessage {
  role: 'user' | 'model';
  content: string;
  image?: string; // Base64 data URL
  timestamp: number;
}

export interface ScreenCaptureHandle {
  captureFrame: () => string | null;
}
