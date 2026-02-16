
import React, { useEffect, useState } from 'react';

interface RadarProps {
  isScanning: boolean;
  onScanComplete: () => void;
  locality: string;
}

const Radar: React.FC<RadarProps> = ({ isScanning, onScanComplete, locality }) => {
  const [dots, setDots] = useState<{ x: number; y: number; delay: number }[]>([]);

  useEffect(() => {
    if (isScanning) {
      const newDots = Array.from({ length: 3 }, () => ({
        x: Math.random() * 80 + 10,
        y: Math.random() * 80 + 10,
        delay: Math.random() * 2,
      }));
      setDots(newDots);
      
      const timer = setTimeout(() => {
        onScanComplete();
      }, 4000);
      return () => clearTimeout(timer);
    }
  }, [isScanning, onScanComplete]);

  return (
    <div className="relative w-64 h-64 mx-auto mb-8">
      {/* Radar Background */}
      <div className="absolute inset-0 rounded-full border-2 border-blue-500/30 overflow-hidden bg-blue-900/10">
        <div className="absolute inset-0 flex items-center justify-center">
          <div className="w-1/3 h-1/3 border border-blue-500/20 rounded-full" />
          <div className="w-2/3 h-2/3 border border-blue-500/20 rounded-full" />
        </div>
        
        {/* Sweep */}
        {isScanning && (
          <div className="absolute inset-0 bg-gradient-to-tr from-transparent via-transparent to-blue-500/20 animate-[spin_2s_linear_infinite]" />
        )}

        {/* Locality Label */}
        <div className="absolute bottom-4 left-0 right-0 text-center">
           <span className="text-[10px] uppercase tracking-widest text-blue-400 font-bold bg-black/50 px-2 py-0.5 rounded">
             {locality || 'Synchronizing...'}
           </span>
        </div>
      </div>

      {/* Spirit Indicators */}
      {isScanning && dots.map((dot, i) => (
        <div
          key={i}
          className="absolute w-3 h-3 bg-blue-400 rounded-full pulse-glow"
          style={{
            left: `${dot.x}%`,
            top: `${dot.y}%`,
            animationDelay: `${dot.delay}s`,
          }}
        />
      ))}
      
      <div className="absolute inset-0 flex items-center justify-center">
        <i className={`fas fa-microchip text-4xl text-blue-500 transition-all ${isScanning ? 'scale-110 blur-[1px]' : 'scale-100'}`} />
      </div>
    </div>
  );
};

export default Radar;
