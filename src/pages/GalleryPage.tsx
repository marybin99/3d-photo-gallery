import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import Gallery from '../features/gallery/components/Gallery';
import AvatarPicker from '../features/gallery/components/AvatarPicker';
import { loadAvatar, saveAvatar, type AvatarChoice } from '../features/gallery/avatar';
import { followCameraPosition, GALLERY_FOV } from '../features/gallery/camera';
import GalleryCamera, {
  CameraIcon,
  GalleryPhotoCapture,
  type CapturePhoto,
} from '../features/gallery/components/GalleryCamera';
import type { PhotoPose } from '../features/gallery/photoPoses';
import { encoreSeat, encoreStandZ, isNearEncoreSofa } from '../features/gallery/encoreLayout';
import { artworkSlots } from '../features/artworks/artworkSlots';
import ArtworkDetailImage from '../features/artworks/components/ArtworkDetailImage';
import type { Artwork } from '../features/artworks/types';
import {
  areaAt,
  BOOK,
  createGalleryLayout,
  lobbyStoneStack,
  reconcileGalleryPose,
  SPAWN,
} from '../features/gallery/layout';
import type { Pose } from '../features/gallery/types';
import { supabase } from '../shared/lib/supabase';
import Guestbook from '../features/guestbook/components/Guestbook';
import MobileControls from '../features/gallery/components/MobileControls';
import ControlsGuide from '../features/gallery/components/ControlsGuide';
import WishDialog from '../features/gallery/components/WishDialog';
import { useArtworkCatalog } from '../features/artworks/useArtworkCatalog';
import { useRoomNames } from '../features/rooms/useRoomNames';
import { roomName } from '../features/rooms/roomModel';
import MiniMap from '../features/gallery/components/MiniMap';
import YouTubePlayer from '../features/youtube/components/YouTubePlayer';
import MusicControls from '../features/music/components/MusicControls';
import { useMusicTracks } from '../features/music/useMusicTracks';

const SNOW_PREFERENCE = 'gallery-lobby-snow';
const MOBILE_RENDERING = '(max-width: 680px), (any-pointer: coarse)';

