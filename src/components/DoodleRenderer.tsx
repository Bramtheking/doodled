import React, { useEffect, useRef } from 'react';
import { LOGICAL_SIZE, parseStrokes, renderStrokesToCanvas } from '../lib/doodle';

interface DoodleRendererProps {
  strokesJson: string;
  size?: number;
}

export const DoodleRenderer: React.FC<DoodleRendererProps> = ({ strokesJson, size = 220 }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const strokes = parseStrokes(strokesJson);
    renderStrokesToCanvas(ctx, strokes, LOGICAL_SIZE, LOGICAL_SIZE);
  }, [strokesJson]);

  return (
    <canvas
      ref={canvasRef}
      width={LOGICAL_SIZE}
      height={LOGICAL_SIZE}
      style={{
        width: '100%',
        maxWidth: size,
        aspectRatio: '1 / 1',
        display: 'block',
        margin: '0 auto',
      }}
    />
  );
};
