import React, { useEffect, useRef, useState } from 'react';
import { Undo2, Trash2, Paintbrush, SprayCan } from 'lucide-react';
import type { BrushType, Stroke } from '../types';
import {
  LOGICAL_SIZE,
  MAX_DOODLE_BYTES,
  renderStrokesToCanvas,
  serializeStrokes,
} from '../lib/doodle';

const COLORS = ['#17171C', '#FF3D81', '#FFD60A', '#00D1FF', '#22C55E', '#F5F1E8'];
const SIZES = [
  { label: 'S', value: 3 },
  { label: 'M', value: 7 },
  { label: 'L', value: 14 },
];

interface DoodleCanvasProps {
  strokes: Stroke[];
  onChange: (strokes: Stroke[]) => void;
  cardColor?: string;
}

export const DoodleCanvas: React.FC<DoodleCanvasProps> = ({
  strokes,
  onChange,
  cardColor = '#F5F1E8',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [brush, setBrush] = useState<BrushType>('marker');
  const [color, setColor] = useState<string>('#17171C');
  const [size, setSize] = useState<number>(7);
  const activeStrokeRef = useRef<Stroke | null>(null);
  const isDrawingRef = useRef(false);

  const { bytes, withinLimit } = serializeStrokes(strokes);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    renderStrokesToCanvas(ctx, strokes, canvas.width, canvas.height);
  }, [strokes]);

  const getLogicalCoords = (e: React.PointerEvent<HTMLCanvasElement>): [number, number] => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    const x = Math.max(0, Math.min(LOGICAL_SIZE, Math.round(((e.clientX - rect.left) / rect.width) * LOGICAL_SIZE)));
    const y = Math.max(0, Math.min(LOGICAL_SIZE, Math.round(((e.clientY - rect.top) / rect.height) * LOGICAL_SIZE)));
    return [x, y];
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    if (!withinLimit) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const [x, y] = getLogicalCoords(e);
    isDrawingRef.current = true;
    const newStroke: Stroke = {
      b: brush,
      c: color,
      s: size,
      seed: Math.floor(Math.random() * 2147483646) + 1,
      p: [x, y],
    };
    activeStrokeRef.current = newStroke;
    onChange([...strokes, newStroke]);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current || !activeStrokeRef.current) return;
    e.preventDefault();
    const [x, y] = getLogicalCoords(e);
    const pts = activeStrokeRef.current.p;
    const lastX = pts[pts.length - 2];
    const lastY = pts[pts.length - 1];
    if (Math.abs(x - lastX) < 2 && Math.abs(y - lastY) < 2) return;

    const updated: Stroke = {
      ...activeStrokeRef.current,
      p: [...pts, x, y],
    };
    activeStrokeRef.current = updated;
    const next = [...strokes.slice(0, -1), updated];
    onChange(next);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current) return;
    isDrawingRef.current = false;
    activeStrokeRef.current = null;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
  };

  const handleUndo = () => {
    if (strokes.length === 0) return;
    onChange(strokes.slice(0, -1));
  };

  const handleClear = () => {
    onChange([]);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      {/* Canvas */}
      <div
        style={{
          position: 'relative',
          width: '100%',
          maxWidth: 320,
          aspectRatio: '1 / 1',
          margin: '0 auto',
          borderRadius: 14,
          overflow: 'hidden',
          background: cardColor,
          boxShadow: '0 8px 24px rgba(0,0,0,0.45)',
          border: '2px solid rgba(255,255,255,0.12)',
        }}
      >
        <canvas
          ref={canvasRef}
          width={LOGICAL_SIZE}
          height={LOGICAL_SIZE}
          className="doodle-canvas"
          style={{ width: '100%', height: '100%', display: 'block' }}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
        />
      </div>

      {/* Controls */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
        {/* Brush type */}
        <div style={{ display: 'flex', gap: 6 }}>
          <button
            type="button"
            onClick={() => setBrush('marker')}
            className={`btn-spray ${brush === 'marker' ? 'btn-pink' : 'btn-ghost'}`}
            style={{ padding: '6px 12px', fontSize: 13 }}
          >
            <Paintbrush size={15} /> Marker
          </button>
          <button
            type="button"
            onClick={() => setBrush('spray')}
            className={`btn-spray ${brush === 'spray' ? 'btn-cyan' : 'btn-ghost'}`}
            style={{ padding: '6px 12px', fontSize: 13 }}
          >
            <SprayCan size={15} /> Spray
          </button>
        </div>

        {/* Sizes */}
        <div style={{ display: 'flex', gap: 4 }}>
          {SIZES.map((s) => (
            <button
              key={s.label}
              type="button"
              onClick={() => setSize(s.value)}
              className={`btn-spray ${size === s.value ? 'btn-yellow' : 'btn-ghost'}`}
              style={{ width: 32, height: 32, fontSize: 12, padding: 0 }}
            >
              {s.label}
            </button>
          ))}
        </div>

        {/* Undo / Clear */}
        <div style={{ display: 'flex', gap: 6 }}>
          <button
            type="button"
            onClick={handleUndo}
            disabled={strokes.length === 0}
            className="btn-spray btn-ghost"
            style={{ padding: '6px 10px', fontSize: 13 }}
            title="Undo"
          >
            <Undo2 size={15} />
          </button>
          <button
            type="button"
            onClick={handleClear}
            disabled={strokes.length === 0}
            className="btn-spray btn-ghost"
            style={{ padding: '6px 10px', fontSize: 13 }}
            title="Clear"
          >
            <Trash2 size={15} />
          </button>
        </div>
      </div>

      {/* Colors */}
      <div style={{ display: 'flex', justifyContent: 'center', gap: 10, padding: '2px 0' }}>
        {COLORS.map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => setColor(c)}
            aria-label={`Color ${c}`}
            style={{
              width: 28,
              height: 28,
              borderRadius: '50%',
              background: c,
              border: color === c ? '3px solid #FFFFFF' : '2px solid rgba(255,255,255,0.2)',
              boxShadow: color === c ? '0 0 0 2px #FF3D81' : 'none',
              cursor: 'pointer',
            }}
          />
        ))}
      </div>

      {/* Size indicator */}
      <div
        style={{
          textAlign: 'center',
          fontSize: 11,
          color: withinLimit ? '#9ca3af' : '#ff3d81',
          fontWeight: withinLimit ? 400 : 700,
        }}
      >
        {(bytes / 1024).toFixed(1)} KB / {(MAX_DOODLE_BYTES / 1024).toFixed(0)} KB max
        {!withinLimit && ' — Doodle too large, undo a stroke!'}
      </div>
    </div>
  );
};
