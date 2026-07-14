import React, { useState, useEffect, useRef } from 'react';

function formatTime(ms) {
  if (!ms) return '0:00';
  const s = Math.floor(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export default function ProgressBar({ position, duration, paused, onSeek }) {
  const [localPos, setLocalPos] = useState(position);
  const intervalRef = useRef(null);
  const dragging = useRef(false);

  useEffect(() => {
    setLocalPos(position);
  }, [position]);

  useEffect(() => {
    clearInterval(intervalRef.current);
    if (!paused && !dragging.current) {
      intervalRef.current = setInterval(() => {
        setLocalPos(p => Math.min(p + 500, duration));
      }, 500);
    }
    return () => clearInterval(intervalRef.current);
  }, [paused, duration, position]);

  const pct = duration ? (localPos / duration) * 100 : 0;

  function handleChange(e) {
    dragging.current = true;
    setLocalPos(Number(e.target.value));
  }

  function handleMouseUp(e) {
    dragging.current = false;
    onSeek(Number(e.target.value));
  }

  return (
    <div className="px-4 pb-2">
      <input
        type="range"
        min={0}
        max={duration || 0}
        value={localPos}
        onChange={handleChange}
        onMouseUp={handleMouseUp}
        onTouchEnd={handleMouseUp}
        className="w-full h-1 accent-green-500 cursor-pointer"
        style={{ '--progress': `${pct}%` }}
      />
      <div className="flex justify-between text-xs text-zinc-500 mt-1">
        <span>{formatTime(localPos)}</span>
        <span>{formatTime(duration)}</span>
      </div>
    </div>
  );
}