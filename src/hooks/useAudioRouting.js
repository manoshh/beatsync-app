// Web Audio API routing for main out and cue out
// Uses AudioContext to route audio to different output devices

import { useState, useEffect, useRef, useCallback } from 'react';

const STORAGE_KEY = 'beatsync_audio_settings';

export function loadAudioSettings() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
  } catch { return {}; }
}

export function saveAudioSettings(settings) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
}

export function useAudioDevices() {
  const [devices, setDevices] = useState([]);

  useEffect(() => {
    async function load() {
      // Need permission first
      try {
        await navigator.mediaDevices.getUserMedia({ audio: true }).then(s => s.getTracks().forEach(t => t.stop()));
      } catch {}
      const all = await navigator.mediaDevices.enumerateDevices();
      setDevices(all.filter(d => d.kind === 'audiooutput'));
    }
    load();
    navigator.mediaDevices.addEventListener('devicechange', load);
    return () => navigator.mediaDevices.removeEventListener('devicechange', load);
  }, []);

  return devices;
}