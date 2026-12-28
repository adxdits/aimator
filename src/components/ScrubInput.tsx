import React, { useRef, useState } from 'react';

interface ScrubInputProps {
  value: number;
  onChange: (val: number) => void;
  step?: number;
  min?: number;
  max?: number;
  suffix?: string;
  decimals?: number;
  multiplier?: number; // e.g. 100 to show 1.0 as 100%
  label?: string;
  width?: number;
}

export const ScrubInput: React.FC<ScrubInputProps> = ({
  value,
  onChange,
  step = 1,
  min,
  max,
  suffix = '',
  decimals = 1,
  multiplier = 1,
  label,
  width,
}) => {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const dragState = useRef<{ startX: number; startVal: number; moved: boolean } | null>(null);

  const displayVal = (Number.isFinite(value) ? value : 0) * multiplier;

  const clamp = (v: number) => {
    let n = v;
    if (min !== undefined) n = Math.max(min, n);
    if (max !== undefined) n = Math.min(max, n);
    return n;
  };

  const handleMouseDown = (e: React.MouseEvent) => {
    if (e.button !== 0) return;
    e.preventDefault();
    dragState.current = { startX: e.clientX, startVal: displayVal, moved: false };

    const handleMove = (mv: MouseEvent) => {
      if (!dragState.current) return;
      const dx = mv.clientX - dragState.current.startX;
      if (Math.abs(dx) > 2) dragState.current.moved = true;
      if (!dragState.current.moved) return;
      const speed = mv.shiftKey ? step * 10 : mv.altKey ? step * 0.1 : step;
      const nextDisplay = dragState.current.startVal + dx * speed;
      const nextRaw = clamp(nextDisplay / multiplier);
      onChange(Number(nextRaw.toFixed(4)));
    };

    const handleUp = () => {
      const wasMoved = dragState.current?.moved;
      dragState.current = null;
      window.removeEventListener('mousemove', handleMove);
      window.removeEventListener('mouseup', handleUp);
      if (!wasMoved) {
        setDraft(displayVal.toFixed(decimals));
        setEditing(true);
      }
    };

    window.addEventListener('mousemove', handleMove);
    window.addEventListener('mouseup', handleUp);
  };

  const commitEdit = () => {
    setEditing(false);
    const parsed = parseFloat(draft);
    if (!Number.isNaN(parsed)) {
      onChange(Number(clamp(parsed / multiplier).toFixed(4)));
    }
  };

  if (editing) {
    return (
      <input
        className="ae-scrub-input"
        style={width ? { width } : undefined}
        autoFocus
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commitEdit}
        onKeyDown={(e) => {
          if (e.key === 'Enter') commitEdit();
          if (e.key === 'Escape') setEditing(false);
        }}
      />
    );
  }

  return (
    <span
      className="ae-scrub"
      style={width ? { minWidth: width } : undefined}
      onMouseDown={handleMouseDown}
      title="Drag horizontally to scrub (Shift: 10x, Alt: 0.1x) or click to type"
    >
      {label && <span style={{ color: '#7a7a7a', marginRight: 2 }}>{label}</span>}
      <span>
        {displayVal.toFixed(decimals)}
        {suffix}
      </span>
    </span>
  );
};
