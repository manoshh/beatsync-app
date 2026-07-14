// Spotify PKCE Auth + API helpers

const CLIENT_ID = 'fb404a47a35541c6bfcab62461c0ddb1';
const REDIRECT_URI = window.location.origin + '/callback';

// deck: 'a' | 'b'
export function getDeckStorageKeys(deck) {
  const d = deck === 'b' ? '_b' : '';
  return {
    token: `spotify_token${d}`,
    refresh: `spotify_refresh_token${d}`,
    expiry: `spotify_token_expiry${d}`,
  };
}

const SCOPES = [
  'streaming',
  'user-read-email',
  'user-read-private',
  'user-read-playback-state',
  'user-modify-playback-state',
  'playlist-read-private',
  'playlist-read-collaborative',
  'user-library-read',
  'user-top-read',
].join(' ');

// PKCE helpers
function generateRandomString(length) {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  let result = '';
  const array = new Uint8Array(length);
  crypto.getRandomValues(array);
  array.forEach(x => result += chars[x % chars.length]);
  return result;
}

async function sha256(plain) {
  const encoder = new TextEncoder();
  const data = encoder.encode(plain);
  return crypto.subtle.digest('SHA-256', data);
}

function base64urlEncode(buffer) {
  return btoa(String.fromCharCode(...new Uint8Array(buffer)))
    .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export async function redirectToSpotifyAuth(deck = 'a') {
  const verifier = generateRandomString(128);
  const challenge = base64urlEncode(await sha256(verifier));
  sessionStorage.setItem(`spotify_verifier${deck === 'b' ? '_b' : ''}`, verifier);
  sessionStorage.setItem('spotify_auth_deck', deck);

  const params = new URLSearchParams({
    client_id: CLIENT_ID,
    response_type: 'code',
    redirect_uri: REDIRECT_URI,
    code_challenge_method: 'S256',
    code_challenge: challenge,
    scope: SCOPES,
    show_dialog: 'true',
  });
  window.location.href = `https://accounts.spotify.com/authorize?${params}`;
}

export async function exchangeCodeForToken(code) {
  const deck = sessionStorage.getItem('spotify_auth_deck') || 'a';
  const verifier = sessionStorage.getItem(`spotify_verifier${deck === 'b' ? '_b' : ''}`);
  const res = await fetch('https://accounts.spotify.com/api/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: CLIENT_ID,
      grant_type: 'authorization_code',
      code,
      redirect_uri: REDIRECT_URI,
      code_verifier: verifier,
    }),
  });
  const data = await res.json();
  if (data.access_token) {
    const expiry = Date.now() + data.expires_in * 1000;
    const keys = getDeckStorageKeys(deck);
    localStorage.setItem(keys.token, data.access_token);
    localStorage.setItem(keys.refresh, data.refresh_token);
    localStorage.setItem(keys.expiry, expiry);
    sessionStorage.removeItem('spotify_auth_deck');
  }
  return data;
}

export async function refreshAccessToken(deck = 'a') {
  const keys = getDeckStorageKeys(deck);
  const refresh_token = localStorage.getItem(keys.refresh);
  if (!refresh_token) return null;
  const res = await fetch('https://accounts.spotify.com/api/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: CLIENT_ID,
      grant_type: 'refresh_token',
      refresh_token,
    }),
  });
  const data = await res.json();
  if (data.access_token) {
    const expiry = Date.now() + data.expires_in * 1000;
    localStorage.setItem(keys.token, data.access_token);
    localStorage.setItem(keys.expiry, expiry);
    if (data.refresh_token) localStorage.setItem(keys.refresh, data.refresh_token);
  }
  return data.access_token || null;
}

export async function getToken(deck = 'a') {
  const keys = getDeckStorageKeys(deck);
  const expiry = parseInt(localStorage.getItem(keys.expiry) || '0');
  if (Date.now() > expiry - 60000) {
    return await refreshAccessToken(deck);
  }
  return localStorage.getItem(keys.token);
}

export function isLoggedIn(deck = 'a') {
  const keys = getDeckStorageKeys(deck);
  return !!localStorage.getItem(keys.token);
}

export function logout(deck = 'a') {
  const keys = getDeckStorageKeys(deck);
  localStorage.removeItem(keys.token);
  localStorage.removeItem(keys.refresh);
  localStorage.removeItem(keys.expiry);
}

function createApiFetch(deck) {
  return async function apiFetch(path, options = {}) {
    const token = await getToken(deck);
    const res = await fetch(`https://api.spotify.com/v1${path}`, {
      ...options,
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
        ...options.headers,
      },
    });
    if (res.status === 204 || res.status === 202) return null;
    if (res.status === 400) {
      const errData = await res.json().catch(() => ({}));
      console.error('Spotify 400 error:', JSON.stringify(errData), 'path:', path);
      return null;
    }
    if (res.status === 401) {
      const newToken = await refreshAccessToken(deck);
      if (newToken) {
        const retryRes = await fetch(`https://api.spotify.com/v1${path}`, {
          ...options,
          headers: {
            Authorization: `Bearer ${newToken}`,
            'Content-Type': 'application/json',
            ...options.headers,
          },
        });
        if (retryRes.status === 204 || retryRes.status === 202) return null;
        if (retryRes.ok) return retryRes.json();
      }
      logout(deck);
      window.location.reload();
      return null;
    }
    if (res.status === 404) {
      console.error('Spotify 404:', path);
      return null;
    }
    const data = await res.json();
    if (res.status === 403) {
      throw new Error(data?.error?.message || 'Forbidden');
    }
    return data;
  };
}

export function createSpotifyAPI(deck = 'a') {
  const apiFetch = createApiFetch(deck);
  return {
    getMe: () => apiFetch('/me'),
    // Spotify's /search caps `limit` at 10 (default 5) — request the max.
    search: (q) => apiFetch(`/search?q=${encodeURIComponent(q.trim())}&type=track&limit=10`),
    getPlaylists: () => apiFetch('/me/playlists?limit=50'),
    getPlaylistTracks: (id) => apiFetch(`/playlists/${id}/items?limit=50`),
    play: async (deviceId, uris) => {
      const token = await getToken(deck);
      const res = await fetch(`https://api.spotify.com/v1/me/player/play?device_id=${deviceId}`, {
        method: 'PUT',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ uris }),
      });
      return res.ok || res.status === 204 || res.status === 202;
    },
    pause: (deviceId) => apiFetch(`/me/player/pause?device_id=${deviceId}`, { method: 'PUT' }),
    seek: (deviceId, positionMs) => apiFetch(`/me/player/seek?position_ms=${positionMs}&device_id=${deviceId}`, { method: 'PUT' }),
    setVolume: (deviceId, percent) => apiFetch(`/me/player/volume?volume_percent=${percent}&device_id=${deviceId}`, { method: 'PUT' }),
    getPlaybackState: () => apiFetch('/me/player'),
  };
}

// Default deck A API (backwards compat for SearchPanel)
export const spotify = createSpotifyAPI('a');