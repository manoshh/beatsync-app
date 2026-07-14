import { useState, useEffect } from 'react';
import { getToken } from '@/lib/spotify';

// ── SDK singleton ────────────────────────────────────────────────────────────
let sdkState = 'idle'; // 'idle' | 'loading' | 'ready'
let sdkCallbacks = [];

function loadSDK() {
  if (sdkState !== 'idle') return;
  sdkState = 'loading';
  window.onSpotifyWebPlaybackSDKReady = () => {
    sdkState = 'ready';
    sdkCallbacks.forEach(cb => cb());
    sdkCallbacks = [];
  };
  const script = document.createElement('script');
  script.src = 'https://sdk.scdn.co/spotify-player.js';
  script.async = true;
  document.body.appendChild(script);
}

function whenSDKReady(cb) {
  if (sdkState === 'ready' && window.Spotify) { cb(); return; }
  sdkCallbacks.push(cb);
  loadSDK();
}

// ── Per-deck module-level state (survives re-renders / re-mounts) ────────────
// deckPlayers[deck]  = Spotify.Player instance (or null)
// deckData[deck]     = { deviceId, ready, playerState }
// deckListeners[deck]= Set of React setState callbacks
const deckPlayers   = {};
const deckData      = {};
const deckListeners = {};

function getData(deck) {
  if (!deckData[deck]) deckData[deck] = { deviceId: null, ready: false, playerState: null };
  return deckData[deck];
}

function notify(deck) {
  const snapshot = { ...getData(deck) };
  (deckListeners[deck] || new Set()).forEach(fn => fn(snapshot));
}

function subscribe(deck, fn) {
  if (!deckListeners[deck]) deckListeners[deck] = new Set();
  deckListeners[deck].add(fn);
  return () => deckListeners[deck].delete(fn);
}

// ── Create & connect player once per deck ────────────────────────────────────
function initPlayer(deck) {
  if (deckPlayers[deck] !== undefined) return; // already initialised (even if null placeholder)
  deckPlayers[deck] = null; // mark as in-progress so concurrent calls don't double-init

  whenSDKReady(async () => {
    const token = await getToken(deck);
    if (!token) return;

    const p = new window.Spotify.Player({
      name: `BeatSync Deck ${deck.toUpperCase()}`,
      getOAuthToken: async (cb) => { const t = await getToken(deck); cb(t); },
      volume: 0.7,
    });

    p.addListener('ready', ({ device_id }) => {
      getData(deck).deviceId = device_id;
      getData(deck).ready    = true;
      notify(deck);
    });

    p.addListener('not_ready', () => {
      getData(deck).deviceId = null;
      getData(deck).ready    = false;
      notify(deck);
    });

    p.addListener('player_state_changed', (s) => {
      getData(deck).playerState = s;
      notify(deck);
    });

    await p.connect();
    deckPlayers[deck] = p;
  });
}

// ── React hook ───────────────────────────────────────────────────────────────
export function useSpotifyPlayer(deck = 'a') {
  const storageKey = deck === 'b' ? 'spotify_token_b' : 'spotify_token';
  const hasToken   = !!localStorage.getItem(storageKey);

  const [ds, setDs] = useState(() => ({ ...getData(deck) }));

  useEffect(() => {
    if (!hasToken) return;

    // Sync immediately in case player is already ready
    setDs({ ...getData(deck) });

    const unsub = subscribe(deck, setDs);
    initPlayer(deck);
    return unsub;
  }, [deck, hasToken]);

  return {
    player:   deckPlayers[deck] || null,
    deviceId: ds.deviceId,
    state:    ds.playerState,
    ready:    ds.ready,
  };
}