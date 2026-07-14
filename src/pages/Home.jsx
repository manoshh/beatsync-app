import React, { useState, useRef, useEffect } from 'react';
import { redirectToSpotifyAuth, logout, isLoggedIn, createSpotifyAPI, getToken } from '@/lib/spotify';
import { useSpotifyPlayer } from '@/hooks/useSpotifyPlayer';
import Deck from '@/components/deck/Deck';
import DeckBMirror from '@/components/deck/DeckBMirror';
import SearchPanel from '@/components/SearchPanel';
import PlaylistPanel from '@/components/PlaylistPanel';
import { LogOut, Search, ListMusic, Disc3, ExternalLink, Settings } from 'lucide-react';
import SettingsModal from '@/components/SettingsModal';

const TABS = [
  { id: 'search', label: 'Search', icon: Search },
  { id: 'playlists_a', label: 'Playlists', icon: ListMusic },
];

export default function Home() {
  const loggedInA = isLoggedIn('a');
  const deckA = useSpotifyPlayer('a');

  const [userA, setUserA] = useState(null);
  const [trackA, setTrackA] = useState(null);
  const [trackB, setTrackB] = useState(null); // mirrors what was sent to popup
  const [tab, setTab] = useState('search');
  const [deckBPopup, setDeckBPopup] = useState(null);
  const [deckBReady, setDeckBReady] = useState(false); // kept for splash screen check
  const [showSplitPrompt, setShowSplitPrompt] = useState(true);
  const [showSettings, setShowSettings] = useState(false);
  const [dragOverDeck, setDragOverDeck] = useState(null); // 'a' | 'b' | null
  // Mirror state received from Deck B popup via postMessage
  const [deckBMirror, setDeckBMirror] = useState({
    track: null, paused: true, position: 0, duration: 0,
    volume: 70, cueActive: false, ready: false, email: null,
  });

  const deviceIdARef = useRef(null);
  const trackARef = useRef(null);
  const trackBRef = useRef(null);
  const playerARef = useRef(null);
  const deckBPopupRef = useRef(null);
  const deckBMirrorReadyRef = useRef(false);

  deviceIdARef.current = deckA.deviceId;
  playerARef.current = deckA.player;
  deckBPopupRef.current = deckBPopup;
  deckBMirrorReadyRef.current = deckBMirror.ready;

  useEffect(() => {
    if (loggedInA) createSpotifyAPI('a').getMe().then(u => u && setUserA(u));
  }, [loggedInA]);

  // Close Deck B popup when main window unloads (reload/navigate away)
  useEffect(() => {
    const onUnload = () => {
      const popup = deckBPopupRef.current;
      if (popup && !popup.closed) popup.close();
    };
    window.addEventListener('beforeunload', onUnload);
    return () => window.removeEventListener('beforeunload', onUnload);
  }, []);

  // Listen for state updates from DeckB popup
  useEffect(() => {
    function handleMessage(e) {
      if (e.data?.type === 'BEATSYNC_B_STATE') {
        // Merge partial state updates
        const { type, ...patch } = e.data;
        setDeckBMirror(prev => ({ ...prev, ...patch }));
        // Keep trackB in sync for the popup's mirror display
        if ('track' in patch) { setTrackB(patch.track); trackBRef.current = patch.track; }
        if ('ready' in patch) setDeckBReady(patch.ready);
      }
      if (e.data?.type === 'BEATSYNC_B_CLOSED') {
        setDeckBReady(false);
        setDeckBPopup(null);
        setDeckBMirror(prev => ({ ...prev, ready: false }));
      }
    }
    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, []);

  // Poll to detect if popup was closed by user
  useEffect(() => {
    if (!deckBPopup) return;
    const interval = setInterval(() => {
      if (deckBPopup.closed) {
        setDeckBPopup(null);
        setDeckBReady(false);
        setTrackB(null);
        trackBRef.current = null;
      }
    }, 1000);
    return () => clearInterval(interval);
  }, [deckBPopup]);

  function openDeckBPopup() {
    // If already open, just focus it — don't reload
    const existing = deckBPopupRef.current;
    if (existing && !existing.closed) {
      existing.focus();
      return existing;
    }
    const w = 420, h = 700;
    const left = window.screen.width - w - 20;
    const top = Math.floor((window.screen.height - h) / 2);
    const popup = window.open(
      '/deck-b',
      '_blank',
      `width=${w},height=${h},left=${left},top=${top},resizable=yes,scrollbars=no`
    );
    setDeckBPopup(popup);
    setDeckBReady(false);
    return popup;
  }

  async function playWithRetry(deck, uri, deviceIdRef) {
    const api = createSpotifyAPI(deck);
    for (let i = 0; i < 8; i++) {
      const devId = deviceIdRef.current;
      if (devId) {
        const token = await getToken(deck);
        await fetch('https://api.spotify.com/v1/me/player', {
          method: 'PUT',
          headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ device_ids: [devId], play: false }),
        });
        const ok = await api.play(devId, [uri]);
        if (ok) return true;
      }
      await new Promise(r => setTimeout(r, 500));
    }
    console.error(`Deck ${deck}: playback failed after retries`);
    return false;
  }

  // Load a track into a deck WITHOUT auto-playing. Spotify has no "load paused",
  // so we play muted, wait for the track to actually start, then pause at 0:00
  // and restore the volume — leaving the deck cued and ready for the play button.
  async function cueTrack(deck, uri, deviceIdRef, playerRef) {
    const player = playerRef.current;
    let prevVol = 0.7;
    try { if (player) prevVol = await player.getVolume(); } catch {}
    try { if (player) await player.setVolume(0); } catch {}
    const ok = await playWithRetry(deck, uri, deviceIdRef);
    if (player && ok) {
      for (let i = 0; i < 30; i++) {
        let st = null;
        try { st = await player.getCurrentState(); } catch {}
        if (st && st.track_window?.current_track?.uri === uri && !st.paused) break;
        await new Promise(r => setTimeout(r, 100));
      }
      try { await player.pause(); } catch {}
      try { await player.seek(0); } catch {}
    }
    try { if (player) await player.setVolume(prevVol); } catch {}
  }

  async function handleLoad(track, targetDeck) {
    const uri = `spotify:track:${track.id}`;

    let useDeck;
    if (targetDeck) {
      useDeck = targetDeck;
    } else if (!trackARef.current) {
      useDeck = 'a';
    } else {
      useDeck = 'b';
    }

    if (useDeck === 'a') {
      trackARef.current = track;
      setTrackA(track);
      await cueTrack('a', uri, deviceIdARef, playerARef);
    } else {
      // Send to Deck B popup via postMessage
      trackBRef.current = track;
      setTrackB(track);
      const popup = openDeckBPopup();
      // Wait until popup is ready (player initialized), then send
      const msg = { type: 'BEATSYNC_PLAY_B', uri, track };
      if (deckBMirror.ready && popup && !popup.closed) {
        popup.postMessage(msg, '*');
      } else {
        // Poll until ready, max 15s
        let attempts = 0;
        const interval = setInterval(() => {
          const p = deckBPopupRef.current;
          attempts++;
          if (p && !p.closed && deckBMirrorReadyRef.current) {
            clearInterval(interval);
            p.postMessage(msg, '*');
          } else if (attempts > 30) {
            clearInterval(interval);
          }
        }, 500);
      }
    }
  }

  function clearDeck(deckId) {
    if (deckId === 'a') {
      trackARef.current = null;
      setTrackA(null);
      if (playerARef.current) playerARef.current.pause();
    } else {
      trackBRef.current = null;
      setTrackB(null);
      const popup = deckBPopupRef.current;
      if (popup && !popup.closed) {
        popup.postMessage({ type: 'BEATSYNC_CLEAR_B' }, '*');
      }
    }
  }

  if (loggedInA && showSplitPrompt && (!deckBPopup || deckBPopup.closed)) {
    return (
      <div className="min-h-screen bg-black flex flex-col items-center justify-center gap-6 px-4">
        <div className="flex items-center gap-3">
          <Disc3 className="w-10 h-10 text-green-500" />
          <h1 className="text-3xl font-bold text-white tracking-tight">BeatSync</h1>
        </div>
        <p className="text-zinc-400 text-center max-w-xs">
          Open Deck B in a popup window to mix with two decks simultaneously.
        </p>
        <div className="flex flex-col gap-3 items-center">
          <button
            onClick={() => { setShowSplitPrompt(false); openDeckBPopup(); }}
            className="px-8 py-3 bg-green-500 hover:bg-green-400 text-black font-bold rounded-full transition-colors shadow-lg shadow-green-900/40"
          >
            Open Deck B Popup
          </button>
          <button
            onClick={() => setShowSplitPrompt(false)}
            className="text-xs text-zinc-600 hover:text-zinc-400 transition-colors"
          >
            Skip — single deck only
          </button>
        </div>
      </div>
    );
  }

  if (!loggedInA) {
    return (
      <div className="min-h-screen bg-black flex flex-col items-center justify-center gap-8 px-4">
        <div className="flex items-center gap-3">
          <Disc3 className="w-10 h-10 text-green-500" />
          <h1 className="text-3xl font-bold text-white tracking-tight">BeatSync</h1>
        </div>
        <p className="text-zinc-400 text-center max-w-xs">
          Connect your Spotify account to start mixing.
        </p>
        <button
          onClick={() => redirectToSpotifyAuth('a')}
          className="px-8 py-3 bg-green-500 hover:bg-green-400 text-black font-bold rounded-full transition-colors shadow-lg shadow-green-900/40"
        >
          Connect Spotify
        </button>
        <p className="text-zinc-600 text-xs text-center max-w-xs">
          Requires a Spotify Premium account for playback.
        </p>
      </div>
    );
  }

  return (
    <div className="h-screen bg-black text-white flex flex-col overflow-hidden">
      {showSettings && <SettingsModal onClose={() => setShowSettings(false)} />}
      {/* Header */}
      <header className="border-b border-zinc-800 px-6 py-3 flex items-center justify-between flex-shrink-0">
        <div className="flex items-center gap-2">
          <Disc3 className="w-5 h-5 text-green-500" />
          <span className="font-bold tracking-tight text-sm">BeatSync</span>
        </div>
        <div className="flex items-center gap-4">
          {/* Deck A status */}
          <div className="flex items-center gap-2 border border-zinc-800 rounded-full px-3 py-1">
            <span className="text-xs font-bold text-zinc-500">A:</span>
            {userA && <span className="text-xs text-zinc-400 max-w-[100px] truncate">{userA.display_name || userA.email}</span>}
            {deckA.ready
              ? <span className="text-xs text-green-500 flex items-center gap-1"><span className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse" />Ready</span>
              : <span className="text-xs text-zinc-600">Init…</span>
            }
            <button onClick={() => { logout('a'); window.location.reload(); }} className="text-zinc-600 hover:text-red-400 transition-colors" title="Disconnect Deck A">
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Deck B status */}
          <div className="flex items-center gap-2 border border-zinc-800 rounded-full px-3 py-1">
            <span className="text-xs font-bold text-zinc-500">B:</span>
            {deckBMirror.email && <span className="text-xs text-zinc-400 max-w-[100px] truncate">{deckBMirror.email}</span>}
            {deckBMirror.ready
              ? <span className="text-xs text-blue-400 flex items-center gap-1"><span className="w-1.5 h-1.5 rounded-full bg-blue-400 animate-pulse" />Ready</span>
              : deckBPopup && !deckBPopup.closed
                ? <span className="text-xs text-zinc-600">Init…</span>
                : <span className="text-xs text-zinc-700">Closed</span>
            }
            <button
              onClick={openDeckBPopup}
              className="text-zinc-600 hover:text-blue-400 transition-colors"
              title={deckBPopup && !deckBPopup.closed ? 'Deck B open' : 'Open Deck B'}
            >
              <ExternalLink className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Settings */}
          <button
            onClick={() => setShowSettings(true)}
            className="text-zinc-500 hover:text-white transition-colors"
            title="Settings"
          >
            <Settings className="w-4 h-4" />
          </button>

          {/* Logout All */}
          <button
            onClick={() => { logout('a'); logout('b'); window.location.reload(); }}
            className="flex items-center gap-1 text-xs text-zinc-500 hover:text-red-400 border border-zinc-800 hover:border-red-800 rounded-full px-2.5 py-1 transition-colors"
          >
            <LogOut className="w-3 h-3" />
            Logout All
          </button>
        </div>
      </header>

      {/* Decks */}
      <div className="flex-shrink-0 border-b border-zinc-800 bg-zinc-950 px-4 py-4">
        <div className="grid grid-cols-2 gap-4">
          {/* Deck A — drop zone */}
          <div
            onDragOver={e => { e.preventDefault(); setDragOverDeck('a'); }}
            onDragLeave={e => { if (!e.currentTarget.contains(e.relatedTarget)) setDragOverDeck(null); }}
            onDrop={e => {
              e.preventDefault(); setDragOverDeck(null);
              try { handleLoad(JSON.parse(e.dataTransfer.getData('application/json')), 'a'); } catch {}
            }}
            className={`rounded-2xl transition-all ${dragOverDeck === 'a' ? 'ring-2 ring-green-500 ring-offset-1 ring-offset-zinc-950' : ''}`}
          >
            <Deck deck="a" playerState={deckA.state} player={deckA.player} deviceId={deckA.deviceId} currentTrack={trackA} onClear={() => clearDeck('a')} />
          </div>

          {/* Deck B — full mirror */}
          <DeckBMirror
            mirrorState={deckBMirror}
            deckBPopup={deckBPopup}
            onOpenPopup={openDeckBPopup}
            dragOver={dragOverDeck === 'b'}
            onDragOver={e => { e.preventDefault(); setDragOverDeck('b'); }}
            onDragLeave={e => { if (!e.currentTarget.contains(e.relatedTarget)) setDragOverDeck(null); }}
            onDrop={e => {
              e.preventDefault(); setDragOverDeck(null);
              try { handleLoad(JSON.parse(e.dataTransfer.getData('application/json')), 'b'); } catch {}
            }}
          />
        </div>
      </div>

      {/* Bottom — browser panel */}
      <div className="flex-1 flex flex-col overflow-hidden bg-zinc-950">
        <div className="flex border-b border-zinc-800 flex-shrink-0">
          {TABS.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              onClick={() => setTab(id)}
              className={`flex items-center justify-center gap-1 px-5 py-2.5 text-xs font-medium transition-colors ${
                tab === id ? 'text-green-500 border-b-2 border-green-500' : 'text-zinc-500 hover:text-zinc-300'
              }`}
            >
              <Icon className="w-3 h-3" />
              {label}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-hidden p-3">
          {tab === 'search' && <SearchPanel onLoad={handleLoad} />}
          {tab === 'playlists_a' && (
            <PlaylistPanel
              onLoad={handleLoad}
              deck="a"
              showDeckSelector={true}
            />
          )}
        </div>
      </div>
    </div>
  );
}