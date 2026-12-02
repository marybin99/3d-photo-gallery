import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from 'three';

function paintTexture(width: number, height: number, paint: (ctx: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d')!;
  paint(context);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function fleur(ctx: CanvasRenderingContext2D, x: number, y: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = '#f9f1dc';
  ctx.strokeStyle = ctx.fillStyle;
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  for (const direction of [-1, 1]) {
    ctx.save();
    ctx.scale(direction, 1);
    ctx.beginPath();
    ctx.moveTo(1, 1);
    ctx.bezierCurveTo(4, -13, 19, -9, 16, 0);
    ctx.bezierCurveTo(14, 7, 8, 3, 10, 0);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(13, 9, 1.5, 2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.beginPath();
  ctx.moveTo(0, -13);
  ctx.bezierCurveTo(6, -10, 7, -5, 0, 1);
  ctx.bezierCurveTo(-7, -5, -6, -10, 0, -13);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(0, 5, 3, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(-3.5, 10, 7, 1.5);
  ctx.beginPath();
  ctx.moveTo(-2.5, 12);
  ctx.lineTo(0, 16);
  ctx.lineTo(2.5, 12);
  ctx.fill();
  ctx.restore();
}

export function createWallpaper(width: number, height: number, lampX?: number) {
  return paintTexture(width, height, (ctx) => {
    ctx.fillStyle = '#d7d0b7';
    ctx.fillRect(0, 0, width, height);
    ctx.globalAlpha = 0.64;
    for (let row = 0; row * 39 - 8 < height + 16; row++) {
      for (let col = -1; col * 62 < width + 32; col++) {
        fleur(ctx, col * 62 + (row % 2) * 31, row * 39 - 8);
      }
    }
    ctx.globalAlpha = 1;
    const shadow = ctx.createLinearGradient(0, 0, 0, height);
    shadow.addColorStop(0, 'rgba(88, 85, 61, .19)');
    shadow.addColorStop(0.4, 'rgba(101, 95, 66, .06)');
    shadow.addColorStop(0.8, 'rgba(106, 98, 69, .03)');
    shadow.addColorStop(1, 'rgba(92, 87, 64, .12)');
    ctx.fillStyle = shadow;
    ctx.fillRect(0, 0, width, height);
    if (lampX !== undefined) {
      const glow = ctx.createRadialGradient(lampX, height * 0.43, 9, lampX, height * 0.43, 192);
      glow.addColorStop(0, 'rgba(255, 226, 164, .62)');
      glow.addColorStop(0.25, 'rgba(253, 211, 142, .38)');
      glow.addColorStop(0.55, 'rgba(241, 183, 112, .18)');
      glow.addColorStop(1, 'rgba(228, 160, 96, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, width, height);
    }
  });
}

export function createWood() {
  return paintTexture(768, 192, (ctx) => {
    ctx.fillStyle = '#523027';
    ctx.fillRect(0, 0, 768, 192);
    for (let board = 0; board < 24; board++) {
      const left = board * 32;
      ctx.fillStyle = ['#5d382e', '#694236', '#62392c', '#744637', '#573329'][board % 5];
      ctx.fillRect(left + 1, 0, 31, 192);
      ctx.fillStyle = 'rgba(211, 150, 107, .15)';
      ctx.fillRect(left + 2, 0, 1, 192);
      for (let strand = 0; strand < 14; strand++) {
        const x = left + 3 + ((strand * 29 + board * 13) % 27);
        const bend = Math.sin(strand * 9 + board) * 4;
        ctx.strokeStyle = strand % 3 ? 'rgba(31, 13, 9, .16)' : 'rgba(204, 141, 101, .2)';
        ctx.lineWidth = strand % 4 === 0 ? 1.3 : 0.55;
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.bezierCurveTo(x + bend, 56, x - bend, 122, x, 192);
        ctx.stroke();
      }
    }
  });
}

export function createPlaid(across: number, down: number) {
  const texture = paintTexture(128, 128, (ctx) => {
    ctx.fillStyle = '#273d59';
    ctx.fillRect(0, 0, 128, 128);
    ctx.fillStyle = '#536481';
    ctx.fillRect(0, 42, 128, 50);
    ctx.fillStyle = '#1c2b43';
    ctx.fillRect(0, 37, 128, 5);
    ctx.fillRect(0, 92, 128, 5);
    ctx.fillStyle = '#86899a';
    ctx.fillRect(0, 31, 128, 2);
    ctx.fillRect(0, 101, 128, 2);
    ctx.fillStyle = 'rgba(180, 133, 107, .84)';
    ctx.fillRect(44, 0, 41, 128);
    ctx.fillStyle = 'rgba(241, 219, 181, .83)';
    for (const x of [48, 57, 67, 77]) ctx.fillRect(x, 0, 4, 128);
    ctx.fillStyle = 'rgba(213, 199, 166, .27)';
    ctx.fillRect(0, 56, 128, 2);
    ctx.fillRect(0, 76, 128, 2);
    for (let y = 0; y < 128; y++) {
      ctx.fillStyle = y % 2 ? 'rgba(245, 220, 200, .16)' : 'rgba(13, 13, 25, .12)';
      for (let x = y % 4; x < 128; x += 4) ctx.fillRect(x, y, 2, 1);
    }
  });
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.repeat.set(across, down);
  return texture;
}

export function createSpeakerGrille() {
  return paintTexture(96, 256, (ctx) => {
    ctx.fillStyle = '#49434a';
    ctx.fillRect(0, 0, 96, 256);
    for (let y = 2; y < 256; y += 4) {
      for (let x = 2; x < 96; x += 4) {
        ctx.fillStyle = '#625961';
        ctx.fillRect(x, y + 1, 2, 2);
        ctx.fillStyle = '#201e23';
        ctx.fillRect(x, y, 2, 2);
      }
    }
  });
}
