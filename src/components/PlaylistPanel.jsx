const db = globalThis.__B44_DB__ || { auth:{ isAuthenticated: async()=>false, me: async()=>null }, entities:new Proxy({}, { get:()=>({ filter:async()=>[], get:async()=>null, create:async()=>({}), update:async()=>({}), delete:async()=>({}) }) }), integrations:{ Core:{ UploadFile:async()=>({ file_url:'' }) } } };

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { ListMusic, Music, FolderOpen, Folder, Plus, X, Check } from 'lucide-react';
import { ResizablePanelGroup, ResizablePanel, ResizableHandle } from '@/components/ui/resizable';
import { createSpotifyAPI } from '@/lib/spotify';

// ── Context menu ─────────────────────────────────────────────────────────────
function ContextMenu({ x, y, playlist, folders, onToggleFolder, onCreateAndAdd, onClose }) {
  const ref = useRef(null);
  useEffect(() => {
    function handler(e) { if (ref.current && !ref.current.contains(e.target)) onClose(); }
    window.addEventListener('mousedown', handler);
    return () => window.removeEventListener('mousedown', handler);
  }, [onClose]);

  return (
    <div
      ref={ref}
      style={{ position: 'fixed', top: y, left: x, zIndex: 9999 }}
      className="bg-zinc-800 border border-zinc-700 rounded-lg shadow-2xl py-1 min-w-[180px]"
    >
      <p className="text-zinc-500 text-xs px-3 py-1.5 border-b border-zinc-700 truncate max-w-[200px]">{playlist.name}</p>
      {folders.length > 0 && (
        <>
          <p className="text-zinc-600 text-xs px-3 pt-2 pb-1">Folders (tags)</p>
          {folders.map(f => {
            const inFolder = f.playlist_ids?.includes(playlist.id);
            return (
              <button
                key={f.id}
                onClick={() => onToggleFolder(f.id, playlist.id)}
                className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-zinc-700 transition-colors text-left"
              >
                <Folder className="w-3.5 h-3.5 text-green-500 flex-shrink-0" />
                <span className="text-xs text-zinc-200 flex-1 truncate">{f.name}</span>
                {inFolder && <Check className="w-3 h-3 text-green-500 flex-shrink-0" />}
              </button>
            );
          })}
          <div className="border-t border-zinc-700 mt-1" />
        </>
      )}
      <button
        onClick={() => { onCreateAndAdd(playlist.id); onClose(); }}
        className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-zinc-700 transition-colors text-left"
      >
        <Plus className="w-3.5 h-3.5 text-zinc-400" />
        <span className="text-xs text-zinc-200">New folder…</span>
      </button>
    </div>
  );
}

// ── New folder dialog ─────────────────────────────────────────────────────────
function NewFolderDialog({ onConfirm, onCancel }) {
  const [name, setName] = useState('');
  const inputRef = useRef(null);
  useEffect(() => { inputRef.current?.focus(); }, []);

  return (
    <div className="fixed inset-0 flex items-center justify-center z-50" onMouseDown={onCancel}>
      <div
        className="bg-zinc-800 border border-zinc-700 rounded-xl p-4 shadow-2xl flex flex-col gap-3 w-64"
        onMouseDown={e => e.stopPropagation()}
      >
        <p className="text-xs text-zinc-300 font-medium">New folder</p>
        <input
          ref={inputRef}
          value={name}
          onChange={e => setName(e.target.value)}
          onKeyDown={e => {
            if (e.key === 'Enter') onConfirm(name);
            if (e.key === 'Escape') onCancel();
          }}
          placeholder="Folder name…"
          className="bg-zinc-700 text-white text-xs px-3 py-2 rounded-lg outline-none placeholder-zinc-500"
        />
        <div className="flex gap-2 justify-end">
          <button onClick={onCancel} className="text-xs text-zinc-400 hover:text-zinc-200 px-3 py-1">Cancel</button>
          <button
            onClick={() => onConfirm(name)}
            className="text-xs bg-green-600 hover:bg-green-500 text-white px-3 py-1 rounded-lg"
          >Create</button>
        </div>
      </div>
    </div>
  );
}

const PANEL_SIZES_KEY = 'beatsync_panel_sizes';

function loadPanelSizes() {
  try { return JSON.parse(localStorage.getItem(PANEL_SIZES_KEY) || 'null'); } catch { return null; }
}
function savePanelSizes(sizes) {
  localStorage.setItem(PANEL_SIZES_KEY, JSON.stringify(sizes));
}

