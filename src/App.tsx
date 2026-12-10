import React, { useEffect, useState, useCallback } from 'react';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  addDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  orderBy,
  limit,
  startAfter,
  where,
  serverTimestamp,
  type QueryDocumentSnapshot,
  type DocumentData,
} from 'firebase/firestore';
import {
  Plus,
  Flag,
  Trash2,
  Download,
  Settings,
  Sparkles,
  Copy,
  Check,
  ExternalLink,
  Move,
  Share2,
  ZoomIn,
  ZoomOut,
  ArrowLeft,
} from 'lucide-react';
import {
  auth,
  db,
  ensureVisitorAuth,
  isInAppBrowser,
  onAuthStateChanged,
  signInWithGoogle,
  signOutUser,
} from './lib/firebase';
import type { Wall, WallPost, WallReport } from './types';
import { DoodleRenderer } from './components/DoodleRenderer';
import { PostComposerModal } from './components/PostComposerModal';
import { ClaimWallModal, OwnerDashboardModal } from './components/OwnerModals';
import { exportPostForIG, exportWallForIG } from './lib/exportImage';
import { containsBlockedWord } from './lib/moderation';

const PAGE_SIZE = 30;

function getRouteUsername(): string | null {
  const path = window.location.pathname.replace(/\/+$/, '');
  if (path === '' || path === '/') return null;
  const match = path.match(/^\/([a-zA-Z0-9_.-]+)$/);
  return match ? match[1].toLowerCase() : null;
}

