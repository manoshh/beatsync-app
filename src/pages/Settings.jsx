import React, { useState, useEffect } from 'react';
import { useAudioDevices, loadAudioSettings, saveAudioSettings } from '@/hooks/useAudioRouting';
import { useMidi } from '@/hooks/useMidi';
import { ArrowLeft, Headphones, Music, Usb, Trash2, Radio } from 'lucide-react';
import { Link } from 'react-router-dom';

const DECK_ACTIONS = [
  { action: 'play', label: 'Play / Pause' },
  { action: 'cue', label: 'Cue Toggle' },
  { action: 'clear', label: 'Clear Deck' },
  { action: 'volume', label: 'Volume (CC)' },
];

export default function Settings() {
  const audioDevices = useAudioDevices();
  const [audioSettings, setAudioSettings] = useState(loadAudioSettings);
  const { devices: midiDevices, activeDevice, selectDevice, mappings, learnTarget, startLearn, cancelLearn, clearMapping } = useMidi();

  function updateAudio(key, value) {
    const next = { ...audioSettings, [key]: value };
    setAudioSettings(next);
    saveAudioSettings(next);
  }

  return (
    <div className="min-h-screen bg-black text-white">
      <div className="max-w-2xl mx-auto px-6 py-8">
        {/* Header */}
        <div className="flex items-center gap-3 mb-8">
          <Link to="/" className="text-zinc-500 hover:text-white transition-colors">
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <h1 className="text-xl font-bold">Settings</h1>
        </div>

        {/* Audio Routing */}
        <section className="mb-8">
          <div className="flex items-center gap-2 mb-4">
            <Music className="w-4 h-4 text-green-500" />
            <h2 className="text-sm font-semibold text-zinc-200 uppercase tracking-wider">Audio Routing</h2>
          </div>
          <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-4 space-y-4">
            {audioDevices.length === 0 && (
              <p className="text-zinc-500 text-xs">No audio output devices found. Make sure your browser has microphone permission (needed to enumerate devices).</p>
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
          <div className="flex items-center gap-2 mb-4">
            <Usb className="w-4 h-4 text-blue-400" />
            <h2 className="text-sm font-semibold text-zinc-200 uppercase tracking-wider">MIDI Controller</h2>
          </div>
          <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-4 space-y-4">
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

            {/* MIDI Learn table */}
            {activeDevice && (
              <div>
                <p className="text-xs text-zinc-500 mb-3">
                  Click <span className="text-blue-400 font-medium">LEARN</span> on any action, then move a knob/button on your controller.
                  {learnTarget && <span className="text-yellow-400 ml-2 animate-pulse">Waiting for MIDI input…</span>}
                </p>
                {['a', 'b'].map(deck => (
                  <div key={deck} className="mb-4">
                    <p className="text-xs font-bold text-zinc-400 uppercase mb-2">Deck {deck.toUpperCase()}</p>
                    <div className="space-y-1">
                      {DECK_ACTIONS.map(({ action, label }) => {
                        const key = `${deck}_${action}`;
                        const mapping = mappings[key];
                        const isLearning = learnTarget?.deck === deck && learnTarget?.action === action;
                        return (
                          <div key={key} className="flex items-center justify-between px-3 py-2 rounded-lg bg-zinc-800">
                            <span className="text-xs text-zinc-300 w-28">{label}</span>
                            <span className="text-xs text-zinc-500 flex-1 px-2">
                              {mapping
                                ? <span className="text-green-400">{mapping.type.toUpperCase()} #{mapping.note}</span>
                                : <span className="text-zinc-600">—</span>
                              }
                            </span>
                            <div className="flex items-center gap-1">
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
                                <button
                                  onClick={() => clearMapping(deck, action)}
                                  className="text-zinc-600 hover:text-red-400 transition-colors ml-1"
                                >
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
    </div>
  );
}