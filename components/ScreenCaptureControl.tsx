
import React, { useRef, useState, useEffect, useCallback } from 'react';
import { ScreenCaptureHandle } from '../types';

interface ScreenCaptureControlProps {
  onCaptureFrame: (dataUrl: string) => void;
  isAnalyzing: boolean;
  timeframe: '1M' | '5M' | '15M';
  onTimeframeChange: (t: '1M' | '5M' | '15M') => void;
  isPaused: boolean;
  onError?: (message: string) => void;
  captureRef?: React.MutableRefObject<ScreenCaptureHandle | null>;
}

export const ScreenCaptureControl: React.FC<ScreenCaptureControlProps> = ({ 
  onCaptureFrame, 
  isAnalyzing, 
  timeframe, 
  onTimeframeChange,
  isPaused,
  onError,
  captureRef
}) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [countdownStr, setCountdownStr] = useState<string>("00:00");
  const [syncActive, setSyncActive] = useState(false);
  const timerRef = useRef<number | null>(null);

  // Função para iniciar o compartilhamento de tela
  const startCapture = async () => {
    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getDisplayMedia) {
        throw new Error("Seu navegador não suporta captura de tela.");
      }

      // Cast video constraints to any to avoid TypeScript error on 'cursor' property extension
      const displayStream = await navigator.mediaDevices.getDisplayMedia({
        video: { 
          cursor: 'never',
          frameRate: { ideal: 30, max: 60 }
        } as any,
        audio: false
      });
      
      setStream(displayStream);
      if (videoRef.current) {
        videoRef.current.srcObject = displayStream;
      }

      // Desativa se o usuário parar o compartilhamento pelo navegador
      displayStream.getVideoTracks()[0].onended = () => stopCapture();

    } catch (err: any) {
      console.error("Erro ao conectar tela:", err);
      let errorMsg = "Erro ao conectar tela: " + (err.message || "Desconhecido");
      
      if (err.name === 'NotAllowedError') {
        errorMsg = "Permissão negada. Por favor, permita o compartilhamento de tela nas configurações do navegador.";
      } else if (err.message?.includes("display-capture")) {
        errorMsg = "A política de segurança do ambiente (iframe/sandbox) bloqueou a captura. Se estiver no AI Studio, tente abrir a aplicação em uma aba separada ou verifique se o navegador permite 'Screen Recording'.";
      }
      
      if (onError) onError(errorMsg);
    }
  };

  const stopCapture = () => {
    if (stream) {
      stream.getTracks().forEach(track => track.stop());
      setStream(null);
      setSyncActive(false);
    }
  };

  // Função principal de captura de frame (O ROBÔ EM SI)
  const captureNow = useCallback(() => {
    if (videoRef.current && canvasRef.current) {
      const context = canvasRef.current.getContext('2d');
      const video = videoRef.current;
      
      if (context && video.videoWidth > 0) {
        // Redimensionamento para performance (Max 1280px)
        const MAX_WIDTH = 1280;
        const scale = Math.min(1, MAX_WIDTH / video.videoWidth);
        const width = video.videoWidth * scale;
        const height = video.videoHeight * scale;

        canvasRef.current.width = width;
        canvasRef.current.height = height;
        context.drawImage(video, 0, 0, width, height);
        
        // JPEG 0.6 para upload instantâneo e menor latência
        return canvasRef.current.toDataURL('image/jpeg', 0.6);
      }
    }
    return null;
  }, []);

  // Expõe a função de captura para o componente pai via ref
  useEffect(() => {
    if (captureRef) {
      captureRef.current = { captureFrame: () => captureNow() };
    }
  }, [captureRef, captureNow]);

  const handleManualCapture = () => {
    const data = captureNow();
    if (data) onCaptureFrame(data);
  };

  // Lógica Inteligente T-10s (Timing da Próxima Vela)
  useEffect(() => {
    if (!syncActive || !stream || isPaused) {
      if (timerRef.current) clearInterval(timerRef.current);
      setCountdownStr(isPaused ? "PAUSADO" : "PARADO");
      return;
    }

    const getNextTriggerTime = () => {
      const now = new Date();
      const ms = now.getMilliseconds();
      const s = now.getSeconds();
      const m = now.getMinutes();

      let timeToNextTop = 0;
      let intervalMs = 0;

      if (timeframe === '1M') {
        timeToNextTop = (60 - s) * 1000 - ms;
        intervalMs = 60000;
      } else if (timeframe === '5M') {
        const remainder = m % 5;
        timeToNextTop = ((5 - remainder) * 60 - s) * 1000 - ms;
        intervalMs = 300000;
      } else if (timeframe === '15M') {
        const remainder = m % 15;
        timeToNextTop = ((15 - remainder) * 60 - s) * 1000 - ms;
        intervalMs = 900000;
      }
      
      // DISPARO 10 SEGUNDOS ANTES (T-10s)
      const PRE_BUFFER = 10000; 
      let triggerDelay = timeToNextTop - PRE_BUFFER;

      if (triggerDelay < 0) triggerDelay += intervalMs;
      return triggerDelay;
    };

    const countdownInterval = setInterval(() => {
      const delay = getNextTriggerTime();
      const totalSec = Math.floor(delay / 1000);
      const min = Math.floor(totalSec / 60);
      const sec = totalSec % 60;
      
      setCountdownStr(`${min.toString().padStart(2, '0')}:${sec.toString().padStart(2, '0')}`);
      
      // Gatilho de execução quando falta 1 segundo para o tempo alvo
      if (delay <= 1000 && delay > 0) {
        setTimeout(() => {
          if (!isAnalyzing) {
            const data = captureNow();
            if (data) onCaptureFrame(data);
          }
        }, delay);
      }
    }, 1000);

    timerRef.current = countdownInterval as any;
    return () => clearInterval(countdownInterval);
  }, [syncActive, stream, timeframe, isPaused, isAnalyzing, captureNow, onCaptureFrame]);

  return (
    <div className="bg-slate-900/60 backdrop-blur-xl p-6 rounded-xl border border-white/5 shadow-2xl mb-6">
      <div className="flex flex-col md:flex-row gap-6 items-center">
        {/* Preview da Tela */}
        <div className="relative w-full md:w-1/2 aspect-video bg-black/50 rounded-lg overflow-hidden border border-gray-700 shadow-inner group ring-1 ring-white/5">
          <video ref={videoRef} autoPlay playsInline muted className="w-full h-full object-cover" />
          {!stream && (
            <div className="absolute inset-0 flex flex-col items-center justify-center text-gray-500 gap-2">
              <svg className="w-12 h-12 opacity-20" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
              </svg>
              <span className="font-mono text-xs uppercase tracking-widest">Aguardando Conexão</span>
            </div>
          )}
          {isAnalyzing && (
            <div className="absolute inset-0 bg-black/70 flex flex-col items-center justify-center backdrop-blur-sm z-20">
              <div className="w-10 h-10 border-4 border-prisma-primary border-t-transparent rounded-full animate-spin mb-3"></div>
              <span className="text-prisma-primary font-bold animate-pulse text-xs tracking-widest">ROBÔ ANALISANDO...</span>
            </div>
          )}
          {isPaused && (
             <div className="absolute inset-0 bg-prisma-danger/30 flex items-center justify-center backdrop-blur-md z-20">
                <span className="text-prisma-danger font-black text-xl tracking-tighter bg-black/90 px-6 py-2 rounded-full border border-prisma-danger/50 shadow-[0_0_20px_rgba(255,0,85,0.4)]">ROBÔ EM PAUSA</span>
             </div>
          )}
        </div>

        {/* Controles do Robô */}
        <div className="w-full md:w-1/2 flex flex-col gap-4">
          <div className="flex items-center justify-between text-[10px] font-black uppercase tracking-widest text-gray-500 px-1">
            <span>Timeframe Selecionado</span>
            <span className="text-prisma-primary">{timeframe}</span>
          </div>
          
          <div className="grid grid-cols-3 gap-2 bg-black/40 p-1.5 rounded-xl border border-white/5">
            {(['1M', '5M', '15M'] as const).map((t) => (
              <button
                key={t}
                onClick={() => onTimeframeChange(t)}
                className={`py-2.5 rounded-lg font-bold text-xs transition-all ${
                  timeframe === t 
                    ? 'bg-gradient-to-br from-prisma-primary to-prisma-secondary text-white shadow-lg shadow-prisma-primary/20 scale-[1.02]' 
                    : 'text-gray-400 hover:text-white hover:bg-white/5'
                }`}
              >
                {t}
              </button>
            ))}
          </div>

          {!stream ? (
            <button 
              onClick={startCapture} 
              className="w-full py-5 bg-prisma-primary/10 border-2 border-prisma-primary/30 rounded-2xl font-black text-prisma-primary hover:bg-prisma-primary/20 hover:border-prisma-primary transition-all flex items-center justify-center gap-3 group"
            >
              <div className="w-8 h-8 rounded-full bg-prisma-primary/20 flex items-center justify-center group-hover:scale-110 transition-transform">
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
                </svg>
              </div>
              CONECTAR GRÁFICO (TELA)
            </button>
          ) : (
            <div className="space-y-3">
              <button 
                onClick={() => setSyncActive(!syncActive)}
                className={`w-full py-5 rounded-2xl font-black transition-all border-2 flex flex-col items-center justify-center relative overflow-hidden ${
                  syncActive 
                    ? 'bg-prisma-success/10 border-prisma-success text-prisma-success shadow-[0_0_25px_rgba(0,255,157,0.2)]' 
                    : 'bg-prisma-primary/10 border-prisma-primary text-prisma-primary shadow-[0_0_25px_rgba(217,70,239,0.2)]'
                }`}
              >
                {syncActive && <div className="absolute inset-0 bg-prisma-success/5 animate-pulse"></div>}
                
                {syncActive ? (
                  <div className="z-10 flex flex-col items-center">
                    <div className="flex items-center gap-2 mb-0.5">
                      <span className="w-2 h-2 rounded-full bg-prisma-success animate-ping"></span>
                      <span className="text-[10px] tracking-widest uppercase opacity-70">ATIVO: PRÓXIMO DISPARO EM</span>
                    </div>
                    <span className="text-3xl font-mono leading-none tracking-tighter text-white drop-shadow-md">{countdownStr}</span>
                  </div>
                ) : (
                  <div className="z-10 flex items-center gap-2">
                    <svg className="w-5 h-5 animate-bounce" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M13 10V3L4 14h7v7l9-11h-7z" />
                    </svg>
                    <span>LIGAR ROBÔ AUTOMÁTICO</span>
                  </div>
                )}
              </button>
              
              <div className="flex gap-2">
                <button 
                  onClick={handleManualCapture} 
                  disabled={isAnalyzing} 
                  className="flex-1 py-3 bg-gray-800 hover:bg-gray-700 border border-gray-700 rounded-xl text-xs font-bold text-gray-300 transition-all disabled:opacity-50"
                >
                  ANÁLISE MANUAL
                </button>
                <button 
                  onClick={stopCapture} 
                  className="px-4 py-3 bg-red-500/10 hover:bg-red-500/20 border border-red-500/30 rounded-xl text-xs font-bold text-red-500 transition-all"
                >
                  PARAR
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
      <canvas ref={canvasRef} className="hidden" />
    </div>
  );
};
