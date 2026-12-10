import type { WallPost } from '../types';
import { parseStrokes, renderStrokesToCanvas } from './doodle';
import { generateQRCodeFromAPI } from './qrcode';

const SITE_BASE = 'https://doodled.co.ke';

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

  // Header
  ctx.fillStyle = '#FFD60A';
  ctx.font = 'bold 64px "Permanent Marker", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`@${username}'s wall`, W / 2, 160);

  // Card
  const cardW = 780;
  const cardH = 880;
  const cardX = (W - cardW) / 2;
  const cardY = (H - cardH) / 2 - 100;

  ctx.save();
  ctx.translate(W / 2, H / 2 - 100);
  ctx.rotate(((post.rotation || -2) * Math.PI) / 180);
  ctx.translate(-W / 2, -(H / 2 - 100));

  ctx.shadowColor = 'rgba(0,0,0,0.6)';
  ctx.shadowBlur = 40;
  ctx.fillStyle = !post.cardColor || post.cardColor.toUpperCase() === '#F5F1E8' ? '#FFFFFF' : post.cardColor;
  ctx.beginPath();
  ctx.roundRect(cardX, cardY, cardW, cardH, 32);
  ctx.fill();
  ctx.shadowBlur = 0;

  // Tape
  ctx.fillStyle = 'rgba(255, 214, 10, 0.85)';
  ctx.fillRect(W / 2 - 90, cardY - 24, 180, 48);

  let contentY = cardY + 70;

  if (post.type === 'doodle') {
    const off = document.createElement('canvas');
    off.width = 660;
    off.height = 660;
    const offCtx = off.getContext('2d')!;
    renderStrokesToCanvas(offCtx, parseStrokes(post.strokesJson), 660, 660);
    ctx.drawImage(off, cardX + 60, contentY);
    contentY += 680;
  } else if (post.type === 'note') {
    ctx.fillStyle = '#17171C';
    ctx.font = '600 44px Inter, sans-serif';
    ctx.textAlign = 'left';
    wrapText(ctx, post.text, cardX + 60, contentY + 40, cardW - 120, 62);
    contentY += Math.min(500, Math.ceil(post.text.length / 25) * 62 + 80);
  }

  // Attached image
  if (post.imageUrl) {
    try {
      const img = await loadExternalImage(post.imageUrl);
      const imgH = 180;
      ctx.drawImage(img, cardX + 60, contentY, cardW - 120, imgH);
      contentY += imgH + 20;
    } catch {
      // Skip if can't load
    }
  }

  // Horizontal line above author
  ctx.strokeStyle = 'rgba(23, 23, 28, 0.1)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cardX + 60, contentY);
  ctx.lineTo(cardX + cardW - 60, contentY);
  ctx.stroke();
  contentY += 40;

  ctx.fillStyle = '#5a5750';
  ctx.font = 'bold 34px Inter, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`— ${post.authorName || 'anonymous'}`, cardX + 60, contentY);
  ctx.restore();

  // Footer with QR code
  const footerY = H - 400;
  
  ctx.fillStyle = '#F5F1E8';
  ctx.font = '600 32px "Permanent Marker", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Draw on my wall:', W / 2, footerY);
  
  ctx.fillStyle = '#00D1FF';
  ctx.font = 'bold 42px "Permanent Marker", sans-serif';
  ctx.fillText(`doodled.co.ke/${username}`, W / 2, footerY + 60);

  // QR Code
  try {
    const qrImg = await generateQRCodeFromAPI(`${SITE_BASE}/${username}`, 180);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(W / 2 - 95, footerY + 90, 190, 190);
    ctx.drawImage(qrImg, W / 2 - 90, footerY + 95, 180, 180);
  } catch {
    ctx.fillStyle = '#F5F1E8';
    ctx.fillRect(W / 2 - 90, footerY + 95, 180, 180);
  }

  downloadCanvas(canvas, `doodled-${username}-${post.id.slice(0, 6)}.png`);
}

function loadExternalImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = url;
  });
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

  // Top bar area with buttons (simulated)
  ctx.fillStyle = 'rgba(23, 23, 28, 0.6)';
  ctx.fillRect(0, 0, W, 200);

  // Header at top left
  ctx.fillStyle = '#F5F1E8';
  ctx.font = 'bold 28px Inter, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`Return to ${username}'s wall`, 40, 50);

  // Fun tagline in marker style - centered
  ctx.fillStyle = '#FFD60A';
  ctx.font = 'bold 42px "Permanent Marker", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('LEAVE AN ANONYMOUS MESSAGE TO ' + username.toUpperCase(), W / 2, 110);

  // Button row (visual representation)
  const buttonY = 155;
  const buttonSpacing = 160;
  let buttonX = W / 2 - 400;
  
  const drawButton = (label: string, x: number, iconType: 'gear' | 'download' | 'share' | 'copy') => {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.15)';
    ctx.beginPath();
    ctx.roundRect(x, buttonY, 140, 36, 8);
    ctx.fill();

    // Draw clean vector icon
    const ix = x + 20;
    const iy = buttonY + 18;
    ctx.strokeStyle = '#F5F1E8';
    ctx.lineWidth = 1.8;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    if (iconType === 'gear') {
      ctx.arc(ix, iy, 5, 0, Math.PI * 2);
    } else if (iconType === 'download') {
      ctx.moveTo(ix, iy - 5);
      ctx.lineTo(ix, iy + 3);
      ctx.moveTo(ix - 3, iy);
      ctx.lineTo(ix, iy + 3);
      ctx.lineTo(ix + 3, iy);
      ctx.moveTo(ix - 5, iy + 6);
      ctx.lineTo(ix + 5, iy + 6);
    } else if (iconType === 'share') {
      ctx.moveTo(ix - 4, iy);
      ctx.lineTo(ix + 4, iy - 4);
      ctx.moveTo(ix - 4, iy);
      ctx.lineTo(ix + 4, iy + 4);
    } else if (iconType === 'copy') {
      ctx.rect(ix - 4, iy - 5, 7, 9);
      ctx.moveTo(ix - 1, iy + 6);
      ctx.lineTo(ix + 5, iy + 6);
      ctx.lineTo(ix + 5, iy - 2);
    }
    ctx.stroke();

    ctx.fillStyle = '#F5F1E8';
    ctx.font = '600 14px Inter, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(label, x + 34, buttonY + 23);
  };

  drawButton('Tools', buttonX, 'gear');
  buttonX += buttonSpacing;
  drawButton('Download', buttonX, 'download');
  buttonX += buttonSpacing;
  drawButton('Share to IG', buttonX, 'share');
  buttonX += buttonSpacing;
  drawButton('Share Link', buttonX, 'share');
  buttonX += buttonSpacing;
  drawButton('Copy link', buttonX, 'copy');

  const areaTop = 240;
  const areaH = H - 580;
  const tapeColors = ['rgba(255, 214, 10, 0.9)', 'rgba(255, 61, 129, 0.9)', 'rgba(0, 209, 255, 0.9)', 'rgba(138, 230, 0, 0.9)'];

  // Draw all posts with proper spacing (use actual percentages from posts, don't clamp them together)
  for (const post of posts.slice(0, 20)) {
    // Use the actual post positions without overclamping
    const cx = ((post.x ?? 50) / 100) * W;
    const cy = areaTop + ((post.y ?? 30) / 100) * areaH;
    
    // Card dimensions based on type (scaled to match web wall spacing)
    let cardW = 155;
    let cardH = 155;
    
    if (post.type === 'doodle') {
      cardW = 165;
      cardH = post.imageUrl ? 260 : 200;
    } else if (post.type === 'note') {
      const textLines = Math.ceil(post.text.length / 20);
      cardH = post.imageUrl ? Math.max(160, textLines * 20 + 130) : Math.max(120, textLines * 20 + 80);
      cardW = 155;
    } else if (post.type === 'image') {
      cardW = 165;
      cardH = 230;
    }

    const x = cx - cardW / 2;
    const y = cy - cardH / 2;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(((post.rotation || 0) * Math.PI) / 180);
    ctx.translate(-cx, -cy);

    // Card shadow and body
    ctx.shadowColor = 'rgba(0,0,0,0.45)';
    ctx.shadowBlur = 20;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 8;
    ctx.fillStyle = !post.cardColor || post.cardColor.toUpperCase() === '#F5F1E8' ? '#FFFFFF' : post.cardColor;
    ctx.beginPath();
    ctx.roundRect(x, y, cardW, cardH, 12);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 0;

    // Tape
    const tapeIdx = Math.floor(Math.random() * tapeColors.length);
    ctx.fillStyle = tapeColors[tapeIdx];
    ctx.fillRect(cx - 36, y - 10, 72, 20);

    // Content
    let contentY = y + 24;

    if (post.type === 'doodle' && post.strokesJson) {
      const off = document.createElement('canvas');
      const doodleSize = 125;
      off.width = doodleSize;
      off.height = doodleSize;
      const offCtx = off.getContext('2d')!;
      renderStrokesToCanvas(offCtx, parseStrokes(post.strokesJson), doodleSize, doodleSize);
      ctx.drawImage(off, x + (cardW - doodleSize) / 2, contentY);
      contentY += doodleSize + 12;
    } else if (post.type === 'note' && post.text) {
      ctx.fillStyle = '#17171C';
      ctx.font = '600 16px Inter, sans-serif';
      ctx.textAlign = 'left';
      wrapText(ctx, post.text.slice(0, 120), x + 18, contentY + 20, cardW - 36, 22);
      const lines = Math.min(5, Math.ceil(post.text.length / 25));
      contentY += lines * 22 + 24;
    } else if (post.type === 'image' && post.imageUrl) {
      // Try to load and draw the actual image
      try {
        const img = await loadExternalImage(post.imageUrl);
        const imgW = cardW - 20;
        const imgH = 135;
        ctx.drawImage(img, x + 10, contentY, imgW, imgH);
        contentY += imgH + 8;
      } catch {
        // Fallback placeholder
        ctx.fillStyle = 'rgba(0,0,0,0.1)';
        ctx.fillRect(x + 10, contentY, cardW - 20, 135);
        contentY += 143;
      }
    }

    // Attached image for doodle/note
    if ((post.type === 'doodle' || post.type === 'note') && post.imageUrl) {
      try {
        const img = await loadExternalImage(post.imageUrl);
        const imgW = cardW - 20;
        const imgH = 80;
        ctx.drawImage(img, x + 10, contentY, imgW, imgH);
        contentY += imgH + 8;
      } catch {
        // Skip if can't load
      }
    }

    // Horizontal line above author (anchored to bottom of card)
    const cardBottom = y + cardH;
    ctx.strokeStyle = 'rgba(23, 23, 28, 0.1)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x + 16, cardBottom - 52);
    ctx.lineTo(x + cardW - 16, cardBottom - 52);
    ctx.stroke();

    // Author
    ctx.fillStyle = '#5a5750';
    ctx.font = 'bold 13px Inter, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`— ${post.authorName || 'anonymous'}`, x + 16, cardBottom - 34);
    
    // Action icons at bottom of card (anchored inside card)
    contentY = cardBottom - 16;
    const iconSpacing = 28;
    let iconX = x + cardW - 120;
    
    ctx.strokeStyle = '#5a5750';
    ctx.lineWidth = 1.5;
    ctx.lineCap = 'round';
    
    // Move icon (crosshairs)
    ctx.beginPath();
    ctx.moveTo(iconX, contentY - 5);
    ctx.lineTo(iconX, contentY + 5);
    ctx.moveTo(iconX - 5, contentY);
    ctx.lineTo(iconX + 5, contentY);
    ctx.arc(iconX, contentY, 3, 0, Math.PI * 2);
    ctx.stroke();
    iconX += iconSpacing;
    
    // Download icon (down arrow)
    ctx.beginPath();
    ctx.moveTo(iconX, contentY - 5);
    ctx.lineTo(iconX, contentY + 3);
    ctx.moveTo(iconX - 3, contentY);
    ctx.lineTo(iconX, contentY + 3);
    ctx.lineTo(iconX + 3, contentY);
    ctx.moveTo(iconX - 4, contentY + 5);
    ctx.lineTo(iconX + 4, contentY + 5);
    ctx.stroke();
    iconX += iconSpacing;
    
    // Flag icon
    ctx.beginPath();
    ctx.moveTo(iconX, contentY - 5);
    ctx.lineTo(iconX, contentY + 5);
    ctx.moveTo(iconX, contentY - 5);
    ctx.lineTo(iconX + 5, contentY - 3);
    ctx.lineTo(iconX, contentY);
    ctx.stroke();
    iconX += iconSpacing;
    
    // Delete icon (trash) - in pink
    ctx.strokeStyle = '#FF3D81';
    ctx.beginPath();
    // Trash can body
    ctx.rect(iconX - 3, contentY - 1, 6, 6);
    // Lid
    ctx.moveTo(iconX - 4, contentY - 1);
    ctx.lineTo(iconX + 4, contentY - 1);
    // Handle
    ctx.moveTo(iconX - 1, contentY - 3);
    ctx.lineTo(iconX + 1, contentY - 3);
    ctx.stroke();

    ctx.restore();
  }

  // Footer section with QR code
  const footerY = H - 320;
  
  // Fun text
  ctx.fillStyle = '#F5F1E8';
  ctx.font = '600 32px "Permanent Marker", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Share or receive anonymous doodles!', W / 2, footerY + 40);

  // URL in styled text
  ctx.fillStyle = '#FFD60A';
  ctx.font = 'bold 48px "Permanent Marker", sans-serif';
  ctx.fillText(`doodled.co.ke/${username}`, W / 2, footerY + 110);

  // Generate and draw QR code
  try {
    const qrImg = await generateQRCodeFromAPI(`https://doodled.co.ke/${username}`, 180);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(W / 2 - 95, footerY + 140, 190, 190);
    ctx.drawImage(qrImg, W / 2 - 90, footerY + 145, 180, 180);
  } catch {
    // Fallback: simple QR placeholder
    ctx.fillStyle = '#F5F1E8';
    ctx.fillRect(W / 2 - 90, footerY + 145, 180, 180);
    ctx.fillStyle = '#17171C';
    ctx.font = '14px Inter, sans-serif';
    ctx.fillText('QR CODE', W / 2, footerY + 240);
  }

  downloadCanvas(canvas, `doodled-${username}-wall.png`);
}
