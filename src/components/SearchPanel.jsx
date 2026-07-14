import React, { useState, useRef } from 'react';
import { Search, Music } from 'lucide-react';
import { spotify } from '@/lib/spotify';

export default function SearchPanel({ onLoad }) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const debounceRef = useRef(null);

  function handleInput(e) {
    const q = e.target.value;
    setQuery(q);
    clearTimeout(debounceRef.current);
    const trimmed = q.trim();
    if (trimmed.length < 2) { setResults([]); return; }
    debounceRef.current = setTimeout(async () => {
      setLoading(true);
      try {
        const data = await spotify.search(trimmed);
        setResults(data?.tracks?.items || []);
      } finally {
        setLoading(false);
      }
    }, 500);
  }

  return (
    <div className="flex flex-col h-full">
      <div className="relative mb-3">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500" />
        <input
          value={query}
          onChange={handleInput}
          placeholder="Search tracks…"
          className="w-full bg-zinc-800 border border-zinc-700 rounded-lg pl-9 pr-3 py-2 text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-green-500 transition-colors"
        />
      </div>

      <div className="flex-1 overflow-y-auto space-y-1 pr-1">
        {loading && (
          <div className="flex justify-center py-6">
            <div className="w-5 h-5 border-2 border-green-500 border-t-transparent rounded-full animate-spin" />
          </div>
        )}
        {!loading && results.map(track => (
          <TrackRow key={track.id} track={track} onLoad={onLoad} />
        ))}
        {!loading && query && results.length === 0 && (
          <p className="text-zinc-600 text-sm text-center py-6">No results</p>
        )}
      </div>
    </div>
  );
}

function TrackRow({ track, onLoad }) {
  const image = track.album?.images?.[2]?.url || track.album?.images?.[0]?.url;
  const artists = track.artists?.map(a => a.name).join(', ');

  return (
    <div
      draggable
      onDragStart={e => e.dataTransfer.setData('application/json', JSON.stringify(track))}
      onDoubleClick={() => onLoad(track)}
      className="w-full flex items-center gap-3 px-2 py-2 rounded-lg hover:bg-zinc-800 transition-colors group cursor-grab active:cursor-grabbing"
    >
      {image ? (
        <img src={image} alt={track.name} className="w-10 h-10 rounded object-cover flex-shrink-0" />
      ) : (
        <div className="w-10 h-10 bg-zinc-800 rounded flex items-center justify-center flex-shrink-0">
          <Music className="w-4 h-4 text-zinc-600" />
        </div>
      )}
      <div className="min-w-0 flex-1">
        <p className="text-white text-xs font-medium truncate">{track.name}</p>
        <p className="text-zinc-500 text-xs truncate">{artists}</p>
      </div>
      <div className="flex gap-1 flex-shrink-0">
        <button
          onClick={() => onLoad(track, 'a')}
          className="text-xs px-2 py-0.5 rounded bg-zinc-700 hover:bg-green-600 text-zinc-300 hover:text-white transition-colors font-medium"
        >A</button>
        <button
          onClick={() => onLoad(track, 'b')}
          className="text-xs px-2 py-0.5 rounded bg-zinc-700 hover:bg-blue-600 text-zinc-300 hover:text-white transition-colors font-medium"
        >B</button>
      </div>
    </div>
  );
}