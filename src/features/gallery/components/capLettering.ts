import { CanvasTexture, MeshStandardMaterial, SRGBColorSpace } from 'three';

// Lowercase stitching outlines share a baseline at y = 80.
const glyphs = {
  k: { width: 46, outline: 'M0 0H11V47L33 23H46L24 48L46 80H33L17 56L11 62V80H0Z' },
  y: { width: 47, outline: 'M0 23H12L24 61L36 23H47L27 82Q22 100 9 100H3V90H8Q15 90 18 81L19 77Z' },
  u: { width: 45, outline: 'M0 23H11V58Q11 70 21 70Q34 70 34 56V23H45V80H34V73Q28 81 17 81Q0 81 0 62Z' },
  z: { width: 43, outline: 'M1 23H42V32L14 70H43V80H0V71L28 33H1Z' },
  i: { width: 12, outline: 'M0 3H12V15H0ZM1 23H11V80H1Z' },
} as const;

const letters = ['k', 'y', 'u', 'z', 'i', 'z', 'i'] as const;
const spacing = 7;
const letteringWidth = 700;
const designWidth = letters.reduce(
  (total, letter) => total + glyphs[letter].width,
  spacing * (letters.length - 1),
);

let material: MeshStandardMaterial | undefined;

export function capLetteringMaterial() {
  if (material || typeof document === 'undefined') return material;

  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 256;
  const context = canvas.getContext('2d');
  if (!context) return undefined;

  const scaleX = letteringWidth / designWidth;
  let x = (canvas.width - letteringWidth) / 2;
  for (const letter of letters) {
    const { width, outline } = glyphs[letter];
    const center = x + width * scaleX / 2;
    const arch = (center - canvas.width / 2) / (canvas.width / 2);
    const glyph = new Path2D(outline);
    context.save();
    context.translate(center, 149 + 14 * arch * arch);
    context.rotate(.08 * arch);
    context.scale(scaleX, 1.65);
    context.translate(-width / 2, -80);
    context.lineJoin = 'round';
    context.strokeStyle = '#bcb9b3';
    context.lineWidth = 1.3;
    context.stroke(glyph);

    const thread = context.createLinearGradient(0, 0, width, 0);
    thread.addColorStop(0, '#dddcd8');
    thread.addColorStop(.25, '#ffffff');
    thread.addColorStop(.6, '#f7f6f2');
    thread.addColorStop(1, '#e3e1dc');
    context.fillStyle = thread;
    context.fill(glyph);
    context.clip(glyph);
    context.strokeStyle = '#ffffff';
    context.globalAlpha = .25;
    context.lineWidth = .7;
    context.beginPath();
    for (let y = 1; y <= 104; y += 2.6) {
      context.moveTo(0, y);
      context.lineTo(width, y - 4);
    }
    context.stroke();
    context.restore();
    x += (width + spacing) * scaleX;
  }

  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 4;
  material = new MeshStandardMaterial({
    map,
    roughness: .86,
    transparent: true,
    alphaTest: .08,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  return material;
}
