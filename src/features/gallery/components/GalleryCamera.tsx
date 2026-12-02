import { addAfterEffect, useThree } from '@react-three/fiber';
import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { galleryPhotoFrame, PHOTO_MAX_ZOOM, PHOTO_MIN_ZOOM } from '../camera';
import { photoPoses, type PhotoPose } from '../photoPoses';
import './galleryCamera.css';

export type CapturePhoto = () => Promise<Blob>;
type CapturedPhoto = { file: File; url: string };

function framePhoto(source: HTMLCanvasElement, width: number, height: number) {
  const { x, y, side } = galleryPhotoFrame(width, height);
  const scaleX = source.width / width;
  const scaleY = source.height / height;
  const imageSide = Math.max(1, Math.round(side * Math.min(scaleX, scaleY)));
  const border = Math.round(imageSide * .055);
  const bottom = Math.round(imageSide * .2);
  const card = document.createElement('canvas');
  card.width = imageSide + 2 * border;
  card.height = imageSide + border + bottom;
  const context = card.getContext('2d');
  if (!context) throw new Error('Photo canvas unavailable');
  context.fillStyle = '#fffdf7';
  context.fillRect(0, 0, card.width, card.height);
  context.drawImage(source, x * scaleX, y * scaleY, side * scaleX, side * scaleY, border, border, imageSide, imageSide);
  return card;
}

export function GalleryPhotoCapture({ capture }: { capture: RefObject<CapturePhoto | null> }) {
  const renderer = useThree((state) => state.gl);
  const get = useThree((state) => state.get);
  useLayoutEffect(() => {
    let cancelFrame: (() => void) | undefined;
    capture.current = () => new Promise<Blob>((resolve, reject) => {
      const unsubscribe = addAfterEffect(() => {
        unsubscribe();
        cancelFrame = undefined;
        try {
          if (renderer.getContext().isContextLost()) {
            reject(new Error('WebGL context lost'));
            return;
          }
          // Read the current frame before the browser clears the drawing buffer.
          const { width, height } = get().size;
          if (width <= 0 || height <= 0) throw new Error('Photo viewport unavailable');
          framePhoto(renderer.domElement, width, height).toBlob((blob) => {
            if (blob) resolve(blob);
            else reject(new Error('Photo encoding failed'));
          }, 'image/png');
        } catch (error) {
          reject(error);
        }
      });
      cancelFrame = () => {
        unsubscribe();
        reject(new Error('Gallery closed'));
      };
    });
    return () => {
      capture.current = null;
      cancelFrame?.();
    };
  }, [capture, get, renderer]);
  return null;
}

export function CameraIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3 7h4l2-3h6l2 3h4a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1Z" />
      <circle cx="12" cy="13" r="3.5" />
    </svg>
  );
}

function PhotoPrint({ src, alt }: { src: string; alt: string }) {
  const [ready, setReady] = useState(false);
  return (
    <div className="gallery-photo-print" data-ready={ready}>
      <div className="gallery-photo-paper">
        <img className="gallery-photo-preview" src={src} alt={alt} onLoad={() => setReady(true)} />
      </div>
    </div>
  );
}

function photoShareUnavailableMessage() {
  if (!window.isSecureContext) {
    return '이 주소에서는 기기 공유창을 열 수 없어요. 전시관의 HTTPS 주소에서 다시 시도해 주세요.';
  }
  if (window.self !== window.top) {
    return '이 미리보기에서는 기기 공유창을 열 수 없어요. 브라우저에서 전시관을 직접 열어 주세요.';
  }
  return '현재 브라우저에서 사진 파일을 기기 공유창으로 보낼 수 없어요. 저장한 사진을 원하는 앱에서 첨부할 수 있어요.';
}

function PhotoShareOptions({ photo, onClose }: { photo: CapturedPhoto; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [copying, setCopying] = useState(false);
  const [status, setStatus] = useState('');
  const canCopy = typeof ClipboardItem !== 'undefined' && !!navigator.clipboard?.write;

  useLayoutEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);

  async function copy() {
    setCopying(true);
    setStatus('');
    try {
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': photo.file })]);
      setStatus('사진을 복사했어요.');
    } catch {
      setStatus('사진을 복사하지 못했어요. PNG 저장을 이용해 주세요.');
    } finally {
      setCopying(false);
    }
  }

  return (
    <dialog ref={dialog} className="gallery-camera gallery-photo-share" aria-labelledby="gallery-share-title"
      onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}
      onCancel={(event) => { event.preventDefault(); onClose(); }}>
      <section className="gallery-camera-panel">
        <header>
          <h2 id="gallery-share-title">사진 공유</h2>
          <button type="button" className="gallery-camera-close" aria-label="공유창 닫기" onClick={onClose}>×</button>
        </header>
        <p className="gallery-camera-status">{photoShareUnavailableMessage()}</p>
        <div className="gallery-photo-share-actions">
          {canCopy && <button type="button" onClick={copy} disabled={copying}>사진 복사</button>}
          <a className="gallery-camera-primary" href={photo.url} download={photo.file.name}>PNG 저장</a>
        </div>
        {status && <p className="gallery-camera-status" role="status">{status}</p>}
      </section>
    </dialog>
  );
}

