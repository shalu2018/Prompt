
import React, { useEffect, useRef, useState, useCallback } from 'react';
import { Spirit } from '../types';
import { GeminiService } from '../services/geminiService';

interface SpiritLinkProps {
  spirit: Spirit;
  onClose: () => void;
}

interface ChatMessage {
  sender: 'Master' | 'Spirit';
  text: string;
  isPartial?: boolean;
}

const SpiritLink: React.FC<SpiritLinkProps> = ({ spirit, onClose }) => {
  const [isConnecting, setIsConnecting] = useState(true);
  const [isActive, setIsActive] = useState(false);
  const [chatHistory, setChatHistory] = useState<ChatMessage[]>([]);
  const [partialInput, setPartialInput] = useState<string>('');
  const [partialOutput, setPartialOutput] = useState<string>('');
  
  const audioContextRef = useRef<AudioContext | null>(null);
  const nextStartTimeRef = useRef(0);
  const sourcesRef = useRef(new Set<AudioBufferSourceNode>());
  const sessionRef = useRef<any>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);

  const gemini = new GeminiService();

  const scrollToBottom = () => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [chatHistory, partialInput, partialOutput]);

  const cleanup = useCallback(() => {
    if (sessionRef.current) {
      sessionRef.current.close?.();
    }
    sourcesRef.current.forEach(s => s.stop());
    sourcesRef.current.clear();
    setIsActive(false);
  }, []);

  const decode = (base64: string) => {
    const binaryString = atob(base64);
    const bytes = new Uint8Array(binaryString.length);
    for (let i = 0; i < binaryString.length; i++) {
      bytes[i] = binaryString.charCodeAt(i);
    }
    return bytes;
  };

  const decodeAudioData = async (data: Uint8Array, ctx: AudioContext) => {
    const dataInt16 = new Int16Array(data.buffer);
    const buffer = ctx.createBuffer(1, dataInt16.length, 24000);
    const channelData = buffer.getChannelData(0);
    for (let i = 0; i < dataInt16.length; i++) {
      channelData[i] = dataInt16[i] / 32768.0;
    }
    return buffer;
  };

  useEffect(() => {
    const initLink = async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
        const inputCtx = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });

        const sessionPromise = gemini.createSpiritLink(spirit, {
          onopen: () => {
            setIsConnecting(false);
            setIsActive(true);
            const source = inputCtx.createMediaStreamSource(stream);
            const scriptProcessor = inputCtx.createScriptProcessor(4096, 1, 1);
            
            scriptProcessor.onaudioprocess = (e) => {
              const inputData = e.inputBuffer.getChannelData(0);
              const int16 = new Int16Array(inputData.length);
              for (let i = 0; i < inputData.length; i++) {
                int16[i] = inputData[i] * 32768;
              }
              const bytes = new Uint8Array(int16.buffer);
              let binary = '';
              for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
              const base64 = btoa(binary);
              
              sessionPromise.then(session => {
                session.sendRealtimeInput({ media: { data: base64, mimeType: 'audio/pcm;rate=16000' } });
              });
            };
            source.connect(scriptProcessor);
            scriptProcessor.connect(inputCtx.destination);
          },
          onmessage: async (message: any) => {
            // Audio Output Handling
            const audioData = message.serverContent?.modelTurn?.parts[0]?.inlineData?.data;
            if (audioData && audioContextRef.current) {
              const ctx = audioContextRef.current;
              nextStartTimeRef.current = Math.max(nextStartTimeRef.current, ctx.currentTime);
              const buffer = await decodeAudioData(decode(audioData), ctx);
              const source = ctx.createBufferSource();
              source.buffer = buffer;
              source.connect(ctx.destination);
              source.start(nextStartTimeRef.current);
              nextStartTimeRef.current += buffer.duration;
              sourcesRef.current.add(source);
              source.onended = () => sourcesRef.current.delete(source);
            }

            // Transcription Handling
            if (message.serverContent?.inputTranscription) {
              setPartialInput(prev => prev + (message.serverContent.inputTranscription.text || ''));
            }
            if (message.serverContent?.outputTranscription) {
              setPartialOutput(prev => prev + (message.serverContent.outputTranscription.text || ''));
            }

            // Turn Completion
            if (message.serverContent?.turnComplete) {
              setChatHistory(prev => {
                const updated = [...prev];
                if (partialInput) updated.push({ sender: 'Master', text: partialInput });
                if (partialOutput) updated.push({ sender: 'Spirit', text: partialOutput });
                return updated;
              });
              setPartialInput('');
              setPartialOutput('');
            }
          },
          onerror: (e: any) => console.error("Link error", e),
          onclose: () => setIsActive(false),
        });

        sessionRef.current = await sessionPromise;
      } catch (err) {
        console.error("Failed to init spirit link", err);
        setIsConnecting(false);
      }
    };

    initLink();
    return cleanup;
  }, [spirit, cleanup]);

  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center p-4 bg-black/95 backdrop-blur-2xl">
      <div className="w-full max-w-2xl h-[90vh] glass-panel rounded-[2rem] flex flex-col overflow-hidden relative border border-blue-500/20 shadow-2xl shadow-blue-500/10">
        
        {/* Top Header */}
        <div className="p-6 flex items-center justify-between border-b border-white/5 bg-white/5">
          <div className="flex items-center space-x-4">
            <div className="relative">
              <img 
                src={spirit.imageUrl} 
                alt={spirit.name} 
                className={`w-14 h-14 rounded-full border-2 border-blue-500/50 object-cover ${isActive ? 'animate-pulse' : ''}`} 
              />
              {isActive && (
                <div className="absolute -bottom-1 -right-1 w-4 h-4 bg-green-500 border-2 border-[#0a0a0a] rounded-full" />
              )}
            </div>
            <div>
              <h2 className="text-xl font-bold text-white leading-tight">{spirit.name}</h2>
              <p className="text-blue-400 text-[10px] uppercase tracking-widest font-bold">Synchronized Spirit Link</p>
            </div>
          </div>
          <button 
            onClick={onClose}
            className="p-3 hover:bg-white/10 rounded-full transition-colors text-gray-400 hover:text-white"
          >
            <i className="fas fa-times text-xl" />
          </button>
        </div>

        {/* Chat / Interaction Area */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6 scrollbar-hide">
          <div className="text-center py-4">
            <span className="text-[10px] text-gray-500 uppercase tracking-widest bg-white/5 px-3 py-1 rounded-full border border-white/5">
              Secure Neural Link Established
            </span>
          </div>

          {chatHistory.map((msg, i) => (
            <div key={i} className={`flex ${msg.sender === 'Master' ? 'justify-end' : 'justify-start'}`}>
              <div className={`max-w-[80%] p-4 rounded-2xl ${
                msg.sender === 'Master' 
                  ? 'bg-blue-600 text-white rounded-tr-none' 
                  : 'bg-white/10 text-blue-100 rounded-tl-none border border-white/10'
              }`}>
                <div className="text-[9px] uppercase tracking-tighter opacity-50 mb-1 font-bold">
                  {msg.sender === 'Master' ? 'You' : spirit.name}
                </div>
                <p className="text-sm leading-relaxed">{msg.text}</p>
              </div>
            </div>
          ))}

          {/* Real-time Partial Text Bubbles */}
          {partialInput && (
            <div className="flex justify-end opacity-70">
              <div className="max-w-[80%] p-4 rounded-2xl bg-blue-600/50 text-white rounded-tr-none border border-blue-400/30">
                <p className="text-sm italic">{partialInput}...</p>
              </div>
            </div>
          )}
          {partialOutput && (
            <div className="flex justify-start">
              <div className="max-w-[80%] p-4 rounded-2xl bg-white/5 text-blue-200/70 rounded-tl-none border border-white/5">
                <p className="text-sm italic">{partialOutput}...</p>
              </div>
            </div>
          )}

          <div ref={chatEndRef} />
        </div>

        {/* Footer Interaction UI */}
        <div className="p-6 bg-white/5 border-t border-white/5 flex flex-col items-center space-y-4">
          {isConnecting ? (
             <div className="flex items-center space-x-2 text-gray-400 py-2">
               <div className="w-2 h-2 bg-blue-500 rounded-full animate-bounce" />
               <div className="w-2 h-2 bg-blue-500 rounded-full animate-bounce [animation-delay:0.2s]" />
               <div className="w-2 h-2 bg-blue-500 rounded-full animate-bounce [animation-delay:0.4s]" />
               <span className="text-xs uppercase tracking-widest font-bold">Bridging Realities...</span>
             </div>
          ) : isActive ? (
            <div className="w-full flex items-center justify-between space-x-4">
               <div className="flex-1 bg-black/40 border border-blue-500/20 rounded-2xl px-4 py-3 text-xs text-blue-300 flex items-center">
                 <div className="w-2 h-2 bg-blue-500 rounded-full animate-ping mr-3" />
                 Listening for voice commands...
               </div>
               <div className="flex space-x-2">
                  <div className="w-1 h-4 bg-blue-500/40 rounded-full animate-[pulse_0.8s_infinite]" />
                  <div className="w-1 h-6 bg-blue-500/60 rounded-full animate-[pulse_1.2s_infinite]" />
                  <div className="w-1 h-4 bg-blue-500/40 rounded-full animate-[pulse_1s_infinite]" />
               </div>
            </div>
          ) : (
            <div className="text-red-400 text-xs uppercase font-bold tracking-widest">Connection Severed</div>
          )}
          
          <button 
            onClick={onClose}
            className="w-full bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/20 font-bold py-4 rounded-2xl transition-all uppercase tracking-widest text-xs"
          >
            DISCONNECT NEURAL LINK
          </button>
        </div>

      </div>
    </div>
  );
};

export default SpiritLink;
