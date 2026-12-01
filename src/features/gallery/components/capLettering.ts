import { CanvasTexture, MeshStandardMaterial, SRGBColorSpace } from 'three';

// Condensed lettering drawn at a common 100-unit cap height.
const glyphs = {
  L: { width: 38, outline: 'M0 0H19V8H15V90H27V78H38V100H0V92H4V8H0Z' },
  E: { width: 40, outline: 'M0 0H40V22H30V10H15V43H24V35H33V61H24V53H15V90H30V77H40V100H0V92H4V8H0Z' },
  A: { width: 45, outline: 'M14 0H31L42 92H45V100H26V92H30L28 73H15L13 92H17V100H0V92H3ZM17 63H27L22 21Z' },
  P: { width: 42, outline: 'M0 0H30Q42 0 42 13V48Q42 59 30 59H15V92H20V100H0V92H4V8H0ZM15 10V49H27Q31 49 31 44V15Q31 10 27 10Z' },
  T: { width: 43, outline: 'M0 0H43V25H33V10H27V91H32V100H11V91H16V10H10V25H0Z' },
  O: { width: 42, outline: 'M13 0H29Q42 0 42 14V86Q42 100 29 100H13Q0 100 0 86V14Q0 0 13 0ZM16 10Q11 10 11 16V84Q11 90 16 90H26Q31 90 31 84V16Q31 10 26 10Z' },
  V: { width: 46, outline: 'M0 0H20V8H15L23 78L32 8H28V0H46V8H43L30 100H16L3 8H0Z' },
  C: { width: 41, outline: 'M13 0H28Q41 0 41 13V28H30V16Q30 10 26 10H16Q11 10 11 16V84Q11 90 16 90H26Q30 90 30 84V72H41V87Q41 100 28 100H13Q0 100 0 86V14Q0 0 13 0Z' },
  R: { width: 44, outline: 'M0 0H30Q42 0 42 13V42Q42 51 34 54L42 92H44V100H26V92H30L23 57H15V92H19V100H0V92H4V8H0ZM15 10V47H27Q31 47 31 42V15Q31 10 27 10Z' },
} as const;

const words = [
  { letters: ['L', 'E', 'A', 'P'], width: 1, height: 1 },
  { letters: ['T', 'O'], width: .81, height: .68 },
  { letters: ['V', 'E', 'C', 'T', 'O', 'R'], width: 1, height: 1 },
] as const;
const spacing = 5;
const wordSpacing = 20;
const letterWidth = 948;
const designWidth = words.reduce((width, word) => (
  width + word.letters.reduce((length, letter) => length + (glyphs[letter].width + spacing) * word.width, 0)
), wordSpacing * (words.length - 1));

let material: MeshStandardMaterial | undefined;

export function capLetteringMaterial() {
  if (material || typeof document === 'undefined') return material;

  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 256;
  const context = canvas.getContext('2d');
  if (!context) return undefined;

  const scaleX = letterWidth / designWidth;
  let x = (canvas.width - letterWidth) / 2;
  for (const word of words) {
    for (const letter of word.letters) {
      const { width, outline } = glyphs[letter];
      const glyphScaleX = scaleX * word.width;
      const center = x + width * glyphScaleX / 2;
      const arch = (center - canvas.width / 2) / (canvas.width / 2);
      const glyph = new Path2D(outline);
      context.save();
      context.translate(center, 195 + 22 * arch * arch);
      context.rotate(.10 * arch);
      context.scale(glyphScaleX, 1.69 * word.height);
      context.translate(-width / 2, -100);
      context.lineJoin = 'round';
      context.strokeStyle = '#781522';
      context.lineWidth = 1.5;
      context.stroke(glyph);

      const thread = context.createLinearGradient(0, 0, width, 0);
      thread.addColorStop(0, '#9f1928');
      thread.addColorStop(.25, '#cf3442');
      thread.addColorStop(.6, '#b72132');
      thread.addColorStop(1, '#941826');
      context.fillStyle = thread;
      context.fill(glyph, 'evenodd');
      context.clip(glyph, 'evenodd');
      context.strokeStyle = '#f08180';
      context.globalAlpha = .24;
      context.lineWidth = .7;
      context.beginPath();
      for (let y = 1; y <= 104; y += 2.6) {
        context.moveTo(0, y);
        context.lineTo(width, y - 4);
      }
      context.stroke();
      context.restore();
      x += (width + spacing) * glyphScaleX;
    }
    x += wordSpacing * scaleX;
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
