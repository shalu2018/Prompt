
import React, { useState, useEffect, useRef } from 'react';
import { Spirit } from '../types';
import { GeminiService } from '../services/geminiService';

interface BattleFieldProps {
  playerSpirit: Spirit;
  enemySpirit: Spirit;
  onWin: () => void;
  onLose: () => void;
  onFlee: () => void;
}

const gemini = new GeminiService();

const BattleField: React.FC<BattleFieldProps> = ({ playerSpirit, enemySpirit, onWin, onLose, onFlee }) => {
  const [playerHp, setPlayerHp] = useState(playerSpirit.stats.hp);
  const [enemyHp, setEnemyHp] = useState(enemySpirit.stats.hp);
  const [logs, setLogs] = useState<string[]>(['Neural link established. Combat ready.']);
  const [isProcessing, setIsProcessing] = useState(false);
  const [vfx, setVfx] = useState<string | null>(null);
  
  const audioContextRef = useRef<AudioContext | null>(null);
  const logEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    logEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [logs]);

  const decode = (base64: string) => {
    const binaryString = atob(base64);
    const bytes = new Uint8Array(binaryString.length);
    for (let i = 0; i < binaryString.length; i++) bytes[i] = binaryString.charCodeAt(i);
    return bytes;
  };

  const decodeAudioData = async (data: Uint8Array, ctx: AudioContext) => {
    const dataInt16 = new Int16Array(data.buffer);
    const buffer = ctx.createBuffer(1, dataInt16.length, 24000);
    const channelData = buffer.getChannelData(0);
    for (let i = 0; i < dataInt16.length; i++) channelData[i] = dataInt16[i] / 32768.0;
    return buffer;
  };

  const playNarration = async (text: string) => {
    try {
      const base64 = await gemini.narrateLog(text);
      if (!base64) return;
      
      if (!audioContextRef.current) {
        audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
      }
      
      const ctx = audioContextRef.current;
      const buffer = await decodeAudioData(decode(base64), ctx);
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.connect(ctx.destination);
      source.start();
    } catch (e) {
      console.warn("Narration failed", e);
    }
  };

  const handleAction = async (action: string) => {
    if (isProcessing || playerHp <= 0 || enemyHp <= 0) return;

    setIsProcessing(true);
    const cmdMsg = `> Commanding ${playerSpirit.name}: ${action}`;
    setLogs(prev => [...prev, cmdMsg]);

    try {
      const result = await gemini.processBattleTurn(playerSpirit, enemySpirit, action);
      
      // Trigger VFX
      setVfx(`vfx-${result.vfx}`);
      setTimeout(() => setVfx(null), 600);

      // Log & Narrate
      setLogs(prev => [...prev, result.log]);
      playNarration(result.log);

      // Damage Logic
      const newEnemyHp = Math.max(0, enemyHp - result.damage);
      setEnemyHp(newEnemyHp);

      if (newEnemyHp <= 0) {
        const winMsg = `[SYSTEM] Wild ${enemySpirit.name} has been neutralized!`;
        setLogs(prev => [...prev, winMsg]);
        playNarration("Target neutralized. Victory is yours.");
        setTimeout(onWin, 2500);
      } else {
        // Simple enemy counter
        setTimeout(async () => {
          const enemyDmg = Math.floor(Math.random() * 12) + 8;
          const newPlayerHp = Math.max(0, playerHp - enemyDmg);
          const counterMsg = `${enemySpirit.name} lashes out with a primitive strike!`;
          
          setVfx('vfx-flash-red');
          setTimeout(() => setVfx(null), 500);
          
          setLogs(prev => [...prev, counterMsg]);
          playNarration(counterMsg);
          setPlayerHp(newPlayerHp);
          
          if (newPlayerHp <= 0) {
            playNarration("Spirit critical. Withdrawal recommended.");
            setTimeout(onLose, 2000);
          }
        }, 1500);
      }
    } catch (err) {
      console.error("Battle error:", err);
      setLogs(prev => [...prev, "Sync Error: Combat sequence interrupted."]);
    } finally {
      setIsProcessing(false);
    }
  };

  const hpPercent = (current: number, max: number) => (current / max) * 100;

  return (
    <div className={`fixed inset-0 z-50 bg-black flex flex-col p-4 md:p-8 transition-all ${vfx}`}>
      {/* Arena Header */}
      <div className="flex justify-between items-center mb-8 relative z-10">
        <button onClick={onFlee} className="text-gray-500 hover:text-white transition-colors flex items-center gap-2">
          <i className="fas fa-power-off" /> ABORT SYNC
        </button>
        <div className="flex items-center gap-4">
            <div className="animate-pulse flex items-center gap-2 text-blue-500 text-[10px] font-bold tracking-[0.3em] uppercase">
                <span className="w-2 h-2 bg-blue-500 rounded-full" />
                Live Feed
            </div>
            <div className="bg-white/5 px-4 py-1 rounded-full border border-white/10 text-xs font-mono">
              SEC: 2048-X
            </div>
        </div>
      </div>

      <div className="flex-1 flex flex-col justify-around max-w-4xl mx-auto w-full relative">
        {/* Enemy Side */}
        <div className="flex flex-col items-end space-y-4">
          <div className="w-72 glass-panel p-4 rounded-2xl border-t-2 border-red-500/50 shadow-lg shadow-red-500/5">
            <div className="flex justify-between items-end mb-2">
              <span className="font-bold text-lg text-white tracking-tight">{enemySpirit.name}</span>
              <span className="text-[10px] text-red-500 font-bold bg-red-500/10 px-2 rounded">WILD</span>
            </div>
            <div className="h-1.5 bg-white/5 rounded-full overflow-hidden">
              <div 
                className={`h-full transition-all duration-700 ${enemyHp < enemySpirit.stats.hp * 0.3 ? 'bg-red-500 shadow-[0_0_10px_rgba(239,68,68,0.5)]' : 'bg-red-400'}`}
                style={{ width: `${hpPercent(enemyHp, enemySpirit.stats.hp)}%` }}
              />
            </div>
            <div className="flex justify-between mt-1 text-[9px] font-mono text-gray-500 uppercase tracking-widest">
                <span>Vitality Scan</span>
                <span>{Math.round(enemyHp)}/{enemySpirit.stats.hp}</span>
            </div>
          </div>
          
          <div className={`relative transition-transform duration-300 ${isProcessing ? 'scale-105' : 'scale-100'}`}>
            <img 
              src={enemySpirit.imageUrl} 
              alt={enemySpirit.name} 
              className={`w-44 h-44 object-cover rounded-full border-2 border-red-500/20 shadow-2xl ${vfx === 'vfx-impact' ? 'vfx-impact' : ''}`}
            />
          </div>
        </div>

        {/* Player Side */}
        <div className="flex flex-col items-start space-y-4">
          <div className={`relative transition-transform duration-300 ${!isProcessing ? 'scale-105' : 'scale-100'}`}>
             <img 
                src={playerSpirit.imageUrl} 
                alt={playerSpirit.name} 
                className="w-56 h-56 object-cover rounded-full border-2 border-blue-500/20 shadow-2xl"
              />
              <div className="absolute inset-0 bg-blue-500/5 rounded-full animate-pulse" />
          </div>
          
          <div className="w-72 glass-panel p-4 rounded-2xl border-b-2 border-blue-500/50 shadow-lg shadow-blue-500/5">
            <div className="flex justify-between items-end mb-2">
              <span className="font-bold text-lg text-white tracking-tight">{playerSpirit.name}</span>
              <span className="text-[10px] text-blue-500 font-bold bg-blue-500/10 px-2 rounded">SYNC: 98%</span>
            </div>
            <div className="h-1.5 bg-white/5 rounded-full overflow-hidden">
              <div 
                className={`h-full transition-all duration-700 ${playerHp < playerSpirit.stats.hp * 0.3 ? 'bg-red-500 shadow-[0_0_10px_rgba(239,68,68,0.5)]' : 'bg-blue-500 shadow-[0_0_10px_rgba(59,130,246,0.5)]'}`}
                style={{ width: `${hpPercent(playerHp, playerSpirit.stats.hp)}%` }}
              />
            </div>
            <div className="flex justify-between mt-1 text-[9px] font-mono text-gray-500 uppercase tracking-widest">
                <span>Neural Stability</span>
                <span>{Math.round(playerHp)}/{playerSpirit.stats.hp}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Battle Log & Controls */}
      <div className="max-w-5xl mx-auto w-full mt-12 grid grid-cols-1 md:grid-cols-3 gap-6 relative z-10">
        {/* Logs */}
        <div className="md:col-span-2 h-44 glass-panel rounded-3xl p-6 overflow-y-auto scrollbar-hide border border-white/10 bg-black/60 shadow-inner">
          <div className="flex items-center gap-2 mb-4 text-[10px] font-bold text-gray-500 uppercase tracking-widest">
              <i className="fas fa-terminal" /> Combat Narration Log
          </div>
          {logs.map((log, i) => (
            <div key={i} className={`mb-3 flex gap-3 items-start animate-in fade-in duration-300`}>
              <span className="text-[10px] font-mono text-gray-700 mt-1">[{i+1}]</span>
              <p className={`text-sm ${log.startsWith('>') ? 'text-blue-400 font-bold italic' : log.startsWith('[SYSTEM]') ? 'text-yellow-500 font-bold' : 'text-blue-100/80 font-light'}`}>
                {log}
              </p>
            </div>
          ))}
          <div ref={logEndRef} />
        </div>

        {/* Controls */}
        <div className="grid grid-cols-2 gap-3 h-44">
          <button 
            disabled={isProcessing}
            onClick={() => handleAction('launch a concentrated energy strike')}
            className="bg-blue-600/20 hover:bg-blue-600/40 border border-blue-500/30 disabled:opacity-20 rounded-2xl p-4 flex flex-col items-center justify-center transition-all group"
          >
            <i className="fas fa-bolt text-blue-400 mb-2 group-hover:scale-110 transition-transform" />
            <span className="text-[10px] font-bold tracking-widest uppercase text-blue-300">STRIKE</span>
          </button>
          <button 
            disabled={isProcessing}
            onClick={() => handleAction('execute a reality-warping elemental blast')}
            className="bg-purple-600/20 hover:bg-purple-600/40 border border-purple-500/30 disabled:opacity-20 rounded-2xl p-4 flex flex-col items-center justify-center transition-all group"
          >
            <i className="fas fa-wand-sparkles text-purple-400 mb-2 group-hover:scale-110 transition-transform" />
            <span className="text-[10px] font-bold tracking-widest uppercase text-purple-300">BLAST</span>
          </button>
          <button 
            disabled={isProcessing}
            onClick={() => handleAction('fortify neural defenses')}
            className="bg-gray-800/40 hover:bg-gray-700/60 border border-white/10 disabled:opacity-20 rounded-2xl p-4 flex flex-col items-center justify-center transition-all group"
          >
            <i className="fas fa-shield-halved text-gray-400 mb-2 group-hover:scale-110 transition-transform" />
            <span className="text-[10px] font-bold tracking-widest uppercase text-gray-400">DEFEND</span>
          </button>
          <button 
            disabled={isProcessing}
            onClick={() => handleAction('analyze weak points')}
            className="bg-emerald-600/20 hover:bg-emerald-600/40 border border-emerald-500/30 disabled:opacity-20 rounded-2xl p-4 flex flex-col items-center justify-center transition-all group"
          >
            <i className="fas fa-magnifying-glass-chart text-emerald-400 mb-2 group-hover:scale-110 transition-transform" />
            <span className="text-[10px] font-bold tracking-widest uppercase text-emerald-300">SCAN</span>
          </button>
        </div>
      </div>
    </div>
  );
};

export default BattleField;
