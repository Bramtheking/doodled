import React, { useRef, useState } from 'react';
import { X, Paintbrush, Type, ArrowRight, ArrowLeft, Check, AlertCircle } from 'lucide-react';
import type { Stroke } from '../types';
import { DoodleCanvas } from './DoodleCanvas';
import { DoodleRenderer } from './DoodleRenderer';
import { serializeStrokes } from '../lib/doodle';

const CARD_COLORS = [
  { name: 'Cream', hex: '#F5F1E8' },
  { name: 'Sun', hex: '#FFF4B8' },
  { name: 'Sky', hex: '#DCF7FF' },
  { name: 'Blush', hex: '#FFE3EE' },
];

interface PostComposerModalProps {
  onClose: () => void;
  onSubmit: (payload: {
    type: 'doodle' | 'note';
    authorName: string;
    text: string;
    strokesJson: string;
    cardColor: string;
    x: number;
    y: number;
    rotation: number;
  }) => Promise<void>;
}

export const PostComposerModal: React.FC<PostComposerModalProps> = ({ onClose, onSubmit }) => {
  const [step, setStep] = useState<'choose' | 'create' | 'place'>('choose');
  const [mode, setMode] = useState<'doodle' | 'note'>('doodle');
  const [strokes, setStrokes] = useState<Stroke[]>([]);
  const [text, setText] = useState('');
  const [authorName, setAuthorName] = useState('');
  const [cardColor, setCardColor] = useState('#F5F1E8');
  const [pos, setPos] = useState(() => ({
    x: Math.round(22 + Math.random() * 56),
    y: Math.round(18 + Math.random() * 56),
  }));
  const [rotation] = useState(() => Math.round((Math.random() * 10 - 5) * 10) / 10);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const wallPreviewRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef(false);

  const serialized = serializeStrokes(strokes);
  const canProceed =
    mode === 'doodle'
      ? strokes.length > 0 && serialized.withinLimit
      : text.trim().length > 0 && text.trim().length <= 280;

  const updateDragPos = (clientX: number, clientY: number) => {
    const el = wallPreviewRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const x = Math.max(12, Math.min(88, Math.round(((clientX - rect.left) / rect.width) * 100)));
    const y = Math.max(15, Math.min(85, Math.round(((clientY - rect.top) / rect.height) * 100)));
    setPos({ x, y });
  };

  const handleStick = async () => {
    setError(null);
    setSubmitting(true);
    try {
      await onSubmit({
        type: mode,
        authorName: authorName.trim() || 'anonymous',
        text: mode === 'note' ? text.trim() : '',
        strokesJson: mode === 'doodle' ? serialized.json : '',
        cardColor,
        x: pos.x,
        y: pos.y,
        rotation,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not stick your post. Try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 50,
        background: 'rgba(12, 12, 16, 0.85)',
        backdropFilter: 'blur(6px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 16,
      }}
    >
      <div
        style={{
          width: '100%',
          maxWidth: 440,
          maxHeight: '92vh',
          overflowY: 'auto',
          background: '#202028',
          border: '1px solid #2c2c36',
          borderRadius: 20,
          padding: 20,
          boxShadow: '0 20px 50px rgba(0,0,0,0.6)',
        }}
      >
        {/* Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
          <h2 className="font-marker" style={{ margin: 0, fontSize: 22, color: '#FFD60A' }}>
            {step === 'choose' && 'Leave your mark'}
            {step === 'create' && (mode === 'doodle' ? 'Spray a doodle' : 'Write a note')}
            {step === 'place' && 'Drag & stick it'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="btn-spray btn-ghost"
            style={{ width: 34, height: 34, padding: 0 }}
            aria-label="Close"
          >
            <X size={18} />
          </button>
        </div>

        {/* Step 1: Choose Draw or Write */}
        {step === 'choose' && (
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, padding: '8px 0' }}>
            <button
              type="button"
              onClick={() => {
                setMode('doodle');
                setStep('create');
              }}
              className="btn-spray btn-pink"
              style={{
                flexDirection: 'column',
                padding: '28px 16px',
                borderRadius: 18,
                fontSize: 16,
              }}
            >
              <Paintbrush size={32} />
              <span>Draw</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('note');
                setStep('create');
              }}
              className="btn-spray btn-cyan"
              style={{
                flexDirection: 'column',
                padding: '28px 16px',
                borderRadius: 18,
                fontSize: 16,
              }}
            >
              <Type size={32} />
              <span>Write</span>
            </button>
          </div>
        )}

        {/* Step 2: Create */}
        {step === 'create' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {mode === 'doodle' ? (
              <DoodleCanvas strokes={strokes} onChange={setStrokes} cardColor={cardColor} />
            ) : (
              <div
                style={{
                  background: cardColor,
                  borderRadius: 14,
                  padding: 16,
                  boxShadow: '0 8px 24px rgba(0,0,0,0.4)',
                }}
              >
                <textarea
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  maxLength={280}
                  rows={5}
                  placeholder="Write something on the wall..."
                  style={{
                    width: '100%',
                    border: 'none',
                    outline: 'none',
                    background: 'transparent',
                    color: '#17171C',
                    fontFamily: 'var(--font-body)',
                    fontSize: 16,
                    fontWeight: 500,
                    resize: 'none',
                  }}
                />
                <div style={{ textAlign: 'right', fontSize: 11, color: '#5a5750' }}>
                  {text.length}/280
                </div>
              </div>
            )}

            {/* Card color & optional name */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                <span style={{ fontSize: 12, color: '#9ca3af' }}>Card:</span>
                {CARD_COLORS.map((c) => (
                  <button
                    key={c.hex}
                    type="button"
                    onClick={() => setCardColor(c.hex)}
                    aria-label={c.name}
                    style={{
                      width: 24,
                      height: 24,
                      borderRadius: 6,
                      background: c.hex,
                      border: cardColor === c.hex ? '2px solid #FF3D81' : '1px solid #444',
                      cursor: 'pointer',
                    }}
                  />
                ))}
              </div>
              <input
                type="text"
                value={authorName}
                onChange={(e) => setAuthorName(e.target.value)}
                maxLength={24}
                placeholder="Your name (optional)"
                style={{
                  flex: 1,
                  minWidth: 150,
                  padding: '8px 12px',
                  borderRadius: 10,
                  border: '1px solid #333340',
                  background: '#17171C',
                  color: '#F5F1E8',
                  fontSize: 13,
                }}
              />
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, marginTop: 4 }}>
              <button
                type="button"
                onClick={() => setStep('choose')}
                className="btn-spray btn-ghost"
                style={{ padding: '10px 16px', fontSize: 14 }}
              >
                <ArrowLeft size={16} /> Back
              </button>
              <button
                type="button"
                disabled={!canProceed}
                onClick={() => setStep('place')}
                className="btn-spray btn-yellow"
                style={{ padding: '10px 18px', fontSize: 14 }}
              >
                Preview & Place <ArrowRight size={16} />
              </button>
            </div>
          </div>
        )}

        {/* Step 3: Preview & Drag to spot */}
        {step === 'place' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <p style={{ margin: 0, fontSize: 13, color: '#9ca3af' }}>
              Drag your card to pick where it sticks on the wall:
            </p>

            {/* Mini Wall Preview */}
            <div
              ref={wallPreviewRef}
              onPointerDown={(e) => {
                draggingRef.current = true;
                e.currentTarget.setPointerCapture(e.pointerId);
                updateDragPos(e.clientX, e.clientY);
              }}
              onPointerMove={(e) => {
                if (!draggingRef.current) return;
                updateDragPos(e.clientX, e.clientY);
              }}
              onPointerUp={() => {
                draggingRef.current = false;
              }}
              style={{
                position: 'relative',
                width: '100%',
                height: 240,
                background: '#17171C',
                borderRadius: 14,
                border: '1px dashed #3a3a48',
                overflow: 'hidden',
                touchAction: 'none',
                cursor: 'grab',
              }}
            >
              {/* Draggable Card */}
              <div
                style={{
                  position: 'absolute',
                  left: `${pos.x}%`,
                  top: `${pos.y}%`,
                  transform: `translate(-50%, -50%) rotate(${rotation}deg)`,
                  width: 130,
                  background: cardColor,
                  color: '#17171C',
                  borderRadius: 10,
                  padding: 10,
                  boxShadow: '0 8px 20px rgba(0,0,0,0.55)',
                  pointerEvents: 'none',
                }}
              >
                <div className="card-tape" style={{ width: 40, height: 12, top: -6 }} />
                {mode === 'doodle' ? (
                  <DoodleRenderer strokesJson={serialized.json} size={110} />
                ) : (
                  <div style={{ fontSize: 11, fontWeight: 500, wordBreak: 'break-word', maxHeight: 70, overflow: 'hidden' }}>
                    {text}
                  </div>
                )}
                <div style={{ fontSize: 10, color: '#5a5750', marginTop: 4, fontWeight: 600 }}>
                  — {authorName.trim() || 'anonymous'}
                </div>
              </div>
            </div>

            {/* Required public visibility notice */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                padding: '10px 12px',
                borderRadius: 10,
                background: 'rgba(255, 214, 10, 0.1)',
                border: '1px solid rgba(255, 214, 10, 0.3)',
                fontSize: 12,
                color: '#FFD60A',
              }}
            >
              <AlertCircle size={16} style={{ flexShrink: 0 }} />
              <span>This will be visible to anyone who opens the wall</span>
            </div>

            {error && (
              <div style={{ color: '#FF3D81', fontSize: 13, fontWeight: 600 }}>{error}</div>
            )}

            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10 }}>
              <button
                type="button"
                onClick={() => setStep('create')}
                className="btn-spray btn-ghost"
                style={{ padding: '10px 16px', fontSize: 14 }}
                disabled={submitting}
              >
                <ArrowLeft size={16} /> Edit
              </button>
              <button
                type="button"
                onClick={handleStick}
                disabled={submitting}
                className="btn-spray btn-pink"
                style={{ padding: '10px 20px', fontSize: 14 }}
              >
                <Check size={16} /> {submitting ? 'Sticking...' : 'Stick it!'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
