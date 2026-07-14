import { useState, useEffect, useRef, useCallback } from 'react';

const STORAGE_KEY = 'beatsync_midi_mappings';

export function loadMidiMappings() {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}'); } catch { return {}; }
}
export function saveMidiMappings(m) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(m));
}

// Global MIDI state (shared across all hook instances)
let globalMidi = null;
let globalDeviceId = null;
let globalOutputDeviceId = null; // for LED feedback
let globalListeners = new Set();

// Send a MIDI message to the output device for LED feedback
export function sendMidiOut(status, note, value) {
  if (!globalMidi || !globalOutputDeviceId) return;
  const output = globalMidi.outputs.get(globalOutputDeviceId);
  if (!output) return;
  output.send([status, note, value]);
}

// Helper: light (on) or clear (off) the LED for a mapped action.
// Echoes the mapped note back on the SAME channel the controller used. We use
// Note On with velocity 0 for "off" (rather than a 0x80 Note Off) because it is
// the most widely compatible way to clear an LED across controllers.
export function sendMidiLed(deck, action, on) {
  const m = loadMidiMappings();
  const k = m[`${deck}_${action}`];
  if (!k) return;
  const channel = k.channel || 0;
  const status = (k.type === 'cc' ? 0xb0 : 0x90) | channel;
  sendMidiOut(status, k.note, on ? 127 : 0);
}

// Flash a mapped LED on then off — used by the Settings "Test" button so the
// user can verify controller feedback without playing a track.
export function testMidiLed(deck, action) {
  sendMidiLed(deck, action, true);
  setTimeout(() => sendMidiLed(deck, action, false), 450);
}

function notifyListeners(data) {
  globalListeners.forEach(fn => fn(data));
}

export function useMidi() {
  const [devices, setDevices] = useState([]);
  const [outputDevices, setOutputDevices] = useState([]);
  const [activeDevice, setActiveDevice] = useState(() => localStorage.getItem('beatsync_midi_device') || null);
  const [activeOutputDevice, setActiveOutputDevice] = useState(() => localStorage.getItem('beatsync_midi_out_device') || null);
  const [mappings, setMappings] = useState(loadMidiMappings);
  const [learnTarget, setLearnTarget] = useState(null); // { deck, action }
  const [lastMidi, setLastMidi] = useState(null);

  // Enumerate MIDI devices
  useEffect(() => {
    async function init() {
      try {
        const access = await navigator.requestMIDIAccess({ sysex: false });
        globalMidi = access;

        function updateDevices() {
          const devs = [];
          access.inputs.forEach(i => devs.push({ id: i.id, name: i.name }));
          setDevices(devs);
          const outDevs = [];
          access.outputs.forEach(o => outDevs.push({ id: o.id, name: o.name }));
          setOutputDevices(outDevs);
        }

        updateDevices();
        access.onstatechange = updateDevices;

        // Route messages from the selected device
        function routeMessages() {
          access.inputs.forEach(input => {
            input.onmidimessage = null;
          });
          if (!globalDeviceId) return;
          const input = access.inputs.get(globalDeviceId);
          if (!input) return;
          input.onmidimessage = (e) => {
            const [status, note, value] = e.data;
            const type = status & 0xf0;
            // Only Note On (0x90) and CC (0xb0)
            if (type !== 0x90 && type !== 0xb0) return;
            const msg = { type: type === 0xb0 ? 'cc' : 'note', note, value, channel: status & 0x0f };
            setLastMidi(msg);
            notifyListeners(msg);
          };
        }

        globalListeners.add(routeMessages);
        routeMessages();

        return () => {
          globalListeners.delete(routeMessages);
        };
      } catch (err) {
        console.warn('MIDI not available:', err);
      }
    }
    init();
  }, []);

  const selectDevice = useCallback((id) => {
    globalDeviceId = id;
    setActiveDevice(id);
    localStorage.setItem('beatsync_midi_device', id || '');
    // Re-route
    if (globalMidi) {
      globalMidi.inputs.forEach(input => { input.onmidimessage = null; });
      if (id) {
        const input = globalMidi.inputs.get(id);
        if (input) {
          input.onmidimessage = (e) => {
            const [status, note, value] = e.data;
            const type = status & 0xf0;
            if (type !== 0x90 && type !== 0xb0) return;
            const msg = { type: type === 0xb0 ? 'cc' : 'note', note, value, channel: status & 0x0f };
            setLastMidi(msg);
            notifyListeners(msg);
          };
        }
      }
    }
  }, []);

  const selectOutputDevice = useCallback((id) => {
    globalOutputDeviceId = id;
    setActiveOutputDevice(id);
    localStorage.setItem('beatsync_midi_out_device', id || '');
  }, []);

  const startLearn = useCallback((deck, action) => {
    setLearnTarget({ deck, action });
  }, []);

  const cancelLearn = useCallback(() => setLearnTarget(null), []);

  // When learnTarget is set, capture next MIDI message
  useEffect(() => {
    if (!learnTarget) return;
    function capture(msg) {
      const key = `${learnTarget.deck}_${learnTarget.action}`;
      const newMappings = { ...loadMidiMappings(), [key]: { type: msg.type, note: msg.note, channel: msg.channel } };
      saveMidiMappings(newMappings);
      setMappings(newMappings);
      setLearnTarget(null);
    }
    globalListeners.add(capture);
    return () => globalListeners.delete(capture);
  }, [learnTarget]);

  const clearMapping = useCallback((deck, action) => {
    const key = `${deck}_${action}`;
    const newMappings = { ...loadMidiMappings() };
    delete newMappings[key];
    saveMidiMappings(newMappings);
    setMappings(newMappings);
  }, []);

  return { devices, outputDevices, activeDevice, activeOutputDevice, selectDevice, selectOutputDevice, mappings, learnTarget, startLearn, cancelLearn, clearMapping, lastMidi };
}

