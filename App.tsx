import React, { useState, useRef, useEffect } from 'react';
import ForceChart from './components/ForceChart';
import { ScreenCaptureControl } from './components/ScreenCaptureControl';
import { getChatResponse } from './services/geminiService';
import { Candle, ChatMessage, ScreenCaptureHandle } from './types';
import Markdown from 'react-markdown';

// Mock data generator for candles
const generateCandle = (prevClose: number): Candle => {
  const volatility = 2.0;
  const change = (Math.random() - 0.5) * volatility;
  const open = prevClose;
  const close = open + change;
  const high = Math.max(open, close) + Math.random() * 0.5;
  const low = Math.min(open, close) - Math.random() * 0.5;
  return {
    time: Date.now(),
    open,
    high,
    low,
    close
  };
};

const App: React.FC = () => {
  const [candles, setCandles] = useState<Candle[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isTrainingMode, setIsTrainingMode] = useState(false);
  const [timeframe, setTimeframe] = useState<'1M' | '5M' | '15M'>('1M');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const chatBottomRef = useRef<HTMLDivElement>(null);
  const captureRef = useRef<ScreenCaptureHandle | null>(null);

  // Initial mock data populate
  useEffect(() => {
    let price = 100;
    const initialData: Candle[] = [];
    for (let i = 0; i < 20; i++) {
      const c = generateCandle(price);
      initialData.push(c);
      price = c.close;
    }
    setCandles(initialData);

    // Live update simulation for the chart
    const interval = setInterval(() => {
      setCandles(prev => {
        const last = prev[prev.length - 1];
        const next = generateCandle(last.close);
        return [...prev.slice(1), next];
      });
    }, 2000);

    return () => clearInterval(interval);
  }, []);

  const handleCaptureFrame = async (dataUrl: string) => {
    setIsAnalyzing(true);
    setErrorMsg(null);
    
    // Add user message with image
    const userMsg: ChatMessage = {
      role: 'user',
      content: isTrainingMode ? "Análise de Treinamento Solicitada" : "Solicitação de Sinal V3.0",
      image: dataUrl,
      timestamp: Date.now()
    };
    
    setMessages(prev => [...prev, userMsg]);

    try {
      const responseText = await getChatResponse(
        messages, 
        "", // Empty text prompts the AI to use default instruction or training mode logic
        { data: dataUrl, mimeType: 'image/jpeg' }, 
        isTrainingMode
      );
      
      const aiMsg: ChatMessage = {
        role: 'model',
        content: responseText,
        timestamp: Date.now()
      };
      
      setMessages(prev => [...prev, aiMsg]);
    } catch (err) {
      setErrorMsg("Erro na análise. Verifique sua conexão.");
    } finally {
      setIsAnalyzing(false);
    }
  };

  useEffect(() => {
    chatBottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-900 to-black text-gray-100 font-sans selection:bg-prisma-primary selection:text-white pb-20">
      
      {/* Header */}
      <header className="border-b border-white/10 bg-black/50 backdrop-blur-md sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded bg-gradient-to-tr from-prisma-primary to-blue-600 flex items-center justify-center shadow-lg shadow-prisma-primary/30">
              <span className="font-bold text-lg">P</span>
            </div>
            <div>
              <h1 className="font-black tracking-tighter text-xl bg-clip-text text-transparent bg-gradient-to-r from-white to-gray-400">
                PRISMA IA <span className="text-prisma-primary">PRO</span>
              </h1>
              <p className="text-[10px] text-gray-500 font-mono tracking-widest uppercase -mt-1">Protocolo V3.0 Definitiva</p>
            </div>
          </div>

          <div className="flex items-center gap-4">
             <label className="flex items-center gap-2 cursor-pointer group">
                <div className={`w-10 h-5 rounded-full relative transition-colors ${isTrainingMode ? 'bg-blue-600' : 'bg-gray-700'}`}>
                   <div className={`absolute top-1 w-3 h-3 bg-white rounded-full transition-all shadow-md ${isTrainingMode ? 'left-6' : 'left-1'}`}></div>
                </div>
                <input type="checkbox" className="hidden" checked={isTrainingMode} onChange={() => setIsTrainingMode(!isTrainingMode)} />
                <span className={`text-xs font-bold uppercase transition-colors ${isTrainingMode ? 'text-blue-400' : 'text-gray-500 group-hover:text-gray-300'}`}>
                  Modo Treino
                </span>
             </label>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 py-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* Left Column: Stats & Chart (4 cols) */}
        <div className="lg:col-span-4 flex flex-col gap-6">
          
          {/* Force Chart Card */}
          <div className="bg-dark-tertiary rounded-2xl p-1 border border-white/5 shadow-2xl relative overflow-hidden h-[400px]">
             <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-brand-call to-brand-put opacity-50"></div>
             <div className="absolute top-4 left-4 z-10">
                <h2 className="text-sm font-bold text-gray-400 flex items-center gap-2">
                   <span className="w-2 h-2 bg-prisma-primary rounded-full animate-pulse"></span>
                   MOMENTUM
                </h2>
             </div>
             <ForceChart data={candles} />
          </div>

          {/* Quick Stats */}
          <div className="grid grid-cols-2 gap-4">
             <div className="bg-dark-tertiary rounded-xl p-4 border border-white/5">
                <div className="text-xs text-gray-500 uppercase tracking-wider mb-1">Último Preço</div>
                <div className="text-2xl font-mono font-bold text-white">
                   {candles.length > 0 ? candles[candles.length - 1].close.toFixed(4) : "0.0000"}
                </div>
             </div>
             <div className="bg-dark-tertiary rounded-xl p-4 border border-white/5">
                <div className="text-xs text-gray-500 uppercase tracking-wider mb-1">Volatilidade</div>
                <div className="text-2xl font-mono font-bold text-yellow-400">
                   Méd
                </div>
             </div>
          </div>
        </div>

        {/* Right Column: Screen Capture & Chat (8 cols) */}
        <div className="lg:col-span-8 flex flex-col gap-6">
          
          {/* Screen Capture Control */}
          <ScreenCaptureControl 
            onCaptureFrame={handleCaptureFrame}
            isAnalyzing={isAnalyzing}
            timeframe={timeframe}
            onTimeframeChange={setTimeframe}
            isPaused={false}
            onError={setErrorMsg}
            captureRef={captureRef}
          />

          {/* Error Banner */}
          {errorMsg && (
            <div className="bg-red-500/10 border border-red-500/50 text-red-200 px-4 py-3 rounded-lg text-sm flex items-center gap-2">
               <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" /></svg>
               {errorMsg}
            </div>
          )}

          {/* Chat Interface */}
          <div className="flex-1 bg-dark-tertiary rounded-2xl border border-white/5 shadow-inner flex flex-col min-h-[500px] max-h-[800px]">
            <div className="p-4 border-b border-white/5 bg-black/20 flex justify-between items-center">
               <span className="text-xs font-bold text-gray-400 uppercase tracking-widest">Live Feed de Sinais</span>
               {isAnalyzing && <span className="text-xs text-prisma-primary animate-pulse">Processando imagem...</span>}
            </div>
            
            <div className="flex-1 overflow-y-auto p-4 space-y-6 scroll-smooth">
               {messages.length === 0 && (
                  <div className="h-full flex flex-col items-center justify-center text-gray-600 opacity-50">
                     <svg className="w-16 h-16 mb-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                     </svg>
                     <p className="text-sm">Aguardando primeira captura...</p>
                  </div>
               )}
               
               {messages.map((msg, idx) => (
                  <div key={idx} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                     <div className={`max-w-[90%] md:max-w-[80%] rounded-2xl p-4 ${
                        msg.role === 'user' 
                           ? 'bg-prisma-primary/10 border border-prisma-primary/20 text-gray-200' 
                           : 'bg-black/40 border border-white/10 text-gray-300'
                     }`}>
                        <div className="flex items-center gap-2 mb-2 opacity-50 text-[10px] uppercase font-bold tracking-wider">
                           <span>{msg.role === 'user' ? 'Você' : 'Prisma AI'}</span>
                           <span>•</span>
                           <span>{new Date(msg.timestamp).toLocaleTimeString()}</span>
                        </div>
                        
                        {msg.image && (
                           <div className="mb-3 rounded-lg overflow-hidden border border-white/10 w-48">
                              <img src={msg.image} alt="Analise" className="w-full h-auto opacity-80 hover:opacity-100 transition-opacity" />
                           </div>
                        )}
                        
                        <div className="prose prose-invert prose-sm prose-p:leading-relaxed prose-headings:text-white prose-strong:text-prisma-primary">
                           <Markdown>{msg.content}</Markdown>
                        </div>
                     </div>
                  </div>
               ))}
               <div ref={chatBottomRef} />
            </div>
          </div>

        </div>
      </main>
    </div>
  );
};

export default App;