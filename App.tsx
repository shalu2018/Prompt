
import React, { useState, useEffect, useCallback } from 'react';
import { Spirit, GameState } from './types';
import { GeminiService } from './services/geminiService';
import Radar from './components/Radar';
import SpiritLink from './components/SpiritLink';
import BattleField from './components/BattleField';

const gemini = new GeminiService();

const App: React.FC = () => {
  const [state, setState] = useState<GameState>({
    inventory: [],
    discoveredCount: 0,
    currentLocation: null,
    activeSpirit: null
  });

  const [isScanning, setIsScanning] = useState(false);
  const [isCapturing, setIsCapturing] = useState(false);
  const [isBattling, setIsBattling] = useState(false);
  const [pendingSpirit, setPendingSpirit] = useState<Spirit | null>(null);
  const [showSpiritLink, setShowSpiritLink] = useState(false);

  // Sync Location
  useEffect(() => {
    if ("geolocation" in navigator) {
      navigator.geolocation.getCurrentPosition(async (pos) => {
        // In a real app we'd reverse geocode here. For now:
        const locality = "San Francisco Bay Area"; // Placeholder
        setState(prev => ({
          ...prev,
          currentLocation: { lat: pos.coords.latitude, lng: pos.coords.longitude, locality }
        }));
      });
    }
  }, []);

  const handleStartScan = () => {
    if (!state.currentLocation) return;
    setIsScanning(true);
  };

  const handleScanComplete = useCallback(async () => {
    if (!state.currentLocation) return;
    try {
      const spirit = await gemini.discoverSpirit(
        state.currentLocation.lat,
        state.currentLocation.lng,
        state.currentLocation.locality
      );
      setPendingSpirit(spirit);
      setIsScanning(false);
    } catch (err) {
      console.error("Scan failed", err);
      setIsScanning(false);
    }
  }, [state.currentLocation]);

  const handleCapture = () => {
    if (!pendingSpirit) return;
    setIsCapturing(true);
    setTimeout(() => {
      setState(prev => ({
        ...prev,
        inventory: [...prev.inventory, pendingSpirit],
        discoveredCount: prev.discoveredCount + 1,
        activeSpirit: prev.activeSpirit || pendingSpirit // Set first captured as active
      }));
      setPendingSpirit(null);
      setIsCapturing(false);
      setIsBattling(false);
    }, 1500);
  };

  const handleBattleWin = () => {
    setIsCapturing(false);
    // Win logic: can now capture or auto-capture
    handleCapture();
  };

  const handleBattleLose = () => {
    setIsBattling(false);
    setPendingSpirit(null);
    alert("Your spirit was defeated. It retreated to recover.");
  };

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-white p-4 pb-24 md:p-8 flex flex-col items-center">
      {/* Header */}
      <header className="w-full max-w-2xl flex justify-between items-center mb-8">
        <div>
          <h1 className="text-xl font-bold tracking-tighter text-blue-500">ECHOES</h1>
          <p className="text-[10px] text-gray-500 uppercase tracking-widest">Reality Sync v2.026</p>
        </div>
        <div className="text-right">
          <div className="text-xs text-gray-400 uppercase tracking-widest">Inventory</div>
          <div className="text-xl font-mono">{state.inventory.length}</div>
        </div>
      </header>

      {/* Main Viewport */}
      <main className="w-full max-w-2xl flex-grow flex flex-col items-center justify-center">
        {!pendingSpirit ? (
          <div className="text-center w-full">
            <Radar 
              isScanning={isScanning} 
              onScanComplete={handleScanComplete} 
              locality={state.currentLocation?.locality || 'Locating...'} 
            />
            
            <div className="space-y-4">
               <h2 className="text-2xl font-bold">Search Local Environment</h2>
               <p className="text-gray-400 text-sm max-w-xs mx-auto">
                 Gemini is analyzing local environmental data to manifest resident spirits.
               </p>
               <button 
                 disabled={isScanning || !state.currentLocation}
                 onClick={handleStartScan}
                 className={`w-full max-w-xs py-4 px-8 rounded-2xl font-bold transition-all ${
                   isScanning ? 'bg-gray-800 text-gray-500 cursor-not-allowed' : 'bg-blue-600 hover:bg-blue-500 text-white pulse-glow'
                 }`}
               >
                 {isScanning ? 'SYNCHRONIZING...' : 'SCAN ENVIRONMENT'}
               </button>
            </div>
          </div>
        ) : isBattling && state.activeSpirit ? (
          <BattleField 
            playerSpirit={state.activeSpirit}
            enemySpirit={pendingSpirit}
            onWin={handleBattleWin}
            onLose={handleBattleLose}
            onFlee={() => {
              setIsBattling(false);
              setPendingSpirit(null);
            }}
          />
        ) : (
          <div className="w-full glass-panel rounded-3xl p-6 overflow-hidden animate-[scale_0.3s_ease-out]">
            <div className="relative mb-6">
              <img 
                src={pendingSpirit.imageUrl} 
                alt={pendingSpirit.name} 
                className="w-full aspect-square rounded-2xl object-cover"
              />
              <div className="absolute top-4 right-4 bg-black/60 backdrop-blur-md px-3 py-1 rounded-full text-xs font-bold border border-white/10">
                {pendingSpirit.rarity}
              </div>
            </div>

            <div className="space-y-4">
              <div className="flex justify-between items-end">
                <div>
                  <h3 className="text-3xl font-bold leading-none">{pendingSpirit.name}</h3>
                  <span className="text-sm text-blue-400 uppercase tracking-widest font-bold">{pendingSpirit.type}</span>
                </div>
              </div>

              <p className="text-gray-400 text-sm leading-relaxed">
                {pendingSpirit.description}
              </p>

              <div className="grid grid-cols-4 gap-2 text-center py-4 border-y border-white/5">
                <div>
                  <div className="text-[10px] text-gray-500 uppercase">HP</div>
                  <div className="font-mono text-lg">{pendingSpirit.stats.hp}</div>
                </div>
                <div>
                  <div className="text-[10px] text-gray-500 uppercase">ATK</div>
                  <div className="font-mono text-lg">{pendingSpirit.stats.attack}</div>
                </div>
                <div>
                  <div className="text-[10px] text-gray-500 uppercase">DEF</div>
                  <div className="font-mono text-lg">{pendingSpirit.stats.defense}</div>
                </div>
                <div>
                  <div className="text-[10px] text-gray-500 uppercase">SPD</div>
                  <div className="font-mono text-lg">{pendingSpirit.stats.speed}</div>
                </div>
              </div>

              <div className="flex gap-4">
                <button 
                  onClick={() => setPendingSpirit(null)}
                  className="flex-1 py-4 bg-white/5 hover:bg-white/10 rounded-2xl font-bold transition-all text-sm"
                >
                  FLEE
                </button>
                {state.activeSpirit ? (
                  <button 
                    onClick={() => setIsBattling(true)}
                    className="flex-[2] py-4 bg-red-600 hover:bg-red-500 rounded-2xl font-bold transition-all shadow-lg shadow-red-500/20 text-sm"
                  >
                    BATTLE SPIRIT
                  </button>
                ) : (
                  <button 
                    onClick={handleCapture}
                    className="flex-[2] py-4 bg-blue-600 hover:bg-blue-500 rounded-2xl font-bold transition-all shadow-lg shadow-blue-500/20 text-sm"
                  >
                    {isCapturing ? 'SYNCHING...' : 'SYNC NEURAL LINK'}
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Persistent Navigation / HUD */}
      <nav className="fixed bottom-0 left-0 right-0 h-20 bg-black/80 backdrop-blur-xl border-t border-white/10 flex items-center justify-around px-8 z-40">
        <button onClick={() => { setIsBattling(false); setPendingSpirit(null); }} className="text-blue-500 flex flex-col items-center">
          <i className="fas fa-radar text-xl" />
          <span className="text-[10px] mt-1 font-bold">EXPLORE</span>
        </button>
        <button className="text-gray-500 flex flex-col items-center opacity-50 cursor-not-allowed">
          <i className="fas fa-swords text-xl" />
          <span className="text-[10px] mt-1 font-bold">PVP</span>
        </button>
        <button 
          onClick={() => state.inventory.length > 0 && setShowSpiritLink(true)}
          className={`flex flex-col items-center ${state.inventory.length > 0 ? 'text-gray-400 hover:text-white' : 'text-gray-700 cursor-not-allowed'}`}
        >
          <i className="fas fa-wave-square text-xl" />
          <span className="text-[10px] mt-1 font-bold">LINK</span>
        </button>
        <button className="text-gray-400 hover:text-white flex flex-col items-center">
          <i className="fas fa-book-sparkles text-xl" />
          <span className="text-[10px] mt-1 font-bold">DEX</span>
        </button>
      </nav>

      {/* Spirit Link Modal */}
      {showSpiritLink && state.activeSpirit && (
        <SpiritLink 
          spirit={state.activeSpirit} 
          onClose={() => setShowSpiritLink(false)} 
        />
      )}
    </div>
  );
};

export default App;
