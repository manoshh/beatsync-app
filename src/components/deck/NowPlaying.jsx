import React from 'react';
import { Music } from 'lucide-react';

export default function NowPlaying({ track }) {
  if (!track) {
    return (
      <div className="flex items-center gap-4 p-4">
        <div className="w-16 h-16 bg-zinc-800 rounded-lg flex items-center justify-center flex-shrink-0">
          <Music className="w-7 h-7 text-zinc-600" />
        </div>
        <div>
          <p className="text-zinc-500 text-sm">No track loaded</p>
          <p className="text-zinc-600 text-xs mt-1">Search or pick from a playlist</p>
        </div>
      </div>
    );
  }

  const image = track.album?.images?.[0]?.url;
  const artists = track.artists?.map(a => a.name).join(', ');

  return (
    <div className="flex items-center gap-4 p-4">
      {image ? (
        <img src={image} alt={track.name} className="w-16 h-16 rounded-lg object-cover flex-shrink-0 shadow-lg shadow-black/50" />
      ) : (
        <div className="w-16 h-16 bg-zinc-800 rounded-lg flex items-center justify-center flex-shrink-0">
          <Music className="w-7 h-7 text-zinc-600" />
        </div>
      )}
      <div className="min-w-0">
        <p className="text-white font-semibold truncate text-sm">{track.name}</p>
        <p className="text-zinc-400 text-xs truncate mt-0.5">{artists}</p>
        <p className="text-zinc-600 text-xs truncate mt-0.5">{track.album?.name}</p>
      </div>
    </div>
  );
}