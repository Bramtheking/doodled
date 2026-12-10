import React, { useState } from 'react';
import { X, Bell, BellOff, Flag, Trash2, LogOut, Copy, Download, ShieldCheck, Check } from 'lucide-react';
import type { Wall, WallPost, WallReport } from '../types';

interface ClaimWallModalProps {
  onClose: () => void;
  onClaim: (username: string, displayName: string, is24h: boolean) => Promise<void>;
  locked24hUsername?: string | null;
}

export const ClaimWallModal: React.FC<ClaimWallModalProps> = ({
  onClose,
  onClaim,
  locked24hUsername = null,
}) => {
  const is24hMode = Boolean(locked24hUsername);
  const [username, setUsername] = useState(locked24hUsername || '');
  const [displayName, setDisplayName] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = (locked24hUsername || username).trim().toLowerCase();
    if (!/^[a-z0-9_.-]{3,24}$/.test(clean)) {
      setError('Username must be 3–24 chars: letters, numbers, _, ., -');
      return;
    }
    setError(null);
    setLoading(true);
    try {
      await onClaim(clean, displayName.trim() || clean, is24hMode);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not claim username.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 60,
        background: 'rgba(12,12,16,0.85)',
        backdropFilter: 'blur(6px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 16,
      }}
    >
      <form
        onSubmit={handleSubmit}
        style={{
          width: '100%',
          maxWidth: 400,
          background: '#202028',
          border: '1px solid #2c2c36',
          borderRadius: 20,
          padding: 22,
          display: 'flex',
          flexDirection: 'column',
          gap: 14,
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h2 className="font-marker" style={{ margin: 0, fontSize: 22, color: '#FFD60A' }}>
            Claim your wall
          </h2>
          <button type="button" onClick={onClose} className="btn-spray btn-ghost" style={{ width: 32, height: 32, padding: 0 }}>
            <X size={16} />
          </button>
        </div>

        <label style={{ fontSize: 13, color: '#9ca3af' }}>
          Username (for your IG bio link)
          <input
            type="text"
            value={locked24hUsername || username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="e.g. alex.doodles"
            maxLength={24}
            required
            disabled={is24hMode}
            style={{
              width: '100%',
              marginTop: 6,
              padding: '10px 12px',
              borderRadius: 10,
              border: '1px solid #333340',
              background: '#17171C',
              color: is24hMode ? '#9ca3af' : '#F5F1E8',
              fontSize: 15,
            }}
          />
        </label>

        <label style={{ fontSize: 13, color: '#9ca3af' }}>
          Wall title (optional)
          <input
            type="text"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            placeholder="Alex's Midnight Wall"
            maxLength={40}
            style={{
              width: '100%',
              marginTop: 6,
              padding: '10px 12px',
              borderRadius: 10,
              border: '1px solid #333340',
              background: '#17171C',
              color: '#F5F1E8',
              fontSize: 15,
            }}
          />
        </label>

        {is24hMode && (
          <div style={{ fontSize: 13, color: '#FFD60A', fontWeight: 600 }}>
            24-hour wall (posts expire after 24 hours)
          </div>
        )}

        {error && <div style={{ color: '#FF3D81', fontSize: 13, fontWeight: 600 }}>{error}</div>}

        <button type="submit" disabled={loading} className="btn-spray btn-pink" style={{ padding: '12px 18px', fontSize: 15 }}>
          {loading ? 'Creating...' : 'Create my wall'}
        </button>
      </form>
    </div>
  );
};

interface OwnerDashboardModalProps {
  wall: Wall;
  myWalls: Wall[];
  reports: WallReport[];
  heldPosts: WallPost[];
  onClose: () => void;
  onSwitchWall: (username: string) => void;
  onDeleteWall: (username: string) => Promise<void>;
  onToggleAlerts: () => Promise<void>;
  onToggleApproval: () => Promise<void>;
  onToggleNotes: () => Promise<void>;
  onToggleDrawings: () => Promise<void>;
  onToggleImages: () => Promise<void>;
  onApprovePost: (postId: string) => Promise<void>;
  onDeletePost: (postId: string) => Promise<void>;
  onDismissReport: (reportId: string) => Promise<void>;
  onCopyLink: () => void;
  onDownloadWall: () => void;
  onCreateAnotherWall: () => void;
  onSignOut: () => Promise<void>;
}

export const OwnerDashboardModal: React.FC<OwnerDashboardModalProps> = ({
  wall,
  myWalls,
  reports,
  heldPosts,
  onClose,
  onSwitchWall,
  onDeleteWall,
  onToggleAlerts,
  onToggleApproval,
  onToggleNotes,
  onToggleDrawings,
  onToggleImages,
  onApprovePost,
  onDeletePost,
  onDismissReport,
  onCopyLink,
  onDownloadWall,
  onCreateAnotherWall,
  onSignOut,
}) => {
  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 60,
        background: 'rgba(12,12,16,0.85)',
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
          maxHeight: '88vh',
          overflowY: 'auto',
          background: '#202028',
          border: '1px solid #2c2c36',
          borderRadius: 20,
          padding: 22,
          display: 'flex',
          flexDirection: 'column',
          gap: 16,
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h2 className="font-marker" style={{ margin: 0, fontSize: 22, color: '#00D1FF' }}>
            Wall Controls
          </h2>
          <button type="button" onClick={onClose} className="btn-spray btn-ghost" style={{ width: 32, height: 32, padding: 0 }}>
            <X size={16} />
          </button>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
          <button type="button" onClick={onCopyLink} className="btn-spray btn-yellow" style={{ padding: '10px 12px', fontSize: 13 }}>
            <Copy size={15} /> Copy wall link
          </button>
          <button type="button" onClick={onDownloadWall} className="btn-spray btn-cyan" style={{ padding: '10px 12px', fontSize: 13 }}>
            <Download size={15} /> IG Story PNG
          </button>
        </div>

        <button
          type="button"
          onClick={onToggleAlerts}
          className="btn-spray btn-ghost"
          style={{ justifyContent: 'space-between', padding: '12px 16px', fontSize: 14 }}
        >
          <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            {wall.emailAlerts ? <Bell size={16} color="#FFD60A" /> : <BellOff size={16} color="#9ca3af" />}
            Email alerts on new posts
          </span>
          <span style={{ color: wall.emailAlerts ? '#22C55E' : '#9ca3af', fontWeight: 700 }}>
            {wall.emailAlerts ? 'ON' : 'OFF'}
          </span>
        </button>

        <button
          type="button"
          onClick={onToggleApproval}
          className="btn-spray btn-ghost"
          style={{ justifyContent: 'space-between', padding: '12px 16px', fontSize: 14, textAlign: 'left' }}
        >
          <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <ShieldCheck size={16} color={wall.requireApproval ? '#00D1FF' : '#9ca3af'} style={{ flexShrink: 0 }} />
            <span>
              <div style={{ fontWeight: 600 }}>Hold new posts for approval</div>
              <div style={{ fontSize: 11, color: '#9ca3af', fontWeight: 400, marginTop: 2 }}>
                Review doodles &amp; notes before they appear (best for filtering drawings)
              </div>
            </span>
          </span>
          <span style={{ color: wall.requireApproval ? '#22C55E' : '#9ca3af', fontWeight: 700, flexShrink: 0 }}>
            {wall.requireApproval ? 'ON' : 'OFF'}
          </span>
        </button>

        {/* Post Type Controls */}
        <div style={{ borderTop: '1px solid #2c2c36', paddingTop: 12, marginTop: 8 }}>
          <div style={{ fontSize: 13, fontWeight: 700, color: '#9ca3af', marginBottom: 8 }}>
            Allowed Post Types
          </div>
          
          <button
            type="button"
            onClick={onToggleNotes}
            className="btn-spray btn-ghost"
            style={{ justifyContent: 'space-between', padding: '10px 14px', fontSize: 13, width: '100%', marginBottom: 6 }}
          >
            <span>Allow text notes</span>
            <span style={{ color: wall.allowNotes !== false ? '#22C55E' : '#9ca3af', fontWeight: 700 }}>
              {wall.allowNotes !== false ? 'ON' : 'OFF'}
            </span>
          </button>

          <button
            type="button"
            onClick={onToggleDrawings}
            className="btn-spray btn-ghost"
            style={{ justifyContent: 'space-between', padding: '10px 14px', fontSize: 13, width: '100%', marginBottom: 6 }}
          >
            <span>Allow drawings</span>
            <span style={{ color: wall.allowDrawings !== false ? '#22C55E' : '#9ca3af', fontWeight: 700 }}>
              {wall.allowDrawings !== false ? 'ON' : 'OFF'}
            </span>
          </button>

          <button
            type="button"
            onClick={onToggleImages}
            className="btn-spray btn-ghost"
            style={{ justifyContent: 'space-between', padding: '10px 14px', fontSize: 13, width: '100%' }}
          >
            <span>Allow image uploads</span>
            <span style={{ color: wall.allowImages !== false ? '#22C55E' : '#9ca3af', fontWeight: 700 }}>
              {wall.allowImages !== false ? 'ON' : 'OFF'}
            </span>
          </button>
        </div>

        {/* Pending & Filtered Posts */}
        <div style={{ borderTop: '1px solid #2c2c36', paddingTop: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 14, fontWeight: 700, marginBottom: 8 }}>
            <ShieldCheck size={15} color="#FFD60A" /> Pending & Filtered ({heldPosts.length})
          </div>
          {heldPosts.length === 0 ? (
            <p style={{ margin: 0, fontSize: 13, color: '#9ca3af' }}>No held or filtered posts.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {heldPosts.map((p) => (
                <div
                  key={p.id}
                  style={{
                    background: '#17171C',
                    borderRadius: 10,
                    padding: '10px 12px',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 8,
                    fontSize: 13,
                  }}
                >
                  <div style={{ minWidth: 0 }}>
                    <div style={{ color: '#FFD60A', fontSize: 11, fontWeight: 700, textTransform: 'uppercase' }}>
                      {p.status} • — {p.authorName || 'anonymous'}
                    </div>
                    <div style={{ color: '#F5F1E8', wordBreak: 'break-word', marginTop: 2 }}>
                      {p.type === 'doodle' ? '[Doodle]' : p.text}
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
                    <button
                      type="button"
                      onClick={() => onApprovePost(p.id)}
                      className="btn-spray btn-cyan"
                      style={{ padding: '6px 10px', fontSize: 12 }}
                      title="Approve to wall"
                    >
                      <Check size={14} />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeletePost(p.id)}
                      className="btn-spray btn-ghost"
                      style={{ padding: '6px 10px', fontSize: 12, color: '#FF3D81' }}
                      title="Delete post"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Reports */}
        <div style={{ borderTop: '1px solid #2c2c36', paddingTop: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 14, fontWeight: 700, marginBottom: 8 }}>
            <Flag size={15} color="#FF3D81" /> Reports ({reports.length})
          </div>
          {reports.length === 0 ? (
            <p style={{ margin: 0, fontSize: 13, color: '#9ca3af' }}>No reports yet. Your wall is clean!</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {reports.map((r) => (
                <div
                  key={r.id}
                  style={{
                    background: '#17171C',
                    borderRadius: 10,
                    padding: '10px 12px',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 8,
                    fontSize: 13,
                  }}
                >
                  <div>
                    <div style={{ color: '#F5F1E8', fontWeight: 600 }}>{r.reason}</div>
                    <div style={{ color: '#9ca3af', fontSize: 11 }}>Post ID: {r.postId.slice(0, 8)}...</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onDismissReport(r.id)}
                    className="btn-spray btn-ghost"
                    style={{ padding: '6px 10px', fontSize: 12 }}
                    title="Dismiss report"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Your Walls */}
        {myWalls.length > 0 && (
          <div style={{ borderTop: '1px solid #2c2c36', paddingTop: 12 }}>
            <div style={{ fontSize: 13, fontWeight: 700, color: '#9ca3af', marginBottom: 8 }}>
              Your Walls
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {myWalls.map((w) => (
                <div key={w.id} style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                  <button
                    type="button"
                    onClick={() => {
                      onSwitchWall(w.username);
                      onClose();
                    }}
                    className={`btn-spray ${w.username === wall.username ? 'btn-yellow' : 'btn-ghost'}`}
                    style={{ flex: 1, justifyContent: 'space-between', padding: '8px 12px', fontSize: 13 }}
                  >
                    <span>/{w.username}</span>
                    <span style={{ fontSize: 11, opacity: 0.85 }}>
                      {w.is24h
                        ? `24h Wall${
                            w.createdAt && typeof (w.createdAt as { seconds?: number }).seconds === 'number'
                              ? ` • ${new Date((w.createdAt as { seconds: number }).seconds * 1000).toLocaleDateString()}`
                              : ''
                          }`
                        : 'Main Wall'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteWall(w.username)}
                    className="btn-spray btn-ghost"
                    style={{ padding: '8px 10px', color: '#FF3D81' }}
                    title={`Delete /${w.username}`}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        <button
          type="button"
          onClick={onCreateAnotherWall}
          className="btn-spray btn-pink"
          style={{ padding: '10px 14px', fontSize: 13 }}
        >
          + Create another wall (e.g. 24h wall)
        </button>

        <button
          type="button"
          onClick={onSignOut}
          className="btn-spray btn-ghost"
          style={{ padding: '10px 14px', fontSize: 13, color: '#FF3D81' }}
        >
          <LogOut size={15} /> Sign out
        </button>
      </div>
    </div>
  );
};
