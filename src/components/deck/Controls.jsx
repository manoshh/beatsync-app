import React from 'react';
import { Play, Pause, Headphones } from 'lucide-react';

export default function Controls({ playing, onPlayPause, onCue, cueActive, disabled }) {
  return (
    <div className="flex items-center justify-center px-4 pb-4 gap-6">
      {/* Play/Pause */}
      <button
        onClick={onPlayPause}
        disabled={disabled}
        className="w-12 h-12 rounded-full bg-green-500 hover:bg-green-400 disabled:bg-zinc-700 disabled:cursor-not-allowed flex items-center justify-center transition-colors shadow-lg shadow-green-900/40"
      >
        {playing
          ? <Pause className="w-5 h-5 text-black fill-black" />
          : <Play className="w-5 h-5 text-black fill-black ml-0.5" />
        }
      </button>

      {/* Cue */}
      <button
        onClick={onCue}
        disabled={disabled}
        title="Cue — send to cue output"
        className={`w-10 h-10 rounded-full flex items-center justify-center transition-colors border ${
          cueActive
            ? 'bg-yellow-500 border-yellow-400 text-black shadow-lg shadow-yellow-900/40'
            : 'bg-zinc-800 border-zinc-700 text-zinc-400 hover:border-yellow-600 hover:text-yellow-400 disabled:opacity-40 disabled:cursor-not-allowed'
        }`}
      >
        <Headphones className="w-4 h-4" />
      </button>
    </div>
  );
}