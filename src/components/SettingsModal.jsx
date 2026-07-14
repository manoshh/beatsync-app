import React, { useState } from 'react';
import { useAudioDevices, loadAudioSettings, saveAudioSettings } from '@/hooks/useAudioRouting';
import { useMidi, testMidiLed } from '@/hooks/useMidi';
import { X, Headphones, Music, Usb, Trash2, Lightbulb } from 'lucide-react';

const DECK_ACTIONS = [
  { action: 'play', label: 'Play / Pause' },
  { action: 'cue', label: 'Cue Toggle' },
  { action: 'clear', label: 'Clear Deck' },
  { action: 'volume', label: 'Volume (CC)' },
];

export default function SettingsModal({ onClose }) {
  const audioDevices = useAudioDevices();
  const [audioSettings, setAudioSettings] = useState(loadAudioSettings);
  const { devices: midiDevices, outputDevices: midiOutputDevices, activeDevice, activeOutputDevice, selectDevice, selectOutputDevice, mappings, learnTarget, startLearn, cancelLearn, clearMapping } = useMidi();

  function updateAudio(key, value) {
    const next = { ...audioSettings, [key]: value };
    setAudioSettings(next);
    saveAudioSettings(next);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="bg-zinc-950 border border-zinc-800 rounded-2xl w-full max-w-lg mx-4 max-h-[85vh] flex flex-col shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-zinc-800 flex-shrink-0">
          <h2 className="text-base font-bold text-white">Settings</h2>
          <button onClick={onClose} className="text-zinc-500 hover:text-white transition-colors">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable body */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-6">
          {/* Audio Routing */}
          <section>
            <div className="flex items-center gap-2 mb-3">
              <Music className="w-4 h-4 text-green-500" />
              <h3 className="text-xs font-semibold text-zinc-300 uppercase tracking-wider">Audio Routing</h3>
            </div>
            <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-4 space-y-3">
              {audioDevices.length === 0 && (
                <p className="text-zinc-500 text-xs">No audio output devices found. Browser microphone permission may be needed to enumerate devices.</p>
              )}
              <div className="space-y-1">
                <label className="text-xs text-zinc-400 font-medium">Main Output</label>
                <select
                  value={audioSettings.mainOut || ''}
                  onChange={e => updateAudio('mainOut', e.target.value)}
                  className="w-full bg-zinc-800 border border-zinc-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-green-500 transition-colors"
                >
                  <option value="">Default output</option>
                  {audioDevices.map(d => (
                    <option key={d.deviceId} value={d.deviceId}>{d.label || `Output ${d.deviceId.slice(0, 8)}`}</option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-xs text-zinc-400 font-medium flex items-center gap-1">
                  <Headphones className="w-3 h-3 text-yellow-400" /> Cue Output
                </label>
                <select
                  value={audioSettings.cueOut || ''}
                  onChange={e => updateAudio('cueOut', e.target.value)}
                  className="w-full bg-zinc-800 border border-zinc-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-yellow-500 transition-colors"
                >
                  <option value="">Default output</option>
                  {audioDevices.map(d => (
                    <option key={d.deviceId} value={d.deviceId}>{d.label || `Output ${d.deviceId.slice(0, 8)}`}</option>
                  ))}
                </select>
                <p className="text-zinc-600 text-xs">When CUE is active on a deck, audio routes to this device.</p>
              </div>
            </div>
          </section>

          {/* MIDI */}
          <section>
            <div className="flex items-center gap-2 mb-3">
              <Usb className="w-4 h-4 text-blue-400" />
              <h3 className="text-xs font-semibold text-zinc-300 uppercase tracking-wider">MIDI Controller</h3>
            </div>
            <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-4 space-y-3">
              <div className="space-y-1">
                <label className="text-xs text-zinc-400 font-medium">MIDI Input Device</label>
                <select
                  value={activeDevice || ''}
                  onChange={e => selectDevice(e.target.value || null)}
                  className="w-full bg-zinc-800 border border-zinc-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-blue-500 transition-colors"
                >
                  <option value="">None</option>
                  {midiDevices.map(d => (
                    <option key={d.id} value={d.id}>{d.name}</option>
                  ))}
                </select>
                {midiDevices.length === 0 && (
                  <p className="text-zinc-600 text-xs">No MIDI devices detected. Connect a controller and refresh.</p>
                )}
              </div>

              <div className="space-y-1">
                <label className="text-xs text-zinc-400 font-medium flex items-center gap-1">
                  LED Feedback Output
                </label>
                <select
                  value={activeOutputDevice || ''}
                  onChange={e => selectOutputDevice(e.target.value || null)}
                  className="w-full bg-zinc-800 border border-zinc-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-blue-500 transition-colors"
                >
                  <option value="">None (no LED feedback)</option>
                  {midiOutputDevices.map(d => (
                    <option key={d.id} value={d.id}>{d.name}</option>
                  ))}
                </select>
                <p className="text-zinc-600 text-xs">Στέλνει MIDI out για να συγχρονίζει τα LEDs του controller.</p>
              </div>

              {activeDevice && (
                <div>
                  <p className="text-xs text-zinc-500 mb-2">
                    Click <span className="text-blue-400 font-medium">LEARN</span>, then press a button/move a fader on your controller.
                    {learnTarget && <span className="text-yellow-400 ml-2 animate-pulse">Waiting for MIDI input…</span>}
                  </p>
                  {['a', 'b'].map(deck => (
                    <div key={deck} className="mb-3">
                      <p className="text-xs font-bold text-zinc-400 uppercase mb-1.5">Deck {deck.toUpperCase()}</p>
                      <div className="space-y-1">
                        {DECK_ACTIONS.map(({ action, label }) => {
                          const key = `${deck}_${action}`;
                          const mapping = mappings[key];
                          const isLearning = learnTarget?.deck === deck && learnTarget?.action === action;
                          return (
                            <div key={key} className="flex items-center justify-between px-3 py-1.5 rounded-lg bg-zinc-800">
                              <span className="text-xs text-zinc-300 w-28">{label}</span>
                              <span className="text-xs flex-1 px-2">
                                {mapping
                                  ? <span className="text-green-400">{mapping.type.toUpperCase()} #{mapping.note} · ch{(mapping.channel ?? 0) + 1}</span>
                                  : <span className="text-zinc-600">—</span>
                                }
                              </span>
                              <div className="flex items-center gap-1">
                                {mapping && activeOutputDevice && (
                                  <button
                                    onClick={() => testMidiLed(deck, action)}
                                    title="Flash this LED to test feedback"
                                    className="text-xs px-1.5 py-0.5 rounded font-medium bg-zinc-700 hover:bg-yellow-500 text-zinc-300 hover:text-black transition-colors"
                                  >
                                    <Lightbulb className="w-3 h-3" />
                                  </button>
                                )}
                                <button
                                  onClick={() => isLearning ? cancelLearn() : startLearn(deck, action)}
                                  className={`text-xs px-2 py-0.5 rounded font-medium transition-colors ${
                                    isLearning
                                      ? 'bg-yellow-500 text-black animate-pulse'
                                      : 'bg-zinc-700 hover:bg-blue-600 text-zinc-300 hover:text-white'
                                  }`}
                                >
                                  {isLearning ? 'Cancel' : 'Learn'}
                                </button>
                                {mapping && (
                                  <button onClick={() => clearMapping(deck, action)} className="text-zinc-600 hover:text-red-400 transition-colors ml-1">
                                    <Trash2 className="w-3 h-3" />
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>
        </div>

        {/* Footer */}
        <div className="flex justify-end px-5 py-3 border-t border-zinc-800 flex-shrink-0">
          <button
            onClick={onClose}
            className="px-5 py-1.5 bg-zinc-700 hover:bg-zinc-600 text-white text-sm font-medium rounded-lg transition-colors"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}