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
  ctx.fillStyle = '#00D1FF';
  ctx.font = 'bold 34px Inter, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${SITE_BASE}/u/${username}`, W / 2, H - 180);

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

  const sample = posts.slice(0, 9);
  const cols = 3;
  const cellW = 310;
  const cellH = 380;
  const startX = (W - cols * cellW - (cols - 1) * 24) / 2;
  const startY = 260;

  sample.forEach((post, idx) => {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    const x = startX + col * (cellW + 24);
    const y = startY + row * (cellH + 36);

    ctx.save();
    ctx.translate(x + cellW / 2, y + cellH / 2);
    ctx.rotate((((idx % 2 === 0 ? -1 : 1) * 2.5) * Math.PI) / 180);
    ctx.translate(-(x + cellW / 2), -(y + cellH / 2));

    ctx.fillStyle = post.cardColor || '#F5F1E8';
    ctx.beginPath();
    ctx.roundRect(x, y, cellW, cellH, 16);
    ctx.fill();

    if (post.type === 'doodle') {
      const off = document.createElement('canvas');
      off.width = 260;
      off.height = 260;
      const offCtx = off.getContext('2d')!;
      renderStrokesToCanvas(offCtx, parseStrokes(post.strokesJson), 260, 260);
      ctx.drawImage(off, x + 25, y + 30);
    } else {
      ctx.fillStyle = '#17171C';
      ctx.font = '600 22px Inter, sans-serif';
      ctx.textAlign = 'left';
      wrapText(ctx, post.text.slice(0, 110), x + 22, y + 56, cellW - 44, 30);
    }

    ctx.fillStyle = '#5a5750';
    ctx.font = 'bold 18px Inter, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`— ${post.authorName || 'anonymous'}`, x + 22, y + cellH - 24);
    ctx.restore();
  });

  ctx.fillStyle = '#FFD60A';
  ctx.font = 'bold 34px Inter, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${SITE_BASE}/u/${username}`, W / 2, H - 140);

  downloadCanvas(canvas, `doodled-${username}-wall.png`);
}
