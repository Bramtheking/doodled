export type BrushType = 'marker' | 'spray';

export interface Stroke {
  /** Brush type */
  b: BrushType;
  /** Hex color */
  c: string;
  /** Brush size (logical px on 320x320 canvas) */
  s: number;
  /** Deterministic seed for spray brush */
  seed: number;
  /** Flat array of integer coordinates: [x0, y0, x1, y1, ...] */
  p: number[];
}

export interface Wall {
  id: string;
  username: string;
  displayName: string;
  ownerUid: string;
  emailAlerts: boolean;
  requireApproval?: boolean;
  is24h?: boolean;
  allowNotes?: boolean;
  allowDrawings?: boolean;
  allowImages?: boolean;
  createdAt?: unknown;
}

export interface WallPost {
  id: string;
  type: 'doodle' | 'note' | 'image';
  authorName: string;
  text: string;
  strokesJson: string;
  imageUrl?: string;
  cardColor: string;
  x: number;
  y: number;
  rotation: number;
  authorUid: string;
  status?: 'approved' | 'pending' | 'filtered';
  createdAt?: { seconds: number; nanoseconds: number } | null;
}

export interface WallReport {
  id: string;
  postId: string;
  reason: string;
  reporterUid: string;
  createdAt?: { seconds: number; nanoseconds: number } | null;
}