export function App() {
  const [routeUser, setRouteUser] = useState<string | null>(() => getRouteUsername());
  const [legalPage, setLegalPage] = useState<'privacy' | 'terms' | null>(() => {
    const p = window.location.pathname.replace(/\/+$/, '');
    if (p === '/privacy') return 'privacy';
    if (p === '/terms') return 'terms';
    return null;
  });
  const [wall, setWall] = useState<Wall | null>(null);
  const [posts, setPosts] = useState<WallPost[]>([]);
  const [lastDoc, setLastDoc] = useState<QueryDocumentSnapshot<DocumentData> | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [currentUid, setCurrentUid] = useState<string | null>(null);
  const [isGoogleUser, setIsGoogleUser] = useState(false);
  const [myWallUsername, setMyWallUsername] = useState<string | null>(null);
  const [myWalls, setMyWalls] = useState<Wall[]>([]);

  const [showComposer, setShowComposer] = useState(false);
  const [showClaimModal, setShowClaimModal] = useState(false);
  const [showOwnerModal, setShowOwnerModal] = useState(false);
  const [reports, setReports] = useState<WallReport[]>([]);
  const [inAppWarning, setInAppWarning] = useState(false);
  const [copied, setCopied] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [wallZoom, setWallZoom] = useState(1);
  const [draggingPostId, setDraggingPostId] = useState<string | null>(null);
  const dragOriginRef = React.useRef<{ x: number; y: number } | null>(null);
  const wallBoardRef = React.useRef<HTMLDivElement | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2600);
  };

  // Listen to auth state
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      if (user) {
        setCurrentUid(user.uid);
        const google = user.providerData.some((p) => p.providerId === 'google.com');
        setIsGoogleUser(google);
        if (google) {
          const q = query(collection(db, 'walls'), where('ownerUid', '==', user.uid), limit(10));
          const snap = await getDocs(q);
          if (!snap.empty) {
            const list = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Wall, 'id'>) }));
            setMyWalls(list);
            setMyWallUsername(list[0].id);
          } else {
            setMyWalls([]);
            setMyWallUsername(null);
          }
        }
      } else {
        setCurrentUid(null);
        setIsGoogleUser(false);
        setMyWallUsername(null);
      }
    });
    return () => unsub();
  }, []);

  // Handle browser back/forward
  useEffect(() => {
    const onPop = () => {
      setRouteUser(getRouteUsername());
      const p = window.location.pathname.replace(/\/+$/, '');
      setLegalPage(p === '/privacy' ? 'privacy' : p === '/terms' ? 'terms' : null);
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const navigateToWall = (username: string) => {
    const clean = username.toLowerCase();
    window.history.pushState({}, '', `/${clean}`);
    setRouteUser(clean);
  };

  // Load wall + first 30 posts
  const loadWall = useCallback(async (username: string) => {
    setLoading(true);
    setError(null);
    setWall(null);
    setPosts([]);
    setLastDoc(null);
    setHasMore(false);

    try {
      const [wallSnap, postsSnap] = await Promise.all([
        getDoc(doc(db, 'walls', username)),
        getDocs(
          query(
            collection(db, 'walls', username, 'posts'),
            orderBy('createdAt', 'desc'),
            limit(PAGE_SIZE)
          )
        ),
      ]);

      if (!wallSnap.exists()) {
        setError(`Wall "@${username}" not found.`);
        setLoading(false);
        return;
      }

      const wallData = { id: wallSnap.id, ...(wallSnap.data() as Omit<Wall, 'id'>) };
      setWall(wallData);

      const loaded = postsSnap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<WallPost, 'id'>),
      }));

      setPosts(loaded);
      setLastDoc(postsSnap.docs[postsSnap.docs.length - 1] ?? null);
      setHasMore(postsSnap.docs.length === PAGE_SIZE);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load wall.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (routeUser) {
      loadWall(routeUser);
    } else {
      setLoading(false);
    }
  }, [routeUser, loadWall]);

  const handleLoadMore = async () => {
    if (!routeUser || !lastDoc || loadingMore) return;
    setLoadingMore(true);
    try {
      const nextQ = query(
        collection(db, 'walls', routeUser, 'posts'),
        orderBy('createdAt', 'desc'),
        startAfter(lastDoc),
        limit(PAGE_SIZE)
      );
      const snap = await getDocs(nextQ);
      const more = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<WallPost, 'id'>),
      }));
      setPosts((prev) => [...prev, ...more]);
      setLastDoc(snap.docs[snap.docs.length - 1] ?? null);
      setHasMore(snap.docs.length === PAGE_SIZE);
    } catch {
      showToast('Could not load more posts.');
    } finally {
      setLoadingMore(false);
    }
  };

  const handleGetOwnWall = async () => {
    if (isGoogleUser) {
      if (myWallUsername) {
        navigateToWall(myWallUsername);
      } else {
        setShowClaimModal(true);
      }
      return;
    }

    if (isInAppBrowser()) {
      setInAppWarning(true);
      return;
    }

    try {
      const user = await signInWithGoogle();
      const q = query(collection(db, 'walls'), where('ownerUid', '==', user.uid), limit(1));
      const snap = await getDocs(q);
      if (!snap.empty) {
        navigateToWall(snap.docs[0].id);
      } else {
        setShowClaimModal(true);
      }
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || '';
      if (code.includes('disallowed-useragent') || code.includes('popup-blocked')) {
        setInAppWarning(true);
      } else {
        showToast('Google sign-in failed. Try opening in your browser.');
      }
    }
  };

  const handleClaimWall = async (username: string, displayName: string, is24h: boolean) => {
    const user = auth.currentUser;
    if (!user) throw new Error('Please sign in with Google first.');

    const existing = await getDoc(doc(db, 'walls', username));
    if (existing.exists()) {
      throw new Error(`@${username} is already taken. Try another!`);
    }

    await setDoc(doc(db, 'walls', username), {
      username,
      displayName,
      ownerUid: user.uid,
      emailAlerts: true,
      allowNotes: true,
      allowDrawings: true,
      allowImages: true,
      is24h,
      createdAt: serverTimestamp(),
    });

    await setDoc(doc(db, 'wallPrivate', username), {
      ownerUid: user.uid,
      ownerEmail: user.email || '',
    });

    setMyWallUsername(username);
    navigateToWall(username);
    showToast(`Your wall @${username} is live!`);
  };

  const handleCreatePost = async (payload: {
    type: 'doodle' | 'note' | 'image';
    authorName: string;
    text: string;
    strokesJson: string;
    imageUrl?: string;
    cardColor: string;
    x: number;
    y: number;
    rotation: number;
  }) => {
    if (!routeUser) return;
    const user = await ensureVisitorAuth();

    // Nudge position if it would overlap an existing sticker
    let finalX = Math.max(8, Math.min(92, payload.x));
    let finalY = Math.max(8, Math.min(92, payload.y));
    const isOverlapping = (cx: number, cy: number) =>
      posts.some((p) => Math.abs((p.x ?? 50) - cx) < 15 && Math.abs((p.y ?? 30) - cy) < 16);

    if (isOverlapping(finalX, finalY)) {
      let found = false;
      for (let gy = 12; gy <= 88 && !found; gy += 16) {
        for (let gx = 10; gx <= 90 && !found; gx += 16) {
          if (!isOverlapping(gx, gy)) {
            finalX = gx;
            finalY = gy;
            found = true;
          }
        }
      }
    }

    const isFlagged = containsBlockedWord(payload.text) || containsBlockedWord(payload.authorName);
    const status: 'approved' | 'pending' | 'filtered' = isFlagged
      ? 'filtered'
      : wall?.requireApproval
      ? 'pending'
      : 'approved';

    const finalPayload = { ...payload, x: finalX, y: finalY, status };

    const docData: any = {
      ...finalPayload,
      authorUid: user.uid,
      createdAt: serverTimestamp(),
    };

    // Remove undefined fields
    if (!docData.imageUrl) {
      delete docData.imageUrl;
    }

    const docRef = await addDoc(collection(db, 'walls', routeUser, 'posts'), docData);

    const newPost: WallPost = {
      id: docRef.id,
      ...finalPayload,
      authorUid: user.uid,
      createdAt: null,
    };
    setPosts((prev) => [newPost, ...prev]);
    showToast(status === 'approved' ? 'Stuck to the wall!' : 'Submitted for wall owner review!');

    // Fire-and-forget email notification
    fetch('/.netlify/functions/notify-post', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ wallId: routeUser, postId: docRef.id }),
    }).catch(() => {});
  };

  const handleDeletePost = async (postId: string) => {
    if (!routeUser) return;
    try {
      await deleteDoc(doc(db, 'walls', routeUser, 'posts', postId));
      setPosts((prev) => prev.filter((p) => p.id !== postId));
      showToast('Post deleted.');
    } catch {
      showToast('Could not delete post.');
    }
  };

  const handleReportPost = async (postId: string) => {
    if (!routeUser) return;
    const reason = window.prompt('Why are you reporting this post? (e.g. spam, harassment)');
    if (!reason || !reason.trim()) return;
    try {
      const user = await ensureVisitorAuth();
      await addDoc(collection(db, 'walls', routeUser, 'reports'), {
        postId,
        reason: reason.trim().slice(0, 160),
        reporterUid: user.uid,
        createdAt: serverTimestamp(),
      });
      showToast('Reported. Thank you.');
    } catch {
      showToast('Could not submit report.');
    }
  };

  const openOwnerDashboard = async () => {
    if (!routeUser) return;
    setShowOwnerModal(true);
    try {
      const snap = await getDocs(
        query(collection(db, 'walls', routeUser, 'reports'), orderBy('createdAt', 'desc'), limit(30))
      );
      setReports(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<WallReport, 'id'>) })));
    } catch {
      setReports([]);
    }
  };

  const handleDeleteWall = async (username: string) => {
    if (!window.confirm(`Delete /${username}? This cannot be undone.`)) return;
    try {
      await deleteDoc(doc(db, 'walls', username));
      const remaining = myWalls.filter((w) => w.username !== username);
      setMyWalls(remaining);
      setMyWallUsername(remaining[0]?.username || null);
      showToast(`Deleted /${username}`);
      if (routeUser === username) {
        setShowOwnerModal(false);
        if (remaining[0]) {
          navigateToWall(remaining[0].username);
        } else {
          window.history.pushState({}, '', '/');
          setRouteUser(null);
        }
      }
    } catch {
      showToast('Could not delete wall. Check Firestore rules.');
    }
  };

  const handleToggleAlerts = async () => {
    if (!wall) return;
    const nextVal = !wall.emailAlerts;
    await updateDoc(doc(db, 'walls', wall.id), { emailAlerts: nextVal });
    setWall({ ...wall, emailAlerts: nextVal });
    showToast(`Email alerts ${nextVal ? 'enabled' : 'disabled'}.`);
  };

  const handleToggleApproval = async () => {
    if (!wall) return;
    const nextVal = !wall.requireApproval;
    await updateDoc(doc(db, 'walls', wall.id), { requireApproval: nextVal });
    setWall({ ...wall, requireApproval: nextVal });
    showToast(`Approval mode ${nextVal ? 'enabled' : 'disabled'}.`);
  };

  const handleApprovePost = async (postId: string) => {
    if (!routeUser) return;
    await updateDoc(doc(db, 'walls', routeUser, 'posts', postId), { status: 'approved' });
    setPosts((prev) => prev.map((p) => (p.id === postId ? { ...p, status: 'approved' } : p)));
    showToast('Approved to wall!');
  };

  const handleDismissReport = async (reportId: string) => {
    if (!routeUser) return;
    await deleteDoc(doc(db, 'walls', routeUser, 'reports', reportId));
    setReports((prev) => prev.filter((r) => r.id !== reportId));
  };

  const handleCopyLink = () => {
    const url = `${window.location.origin}/${routeUser}`;
    navigator.clipboard?.writeText(url);
    setCopied(true);
    showToast('Wall link copied!');
    setTimeout(() => setCopied(false), 2000);
  };

  const handleShareWall = async () => {
    const url = `${window.location.origin}/${routeUser}`;
    if (navigator.share) {
      try {
        await navigator.share({
          title: `Doodled — @${routeUser}'s wall`,
          text: `Leave a doodle or note on @${routeUser}'s Midnight Spray wall!`,
          url,
        });
        return;
      } catch {
        // fallback to copy
      }
    }
    handleCopyLink();
  };

  const isWallOwner = Boolean(wall && currentUid && wall.ownerUid === currentUid);
  const visiblePosts = posts.filter((p) => {
    if (p.status === 'pending' || p.status === 'filtered') return false;
    if (wall?.is24h && p.createdAt?.seconds) {
      return Date.now() - p.createdAt.seconds * 1000 <= 24 * 60 * 60 * 1000;
    }
    return true;
  });
  const heldPosts = posts.filter((p) => p.status === 'pending' || p.status === 'filtered');

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      {/* Top Bar */}
      <header
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          padding: '12px 16px',
          borderBottom: '1px solid #2c2c36',
          background: 'rgba(23, 23, 28, 0.9)',
          backdropFilter: 'blur(8px)',
          position: 'sticky',
          top: 0,
          zIndex: 30,
        }}
      >
        <a
          href="/"
          onClick={(e) => {
            e.preventDefault();
            window.history.pushState({}, '', '/');
            setRouteUser(null);
          }}
          className="font-marker paint-drip"
          style={{ fontSize: 24, color: '#FFD60A', textDecoration: 'none' }}
        >
          Doodled
        </a>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          {isWallOwner && (
            <button
              type="button"
              onClick={openOwnerDashboard}
              className="btn-spray btn-ghost"
              style={{ padding: '7px 12px', fontSize: 12 }}
            >
              <Settings size={14} /> Manage
            </button>
          )}
          <button
            type="button"
            onClick={handleGetOwnWall}
            className="btn-spray btn-cyan"
            style={{ padding: '7px 13px', fontSize: 12 }}
          >
            <Sparkles size={14} /> {myWallUsername ? 'My wall' : 'Create your wall'}
          </button>
        </div>
      </header>

      {/* Instagram In-App Browser Warning */}
      {inAppWarning && (
        <div
          style={{
            margin: '12px 16px 0',
            padding: '12px 14px',
            borderRadius: 12,
            background: 'rgba(255, 61, 129, 0.15)',
            border: '1px solid #FF3D81',
            fontSize: 13,
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 10,
          }}
        >
          <span>
            <ExternalLink size={14} style={{ verticalAlign: 'middle', marginRight: 6 }} />
            Google sign-in is blocked inside Instagram&apos;s browser. Tap <strong>⋮</strong> (top-right) and choose{' '}
            <strong>Open in browser</strong> (Safari/Chrome).
          </span>
          <button
            type="button"
            onClick={() => setInAppWarning(false)}
            className="btn-spray btn-ghost"
            style={{ padding: '4px 10px', fontSize: 12 }}
          >
            OK
          </button>
        </div>
      )}

      {/* Landing Page (when no /u/username and no legal page) */}
      {!routeUser && !legalPage && (
        <main
          style={{
            flex: 1,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            textAlign: 'center',
            padding: '36px 20px 48px',
            gap: 24,
            maxWidth: 880,
            margin: '0 auto',
            width: '100%',
          }}
        >
          <h1 className="font-marker" style={{ fontSize: 'clamp(34px, 7vw, 54px)', margin: 0, color: '#F5F1E8' }}>
            Draw &amp; Write <span style={{ color: '#FF3D81' }}>Anonymously</span>
          </h1>
          <p style={{ maxWidth: 460, margin: 0, color: '#9ca3af', fontSize: 16, lineHeight: 1.55 }}>
            Drop your link in your Instagram bio. Friends doodle or write anonymous notes and stick them right onto your
            wall — no sign-up needed.
          </p>

          <button
            type="button"
            onClick={handleGetOwnWall}
            className="btn-spray btn-pink"
            style={{
              padding: '15px 30px',
              fontSize: 16,
              boxShadow: '0 0 32px rgba(255, 61, 129, 0.45)',
            }}
          >
            <Sparkles size={18} /> {myWallUsername ? `Open @${myWallUsername}` : 'Create your wall'}
          </button>

          {/* Mini Brick Wall Preview */}
          <div
            className="brick-wall-panel"
            style={{
              width: '100%',
              maxWidth: 680,
              padding: '24px 16px',
              display: 'flex',
              justifyContent: 'center',
              alignItems: 'center',
              gap: 14,
              flexWrap: 'wrap',
              marginTop: 6,
            }}
          >
            <div
              style={{
                position: 'relative',
                width: 150,
                background: '#FFF4B8',
                color: '#17171C',
                borderRadius: 10,
                padding: 12,
                transform: 'rotate(-3deg)',
                boxShadow: '0 10px 24px rgba(0,0,0,0.45)',
                textAlign: 'left',
              }}
            >
              <div className="card-tape card-tape--pink" style={{ width: 40, height: 12, top: -6 }} />
              <div style={{ fontSize: 13, fontWeight: 600 }}>love your vibe ✨</div>
              <div style={{ fontSize: 10, color: '#5a5750', marginTop: 8, fontWeight: 700 }}>— anonymous</div>
            </div>

            <div
              style={{
                position: 'relative',
                width: 150,
                background: '#F5F1E8',
                color: '#17171C',
                borderRadius: 10,
                padding: 12,
                transform: 'rotate(2.5deg)',
                boxShadow: '0 10px 24px rgba(0,0,0,0.45)',
                textAlign: 'left',
              }}
            >
              <div className="card-tape card-tape--cyan" style={{ width: 40, height: 12, top: -6 }} />
              <div className="font-marker" style={{ fontSize: 20, color: '#FF3D81', textAlign: 'center', padding: '6px 0' }}>
                HI! ★
              </div>
              <div style={{ fontSize: 10, color: '#5a5750', marginTop: 4, fontWeight: 700 }}>— anonymous</div>
            </div>

            <div
              style={{
                position: 'relative',
                width: 150,
                background: '#FFE3EE',
                color: '#17171C',
                borderRadius: 10,
                padding: 12,
                transform: 'rotate(-1.5deg)',
                boxShadow: '0 10px 24px rgba(0,0,0,0.45)',
                textAlign: 'left',
              }}
            >
              <div className="card-tape" style={{ width: 40, height: 12, top: -6 }} />
              <div style={{ fontSize: 13, fontWeight: 600 }}>drop a face reveal 👀</div>
              <div style={{ fontSize: 10, color: '#5a5750', marginTop: 8, fontWeight: 700 }}>— anonymous</div>
            </div>
          </div>

          {/* 3-Step Strip */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
              gap: 12,
              width: '100%',
              maxWidth: 680,
              textAlign: 'left',
            }}
          >
            {[
              { step: '1. Claim your link', desc: 'Sign in with Google and pick your username.' },
              { step: '2. Share in IG bio', desc: 'Paste your wall link in your bio or story.' },
              { step: '3. Friends stick notes', desc: 'Anyone can draw or write — no sign-up needed.' },
            ].map((item) => (
              <div
                key={item.step}
                style={{
                  background: 'rgba(255,255,255,0.04)',
                  border: '1px solid #2c2c36',
                  borderRadius: 14,
                  padding: '12px 14px',
                }}
              >
                <div style={{ fontWeight: 700, fontSize: 13, color: '#FFD60A' }}>{item.step}</div>
                <div style={{ fontSize: 12, color: '#9ca3af', marginTop: 4 }}>{item.desc}</div>
              </div>
            ))}
          </div>
        </main>
      )}

      {/* Privacy & Terms Pages */}
      {!routeUser && legalPage && (
        <main style={{ flex: 1, maxWidth: 680, width: '100%', margin: '0 auto', padding: '32px 20px' }}>
          <button
            type="button"
            onClick={() => {
              window.history.pushState({}, '', '/');
              setLegalPage(null);
            }}
            className="btn-spray btn-ghost"
            style={{ padding: '7px 12px', fontSize: 12, marginBottom: 18 }}
          >
            <ArrowLeft size={14} /> Back
          </button>

          {legalPage === 'privacy' ? (
            <div style={{ lineHeight: 1.7, color: '#d1d5db', fontSize: 14 }}>
              <h1 className="font-marker" style={{ color: '#FFD60A', marginTop: 0 }}>Privacy Policy</h1>
              <p><strong>Doodled</strong> lets visitors draw doodles and write anonymous notes on public user walls.</p>
              <p><strong>What we collect:</strong> Wall owners sign in with Google (we store your email privately to send optional new-post alerts). Visitors use Firebase Anonymous Auth so they can post without creating an account.</p>
              <p><strong>Public visibility:</strong> Anything you stick on a wall is visible to anyone who opens that wall.</p>
              <p>Questions or removal requests? Email <a href="mailto:doodledworld@gmail.com" style={{ color: '#00D1FF' }}>doodledworld@gmail.com</a>.</p>
            </div>
          ) : (
            <div style={{ lineHeight: 1.7, color: '#d1d5db', fontSize: 14 }}>
              <h1 className="font-marker" style={{ color: '#FFD60A', marginTop: 0 }}>Terms of Service</h1>
              <p>By using <strong>Doodled</strong>, you agree not to post illegal content, harassment, hate speech, or spam.</p>
              <p>Wall owners can delete any post on their wall at any time, and visitors can report abusive posts.</p>
              <p>Contact: <a href="mailto:doodledworld@gmail.com" style={{ color: '#00D1FF' }}>doodledworld@gmail.com</a>.</p>
            </div>
          )}
        </main>
      )}

      {/* Wall View */}
      {routeUser && (
        <main
          className="brick-wall-panel"
          style={{
            flex: 1,
            padding: '28px 24px 110px',
            maxWidth: 1080,
            width: 'calc(100% - 24px)',
            margin: '18px auto 0',
            transform: `scale(${wallZoom})`,
            transformOrigin: 'top center',
            transition: 'transform 0.15s ease',
          }}
        >
          {loading && (
            <div style={{ textAlign: 'center', padding: '60px 20px', color: '#9ca3af' }}>
              Loading {routeUser}&apos;s wall...
            </div>
          )}

          {!loading && error && (
            <div style={{ textAlign: 'center', padding: '60px 20px' }}>
              <h2 className="font-marker" style={{ color: '#FF3D81', fontSize: 28, marginBottom: 8 }}>
                Oops!
              </h2>
              <p style={{ color: '#9ca3af', marginBottom: 20 }}>{error}</p>
              <button type="button" onClick={handleGetOwnWall} className="btn-spray btn-yellow" style={{ padding: '12px 22px' }}>
                Claim @{routeUser}
              </button>
            </div>
          )}

          {!loading && wall && (
            <>
              {/* Wall Header */}
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'flex-end',
                  flexWrap: 'wrap',
                  gap: 12,
                  marginBottom: 4,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <button
                    type="button"
                    onClick={() => window.history.back()}
                    className="btn-spray btn-ghost"
                    style={{ padding: '7px 10px', fontSize: 12 }}
                    title="Go back"
                  >
                    <ArrowLeft size={14} />
                  </button>
                  <div>
                    <h1 className="font-marker" style={{ margin: 0, fontSize: 'clamp(28px, 6vw, 40px)', color: '#F5F1E8' }}>
                      {wall.displayName || `${wall.username.toUpperCase()}'S WALL`}
                    </h1>
                    <div style={{ fontSize: 14, color: '#d1d5db', marginTop: 4, fontWeight: 500 }}>
                      /{wall.username} • {visiblePosts.length} {visiblePosts.length === 1 ? 'note' : 'notes'}
                      {wall.is24h && (
                        <span
                          style={{
                            marginLeft: 8,
                            padding: '2px 8px',
                            borderRadius: 999,
                            background: 'rgba(255, 61, 129, 0.2)',
                            color: '#FF3D81',
                            fontSize: 11,
                            fontWeight: 700,
                          }}
                        >
                          24h Wall
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Centered Call-to-Action */}
              <div style={{ textAlign: 'center', marginTop: 8, marginBottom: 0 }}>
                <div 
                  className="font-marker"
                  style={{ 
                    fontSize: 'clamp(16px, 3vw, 20px)', 
                    color: '#FFD60A',
                    fontStyle: 'italic',
                    textShadow: '0 2px 4px rgba(0,0,0,0.3)',
                    textTransform: 'uppercase',
                    letterSpacing: '0.5px',
                    marginBottom: 6,
                  }}
                >
                  Leave an anonymous message to {wall.username}
                </div>

                <button
                  type="button"
                  onClick={() => setShowComposer(true)}
                  className="btn-spray btn-pink"
                  style={{ padding: '12px 24px', fontSize: 15, marginBottom: 6 }}
                >
                  <Plus size={18} /> Leave a drawing or a note
                </button>
              </div>

              {/* Button Row */}
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', marginBottom: 2 }}>
                  <button
                    type="button"
                    onClick={() => setWallZoom((z) => Math.max(0.75, +(z - 0.15).toFixed(2)))}
                    className="btn-spray btn-ghost"
                    style={{ padding: '7px 10px', fontSize: 12 }}
                    title="Zoom out"
                  >
                    <ZoomOut size={14} />
                  </button>
                  <button
                    type="button"
                    onClick={() => setWallZoom(1)}
                    className="btn-spray btn-ghost"
                    style={{ padding: '7px 10px', fontSize: 12 }}
                    title="Reset zoom"
                  >
                    {Math.round(wallZoom * 100)}%
                  </button>
                  <button
                    type="button"
                    onClick={() => setWallZoom((z) => Math.min(1.6, +(z + 0.15).toFixed(2)))}
                    className="btn-spray btn-ghost"
                    style={{ padding: '7px 10px', fontSize: 12 }}
                    title="Zoom in"
                  >
                    <ZoomIn size={14} />
                  </button>
                  {isWallOwner && (
                    <>
                      <button
                        type="button"
                        onClick={() => exportWallForIG(visiblePosts, wall.username)}
                        className="btn-spray btn-ghost"
                        style={{ padding: '8px 13px', fontSize: 13 }}
                        title="Download wall as PNG"
                      >
                        <Download size={14} /> Download
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await exportWallForIG(visiblePosts, wall.username);
                          if (navigator.share) {
                            try {
                              await navigator.share({
                                title: `${wall.username}'s wall`,
                                text: 'Check out my Doodled wall!',
                              });
                            } catch (e) {
                              console.log('Share cancelled or failed', e);
                            }
                          } else {
                            showToast('Downloaded! Now share it to your IG story');
                          }
                        }}
                        className="btn-spray btn-cyan"
                        style={{ padding: '8px 13px', fontSize: 13 }}
                        title="Share to IG Story"
                      >
                        <Share2 size={14} /> Share to IG Story
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={handleShareWall}
                    className="btn-spray btn-ghost"
                    style={{ padding: '8px 13px', fontSize: 13 }}
                  >
                    <Share2 size={14} /> Share Link
                  </button>
                  <button
                    type="button"
                    onClick={handleCopyLink}
                    className="btn-spray btn-ghost"
                    style={{ padding: '8px 13px', fontSize: 13 }}
                  >
                    {copied ? <Check size={14} color="#22C55E" /> : <Copy size={14} />}
                    {copied ? 'Copied' : 'Copy link'}
                  </button>
                </div>

              {/* Empty state */}
              {visiblePosts.length === 0 ? (
                <div
                  style={{
                    textAlign: 'center',
                    padding: '64px 20px',
                    border: '2px dashed #2c2c36',
                    borderRadius: 20,
                    color: '#9ca3af',
                  }}
                >
                  <p className="font-marker" style={{ fontSize: 22, color: '#FFD60A', margin: '0 0 8px' }}>
                    Fresh concrete!
                  </p>
                  <p style={{ margin: 0, fontSize: 14 }}>Be the first to draw or write on {wall.username}&apos;s wall.</p>
                </div>
              ) : (
                <div
                  ref={wallBoardRef}
                  onPointerMove={(e) => {
                    if (!draggingPostId || !wallBoardRef.current) return;
                    const rect = wallBoardRef.current.getBoundingClientRect();
                    const x = Math.max(8, Math.min(92, Math.round(((e.clientX - rect.left) / rect.width) * 100)));
                    const y = Math.max(8, Math.min(92, Math.round(((e.clientY - rect.top) / rect.height) * 100)));
                    setPosts((prev) => prev.map((p) => (p.id === draggingPostId ? { ...p, x, y } : p)));
                  }}
                  onPointerUp={async () => {
                    if (!draggingPostId || !routeUser) return;
                    const moved = posts.find((p) => p.id === draggingPostId);
                    setDraggingPostId(null);
                    dragOriginRef.current = null;
                    if (moved) {
                      try {
                        await updateDoc(doc(db, 'walls', routeUser, 'posts', moved.id), {
                          x: moved.x,
                          y: moved.y,
                        });
                        showToast('Moved!');
                      } catch {
                        showToast('Could not save position.');
                      }
                    }
                  }}
                  style={{
                    position: 'relative',
                    minHeight: Math.max(540, posts.length * 110),
                    width: '100%',
                  }}
                >
                  {visiblePosts.map((post, idx) => {
                    const canMove = Boolean(isWallOwner || (currentUid && post.authorUid === currentUid));
                    const tapeClass =
                      idx % 3 === 0 ? 'card-tape' : idx % 3 === 1 ? 'card-tape card-tape--pink' : 'card-tape card-tape--cyan';
                    return (
                      <article
                        key={post.id}
                        className="animate-slap"
                        onPointerDown={(e) => {
                          if (!canMove) return;
                          if ((e.target as HTMLElement).closest('button')) return;
                          e.currentTarget.setPointerCapture(e.pointerId);
                          dragOriginRef.current = { x: post.x ?? 50, y: post.y ?? 30 };
                          setDraggingPostId(post.id);
                        }}
                        style={
                          {
                            position: 'absolute',
                            left: `${Math.max(8, Math.min(92, post.x ?? 50))}%`,
                            top: `${Math.max(8, Math.min(92, post.y ?? 30))}%`,
                            width: visiblePosts.length > 12 ? 'clamp(76px, 18vw, 115px)' : 'clamp(96px, 24vw, 145px)',
                            background: post.cardColor || '#F5F1E8',
                            color: '#17171C',
                            borderRadius: 10,
                            padding: 8,
                            boxShadow: draggingPostId === post.id
                              ? '0 18px 36px rgba(0,0,0,0.65)'
                              : '0 10px 26px rgba(0,0,0,0.45)',
                            '--card-rot': `${post.rotation || 0}deg`,
                            transform: `translate(-50%, -50%) rotate(${post.rotation || 0}deg)`,
                            cursor: canMove ? (draggingPostId === post.id ? 'grabbing' : 'grab') : 'default',
                            touchAction: canMove ? 'none' : 'auto',
                            zIndex: draggingPostId === post.id ? 25 : 2,
                          } as React.CSSProperties
                        }
                      >
                        <div className={tapeClass} />

                        {post.type === 'doodle' ? (
                          <>
                            <DoodleRenderer strokesJson={post.strokesJson} size={220} />
                            {post.imageUrl && (
                              <img
                                src={post.imageUrl}
                                alt="Attached"
                                style={{
                                  width: '100%',
                                  height: 'auto',
                                  maxHeight: 120,
                                  borderRadius: 8,
                                  objectFit: 'cover',
                                  marginTop: 8,
                                }}
                              />
                            )}
                          </>
                        ) : post.type === 'image' && post.imageUrl ? (
                          <img
                            src={post.imageUrl}
                            alt="Uploaded"
                            style={{
                              width: '100%',
                              height: 'auto',
                              maxHeight: 180,
                              borderRadius: 8,
                              objectFit: 'cover',
                              margin: '8px 0',
                            }}
                          />
                        ) : (
                          <>
                            {post.text && (
                              <p
                                style={{
                                  margin: '8px 0 12px',
                                  fontSize: 15,
                                  fontWeight: 500,
                                  lineHeight: 1.45,
                                  whiteSpace: 'pre-wrap',
                                  wordBreak: 'break-word',
                                }}
                              >
                                {post.text}
                              </p>
                            )}
                            {post.imageUrl && (
                              <img
                                src={post.imageUrl}
                                alt="Attached"
                                style={{
                                  width: '100%',
                                  height: 'auto',
                                  maxHeight: post.text ? 120 : 180,
                                  borderRadius: 8,
                                  objectFit: 'cover',
                                  margin: '8px 0',
                                }}
                              />
                            )}
                          </>
                        )}

                        <div
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            flexWrap: 'wrap',
                            gap: 4,
                            marginTop: 8,
                            paddingTop: 6,
                            borderTop: '1px solid rgba(23, 23, 28, 0.1)',
                          }}
                        >
                          <span
                            style={{
                              fontSize: 10,
                              fontWeight: 700,
                              color: '#5a5750',
                              maxWidth: '100%',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                              whiteSpace: 'nowrap',
                            }}
                          >
                            — {post.authorName || 'anonymous'}
                          </span>

                          <div style={{ display: 'flex', gap: 2, alignItems: 'center', marginLeft: 'auto' }}>
                            {canMove && (
                              <span title="Drag to move sticker" style={{ color: '#5a5750', display: 'inline-flex', padding: 2 }}>
                                <Move size={12} />
                              </span>
                            )}
                            <button
                              type="button"
                              onClick={() => exportPostForIG(post, wall.username)}
                              title="Download for IG Story"
                              style={{
                                background: 'transparent',
                                border: 'none',
                                cursor: 'pointer',
                                color: '#5a5750',
                                padding: 2,
                              }}
                            >
                              <Download size={12} />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleReportPost(post.id)}
                              title="Report post"
                              style={{
                                background: 'transparent',
                                border: 'none',
                                cursor: 'pointer',
                                color: '#5a5750',
                                padding: 2,
                              }}
                            >
                              <Flag size={12} />
                            </button>
                            {isWallOwner && (
                              <button
                                type="button"
                                onClick={() => handleDeletePost(post.id)}
                                title="Delete post"
                                style={{
                                  background: 'transparent',
                                  border: 'none',
                                  cursor: 'pointer',
                                  color: '#FF3D81',
                                  padding: 2,
                                }}
                              >
                                <Trash2 size={12} />
                              </button>
                            )}
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}

              {hasMore && (
                <div style={{ textAlign: 'center', marginTop: 32 }}>
                  <button
                    type="button"
                    onClick={handleLoadMore}
                    disabled={loadingMore}
                    className="btn-spray btn-ghost"
                    style={{ padding: '12px 24px', fontSize: 14 }}
                  >
                    {loadingMore ? 'Loading...' : 'Load more'}
                  </button>
                </div>
              )}
            </>
          )}
        </main>
      )}



      {/* Modals */}
      {showComposer && (
        <PostComposerModal 
          onClose={() => setShowComposer(false)} 
          onSubmit={handleCreatePost}
          allowNotes={wall?.allowNotes !== false}
          allowDrawings={wall?.allowDrawings !== false}
          allowImages={wall?.allowImages !== false}
        />
      )}

      {showClaimModal && (
        <ClaimWallModal
          onClose={() => setShowClaimModal(false)}
          onClaim={handleClaimWall}
          locked24hUsername={myWallUsername ? `${myWallUsername}-24h` : null}
        />
      )}

      {showOwnerModal && wall && (
        <OwnerDashboardModal
          wall={wall}
          myWalls={myWalls}
          reports={reports}
          heldPosts={heldPosts}
          onClose={() => setShowOwnerModal(false)}
          onSwitchWall={navigateToWall}
          onDeleteWall={handleDeleteWall}
          onToggleAlerts={handleToggleAlerts}
          onToggleApproval={handleToggleApproval}
          onToggleNotes={async () => {
            await updateDoc(doc(db, 'walls', wall.id), { allowNotes: wall.allowNotes === false });
            setWall({ ...wall, allowNotes: wall.allowNotes === false });
            showToast(`Text notes ${wall.allowNotes === false ? 'enabled' : 'disabled'}.`);
          }}
          onToggleDrawings={async () => {
            await updateDoc(doc(db, 'walls', wall.id), { allowDrawings: wall.allowDrawings === false });
            setWall({ ...wall, allowDrawings: wall.allowDrawings === false });
            showToast(`Drawings ${wall.allowDrawings === false ? 'enabled' : 'disabled'}.`);
          }}
          onToggleImages={async () => {
            await updateDoc(doc(db, 'walls', wall.id), { allowImages: wall.allowImages === false });
            setWall({ ...wall, allowImages: wall.allowImages === false });
            showToast(`Image uploads ${wall.allowImages === false ? 'enabled' : 'disabled'}.`);
          }}
          onApprovePost={handleApprovePost}
          onDeletePost={handleDeletePost}
          onDismissReport={handleDismissReport}
          onCopyLink={handleCopyLink}
          onDownloadWall={() => exportWallForIG(visiblePosts, wall.username)}
          onCreateAnotherWall={() => {
            setShowOwnerModal(false);
            setShowClaimModal(true);
          }}
          onSignOut={async () => {
            await signOutUser();
            setShowOwnerModal(false);
          }}
        />
      )}

      {/* Footer */}
      <footer
        style={{
          textAlign: 'center',
          padding: '14px 16px 86px',
          fontSize: 12,
          color: '#6b7280',
        }}
      >
        Doodled •{' '}
        <a
          href="/privacy"
          onClick={(e) => {
            e.preventDefault();
            window.history.pushState({}, '', '/privacy');
            setRouteUser(null);
            setLegalPage('privacy');
          }}
          style={{ color: '#9ca3af', textDecoration: 'underline' }}
        >
          Privacy
        </a>{' '}
        •{' '}
        <a
          href="/terms"
          onClick={(e) => {
            e.preventDefault();
            window.history.pushState({}, '', '/terms');
            setRouteUser(null);
            setLegalPage('terms');
          }}
          style={{ color: '#9ca3af', textDecoration: 'underline' }}
        >
          Terms
        </a>{' '}
        • Contact:{' '}
        <a href="mailto:doodledworld@gmail.com" style={{ color: '#9ca3af', textDecoration: 'underline' }}>
          doodledworld@gmail.com
        </a>
      </footer>

      {/* Toast */}
      {toast && (
        <div
          style={{
            position: 'fixed',
            top: 70,
            left: '50%',
            transform: 'translateX(-50%)',
            background: '#FFD60A',
            color: '#17171C',
            padding: '8px 16px',
            borderRadius: 999,
            fontWeight: 700,
            fontSize: 13,
            zIndex: 70,
            boxShadow: '0 6px 20px rgba(0,0,0,0.4)',
          }}
        >
          {toast}
        </div>
      )}
    </div>
  );
}

export default App;
