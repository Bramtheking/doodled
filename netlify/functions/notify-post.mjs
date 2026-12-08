import { initializeApp, cert, getApps } from 'firebase-admin/app';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';
import nodemailer from 'nodemailer';

function getAdminDb() {
  if (!getApps().length) {
    const projectId = process.env.FIREBASE_PROJECT_ID;
    const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
    const privateKey = process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n');

    if (!projectId || !clientEmail || !privateKey) {
      throw new Error('Missing Firebase Admin environment variables.');
    }

    initializeApp({
      credential: cert({ projectId, clientEmail, privateKey }),
    });
  }
  return getFirestore();
}

export async function handler(event) {
  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, body: 'Method Not Allowed' };
  }

  let wallId, postId;
  try {
    const body = JSON.parse(event.body || '{}');
    wallId = typeof body.wallId === 'string' ? body.wallId.trim().toLowerCase() : '';
    postId = typeof body.postId === 'string' ? body.postId.trim() : '';
  } catch {
    return { statusCode: 400, body: 'Invalid JSON' };
  }

  if (!wallId || !postId) {
    return { statusCode: 400, body: 'Missing wallId or postId' };
  }

  try {
    const db = getAdminDb();
    const wallRef = db.collection('walls').doc(wallId);
    const postRef = wallRef.collection('posts').doc(postId);
    const privRef = db.collection('wallPrivate').doc(wallId);

    const [wallSnap, postSnap, privSnap] = await Promise.all([
      wallRef.get(),
      postRef.get(),
      privRef.get(),
    ]);

    if (!wallSnap.exists || !postSnap.exists || !privSnap.exists) {
      return { statusCode: 404, body: 'Wall or post not found' };
    }

    const wall = wallSnap.data();
    const post = postSnap.data();
    const priv = privSnap.data();

    if (!wall.emailAlerts || !priv.ownerEmail) {
      return { statusCode: 200, body: 'Alerts disabled' };
    }

    // Send once per post
    if (post.notified) {
      return { statusCode: 200, body: 'Already notified' };
    }

    // Throttle floods: max 1 email per 60 seconds per wall
    const lastNotified = priv.lastNotifiedAt?.toMillis?.() || 0;
    if (Date.now() - lastNotified < 60_000) {
      await postRef.update({ notified: true });
      return { statusCode: 200, body: 'Throttled' };
    }

    const gmailUser = process.env.GMAIL_USER;
    const gmailPass = process.env.GMAIL_APP_PASSWORD;
    if (!gmailUser || !gmailPass) {
      return { statusCode: 500, body: 'Missing Gmail SMTP credentials' };
    }

    const transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: {
        user: gmailUser,
        pass: gmailPass,
      },
    });

    const author = post.authorName || 'anonymous';
    const isHeld = post.status === 'filtered' || post.status === 'pending';
    const statusNote = isHeld ? ' [Held for your review]' : '';
    const preview =
      post.type === 'doodle'
        ? `${author} sprayed a new doodle on your wall!${statusNote}`
        : `${author} wrote: "${(post.text || '').slice(0, 140)}"${statusNote}`;

    await transporter.sendMail({
      from: `"Doodled" <${gmailUser}>`,
      to: priv.ownerEmail,
      subject: `New ${post.type} on @${wallId}'s wall${statusNote}`,
      text: `${preview}\n\nOpen your wall: ${process.env.URL || ''}/u/${wallId}`,
    });

    await Promise.all([
      postRef.update({ notified: true }),
      privRef.update({ lastNotifiedAt: FieldValue.serverTimestamp() }),
    ]);

    return { statusCode: 200, body: 'Sent' };
  } catch (err) {
    console.error('notify-post error:', err);
    return { statusCode: 500, body: 'Internal Server Error' };
  }
}