// ── Main component ────────────────────────────────────────────────────────────
export default function PlaylistPanel({ onLoad, deck = 'a', showDeckSelector = false }) {
  const spotifyAPI = createSpotifyAPI(deck);
  const [playlists, setPlaylists] = useState([]);
  const [folders, setFolders] = useState([]);
  const [selected, setSelected] = useState(null);
  const [tracks, setTracks] = useState([]);
  const [loadingPlaylists, setLoadingPlaylists] = useState(true);
  const [loadingTracks, setLoadingTracks] = useState(false);
  const [activeFolder, setActiveFolder] = useState(null); // folder id filter
  const [contextMenu, setContextMenu] = useState(null);
  const [newFolderForPlaylist, setNewFolderForPlaylist] = useState(null); // show dialog
  const [dragOverFolder, setDragOverFolder] = useState(null);

  const savedSizes = loadPanelSizes();
  const [folderSize] = useState(savedSizes?.folder ?? 28);
  const [playlistSize] = useState(savedSizes?.playlist ?? 35);
  const [trackSize] = useState(savedSizes?.track ?? 37);

  useEffect(() => {
    spotifyAPI.getPlaylists().then(data => {
      setPlaylists(data?.items || []);
      setLoadingPlaylists(false);
    });
    db.entities.PlaylistFolder.list().then(setFolders);
  }, []);

  const sortedFolders = [...folders].sort((a, b) => a.name.localeCompare(b.name));
  const sortedPlaylists = [...playlists].sort((a, b) => a.name.localeCompare(b.name));

  const visiblePlaylists = activeFolder
    ? sortedPlaylists.filter(p => folders.find(f => f.id === activeFolder)?.playlist_ids?.includes(p.id))
    : sortedPlaylists;

  async function toggleFolder(folderId, playlistId) {
    const folder = folders.find(f => f.id === folderId);
    if (!folder) return;
    const ids = folder.playlist_ids || [];
    const newIds = ids.includes(playlistId) ? ids.filter(i => i !== playlistId) : [...ids, playlistId];
    await db.entities.PlaylistFolder.update(folderId, { playlist_ids: newIds });
    setFolders(prev => prev.map(f => f.id === folderId ? { ...f, playlist_ids: newIds } : f));
  }

  async function createFolderAndAdd(name, playlistId) {
    if (!name.trim()) return;
    const ids = playlistId ? [playlistId] : [];
    const f = await db.entities.PlaylistFolder.create({ name: name.trim(), playlist_ids: ids });
    setFolders(prev => [...prev, f]);
  }

  async function deleteFolder(id) {
    await db.entities.PlaylistFolder.delete(id);
    setFolders(prev => prev.filter(f => f.id !== id));
    if (activeFolder === id) setActiveFolder(null);
  }

  async function openPlaylist(playlist) {
    if (selected?.id === playlist.id) { setSelected(null); setTracks([]); return; }
    setSelected(playlist);
    setLoadingTracks(true);
    try {
      const data = await spotifyAPI.getPlaylistTracks(playlist.id);
      const t = (data?.items || []).map(i => i.track || i.item).filter(t => t && t.id && t.type === 'track');
      setTracks(t);
    } catch { setTracks([]); }
    setLoadingTracks(false);
  }

  function handleContextMenu(e, playlist) {
    e.preventDefault();
    setContextMenu({ x: e.clientX, y: e.clientY, playlist });
  }

  // Drag playlist onto folder
  function handleFolderDrop(e, folderId) {
    e.preventDefault();
    setDragOverFolder(null);
    try {
      const playlist = JSON.parse(e.dataTransfer.getData('application/playlist-json'));
      if (playlist?.id) toggleFolder(folderId, playlist.id);
    } catch {}
  }

  // ── Left sidebar: folders ──
  const FolderSidebar = () => (
    <div className="flex flex-col h-full overflow-y-auto gap-0.5 pt-0.5">
      {/* All */}
      <button
        onClick={() => setActiveFolder(null)}
        className={`flex items-center gap-1.5 px-2 py-1.5 rounded-lg text-left transition-colors ${
          activeFolder === null ? 'bg-zinc-700 text-white' : 'text-zinc-400 hover:bg-zinc-800/60 hover:text-zinc-200'
        }`}
      >
        <ListMusic className="w-3.5 h-3.5 flex-shrink-0" />
        <span className="text-xs font-medium truncate">All</span>
      </button>

      {/* Folder list — each is a drop target */}
      {sortedFolders.map(f => (
        <div
          key={f.id}
          className={`group relative rounded-lg transition-colors ${dragOverFolder === f.id ? 'bg-green-900/30 ring-1 ring-green-500' : ''}`}
          onDragOver={e => { e.preventDefault(); setDragOverFolder(f.id); }}
          onDragLeave={e => { if (!e.currentTarget.contains(e.relatedTarget)) setDragOverFolder(null); }}
          onDrop={e => handleFolderDrop(e, f.id)}
        >
          <button
            onClick={() => setActiveFolder(f.id === activeFolder ? null : f.id)}
            className={`w-full flex items-center gap-1.5 px-2 py-1.5 rounded-lg text-left transition-colors ${
              activeFolder === f.id ? 'bg-zinc-700 text-white' : 'text-zinc-400 hover:bg-zinc-800/60 hover:text-zinc-200'
            }`}
          >
            {activeFolder === f.id
              ? <FolderOpen className="w-3.5 h-3.5 text-green-500 flex-shrink-0" />
              : <Folder className="w-3.5 h-3.5 text-green-500 flex-shrink-0" />
            }
            <span className="text-xs font-medium truncate flex-1">{f.name}</span>
            <span className="text-zinc-600 text-xs flex-shrink-0">{f.playlist_ids?.length || 0}</span>
          </button>
          <button
            onClick={() => deleteFolder(f.id)}
            className="absolute right-1 top-1/2 -translate-y-1/2 opacity-0 group-hover:opacity-100 transition-opacity p-0.5"
          >
            <X className="w-2.5 h-2.5 text-zinc-500 hover:text-red-400" />
          </button>
        </div>
      ))}

      {/* New folder button */}
      <button
        onClick={() => setNewFolderForPlaylist('__new__')}
        className="flex items-center gap-1 text-xs text-zinc-600 hover:text-zinc-400 px-2 py-1 w-full transition-colors mt-1"
      >
        <Plus className="w-3 h-3" /><span>New</span>
      </button>
    </div>
  );

  // ── Playlist list ──
  const PlaylistList = () => (
    <div className="flex flex-col overflow-y-auto h-full gap-0.5">
      {loadingPlaylists && (
        <div className="flex justify-center py-6">
          <div className="w-5 h-5 border-2 border-green-500 border-t-transparent rounded-full animate-spin" />
        </div>
      )}
      {!loadingPlaylists && visiblePlaylists.map(pl => {
        const folderCount = folders.filter(f => f.playlist_ids?.includes(pl.id)).length;
        return (
          <button
            key={pl.id}
            draggable
            onDragStart={e => e.dataTransfer.setData('application/playlist-json', JSON.stringify({ id: pl.id, name: pl.name }))}
            onContextMenu={e => handleContextMenu(e, pl)}
            onClick={() => openPlaylist(pl)}
            className={`w-full flex items-center gap-2 px-2 py-1.5 rounded-lg transition-colors text-left group ${
              selected?.id === pl.id ? 'bg-zinc-800' : 'hover:bg-zinc-800/60'
            }`}
          >
            {pl.images?.[0]?.url ? (
              <img src={pl.images[0].url} alt={pl.name} className="w-7 h-7 rounded object-cover flex-shrink-0" />
            ) : (
              <div className="w-7 h-7 bg-zinc-800 rounded flex items-center justify-center flex-shrink-0">
                <ListMusic className="w-3 h-3 text-zinc-600" />
              </div>
            )}
            <p className={`text-xs font-medium truncate flex-1 transition-colors ${
              selected?.id === pl.id ? 'text-green-400' : 'text-zinc-300 group-hover:text-white'
            }`}>
              {pl.name}
            </p>
            {folderCount > 0 && (
              <span className="text-zinc-600 text-xs flex-shrink-0">{folderCount}</span>
            )}
          </button>
        );
      })}
      {!loadingPlaylists && visiblePlaylists.length === 0 && (
        <p className="text-zinc-600 text-xs text-center py-4">
          {activeFolder ? 'Drop playlists here or right-click' : 'No playlists'}
        </p>
      )}
    </div>
  );

  // ── Track list ──
  const TrackList = () => (
    <div className="flex flex-col overflow-y-auto h-full">
      <div className="flex items-center gap-2 mb-2 flex-shrink-0">
        <button onClick={() => { setSelected(null); setTracks([]); }} className="text-zinc-500 hover:text-zinc-300 text-xs">← Back</button>
        <span className="text-zinc-400 text-xs truncate">{selected?.name}</span>
      </div>
      {loadingTracks && (
        <div className="flex justify-center py-6">
          <div className="w-5 h-5 border-2 border-green-500 border-t-transparent rounded-full animate-spin" />
        </div>
      )}
      {!loadingTracks && tracks.map(track => (
        <TrackRow key={track.id} track={track} onLoad={onLoad} showDeckSelector={showDeckSelector} />
      ))}
      {!loadingTracks && tracks.length === 0 && (
        <p className="text-zinc-600 text-xs text-center py-6">No tracks</p>
      )}
    </div>
  );

  return (
    <>
      <ResizablePanelGroup
        direction="horizontal"
        className="h-full"
        onLayout={sizes => {
          const [f, p, t] = sizes;
          savePanelSizes({ folder: f, playlist: p, track: t ?? trackSize });
        }}
      >
        {/* Folder sidebar */}
        <ResizablePanel defaultSize={folderSize} minSize={15} maxSize={45}>
          <div className="h-full pr-2 border-r border-zinc-800">
            <FolderSidebar />
          </div>
        </ResizablePanel>
        <ResizableHandle className="bg-transparent hover:bg-green-500/30 transition-colors w-1" />
        {/* Playlists */}
        <ResizablePanel defaultSize={selected ? playlistSize : (100 - folderSize)} minSize={20}>
          <div className="h-full px-2">
            <PlaylistList />
          </div>
        </ResizablePanel>
        {/* Tracks — only shown when playlist selected */}
        {selected && (
          <>
            <ResizableHandle withHandle className="bg-zinc-800 hover:bg-green-500 transition-colors" />
            <ResizablePanel defaultSize={trackSize} minSize={20}>
              <div className="h-full pl-2">
                <TrackList />
              </div>
            </ResizablePanel>
          </>
        )}
      </ResizablePanelGroup>

      {contextMenu && (
        <ContextMenu
          x={contextMenu.x}
          y={contextMenu.y}
          playlist={contextMenu.playlist}
          folders={sortedFolders}
          onToggleFolder={(folderId, playlistId) => toggleFolder(folderId, playlistId)}
          onCreateAndAdd={(playlistId) => { setNewFolderForPlaylist(playlistId); setContextMenu(null); }}
          onClose={() => setContextMenu(null)}
        />
      )}

      {newFolderForPlaylist && (
        <NewFolderDialog
          onConfirm={(name) => {
            const pid = newFolderForPlaylist === '__new__' ? null : newFolderForPlaylist;
            createFolderAndAdd(name, pid);
            setNewFolderForPlaylist(null);
          }}
          onCancel={() => setNewFolderForPlaylist(null)}
        />
      )}
    </>
  );
}