// Auto-init MIDI when hook is used (so DeckB tab also gets MIDI without needing Settings open)
function ensureMidiInit() {
  if (globalMidi) return;
  navigator.requestMIDIAccess?.({ sysex: false }).then(access => {
    globalMidi = access;
    // Restore output device selection
    const savedOut = localStorage.getItem('beatsync_midi_out_device');
    if (savedOut && !globalOutputDeviceId) globalOutputDeviceId = savedOut;
    function route() {
      access.inputs.forEach(input => { input.onmidimessage = null; });
      if (!globalDeviceId) return;
      const input = access.inputs.get(globalDeviceId);
      if (!input) return;
      input.onmidimessage = (e) => {
        const [status, note, value] = e.data;
        const type = status & 0xf0;
        if (type !== 0x90 && type !== 0xb0) return;
        notifyListeners({ type: type === 0xb0 ? 'cc' : 'note', note, value, channel: status & 0x0f });
      };
    }
    route();
    // re-route if device changes
    globalListeners.add(route);
  }).catch(() => {});
}

// Hook for a deck to respond to MIDI and send LED feedback
export function useMidiDeck(deck, { onPlayPause, onVolume, onCue, onClear }) {
  useEffect(() => {
    // Restore saved device selections so DeckB tab also works
    const savedDevice = localStorage.getItem('beatsync_midi_device');
    if (savedDevice && !globalDeviceId) globalDeviceId = savedDevice;
    const savedOut = localStorage.getItem('beatsync_midi_out_device');
    if (savedOut && !globalOutputDeviceId) globalOutputDeviceId = savedOut;
    ensureMidiInit();
  }, []);

  useEffect(() => {
    function handle(msg) {
      const m = loadMidiMappings();

      function matches(action) {
        const k = m[`${deck}_${action}`];
        if (!k) return false;
        return k.note === msg.note && k.type === msg.type;
      }

      if (matches('play')) onPlayPause?.();
      if (matches('cue')) onCue?.();
      if (matches('clear')) onClear?.();
      if (msg.type === 'cc' && matches('volume')) {
        onVolume?.(Math.round((msg.value / 127) * 100));
      }
    }
    globalListeners.add(handle);
    return () => globalListeners.delete(handle);
  }, [deck, onPlayPause, onVolume, onCue, onClear]);
}

// Call this from Deck components when state changes to sync LEDs
export function syncMidiLeds(deck, { playing, cueActive }) {
  sendMidiLed(deck, 'play', playing);
  sendMidiLed(deck, 'cue', cueActive);
}