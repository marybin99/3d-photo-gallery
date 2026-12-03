import { useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef, useState } from 'react';
import { CanvasTexture, Raycaster, SRGBColorSpace } from 'three';
import type { GuestbookEntry } from '../../../../supabase/functions/_shared/guestbook.ts';
import { supabase } from '../../../shared/lib/supabase';
import { lobbyStoneStack } from '../layout';
import { createWishRepository } from '../wishRepository';

const repository = supabase ? createWishRepository(supabase) : null;
const WISH_DISPLAY_MS = 6000;
const FONT = '500 37px "Noto Sans KR", sans-serif';

function wrapWish(context: CanvasRenderingContext2D, wish: string, width: number) {
  const lines: string[] = [];
  let line = '';
  for (const character of wish.replace(/\s+/g, ' ').trim()) {
    if (line && context.measureText(line + character).width > width) {
      lines.push(line.trimEnd());
      line = character.trimStart();
    } else {
      line += character;
    }
  }
  if (line) lines.push(line.trimEnd());
  if (lines.length <= 2) return lines;

  const lastLine = Array.from(lines[1]);
  while (context.measureText(lastLine.join('') + '…').width > width) lastLine.pop();
  return [lines[0], lastLine.join('').trimEnd() + '…'];
}

function drawWish(texture: CanvasTexture, message: string) {
  const canvas = texture.image as HTMLCanvasElement;
  const context = canvas.getContext('2d');
  if (!context) return;
  const center = canvas.width / 2;
  context.clearRect(0, 0, canvas.width, canvas.height);
  context.beginPath();
  context.roundRect(4, 4, canvas.width - 8, 125, 31);
  context.fillStyle = '#fff9e9';
  context.strokeStyle = '#bcab94';
  context.lineWidth = 3;
  context.fill();
  context.stroke();
  context.beginPath();
  context.moveTo(center - 15, 128);
  context.lineTo(center, 145);
  context.lineTo(center + 15, 128);
  context.fill();
  context.stroke();

  context.font = FONT;
  context.fillStyle = '#514238';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  const lines = wrapWish(context, message, canvas.width - 52);
  lines.forEach((line, index) => {
    context.fillText(line, center, 66 + (index - (lines.length - 1) / 2) * 44);
  });
  texture.needsUpdate = true;
}

function WishSign({ wish, onOpen, hovered }: {
  wish: GuestbookEntry;
  onOpen: (entryId: string) => void;
  hovered: React.RefObject<boolean>;
}) {
  const scene = useThree((state) => state.scene);
  const raycaster = useMemo(() => new Raycaster(), []);
  const [texture] = useState(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 152;
    const value = new CanvasTexture(canvas);
    value.colorSpace = SRGBColorSpace;
    return value;
  });

  useEffect(() => {
    let active = true;
    drawWish(texture, wish.message);
    void document.fonts.load(FONT, wish.message).then(() => {
      if (active) drawWish(texture, wish.message);
    }, () => {});
    return () => { active = false; };
  }, [texture, wish.message]);

  useEffect(() => () => texture.dispose(), [texture]);

  return (
    <mesh
      name="wish-bubble-anchor"
      position={[lobbyStoneStack.x, lobbyStoneStack.height + .32, lobbyStoneStack.z]}
      onPointerOver={() => { hovered.current = true; }}
      onPointerOut={() => { hovered.current = false; }}
      onClick={(event) => {
        raycaster.ray.copy(event.ray);
        if (raycaster.intersectObjects(scene.children, true)[0]?.object !== event.object) return;
        event.stopPropagation();
        onOpen(wish.id);
      }}
    >
      <planeGeometry args={[1.48, .44]} />
      <meshBasicMaterial map={texture} transparent depthWrite={false} toneMapped={false} />
    </mesh>
  );
}

export default function WishBubble({ onOpen }: { onOpen: (entryId: string) => void }) {
  const [wishes, setWishes] = useState<GuestbookEntry[]>([]);
  const [index, setIndex] = useState(0);
  const hovered = useRef(false);

  useEffect(() => {
    let active = true;
    void repository?.list().then(
      (entries) => {
        if (!active) return;
        const shuffled = [...entries];
        for (let i = shuffled.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
        }
        setWishes(shuffled);
      },
      () => {},
    );
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (wishes.length < 2) return;
    const timer = window.setInterval(() => {
      if (document.hidden || hovered.current) return;
      setIndex((previous) => (previous + 1) % wishes.length);
    }, WISH_DISPLAY_MS);
    return () => window.clearInterval(timer);
  }, [wishes.length]);

  const wish = wishes[index];
  return wish ? <WishSign wish={wish} onOpen={onOpen} hovered={hovered} /> : null;
}
