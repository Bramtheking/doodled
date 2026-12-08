import type { WallPost } from '../types';
import { parseStrokes, renderStrokesToCanvas } from './doodle';

const SITE_BASE = 'https://doodledworld.netlify.app';

function loadBrickImage(): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = '/brick-wall.jpg';
  });
}

function drawBrickBackground(ctx: CanvasRenderingContext2D, W: number, H: number, brickImg: HTMLImageElement | null) {
  ctx.fillStyle = '#17171C';
  ctx.fillRect(0, 0, W, H);
  if (brickImg) {
    const tileW = 540;
    const tileH = (brickImg.height / brickImg.width) * tileW;
    for (let y = 0; y < H; y += tileH) {
      for (let x = 0; x < W; x += tileW) {
        ctx.drawImage(brickImg, x, y, tileW, tileH);
      }
    }
    ctx.fillStyle = 'rgba(23, 23, 28, 0.48)';
    ctx.fillRect(0, 0, W, H);
  }
}

function downloadCanvas(canvas: HTMLCanvasElement, filename: string) {
  const link = document.createElement('a');
  link.download = filename;
  link.href = canvas.toDataURL('image/png');
  link.click();
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number
) {
  const words = text.split(/\s+/);
  let line = '';
  let currY = y;

  for (let n = 0; n < words.length; n++) {
    const testLine = line + words[n] + ' ';
    const metrics = ctx.measureText(testLine);
    if (metrics.width > maxWidth && n > 0) {
      ctx.fillText(line.trim(), x, currY);
      line = words[n] + ' ';
      currY += lineHeight;
    } else {
      line = testLine;
    }
  }
  if (line.trim()) {
    ctx.fillText(line.trim(), x, currY);
  }
}

export async function exportPostForIG(post: WallPost, username: string) {
  const W = 1080;
  const H = 1920;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;

  const brickImg = await loadBrickImage();
  drawBrickBackground(ctx, W, H, brickImg);

  // Subtle glow
  const grad = ctx.createRadialGradient(W / 2, H / 2, 100, W / 2, H / 2, 700);
  grad.addColorStop(0, 'rgba(255, 61, 129, 0.14)');
  grad.addColorStop(1, 'transparent');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // Header
  ctx.fillStyle = '#FFD60A';
  ctx.font = 'bold 56px "Permanent Marker", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`@${username}'s wall`, W / 2, 220);

  // Card
  const cardW = 780;
  const cardH = 880;
  const cardX = (W - cardW) / 2;
  const cardY = (H - cardH) / 2 - 40;

  ctx.save();
  ctx.translate(W / 2, H / 2 - 40);
  ctx.rotate(((post.rotation || -2) * Math.PI) / 180);
  ctx.translate(-W / 2, -(H / 2 - 40));

  ctx.shadowColor = 'rgba(0,0,0,0.6)';
  ctx.shadowBlur = 40;
  ctx.fillStyle = post.cardColor || '#F5F1E8';
  ctx.beginPath();
  ctx.roundRect(cardX, cardY, cardW, cardH, 32);
  ctx.fill();
  ctx.shadowBlur = 0;

  // Tape
  ctx.fillStyle = 'rgba(255, 214, 10, 0.85)';
  ctx.fillRect(W / 2 - 90, cardY - 24, 180, 48);

  if (post.type === 'doodle') {
    const off = document.createElement('canvas');
    off.width = 660;
    off.height = 660;
    const offCtx = off.getContext('2d')!;
    renderStrokesToCanvas(offCtx, parseStrokes(post.strokesJson), 660, 660);
    ctx.drawImage(off, cardX + 60, cardY + 70);
  } else {
    ctx.fillStyle = '#17171C';
    ctx.font = '600 44px Inter, sans-serif';
    ctx.textAlign = 'left';
    wrapText(ctx, post.text, cardX + 60, cardY + 140, cardW - 120, 62);
  }

  ctx.fillStyle = '#5a5750';
  ctx.font = 'bold 34px Inter, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`— ${post.authorName || 'anonymous'}`, cardX + 60, cardY + cardH - 60);
  ctx.restore();

  // Footer
  ctx.fillStyle = '#F5F1E8';
  ctx.font = '600 28px Inter, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Doodle me at:', W / 2, H - 225);
  ctx.fillStyle = '#00D1FF';
  ctx.font = 'bold 34px Inter, sans-serif';
  ctx.fillText(`${SITE_BASE}/u/${username}`, W / 2, H - 175);

  downloadCanvas(canvas, `doodled-${username}-${post.id.slice(0, 6)}.png`);
}

export async function exportWallForIG(posts: WallPost[], username: string) {
  const W = 1080;
  const H = 1920;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;

  const brickImg = await loadBrickImage();
  drawBrickBackground(ctx, W, H, brickImg);

  ctx.fillStyle = '#FF3D81';
  ctx.font = 'bold 64px "Permanent Marker", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`@${username}'s wall`, W / 2, 160);

  const areaTop = 240;
  const areaH = H - 460;
  const tapeColors = ['rgba(255, 214, 10, 0.85)', 'rgba(255, 61, 129, 0.85)', 'rgba(0, 209, 255, 0.85)'];

  posts.slice(0, 30).forEach((post, idx) => {
    const cx = ((Math.max(10, Math.min(90, post.x ?? 50))) / 100) * W;
    const cy = areaTop + ((Math.max(8, Math.min(92, post.y ?? 30))) / 100) * areaH;
    const cardW = post.type === 'doodle' ? 230 : 210;
    const cardH = post.type === 'doodle' ? 260 : 150;
    const x = cx - cardW / 2;
    const y = cy - cardH / 2;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(((post.rotation || 0) * Math.PI) / 180);
    ctx.translate(-cx, -cy);

    ctx.shadowColor = 'rgba(0,0,0,0.5)';
    ctx.shadowBlur = 18;
    ctx.fillStyle = post.cardColor || '#F5F1E8';
    ctx.beginPath();
    ctx.roundRect(x, y, cardW, cardH, 14);
    ctx.fill();
    ctx.shadowBlur = 0;

    // Tape
    ctx.fillStyle = tapeColors[idx % 3];
    ctx.fillRect(cx - 32, y - 8, 64, 16);

    if (post.type === 'doodle') {
      const off = document.createElement('canvas');
      off.width = 190;
      off.height = 190;
      const offCtx = off.getContext('2d')!;
      renderStrokesToCanvas(offCtx, parseStrokes(post.strokesJson), 190, 190);
      ctx.drawImage(off, x + 20, y + 18);
    } else {
      ctx.fillStyle = '#17171C';
      ctx.font = '600 18px Inter, sans-serif';
      ctx.textAlign = 'left';
      wrapText(ctx, post.text.slice(0, 90), x + 16, y + 38, cardW - 32, 24);
    }

    ctx.fillStyle = '#5a5750';
    ctx.font = 'bold 14px Inter, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`— ${post.authorName || 'anonymous'}`, x + 16, y + cardH - 14);
    ctx.restore();
  });

  ctx.fillStyle = '#F5F1E8';
  ctx.font = '600 28px Inter, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Doodle me at:', W / 2, H - 185);
  ctx.fillStyle = '#FFD60A';
  ctx.font = 'bold 34px Inter, sans-serif';
  ctx.fillText(`${SITE_BASE}/u/${username}`, W / 2, H - 135);

  downloadCanvas(canvas, `doodled-${username}-wall.png`);
}