export default function GalleryCamera({ pose, onPose, zoomPercent, onZoomPercent, capture, onClose }: {
  pose: PhotoPose;
  onPose: (pose: PhotoPose) => void;
  zoomPercent: number;
  onZoomPercent: (percent: number) => void;
  capture: RefObject<CapturePhoto | null>;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const viewfinder = useRef<HTMLDivElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const [photo, setPhoto] = useState<CapturedPhoto | null>(null);
  const [busy, setBusy] = useState(false);
  const [showShareOptions, setShowShareOptions] = useState(false);
  const [status, setStatus] = useState('');

  useLayoutEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);
  useLayoutEffect(() => {
    const frame = viewfinder.current;
    const viewport = frame?.parentElement;
    if (!frame || !viewport) return;

    const update = (width: number, height: number) => {
      const { x, y, side } = galleryPhotoFrame(width, height);
      frame.style.left = `${x}px`;
      frame.style.top = `${y}px`;
      frame.style.width = frame.style.height = `${side}px`;
    };

    const { width, height } = viewport.getBoundingClientRect();
    update(width, height);
    const observer = new ResizeObserver(([{ contentRect }]) => {
      update(contentRect.width, contentRect.height);
    });
    observer.observe(viewport);
    return () => observer.disconnect();
  }, []);
  useLayoutEffect(() => {
    heading.current?.focus();
  }, [photo]);
  useEffect(() => {
    if (photo) return () => URL.revokeObjectURL(photo.url);
  }, [photo]);

  function close() {
    dialog.current?.close();
    onClose();
  }

  async function shoot() {
    const takePhoto = capture.current;
    if (!takePhoto) {
      setStatus('갤러리를 불러오는 중이에요. 잠시 후 다시 촬영해 주세요.');
      return;
    }
    setStatus('');
    setBusy(true);
    try {
      const flash = window.matchMedia('(prefers-reduced-motion: reduce)').matches
        ? null
        : viewfinder.current?.animate([
            { backgroundColor: 'transparent' },
            { backgroundColor: '#fffdf3dc', offset: .16 },
            { backgroundColor: 'transparent' },
          ], { duration: 175 });
      const [blob] = await Promise.all([takePhoto(), flash?.finished]);
      if (!dialog.current?.open) return;
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
      const file = new File([blob], `room428-${timestamp}.png`, { type: 'image/png' });
      setPhoto({ file, url: URL.createObjectURL(file) });
    } catch {
      if (dialog.current?.open) setStatus('사진을 찍지 못했어요. 다시 시도해 주세요.');
    } finally {
      if (dialog.current?.open) setBusy(false);
    }
  }

  async function share() {
    if (!photo) return;
    try {
      const data = { files: [photo.file] };
      if (!navigator.share || navigator.canShare?.(data) === false) {
        setShowShareOptions(true);
        return;
      }
      setBusy(true);
      await navigator.share(data);
    } catch (error) {
      if (!(error instanceof DOMException && error.name === 'AbortError')) {
        setShowShareOptions(true);
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div ref={viewfinder} className="gallery-photo-viewfinder" hidden={!!photo} aria-hidden="true" />
      <dialog ref={dialog} className="gallery-camera" data-preview={!!photo} aria-labelledby="gallery-camera-title"
        onClick={(event) => { if (photo && event.target === event.currentTarget) close(); }}
        onCancel={(event) => { event.preventDefault(); close(); }}>
        <section className="gallery-camera-panel">
          {photo ? (
            <>
              <h2 ref={heading} id="gallery-camera-title" className="gallery-photo-title" tabIndex={-1}>촬영한 사진</h2>
              <PhotoPrint src={photo.url} alt={`갤러리에서 촬영한 ${photoPoses[pose].label} 포즈`} />
              <div className="gallery-camera-actions">
                <button type="button" onClick={() => { setPhoto(null); setStatus(''); }} disabled={busy}>다시 찍기</button>
                <a href={photo.url} download={photo.file.name}>저장</a>
                <button type="button" className="gallery-camera-primary" onClick={share} disabled={busy}>공유</button>
              </div>
            </>
          ) : (
            <>
              <header>
                <h2 ref={heading} id="gallery-camera-title" tabIndex={-1}>포즈 선택</h2>
                <button type="button" className="gallery-camera-close" aria-label="카메라 닫기" onClick={close}>×</button>
              </header>
              <div className="gallery-camera-poses" role="group" aria-label="촬영 포즈">
                {(Object.keys(photoPoses) as PhotoPose[]).map((id) => (
                  <button key={id} type="button" aria-pressed={pose === id} disabled={busy} onClick={() => onPose(id)}>
                    {photoPoses[id].label}
                  </button>
                ))}
              </div>
              <div className="gallery-camera-shoot">
                <label className="gallery-camera-zoom">
                  <span>줌 <small>{zoomPercent}%</small></span>
                  <input type="range" min={PHOTO_MIN_ZOOM} max={PHOTO_MAX_ZOOM} step={5} value={zoomPercent}
                    onChange={(event) => onZoomPercent(event.currentTarget.valueAsNumber)}
                    aria-label="촬영 확대·축소" aria-valuetext={`${zoomPercent}%`} disabled={busy} />
                </label>
                <button type="button" className="gallery-camera-primary" onClick={shoot} disabled={busy}>
                  <CameraIcon /> {busy ? '촬영 중…' : '사진 찍기'}
                </button>
              </div>
            </>
          )}
          {status && <p className="gallery-camera-status" role="status">{status}</p>}
        </section>
      </dialog>
      {photo && showShareOptions && <PhotoShareOptions photo={photo} onClose={() => setShowShareOptions(false)} />}
    </>
  );
}
