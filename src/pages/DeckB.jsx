import React, { useState, useRef, useEffect } from 'react';
import { redirectToSpotifyAuth, logout, isLoggedIn, createSpotifyAPI, getToken } from '@/lib/spotify';
import { useSpotifyPlayer } from '@/hooks/useSpotifyPlayer';
import NowPlaying from '@/components/deck/NowPlaying';
import ProgressBar from '@/components/deck/ProgressBar';
import Controls from '@/components/deck/Controls';
import { loadAudioSettings } from '@/hooks/useAudioRouting';
import { useMidiDeck, syncMidiLeds } from '@/hooks/useMidi';
import { Disc3, LogOut, X } from 'lucide-react';

// Sends a partial state update to the opener window
function broadcastState(patch) {
  if (window.opener && !window.opener.closed) {
    window.opener.postMessage({ type: 'BEATSYNC_B_STATE', ...patch }, '*');
  }
}

export default function DeckB() {
  const loggedInB = isLoggedIn('b');
  const deckB = useSpotifyPlayer('b');

  const [trackB, setTrackB] = useState(null);
  const [userB, setUserB] = useState(null);
  const [volume, setVolume] = useState(70);
  const [cueActive, setCueActive] = useState(false);

  const trackBRef = useRef(null);
  const deviceIdBRef = useRef(null);
  const playerBRef = useRef(null);
  const playWithRetryRef = useRef(null);

  deviceIdBRef.current = deckB.deviceId;
  playerBRef.current = deckB.player;

  // Fetch user info
  useEffect(() => {
    if (loggedInB) createSpotifyAPI('b').getMe().then(u => u && setUserB(u));
  }, [loggedInB]);

  // Broadcast ready + email
  useEffect(() => {
    broadcastState({ ready: deckB.ready, email: userB?.email || userB?.display_name || null });
  }, [deckB.ready, userB]);

  // Broadcast full playback state on every SDK update
  useEffect(() => {
    const s = deckB.state;
    if (!s) return;
    broadcastState({
      track: s.track_window?.current_track || trackBRef.current,
      paused: s.paused,
      position: s.position,
      duration: s.duration,
    });
  }, [deckB.state]);

  // Broadcast when track loaded via postMessage
  useEffect(() => {
    broadcastState({ track: trackB });
  }, [trackB]);

  // Notify opener on close
  useEffect(() => {
    const onUnload = () => {
      if (window.opener && !window.opener.closed)
        window.opener.postMessage({ type: 'BEATSYNC_B_CLOSED' }, '*');
    };
    window.addEventListener('beforeunload', onUnload);
    return () => window.removeEventListener('beforeunload', onUnload);
  }, []);

  // Listen for commands from main window
  useEffect(() => {
    async function handleMessage(e) {
      if (e.data?.type === 'BEATSYNC_PLAY_B') {
        const { uri, track } = e.data;
        trackBRef.current = track;
        setTrackB(track);
        await playWithRetryRef.current?.(uri);
      } else if (e.data?.type === 'BEATSYNC_CLEAR_B') {
        trackBRef.current = null;
        setTrackB(null);
        if (playerBRef.current) playerBRef.current.pause();
        broadcastState({ track: null, paused: true, position: 0 });
      }
    }
    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, []);

  const paused = deckB.state ? deckB.state.paused : true;
  const track = deckB.state?.track_window?.current_track || trackB;
  const position = deckB.state?.position || 0;
  const duration = deckB.state?.duration || track?.duration_ms || 0;

  // Sync LEDs whenever play/cue state changes
  useEffect(() => {
    syncMidiLeds('b', { playing: !paused, cueActive });
  }, [paused, cueActive]);

  // Cue audio routing
  useEffect(() => {
    const settings = loadAudioSettings();
    const targetDevice = cueActive ? settings.cueOut : settings.mainOut;
    if (!targetDevice) return;
    document.querySelectorAll('audio').forEach(el => {
      if (el.setSinkId) el.setSinkId(targetDevice).catch(() => {});
    });
  }, [cueActive]);

  async function handlePlayPause() {
    const p = playerBRef.current;
    if (!p) return;
    if (paused) await p.resume();
    else await p.pause();
  }

  async function handleClear() {
    const p = playerBRef.current;
    if (p && !paused) await p.pause();
    trackBRef.current = null;
    setTrackB(null);
    broadcastState({ track: null, paused: true, position: 0 });
  }

  async function handleSeek(ms) {
    if (playerBRef.current) await playerBRef.current.seek(ms);
  }

  async function handleVolume(val) {
    setVolume(val);
    if (playerBRef.current) await playerBRef.current.setVolume(val / 100);
    broadcastState({ volume: val });
  }

  function handleCue() {
    const next = !cueActive;
    setCueActive(next);
    broadcastState({ cueActive: next });
  }

  useMidiDeck('b', {
    onPlayPause: handlePlayPause,
    onVolume: handleVolume,
    onCue: handleCue,
    onClear: handleClear,
  });

  // Load a track into Deck B WITHOUT auto-playing: play muted, wait for it to
  // start, then pause at 0:00 and restore volume — cued and ready for play.
  async function playWithRetry(uri) {
    const player = playerBRef.current;
    let prevVol = 0.7;
    try { if (player) prevVol = await player.getVolume(); } catch {}
    try { if (player) await player.setVolume(0); } catch {}

    let ok = false;
    for (let i = 0; i < 8; i++) {
      const devId = deviceIdBRef.current;
      if (devId) {
        const token = await getToken('b');
        await fetch('https://api.spotify.com/v1/me/player', {
          method: 'PUT',
          headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ device_ids: [devId], play: false }),
        });
        ok = await createSpotifyAPI('b').play(devId, [uri]);
        if (ok) break;
      }
      await new Promise(r => setTimeout(r, 500));
    }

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
  playWithRetryRef.current = playWithRetry;

  if (!loggedInB) {
    return (
      <div className="min-h-screen bg-black flex flex-col items-center justify-center gap-6 px-4">
        <div className="flex items-center gap-2">
          <Disc3 className="w-7 h-7 text-blue-400" />
          <span className="font-bold text-white tracking-tight">BeatSync — Deck B</span>
        </div>
        <p className="text-zinc-400 text-xs text-center max-w-xs">
          Connect a second Spotify Premium account for Deck B.
        </p>
        <button
          onClick={() => redirectToSpotifyAuth('b')}
          className="px-6 py-2.5 bg-blue-500 hover:bg-blue-400 text-white font-bold rounded-full transition-colors"
        >
          Connect Spotify (Deck B)
        </button>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-black text-white flex flex-col p-4 gap-4">
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Disc3 className="w-4 h-4 text-blue-400 flex-shrink-0" />
          <span className="text-sm font-bold text-zinc-300 flex-shrink-0">Deck B</span>
          {userB && <span className="text-xs text-zinc-500 truncate max-w-[120px]">{userB.email || userB.display_name}</span>}
          {deckB.ready
            ? <span className="text-xs text-blue-400 flex items-center gap-1 flex-shrink-0"><span className="w-1.5 h-1.5 rounded-full bg-blue-400 animate-pulse" />Ready</span>
            : <span className="text-xs text-zinc-600 flex-shrink-0">Init…</span>
          }
        </div>
        <button onClick={() => { logout('b'); window.location.reload(); }} className="text-zinc-600 hover:text-white transition-colors flex-shrink-0" title="Disconnect">
          <LogOut className="w-4 h-4" />
        </button>
      </div>

      {/* Deck */}
      <div className="bg-zinc-900 border border-zinc-800 rounded-2xl overflow-hidden shadow-2xl shadow-black/60">
        <div className="px-4 py-3 border-b border-zinc-800 flex items-center justify-between">
          <span className="text-xs font-bold tracking-widest text-zinc-500 uppercase">
            Deck B {cueActive && <span className="ml-2 text-yellow-400">● CUE</span>}
          </span>
          <div className="flex items-center gap-3">
            {track && <span className="text-xs text-blue-400 font-medium">{paused ? 'Paused' : '● Live'}</span>}
            {track && (
              <button onClick={handleClear} className="text-zinc-600 hover:text-red-400 transition-colors" title="Clear deck">
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
        <NowPlaying track={track} />
        <ProgressBar position={position} duration={duration} paused={paused} onSeek={handleSeek} />
        <div className="flex">
          <div className="flex-1 min-w-0">
            <Controls
              playing={!paused}
              onPlayPause={handlePlayPause}
              onCue={handleCue}
              cueActive={cueActive}
              disabled={!track}
            />
          </div>
          <div className="flex flex-col items-center justify-between py-3 px-3 border-l border-zinc-800 gap-1">
            <span className="text-zinc-500 text-xs w-8 text-center">{volume}%</span>
            <input
              type="range" min={0} max={100} value={volume}
              onChange={e => handleVolume(Number(e.target.value))}
              style={{ writingMode: 'vertical-lr', direction: 'rtl' }}
              className="flex-1 accent-blue-500 cursor-pointer"
            />
          </div>
        </div>
      </div>

      <p className="text-zinc-700 text-xs text-center">
        Load tracks from the main BeatSync window · minimize this popup.
      </p>
    </div>
  );
}