function TrackRow({ track, onLoad, showDeckSelector }) {
  const image = track.album?.images?.[2]?.url || track.album?.images?.[0]?.url;
  const artists = track.artists?.map(a => a.name).join(', ');

  if (showDeckSelector) {
    return (
      <div
        draggable
        onDragStart={e => e.dataTransfer.setData('application/json', JSON.stringify(track))}
        onDoubleClick={() => onLoad(track)}
        className="w-full flex items-center gap-2 px-2 py-2 rounded-lg hover:bg-zinc-800 transition-colors group cursor-grab active:cursor-grabbing"
      >
        {image ? (
          <img src={image} alt={track.name} className="w-8 h-8 rounded object-cover flex-shrink-0" />
        ) : (
          <div className="w-8 h-8 bg-zinc-800 rounded flex items-center justify-center flex-shrink-0">
            <Music className="w-3.5 h-3.5 text-zinc-600" />
          </div>
        )}
        <div className="min-w-0 flex-1">
          <p className="text-white text-xs font-medium truncate">{track.name}</p>
          <p className="text-zinc-500 text-xs truncate">{artists}</p>
        </div>
        <div className="flex gap-1 flex-shrink-0">
          <button onClick={() => onLoad(track, 'a')} className="text-xs px-2 py-0.5 rounded bg-zinc-700 hover:bg-green-600 text-zinc-300 hover:text-white transition-colors font-medium">A</button>
          <button onClick={() => onLoad(track, 'b')} className="text-xs px-2 py-0.5 rounded bg-zinc-700 hover:bg-blue-600 text-zinc-300 hover:text-white transition-colors font-medium">B</button>
        </div>
      </div>
    );
  }

  return (
    <button
      onClick={() => onLoad(track)}
      onDoubleClick={() => onLoad(track)}
      className="w-full flex items-center gap-2 px-2 py-2 rounded-lg hover:bg-zinc-800 transition-colors text-left group"
    >
      {image ? (
        <img src={image} alt={track.name} className="w-8 h-8 rounded object-cover flex-shrink-0" />
      ) : (
        <div className="w-8 h-8 bg-zinc-800 rounded flex items-center justify-center flex-shrink-0">
          <Music className="w-3.5 h-3.5 text-zinc-600" />
        </div>
      )}
      <div className="min-w-0 flex-1">
        <p className="text-white text-xs font-medium truncate group-hover:text-green-400 transition-colors">{track.name}</p>
        <p className="text-zinc-500 text-xs truncate">{artists}</p>
      </div>
    </button>
  );
}