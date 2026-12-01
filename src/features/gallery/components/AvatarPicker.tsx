import { useLayoutEffect, useRef, useState } from 'react';
import { Canvas, useThree } from '@react-three/fiber';
import { PerspectiveCamera } from 'three';
import { ACCESSORIES, BROW_STYLES, DEFAULT_AVATAR, EYE_STYLES, HAIR_COLORS, HAIRSTYLES, SHIRT_COLORS, type AvatarChoice } from '../avatar';
import Character from './Character';
import './avatarPicker.css';

function PreviewCamera({ headwear }: { headwear: boolean }) {
  const { camera, invalidate } = useThree();

  useLayoutEffect(() => {
    if (!(camera instanceof PerspectiveCamera)) return;
    camera.fov = headwear ? 32 : 29;
    camera.position.set(0, headwear ? 1.27 : 1.19, -4.9);
    camera.lookAt(0, headwear ? 1.13 : 1.05, 0);
    camera.updateProjectionMatrix();
    invalidate();
  }, [camera, invalidate, headwear]);

  return null;
}

function ColorOptions<Id extends string>({ name, legend, colors, selected, onSelect }: {
  name: string;
  legend: string;
  colors: readonly { id: Id; label: string; hex: string }[];
  selected: Id;
  onSelect: (id: Id) => void;
}) {
  return (
    <fieldset>
      <legend>{legend}</legend>
      <div className="avatar-choices avatar-color-swatches" style={{ gridTemplateColumns: `repeat(${colors.length}, minmax(0, 1fr))` }}>
        {colors.map(({ id, label, hex }) => (
          <label key={id} title={label}>
            <input
              type="radio"
              name={name}
              value={id}
              aria-label={label}
              checked={selected === id}
              onChange={() => onSelect(id)}
            />
            <span aria-hidden="true"><i style={{ backgroundColor: hex }} /></span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function StyleOptions<Id extends string>({ name, legend, styles, selected, className, onSelect }: {
  name: string;
  legend: string;
  styles: readonly { id: Id; label: string }[];
  selected: Id;
  className: string;
  onSelect: (id: Id) => void;
}) {
  return (
    <fieldset>
      <legend>{legend}</legend>
      <div className={`avatar-choices ${className}`}>
        {styles.map(({ id, label }) => (
          <label key={id}>
            <input
              type="radio"
              name={name}
              value={id}
              checked={selected === id}
              onChange={() => onSelect(id)}
            />
            <span>{label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export default function AvatarPicker({
  initial,
  onConfirm,
  onCancel,
}: {
  initial: AvatarChoice | null;
  onConfirm: (choice: AvatarChoice) => void;
  onCancel?: () => void;
}) {
  const [choice, setChoice] = useState(initial ?? DEFAULT_AVATAR);
  const [section, setSection] = useState<'style' | 'face' | 'accessories'>('style');
  const [angle, setAngle] = useState(18);
  const drag = useRef<{ startX: number; startAngle: number } | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);

  useLayoutEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);

  return (
    <dialog
      ref={dialog}
      className="avatar-picker"
      aria-labelledby="avatar-picker-title"
      onCancel={(event) => {
        event.preventDefault();
        onCancel?.();
      }}
    >
      <div className="avatar-picker-layout">
        <header className="avatar-picker-header">
          <h1 id="avatar-picker-title">캐릭터 선택</h1>
          <div className="avatar-picker-sections" role="group" aria-label="꾸미기 항목">
            <button type="button" aria-pressed={section === 'style'} onClick={() => setSection('style')}>헤어·색상</button>
            <button type="button" aria-pressed={section === 'face'} onClick={() => setSection('face')}>눈·눈썹</button>
            <button type="button" aria-pressed={section === 'accessories'} onClick={() => setSection('accessories')}>액세서리</button>
          </div>
        </header>
        <div
          className="avatar-stage"
          role="slider"
          tabIndex={0}
          aria-label="캐릭터 미리보기 회전"
          aria-valuemin={0}
          aria-valuemax={359}
          aria-valuenow={angle}
          aria-valuetext={`${angle}도`}
          onKeyDown={(event) => {
            switch (event.key) {
              case 'ArrowLeft':
              case 'ArrowDown':
                event.preventDefault();
                setAngle((current) => (current + 345) % 360);
                break;
              case 'ArrowRight':
              case 'ArrowUp':
                event.preventDefault();
                setAngle((current) => (current + 15) % 360);
                break;
              case 'Home':
              case 'End':
                event.preventDefault();
                setAngle(event.key === 'Home' ? 0 : 359);
                break;
            }
          }}
          onPointerDown={(event) => {
            if (!event.isPrimary || event.button !== 0) return;
            drag.current = { startX: event.clientX, startAngle: angle };
            event.currentTarget.setPointerCapture(event.pointerId);
          }}
          onPointerMove={(event) => {
            if (!event.currentTarget.hasPointerCapture(event.pointerId) || !drag.current) return;
            const next = Math.round(drag.current.startAngle + (event.clientX - drag.current.startX) * 1.2);
            setAngle(((next % 360) + 360) % 360);
          }}
          onLostPointerCapture={() => {
            drag.current = null;
          }}
        >
          <div className="avatar-stage-shadow" aria-hidden="true" />
          <Canvas
            aria-hidden="true"
            style={{ position: 'absolute', inset: 0 }}
            frameloop="demand"
            dpr={[1, 1.5]}
          >
            <PreviewCamera headwear={choice.accessory === 'santa-hat' || choice.accessory === 'cap-and-sunglasses'} />
            <ambientLight intensity={.45} />
            <hemisphereLight args={['#fff8f6', '#e1b9ac', 1.4]} />
            <directionalLight position={[2.4, 4.1, -4.5]} intensity={2.1} color="#fff8f6" />
            <directionalLight position={[-4, 1.9, -3]} intensity={.7} color="#ffe9de" />
            <directionalLight position={[-2, 3, 2]} intensity={1.65} color="#ffe4ce" />
            <group rotation={[0, angle * Math.PI / 180, 0]}>
              <Character avatar={choice} />
            </group>
          </Canvas>
        </div>
        <form
          className="avatar-options"
          onSubmit={(event) => {
            event.preventDefault();
            onConfirm(choice);
          }}
        >
          <div className="avatar-option-panel avatar-option-panel--style" inert={section !== 'style'} aria-hidden={section !== 'style'}>
            <StyleOptions
              name="avatar-hair"
              legend="헤어스타일"
              styles={HAIRSTYLES}
              selected={choice.hair}
              className="avatar-hairstyles"
              onSelect={(hair) => setChoice((current) => ({ ...current, hair }))}
            />
            <div className="avatar-color-palettes">
              <ColorOptions
                name="avatar-hair-color"
                legend="머리 색상"
                colors={HAIR_COLORS}
                selected={choice.hairColor}
                onSelect={(hairColor) => setChoice((current) => ({ ...current, hairColor }))}
              />
              <ColorOptions
                name="avatar-shirt-color"
                legend="상의 색상"
                colors={SHIRT_COLORS}
                selected={choice.shirtColor}
                onSelect={(shirtColor) => setChoice((current) => ({ ...current, shirtColor }))}
              />
            </div>
          </div>
          <div className="avatar-option-panel avatar-option-panel--face" inert={section !== 'face'} aria-hidden={section !== 'face'}>
            <StyleOptions
              name="avatar-eyes"
              legend="눈 모양"
              styles={EYE_STYLES}
              selected={choice.eyes}
              className="avatar-eye-styles"
              onSelect={(eyes) => setChoice((current) => ({ ...current, eyes }))}
            />
            <StyleOptions
              name="avatar-brows"
              legend="눈썹 모양"
              styles={BROW_STYLES}
              selected={choice.brows}
              className="avatar-brow-styles"
              onSelect={(brows) => setChoice((current) => ({ ...current, brows }))}
            />
          </div>
          <div className="avatar-option-panel avatar-option-panel--accessories" inert={section !== 'accessories'} aria-hidden={section !== 'accessories'}>
            <StyleOptions
              name="avatar-accessory"
              legend="액세서리 선택"
              styles={ACCESSORIES}
              selected={choice.accessory}
              className="avatar-accessories"
              onSelect={(accessory) => setChoice((current) => ({ ...current, accessory }))}
            />
          </div>
          <div className="avatar-picker-actions">
            {initial && <button type="button" onClick={onCancel}>취소</button>}
            <button type="submit">{initial ? '캐릭터 적용' : '전시장 입장'}</button>
          </div>
        </form>
      </div>
    </dialog>
  );
}
