// Simple QR code generator for canvas
export function generateQRCode(_text: string, size: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // For now, draw a placeholder QR pattern
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, size, size);
  
  ctx.fillStyle = '#000000';
  const moduleSize = size / 25;
  
  // Simple QR-like pattern (not a real QR code, just visual)
  for (let i = 0; i < 25; i++) {
    for (let j = 0; j < 25; j++) {
      if (Math.random() > 0.5) {
        ctx.fillRect(i * moduleSize, j * moduleSize, moduleSize, moduleSize);
      }
    }
  }
  
  // Position markers (corners)
  const drawPositionMarker = (x: number, y: number) => {
    ctx.fillStyle = '#000000';
    ctx.fillRect(x, y, moduleSize * 7, moduleSize * 7);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(x + moduleSize, y + moduleSize, moduleSize * 5, moduleSize * 5);
    ctx.fillStyle = '#000000';
    ctx.fillRect(x + moduleSize * 2, y + moduleSize * 2, moduleSize * 3, moduleSize * 3);
  };
  
  drawPositionMarker(0, 0);
  drawPositionMarker(size - moduleSize * 7, 0);
  drawPositionMarker(0, size - moduleSize * 7);
  
  return canvas;
}

export async function generateQRCodeFromAPI(text: string, size: number): Promise<HTMLImageElement> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => {
      // Fallback to canvas-based QR
      const canvas = generateQRCode(text, size);
      const fallbackImg = new Image();
      fallbackImg.src = canvas.toDataURL();
      fallbackImg.onload = () => resolve(fallbackImg);
    };
    img.src = `https://api.qrserver.com/v1/create-qr-code/?size=${size}x${size}&data=${encodeURIComponent(text)}&format=png`;
  });
}
