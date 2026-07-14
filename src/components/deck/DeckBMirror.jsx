import React, { useState, useEffect, useRef } from 'react';
import { Play, Pause, Volume2, VolumeX, Headphones, Music } from 'lucide-react';

function formatTime(ms) {
  if (!ms) return '0:00';
  const s = Math.floor(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

// Read-only mirror of Deck B — driven purely by postMessage state from the popup
export default function DeckBMirror({ mirrorState, deckBPopup, onOpenPopup, onDragOver, onDragLeave, onDrop, dragOver }) {
  const { track, paused, position, duration, volume, cueActive, ready, email } = mirrorState;

  // Animate position locally between postMessage updates
  const [localPos, setLocalPos] = useState(position || 0);
  const intervalRef = useRef(null);
  const lastPosition = useRef(position || 0);

  useEffect(() => {
    lastPosition.current = position || 0;
    setLocalPos(position || 0);
  }, [position]);

  useEffect(() => {
    clearInterval(intervalRef.current);
    if (!paused && duration) {
      intervalRef.current = setInterval(() => {
        setLocalPos(p => Math.min(p + 500, duration));
      }, 500);
    }
    return () => clearInterval(intervalRef.current);
  }, [paused, duration, position]);

  const pct = duration ? (localPos / duration) * 100 : 0;
  const popupOpen = deckBPopup && !deckBPopup.closed;
  const image = track?.album?.images?.[1]?.url || track?.album?.images?.[0]?.url;
  const artists = track?.artists?.map(a => a.name).join(', ');

  return (
    <div
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
      className={`bg-zinc-900 border rounded-2xl overflow-hidden shadow-2xl shadow-black/60 transition-all ${
        dragOver ? 'border-blue-500 ring-2 ring-blue-500 ring-offset-1 ring-offset-zinc-950' : 'border-zinc-800'
      }`}
    >
      {/* Header */}
      <div className="px-4 py-3 border-b border-zinc-800 flex items-center justify-between">
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-xs font-bold tracking-widest text-zinc-500 uppercase flex-shrink-0">
            Deck B
          </span>
          {cueActive && <span className="text-xs text-yellow-400 flex-shrink-0">● CUE</span>}
        </div>
        <div className="flex items-center gap-2 flex-shrink-0">
          {email && <span className="text-xs text-zinc-500 max-w-[110px] truncate">{email}</span>}
          {ready
            ? <span className="text-xs text-blue-400 flex items-center gap-1"><span className="w-1.5 h-1.5 rounded-full bg-blue-400 animate-pulse" />Ready</span>
            : popupOpen
              ? <span className="text-xs text-zinc-600">Init…</span>
              : <span className="text-xs text-zinc-700">Closed</span>
          }
          {track && (
            <span className="text-xs text-blue-400 font-medium">
              {paused ? 'Paused' : '● Live'}
            </span>
          )}
        </div>
      </div>

      <div className="flex">
        {/* Main content */}
        <div className="flex-1 min-w-0">
          {/* Now Playing */}
          {track ? (
            <div className="flex items-center gap-3 p-4">
              {image ? (
                <img src={image} alt={track.name} className="w-14 h-14 rounded object-cover flex-shrink-0 shadow-lg" />
              ) : (
                <div className="w-14 h-14 bg-zinc-800 rounded flex items-center justify-center flex-shrink-0">
                  <Music className="w-6 h-6 text-zinc-600" />
                </div>
              )}
              <div className="min-w-0 flex-1">
                <p className="text-white text-sm font-semibold truncate">{track.name}</p>
                <p className="text-zinc-400 text-xs truncate">{artists}</p>
                {track.album?.name && (
                  <p className="text-zinc-600 text-xs truncate mt-0.5">{track.album.name}</p>
                )}
              </div>
            </div>
          ) : (
            <div className="p-6 flex flex-col items-center justify-center gap-2 text-center min-h-[86px]">
              {popupOpen ? (
                <p className="text-zinc-600 text-xs">Drop a track here or use A/B buttons</p>
              ) : (
                <>
                  <p className="text-zinc-600 text-xs">Popup is closed</p>
                  <button onClick={onOpenPopup} className="text-xs text-blue-400 hover:text-blue-300 underline">
                    Open Deck B →
                  </button>
                </>
              )}
            </div>
          )}

          {/* Progress bar */}
          <div className="px-4 pb-2">
            <div className="relative w-full h-1 bg-zinc-700 rounded-full overflow-hidden">
              <div
                className="absolute left-0 top-0 h-full bg-blue-500 rounded-full transition-none"
                style={{ width: `${pct}%` }}
              />
            </div>
            <div className="flex justify-between text-xs text-zinc-500 mt-1">
              <span>{formatTime(localPos)}</span>
              <span>{formatTime(duration)}</span>
            </div>
          </div>

          {/* Controls */}
          <div className="flex items-center justify-center px-4 pb-4 gap-6">
            <div className={`w-12 h-12 rounded-full flex items-center justify-center shadow-lg ${track ? 'bg-blue-500' : 'bg-zinc-700'}`}>
              {paused
                ? <Play className="w-5 h-5 text-black fill-black ml-0.5" />
                : <Pause className="w-5 h-5 text-black fill-black" />
              }
            </div>
            <div className={`w-10 h-10 rounded-full flex items-center justify-center border ${
              cueActive
                ? 'bg-yellow-500 border-yellow-400 text-black shadow-lg shadow-yellow-900/40'
                : 'bg-zinc-800 border-zinc-700 text-zinc-600'
            }`}>
              <Headphones className="w-4 h-4" />
            </div>
          </div>
        </div>

        {/* Vertical volume fader */}
        <div className="flex flex-col items-center justify-between py-3 px-3 border-l border-zinc-800 gap-1">
          <span className="text-zinc-500 text-xs w-8 text-center">{volume ?? 70}%</span>
          <div className="flex-1 w-2 bg-zinc-700 rounded-full overflow-hidden flex items-end my-1">
            <div
              className="w-full bg-blue-500 rounded-full transition-all duration-150"
              style={{ height: `${volume ?? 70}%` }}
            />
          </div>
          {(volume ?? 70) === 0
            ? <VolumeX className="w-3.5 h-3.5 text-zinc-500" />
            : <Volume2 className="w-3.5 h-3.5 text-zinc-500" />
          }
        </div>
      </div>
    </div>
  );
}