import React, { useState, useEffect, useRef } from 'react';
import NowPlaying from './NowPlaying';
import ProgressBar from './ProgressBar';
import Controls from './Controls';
import { createSpotifyAPI } from '@/lib/spotify';
import { loadAudioSettings } from '@/hooks/useAudioRouting';
import { useMidiDeck, syncMidiLeds } from '@/hooks/useMidi';
import { X, Volume2, VolumeX } from 'lucide-react';

export default function Deck({ deck = 'a', playerState, player, deviceId, currentTrack, onClear }) {
  const [volume, setVolume] = useState(70);
  const [cueActive, setCueActive] = useState(false);
  const spotifyAPI = createSpotifyAPI(deck);

  const track = playerState?.track_window?.current_track || currentTrack;
  const position = playerState?.position || 0;
  const duration = playerState?.duration || track?.duration_ms || 0;
  const paused = playerState ? playerState.paused : true;

  // Apply cue routing via HTMLAudioElement setSinkId when cue is toggled
  // Spotify Web Playback SDK doesn't expose AudioNode directly, so we use
  // setSinkId on the hidden audio element the SDK creates (if available)
  useEffect(() => {
    const settings = loadAudioSettings();
    const targetDevice = cueActive ? settings.cueOut : settings.mainOut;
    if (!targetDevice) return;

    // Try to find the Spotify SDK audio element
    const audioEls = document.querySelectorAll('audio');
    audioEls.forEach(el => {
      if (el.setSinkId) {
        el.setSinkId(targetDevice).catch(() => {});
      }
    });
  }, [cueActive]);

  // Sync LEDs whenever play/cue state changes
  useEffect(() => {
    syncMidiLeds(deck, { playing: !paused, cueActive });
  }, [paused, cueActive, deck]);

  async function handlePlayPause() {
    if (!player) return;
    if (paused) await player.resume();
    else await player.pause();
  }

  async function handleClear() {
    if (player && !paused) await player.pause();
    onClear();
  }

  async function handleSeek(ms) {
    if (!player) return;
    await player.seek(ms);
  }

  async function handleVolume(val) {
    setVolume(val);
    if (player) await player.setVolume(val / 100);
  }

  function handleCue() {
    setCueActive(v => !v);
  }

  // MIDI
  useMidiDeck(deck, {
    onPlayPause: handlePlayPause,
    onVolume: handleVolume,
    onCue: handleCue,
    onClear: handleClear,
  });

  return (
    <div className="bg-zinc-900 border border-zinc-800 rounded-2xl overflow-hidden shadow-2xl shadow-black/60">
      {/* Deck label */}
      <div className="px-4 py-3 border-b border-zinc-800 flex items-center justify-between">
        <span className="text-xs font-bold tracking-widest text-zinc-500 uppercase">
          Deck {deck.toUpperCase()}
          {cueActive && <span className="ml-2 text-yellow-400">● CUE</span>}
        </span>
        <div className="flex items-center gap-3">
          {track && (
            <span className="text-xs text-green-500 font-medium">
              {paused ? 'Paused' : '● Live'}
            </span>
          )}
          {track && (
            <button
              onClick={handleClear}
              className="text-zinc-600 hover:text-red-400 transition-colors"
              title="Clear deck"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      <div className="flex">
        {/* Main content */}
        <div className="flex-1 min-w-0">
          <NowPlaying track={track} />
          <ProgressBar
            position={position}
            duration={duration}
            paused={paused}
            onSeek={handleSeek}
          />
          <Controls
            playing={!paused}
            onPlayPause={handlePlayPause}
            onCue={handleCue}
            cueActive={cueActive}
            disabled={!track}
          />
        </div>

        {/* Vertical volume fader */}
        <div className="flex flex-col items-center justify-between py-3 px-3 border-l border-zinc-800 gap-1">
          <span className="text-zinc-500 text-xs w-8 text-center">{volume}%</span>
          <input
            type="range"
            min={0}
            max={100}
            value={volume}
            onChange={e => handleVolume(Number(e.target.value))}
            style={{ writingMode: 'vertical-lr', direction: 'rtl' }}
            className="flex-1 accent-green-500 cursor-pointer"
          />
          <button onClick={() => handleVolume(volume === 0 ? 70 : 0)} className="text-zinc-400 hover:text-white transition-colors">
            {volume === 0
              ? <VolumeX className="w-3.5 h-3.5" />
              : <Volume2 className="w-3.5 h-3.5" />
            }
          </button>
        </div>
      </div>
    </div>
  );
}