function initialSnowEnabled() {
  try {
    const saved = localStorage.getItem(SNOW_PREFERENCE);
    if (saved === 'on' || saved === 'off') return saved === 'on';
  } catch {
    // The toggle still works when browser storage is unavailable.
  }
  return !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export default function GalleryPage() {
  const [avatar, setAvatar] = useState(loadAvatar);
  const [editingAvatar, setEditingAvatar] = useState(false);
  const choosingAvatar = !avatar || editingAvatar;
  const rooms = useRoomNames(supabase);
  const roomKey = rooms.ids.join(',');
  const slots = useMemo(() => artworkSlots(roomKey.split(',')), [roomKey]);
  const openKey = rooms.openIds.join(',');
  const layout = useMemo(
    () =>
      createGalleryLayout(
        roomKey.split(','),
        roomKey.split(',').filter((id) => !openKey.split(',').includes(id)),
      ),
    [roomKey, openKey],
  );
  const openSlots = useMemo(
    () => slots.filter((slot) => openKey.split(',').includes(slot.zone)),
    [slots, openKey],
  );
  const [pose, setPose] = useState<Pose>({ ...SPAWN });
  const poseRef = useRef<Pose>({ ...SPAWN });
  const [seated, setSeated] = useState(false);
  const movePlayer = useCallback((next: Pose, sitting = false) => {
    poseRef.current = next;
    setPose({ ...next });
    setSeated(sitting);
  }, []);
  const currentArea = areaAt(pose.x, pose.z, layout);
  const currentOpenRoomId = rooms.openIds.includes(currentArea.id)
    ? currentArea.id
    : null;
  const currentRoomSlots = useMemo(
    () => openSlots.filter((slot) => slot.zone === currentOpenRoomId),
    [openSlots, currentOpenRoomId],
  );
  const catalog = useArtworkCatalog(currentRoomSlots);
  const visibleArtworks = useMemo(() => {
    const openSlotIds = new Set(openSlots.map((slot) => slot.id));
    return catalog.visitedItems.filter((art) =>
      openSlotIds.has(art.id) && (!art.youtubeId || art.zone === currentOpenRoomId),
    );
  }, [catalog.visitedItems, currentOpenRoomId, openSlots]);
  const previousLayout = useRef(layout);
  useEffect(() => {
    const previous = previousLayout.current;
    previousLayout.current = layout;
    if (previous === layout || seated) return;
    const next = reconcileGalleryPose(poseRef.current, previous, layout);
    if (next !== poseRef.current) movePlayer(next);
  }, [layout, movePlayer, seated]);
  const mobileInput = useRef({ forward: 0, right: 0 });
  const videoPositions = useRef(new Map<string, number>()).current;
  const musicTracks = useMusicTracks(avatar ? supabase : null);
  const [selected, setSelected] = useState<Artwork | null>(null);
  const [guestbook, setGuestbook] = useState(false);
  const openGuestbook = useCallback(() => setGuestbook(true), []);
  const [wishDialog, setWishDialog] = useState<{ entryId?: string } | null>(null);
  const wishOpen = wishDialog !== null;
  const selectArtwork = useCallback(
    (art: Artwork) => {
      if (openKey.split(',').includes(art.zone)) setSelected(art);
    },
    [openKey],
  );
  useEffect(() => {
    setSelected((art) =>
      art && openSlots.some((slot) => slot.id === art.id) ? art : null,
    );
  }, [openSlots]);
  const [showControls, setShowControls] = useState(false);
  const openWish = useCallback((entryId?: string) => {
    setShowControls(false);
    setWishDialog({ entryId });
  }, []);
  const [photoPose, setPhotoPose] = useState<PhotoPose | null>(null);
  const [photoZoomPercent, setPhotoZoomPercent] = useState(100);
  const cameraOpen = photoPose !== null;
  const capturePhoto = useRef<CapturePhoto | null>(null);
  const galleryView = useRef<HTMLDivElement>(null);
  const closeWish = () => {
    setWishDialog(null);
    galleryView.current?.focus({ preventScroll: true });
  };
  const closeGuide = () => {
    setShowControls(false);
    galleryView.current?.focus({ preventScroll: true });
  };
  const enterGallery = (choice: AvatarChoice) => {
    saveAvatar(choice);
    setAvatar(choice);
    setEditingAvatar(false);
  };
  useEffect(() => {
    if (!choosingAvatar) galleryView.current?.focus({ preventScroll: true });
  }, [choosingAvatar]);
  const [minimap, setMinimap] = useState(true);
  const [mobileRendering, setMobileRendering] = useState(
    () => window.matchMedia(MOBILE_RENDERING).matches,
  );
  useEffect(() => {
    const media = window.matchMedia(MOBILE_RENDERING);
    const update = () => setMobileRendering(media.matches);
    media.addEventListener('change', update);
    update();
    return () => media.removeEventListener('change', update);
  }, []);
  const [snowEnabled, setSnowEnabled] = useState(initialSnowEnabled);
  const toggleSnow = () => {
    const next = !snowEnabled;
    setSnowEnabled(next);
    try {
      localStorage.setItem(SNOW_PREFERENCE, next ? 'on' : 'off');
    } catch {
      // Keep the current view usable without storage.
    }
  };
  const snowToggleLabel = snowEnabled ? '눈 효과 끄기' : '눈 효과 켜기';
  const paused = choosingAvatar || selected !== null || guestbook || wishOpen || cameraOpen;
  const nearBook = Math.hypot(pose.x - BOOK.x, pose.z - BOOK.z) < 3.2;
  const nearSofa = isNearEncoreSofa(pose.x, pose.z);
  const nearStone = Math.hypot(pose.x - lobbyStoneStack.x, pose.z - lobbyStoneStack.z) <= 1.6;
  const standUp = useCallback(() => {
    movePlayer({ x: encoreSeat.x, z: encoreStandZ, yaw: encoreSeat.yaw });
  }, [movePlayer]);
  const toggleSeat = useCallback(() => {
    if (seated) {
      standUp();
    } else if (isNearEncoreSofa(poseRef.current.x, poseRef.current.z)) {
      const { x, z, yaw } = encoreSeat;
      movePlayer({ x, z, yaw }, true);
    }
    galleryView.current?.focus({ preventScroll: true });
  }, [movePlayer, seated, standUp]);
  const interaction = seated || nearSofa ? toggleSeat : nearStone ? openWish : nearBook ? openGuestbook : null;
  useEffect(() => {
    const interact = (event: KeyboardEvent) => {
      if (
        paused ||
        !interaction ||
        event.repeat ||
        event.ctrlKey ||
        event.metaKey ||
        event.altKey
      )
        return;
      if (
        event.target instanceof HTMLElement &&
        event.target.closest(
          'input, textarea, select, button, [contenteditable]',
        )
      )
        return;
      if (event.key.toLowerCase() === 'e') {
        event.preventDefault();
        interaction();
      }
    };
    window.addEventListener('keydown', interact);
    return () => window.removeEventListener('keydown', interact);
  }, [paused, interaction]);
  useEffect(() => {
    mobileInput.current = { forward: 0, right: 0 };
    const close = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !choosingAvatar && !cameraOpen && !wishOpen) {
        setSelected(null);
        setGuestbook(false);
        setShowControls(false);
        galleryView.current?.focus({ preventScroll: true });
      }
    };
    window.addEventListener('keydown', close);
    return () => window.removeEventListener('keydown', close);
  }, [choosingAvatar, paused, cameraOpen, wishOpen]);
  if (!avatar) {
    return (
      <main>
        <AvatarPicker initial={null} onConfirm={enterGallery} />
      </main>
    );
  }
  return (
    <main>
      <div
        className="gallery-view"
        data-camera-open={cameraOpen}
        data-expanded-wing={rooms.ids.length > 3}
        ref={galleryView}
        tabIndex={-1}
      >
        <Canvas
          className="gallery-canvas"
          shadows
          gl={{ alpha: true }}
          style={{ isolation: 'isolate' }}
          dpr={[1, mobileRendering ? 1.25 : 1.7]}
          camera={{ position: followCameraPosition(SPAWN), fov: GALLERY_FOV }}
        >
          <Suspense fallback={null}>
            <Gallery
              avatar={avatar}
              artworks={visibleArtworks}
              roomNames={rooms.names}
              entranceColors={rooms.entranceColors}
              signTextColors={rooms.signTextColors}
              snowEnabled={snowEnabled}
              mobileRendering={mobileRendering}
              slots={slots}
              layout={layout}
              onSelect={selectArtwork}
              onGuestbook={openGuestbook}
              onWish={openWish}
              showWishBubble={currentArea.id === 'LOBBY' && !showControls}
              pose={poseRef}
              onPose={setPose}
              mobileInput={mobileInput}
              paused={paused}
              seated={seated}
              photoPose={photoPose}
              photoZoom={photoZoomPercent / 100}
              videoRoomId={paused ? null : currentOpenRoomId}
              videoPositions={videoPositions}
            />
            <GalleryPhotoCapture capture={capturePhoto} />
          </Suspense>
        </Canvas>
        <div className="top-left">
          <div className="brand">
            ROOM 428
            <small>ONLINE EXHIBITION</small>
          </div>
          {musicTracks.length > 0 && <MusicControls tracks={musicTracks} />}
          <button
            type="button"
            className="snow-toggle text-btn"
            aria-pressed={snowEnabled}
            aria-label={snowToggleLabel}
            title={snowToggleLabel}
            onClick={toggleSnow}
          >
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M12 2v20M3.34 7l17.32 10M3.34 17 20.66 7M9 4l3 3 3-3m-6 16 3-3 3 3M3.6 10.7l4.1-1.1-1.1-4.1m10.8 13-1.1-4.1 4.1-1.1M6.6 18.5l1.1-4.1-4.1-1.1m16.8-2.6-4.1-1.1 1.1-4.1" />
              {!snowEnabled && (
                <>
                  <path d="m3 3 18 18" stroke="#fffdf3" strokeWidth="4" />
                  <path d="m3 3 18 18" />
                </>
              )}
            </svg>
          </button>
          <button
            type="button"
            className="gallery-camera-open text-btn"
            aria-haspopup="dialog"
            disabled={paused}
            onClick={() => {
              if (seated) standUp();
              setShowControls(false);
              setPhotoZoomPercent(100);
              setPhotoPose('fist-front');
            }}
          >
            <CameraIcon /> 카메라
          </button>
        </div>
        {(rooms.loading ||
          rooms.error ||
          catalog.loading ||
          catalog.error ||
          (currentOpenRoomId && catalog.items.length === 0) ||
          rooms.openIds.length === 0) && (
          <div
            className="catalog-status"
            role={rooms.error || catalog.error ? 'alert' : 'status'}
          >
            {rooms.error ||
              catalog.error ||
              (rooms.loading
                ? '전시실 오픈 정보를 확인하는 중…'
                : catalog.loading
                  ? '전시 작품을 불러오는 중…'
                  : rooms.openIds.length === 0
                    ? '새로운 전시를 준비하고 있습니다.'
                    : '아직 공개된 작품이 없습니다.')}
            {(rooms.error || catalog.error) && (
              <button
                onClick={() => {
                  if (rooms.error) void rooms.reload();
                  if (catalog.error) void catalog.reload();
                }}
              >
                다시 시도
              </button>
            )}
          </div>
        )}
        <div className="map-controls">
          {minimap && (
            <MiniMap pose={pose} names={rooms.names} layout={layout} />
          )}
          <div className="map-actions">
            <button
              type="button"
              className="map-toggle"
              onClick={() => {
                setShowControls(false);
                setEditingAvatar(true);
              }}
            >
              캐릭터 변경
            </button>
            <button
              className="map-toggle"
              onClick={() => setMinimap((v) => !v)}
            >
              {minimap ? '지도 숨기기' : '미니맵 보기'}
            </button>
          </div>
        </div>
        <div className="bottom-left">
          <div className="guide-anchor">
            <button
              aria-expanded={showControls}
              aria-controls="compact-controls"
              onClick={() => {
                setShowControls((open) => !open);
                galleryView.current?.focus({ preventScroll: true });
              }}
            >
              ⓘ 조작 안내
            </button>
            {showControls && !selected && !guestbook && (
              <ControlsGuide variant="compact" onClose={closeGuide} />
            )}
          </div>
          <label className="room-navigation">
            <span className="room-navigation-label">전시실 이동</span>
            <select
              value={currentArea.id}
              disabled={paused || rooms.openIds.length === 0}
              onChange={(event) => {
                const id = event.target.value;
                if (!rooms.openIds.includes(id)) return;
                const area = layout.areas.find((area) => area.id === id);
                if (area) {
                  movePlayer({ x: area.x, z: area.z + 3, yaw: 0 });
                }
              }}
            >
              <option value="LOBBY" disabled hidden>
                {roomName('LOBBY', rooms.names)}
              </option>
              {currentArea.id === 'CORRIDOR' && (
                <option value="CORRIDOR" disabled>
                  {roomName('CORRIDOR', rooms.names)}
                </option>
              )}
              {rooms.ids.map((id) => (
                <option
                  key={id}
                  value={id}
                  disabled={!rooms.openIds.includes(id)}
                >
                  {roomName(id, rooms.names)}
                  {rooms.openIds.includes(id) ? '' : ' · 준비 중'}
                </option>
              ))}
            </select>
          </label>
          <button onClick={() => movePlayer({ ...SPAWN })}>⌂ 로비로 이동</button>
          {!paused && !showControls && interaction && (
            <div className="gallery-interactions">
              <button
                type="button"
                className="gallery-interact"
                aria-haspopup={interaction === toggleSeat ? undefined : 'dialog'}
                onClick={() => interaction()}
              >
                <span>{interaction === toggleSeat ? '소파' : nearStone ? '돌탑' : '펼쳐진 방명록'}</span>
                {interaction === toggleSeat ? (seated ? '일어나기' : '앉기') : nearStone ? '소원 적기' : '책 열기'} <kbd>E</kbd>
              </button>
            </div>
          )}
        </div>
        <MobileControls input={mobileInput} disabled={paused || seated} />
        {selected && (
          <div className="overlay" onMouseDown={() => setSelected(null)}>
            <section
              className="panel art-detail"
              onMouseDown={(e) => e.stopPropagation()}
              role="dialog"
              aria-modal="true"
              aria-label={selected.title || '작품 상세'}
            >
              <button
                className="close"
                onClick={() => setSelected(null)}
                aria-label="닫기"
              >
                ×
              </button>
              {selected.youtubeId && selected.zone === currentOpenRoomId ? (
                <YouTubePlayer
                  artworkId={selected.id}
                  videoId={selected.youtubeId}
                  title={selected.title || '제목 없는 영상'}
                  positions={videoPositions}
                />
              ) : (
                <ArtworkDetailImage key={selected.image} artwork={selected} loadImage={catalog.loadDetailImage} />
              )}
              <span className="eyebrow">
                ARTWORK {selected.id} / {roomName(selected.zone, rooms.names)}
              </span>
              {selected.title && <h2>{selected.title}</h2>}
              <p>{selected.description}</p>
            </section>
          </div>
        )}
        {guestbook && <Guestbook onClose={() => setGuestbook(false)} />}
        {wishDialog && <WishDialog entryId={wishDialog.entryId} onClose={closeWish} />}
        {photoPose && (
          <GalleryCamera
            pose={photoPose}
            onPose={setPhotoPose}
            zoomPercent={photoZoomPercent}
            onZoomPercent={setPhotoZoomPercent}
            capture={capturePhoto}
            onClose={() => {
              setPhotoPose(null);
              galleryView.current?.focus({ preventScroll: true });
            }}
          />
        )}
      </div>
      {editingAvatar && (
        <AvatarPicker
          initial={avatar}
          onConfirm={enterGallery}
          onCancel={() => setEditingAvatar(false)}
        />
      )}
    </main>
  );
}
