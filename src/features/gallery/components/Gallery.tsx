import { useFrame, useThree } from '@react-three/fiber';
import { Html, Text } from '@react-three/drei';
import { memo, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import type { Artwork } from '../../artworks/types';
import ArtworkImage from '../../artworks/components/ArtworkImage';
import { artworkFrameSize } from '../../artworks/frameSize';
import YouTubePlayer from '../../youtube/components/YouTubePlayer';
import ClosedRoomCurtain from './ClosedRoomCurtain';
import EncorePhotoZone from './EncorePhotoZone';
import LobbyChristmas from './LobbyChristmas';
import LobbyHamster from './LobbyHamster';
import LobbySnow from './LobbySnow';
import WishBubble from './WishBubble';
import { fillArtworkSlots } from '../../artworks/artworkModel';
import { roomName } from '../../rooms/roomModel';
import type { RoomNames } from '../../rooms/types';
import {
  DEFAULT_ENTRANCE_COLOR,
  DEFAULT_FRAME_COLOR,
  DEFAULT_SIGN_TEXT_COLOR,
} from '../../../shared/lib/galleryColors';
import {
  moveAndSlide,
  SPAWN,
  BOOK,
  areaAt,
  desk,
} from '../layout';
import Character from './Character';
import type { AvatarChoice } from '../avatar';
import GalleryFox from './GalleryFox';
import { FOX_BODY_SIZE } from '../foxPatrol';
import { companionViewObstacles } from '../companionInteraction';
import { HAMSTER_COLLISION_SIZE, HAMSTER_PATCH, HAMSTER_START } from '../hamsterRoam';
import type { PetTarget } from './usePetInteraction';
import { updateCharacterMotion } from '../locomotion';
import { encoreSeat } from '../encoreLayout';
import type { PhotoPose } from '../photoPoses';
import type { Barrier, CharacterMotion, GalleryLayout, MovementInput, Pose } from '../types';
import {
  bindMouseLook,
  DEFAULT_PITCH,
  mouseLook,
  movementDelta,
} from '../controls';
import {
  followCameraPosition,
  FOLLOW_DISTANCE,
  CAMERA_LOOK_HEIGHT,
  GALLERY_FOV,
  galleryPhotoFieldOfView,
  galleryPhotoFrame,
  lobbyFieldOfView,
} from '../camera';

function useKeyboard(enabled: boolean) {
  const keys = useRef(new Set<string>());
  useEffect(() => {
    const keyState = keys.current;
    keyState.clear();
    if (!enabled) return;
    const down = (event: KeyboardEvent) => {
      const target = event.target;
      if (
        target instanceof HTMLElement &&
        target.closest('input, textarea, select, button, [contenteditable]')
      )
        return;
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      const key = event.key.toLowerCase();
      if (
        ![
          'w',
          'a',
          's',
          'd',
          'arrowup',
          'arrowdown',
          'arrowleft',
          'arrowright',
        ].includes(key)
      )
        return;
      event.preventDefault();
      keyState.add(key);
    };
    const up = (event: KeyboardEvent) =>
      keyState.delete(event.key.toLowerCase());
    const blur = () => keyState.clear();
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', blur);
    document.addEventListener('visibilitychange', blur);
    return () => {
      keyState.clear();
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', blur);
      document.removeEventListener('visibilitychange', blur);
    };
  }, [enabled]);
  return keys;
}
function Wall({
  position,
  args,
  color = '#f3eee5',
}: {
  position: [number, number, number];
  args: [number, number, number];
  color?: string;
}) {
  return (
    <mesh position={position} receiveShadow castShadow>
      <boxGeometry args={args} />
      <meshStandardMaterial color={color} roughness={0.95} />
    </mesh>
  );
}
const ImageFrame = memo(function ImageFrame({
  art,
  onSelect,
  playing,
  videoPositions,
}: {
  art: Artwork;
  onSelect: (a: Artwork) => void;
  playing: boolean;
  videoPositions: Map<string, number>;
}) {
  const isVideo = !!art.youtubeId;
  const [photo, setPhoto] = useState<{ url: string; aspect: number }>();
  const receiveAspect = useCallback((aspect: number) => setPhoto({ url: art.image, aspect }), [art.image]);
  const fitPhoto = !isVideo && art.fitFrameToImage;
  const frame = artworkFrameSize(isVideo, fitPhoto && photo?.url === art.image ? photo.aspect : undefined);
  return (
    <group
      position={art.position}
      rotation={[0, art.rotation, 0]}
      scale={1.4}
      onClick={
        art.image
          ? (event) => {
              event.stopPropagation();
              onSelect(art);
            }
          : undefined
      }
      onPointerOver={() =>
        (document.body.style.cursor = art.image ? 'pointer' : 'auto')
      }
      onPointerOut={() => (document.body.style.cursor = 'auto')}
    >
      <mesh position={[0, 0, 0]} castShadow>
        <boxGeometry args={[frame.width, frame.height, 0.11]} />
        <meshStandardMaterial
          color={art.frameColor ?? DEFAULT_FRAME_COLOR}
          roughness={0.65}
        />
      </mesh>
      <mesh position={[0, 0, 0.064]}>
        <planeGeometry args={[frame.matWidth, frame.matHeight]} />
        <meshBasicMaterial color="#fdfbf8" />
      </mesh>
      {art.image && (
        <ArtworkImage
          url={art.image}
          width={frame.imageWidth}
          height={frame.imageHeight}
          onAspect={fitPhoto ? receiveAspect : undefined}
        />
      )}
      {art.youtubeId && !playing && (
        <Text position={[0, 0, 0.09]} fontSize={0.3} color="white">
          ▶
        </Text>
      )}
      {/* Blend the video through a depth-tested opening in the canvas so the
          character and other foreground geometry remain in front of it. */}
      {art.youtubeId && playing && (
        <Html
          transform
          position={[0, 0, 0.1]}
          distanceFactor={1.0875}
          pointerEvents="none"
          occlude="blending"
          zIndexRange={[2, 0]}
        >
          <div className="artwork-video-screen">
            <YouTubePlayer
              artworkId={art.id}
              videoId={art.youtubeId}
              title={art.title || '제목 없는 영상'}
              positions={videoPositions}
              controls={false}
            />
          </div>
        </Html>
      )}
      {art.title && (
        <>
          <mesh position={[0, frame.labelY, 0.08]}>
            <planeGeometry args={[1.35, 0.25]} />
            <meshBasicMaterial color="#f8f5ed" />
          </mesh>
          <Text
            fontSize={0.115}
            anchorX="center"
            color="#51483e"
            position={[0, frame.labelY, 0.09]}
          >
            {art.title}
          </Text>
        </>
      )}
      {art.wall === 'front' && (
        <spotLight
          position={[0, 2, 1.8]}
          angle={0.5}
          penumbra={0.9}
          intensity={3.4}
          distance={5}
          color="#ffe8d0"
          target-position={[0, 0, 0]}
        />
      )}
    </group>
  );
});
function Player({
  avatar,
  pose,
  onPose,
  mobileInput,
  paused,
  seated,
  photoPose,
  photoZoom,
  layout,
  foxBody,
  hamsterBody,
}: {
  avatar: AvatarChoice;
  pose: React.RefObject<Pose>;
  onPose: (p: Pose) => void;
  mobileInput: React.RefObject<MovementInput>;
  paused: boolean;
  seated: boolean;
  photoPose: PhotoPose | null;
  photoZoom: number;
  layout: GalleryLayout;
  foxBody: React.RefObject<Barrier>;
  hamsterBody: React.RefObject<Barrier>;
}) {
  const body = useRef<THREE.Group>(null);
  const motion = useRef<CharacterMotion>({
    speed: 0,
    distance: 0,
    facing: SPAWN.yaw,
  });
  const velocity = useRef({ x: 0, z: 0 });
  const lastPose = useRef(pose.current);
  const cameraReady = useRef(false);
  const { camera, gl, events, size } = useThree();
  const lobbyFov = lobbyFieldOfView(size.width / Math.max(1, size.height));
  const photoFrame = useMemo(
    () => galleryPhotoFrame(size.width, size.height),
    [size.width, size.height],
  );
  const lookSurface =
    events.connected instanceof HTMLElement
      ? events.connected
      : (gl.domElement.parentElement ?? gl.domElement);
  const pitch = useRef(DEFAULT_PITCH);
  const zoom = useRef(1);
  const orbit = useRef({
    yaw: pose.current.yaw,
    pitch: DEFAULT_PITCH,
    distance: 0,
  });
  useEffect(() => {
    if (paused) return;
    // HTML video depth blending disables pointer events on the canvas itself.
    // Its stable event container continues receiving drags during playback.
    return bindMouseLook(lookSurface, (dx, dy) => {
      const look = mouseLook(pose.current.yaw, pitch.current, dx, dy);
      pose.current.yaw = look.yaw;
      pitch.current = look.pitch;
    });
  }, [lookSurface, paused, pose]);
  useEffect(() => {
    const onWheel = (event: WheelEvent) => {
      if (paused) return;
      event.preventDefault();
      zoom.current = THREE.MathUtils.clamp(
        zoom.current * Math.exp(event.deltaY * 0.001),
        0.45,
        1.6,
      );
    };
    lookSurface.addEventListener('wheel', onWheel, { passive: false });
    return () => lookSurface.removeEventListener('wheel', onWheel);
  }, [lookSurface, paused]);
  const broadcast = useRef(0);
  const lastPublishedPose = useRef({ ...pose.current });
  const movementEnabled = !paused && !seated;
  const keys = useKeyboard(movementEnabled);
  const target = useMemo(() => new THREE.Vector3(), []);
  const lookAt = useMemo(() => new THREE.Vector3(), []);
  const ray = useMemo(() => new THREE.Ray(), []);
  const hit = useMemo(() => new THREE.Vector3(), []);
  const cameraWalls = useMemo(
    () =>
      layout.obstacles.map(
        (w) =>
          new THREE.Box3(
            new THREE.Vector3(
              w.x - w.width / 2 - 0.2,
              0,
              w.z - w.depth / 2 - 0.2,
            ),
            new THREE.Vector3(
              w.x + w.width / 2 + 0.2,
              (w.height ?? 4.8) + 0.2,
              w.z + w.depth / 2 + 0.2,
            ),
          ),
      ),
    [layout],
  );
  const clearCameraDistance = (maxDistance: number) => {
    let distance = maxDistance;
    for (const box of cameraWalls) {
      if (ray.intersectBox(box, hit))
        distance = Math.min(
          distance,
          Math.max(0.15, ray.origin.distanceTo(hit) - 0.15),
        );
    }
    return distance;
  };
  useFrame((_, delta) => {
    const p = pose.current;
    if (!p) return;
    const d = Math.min(delta, 0.06);
    if (camera instanceof THREE.PerspectiveCamera) {
      const targetFov =
        lobbyFov > GALLERY_FOV && areaAt(p.x, p.z, layout).id === 'LOBBY'
          ? lobbyFov
          : GALLERY_FOV;
      if (photoPose && size.width > 0 && size.height > 0) {
        const photoFov = galleryPhotoFieldOfView(size.height, photoFrame.side);
        const { width, height } = size;
        const offsetX = width / 2 - photoFrame.x - photoFrame.side / 2;
        // Keep the character’s feet near the lower edge as the lens zooms out.
        const floorOffset = (.04 + .36 * (1 - photoZoom)) * photoFrame.side;
        const offsetY = height / 2 - photoFrame.y - photoFrame.side / 2 - floorOffset;
        const view = camera.view;
        if (camera.fov !== photoFov || camera.zoom !== photoZoom || !view?.enabled ||
            view.fullWidth !== width || view.fullHeight !== height ||
            view.offsetX !== offsetX || view.offsetY !== offsetY) {
          camera.fov = photoFov;
          camera.zoom = photoZoom;
          camera.setViewOffset(width, height, offsetX, offsetY, width, height);
        }
      } else if (Math.abs(camera.fov - targetFov) > 0.05 || camera.zoom !== 1 || camera.view?.enabled) {
        camera.fov = THREE.MathUtils.damp(camera.fov, targetFov, 8, d);
        camera.zoom = 1;
        if (camera.view?.enabled) camera.clearViewOffset();
        else camera.updateProjectionMatrix();
      }
    }
    const keyState = keys.current;
    const forward = !movementEnabled
      ? 0
      : THREE.MathUtils.clamp(
          (keyState.has('w') || keyState.has('arrowup') ? 1 : 0) -
            (keyState.has('s') || keyState.has('arrowdown') ? 1 : 0) +
            mobileInput.current.forward,
          -1,
          1,
        );
    const right = !movementEnabled
      ? 0
      : THREE.MathUtils.clamp(
          (keyState.has('d') || keyState.has('arrowright') ? 1 : 0) -
            (keyState.has('a') || keyState.has('arrowleft') ? 1 : 0) +
            mobileInput.current.right,
          -1,
          1,
        );
    const resetCamera = !cameraReady.current || lastPose.current !== p;
    if (resetCamera) {
      lastPose.current = p;
      velocity.current = { x: 0, z: 0 };
      motion.current = { speed: 0, distance: 0, facing: p.yaw };
      pitch.current = DEFAULT_PITCH;
    }
    const desired = movementDelta(p.yaw, forward, right, 3.6);
    const damping = forward || right ? 12 : 20;
    velocity.current.x = !movementEnabled
      ? 0
      : THREE.MathUtils.damp(velocity.current.x, desired.x, damping, d);
    velocity.current.z = !movementEnabled
      ? 0
      : THREE.MathUtils.damp(velocity.current.z, desired.z, damping, d);
    if (Math.hypot(velocity.current.x, velocity.current.z) < 0.015)
      velocity.current = { x: 0, z: 0 };
    const next =
      velocity.current.x || velocity.current.z
        ? moveAndSlide(
            p.x,
            p.z,
            velocity.current.x * d,
            velocity.current.z * d,
            undefined,
            layout,
            foxBody.current,
            hamsterBody.current,
          )
        : p;
    updateCharacterMotion(motion.current, next.x - p.x, next.z - p.z, d);
    p.x = next.x;
    p.z = next.z;
    if (body.current) body.current.position.set(p.x, seated ? encoreSeat.y : 0, p.z);
    if (photoPose) {
      lookAt.set(p.x, .86, p.z);
      ray.origin.copy(lookAt);
      let bestDistance = 0;
      // Turn to a clear side of the character when a wall blocks the view.
      for (const offset of [0, Math.PI / 2, -Math.PI / 2, Math.PI]) {
        const yaw = p.yaw + offset;
        ray.direction.set(Math.sin(yaw), .13, Math.cos(yaw)).normalize();
        const distance = clearCameraDistance(3.65);
        if (distance > bestDistance) {
          bestDistance = distance;
          camera.position.copy(lookAt).addScaledVector(ray.direction, distance);
        }
        if (distance === 3.65) break;
      }
      camera.lookAt(lookAt);
      return;
    }
    const view = orbit.current;
    view.yaw = resetCamera
      ? p.yaw
      : THREE.MathUtils.damp(view.yaw, p.yaw, 22, d);
    view.pitch = resetCamera
      ? pitch.current
      : THREE.MathUtils.damp(view.pitch, pitch.current, 22, d);
    target.set(
      ...followCameraPosition({ x: p.x, z: p.z, yaw: view.yaw }, view.pitch),
    );
    const lookHeight = seated ? CAMERA_LOOK_HEIGHT + 0.1 : CAMERA_LOOK_HEIGHT;
    target.y += lookHeight - CAMERA_LOOK_HEIGHT;
    cameraReady.current = true;
    // Collision shortens the radius without pulling the next frame's orbit off course.
    lookAt.set(p.x, lookHeight, p.z);
    ray.origin.copy(lookAt);
    ray.direction.copy(target).sub(lookAt).normalize();
    const distance = clearCameraDistance(target.distanceTo(lookAt));
    const zoomedDistance = Math.min(distance, FOLLOW_DISTANCE * zoom.current);
    view.distance = resetCamera
      ? zoomedDistance
      : Math.min(
          distance,
          THREE.MathUtils.damp(view.distance, zoomedDistance, 14, d),
        );
    camera.position.copy(lookAt).addScaledVector(ray.direction, view.distance);
    camera.lookAt(lookAt);
    broadcast.current += d;
    if (broadcast.current > 0.07) {
      broadcast.current = 0;
      const last = lastPublishedPose.current;
      if (p.x !== last.x || p.z !== last.z || p.yaw !== last.yaw) {
        lastPublishedPose.current = { ...p };
        onPose(lastPublishedPose.current);
      }
    }
  }, -1);
  return (
    <group ref={body} position={[SPAWN.x, 0, SPAWN.z]} scale={0.9}>
      <Character avatar={avatar} motion={motion} photoPose={photoPose} seated={seated} />
    </group>
  );
}

function GuestbookDesk({ onOpen }: { onOpen: () => void }) {
  const bookScale = 0.8;
  const topThickness = 0.16;
  const legHeight = desk.height - topThickness + 0.02;
  const legX = desk.width * 0.30;
  const legZ = desk.depth * 0.23;
  const [hovered, setHovered] = useState(false);
  useEffect(() => {
    if (hovered) document.body.style.cursor = 'pointer';
    return () => {
      if (hovered) document.body.style.cursor = 'auto';
    };
  }, [hovered]);
  return (
    <group position={[BOOK.x, 0, BOOK.z]}>
      <Wall
        position={[0, desk.height - topThickness / 2, 0]}
        args={[desk.width, topThickness, desk.depth]}
        color="#80684f"
      />
      {[-1, 1].flatMap((side) =>
        [-1, 1].map((end) => (
          <Wall
            key={`${side}-${end}`}
            position={[side * legX, legHeight / 2, end * legZ]}
            args={[0.12, legHeight, 0.12]}
            color="#80684f"
          />
        )),
      )}
      <group
        position={[0, desk.height + 0.09 * bookScale, 0]}
        scale={bookScale}
        onClick={(e) => {
          e.stopPropagation();
          onOpen();
        }}
        onPointerOver={(e) => {
          e.stopPropagation();
          setHovered(true);
        }}
        onPointerOut={() => setHovered(false)}
      >
        <mesh position={[0, -0.04, 0]}>
          <boxGeometry args={[1.65, 0.09, 1.06]} />
          <meshStandardMaterial color={hovered ? '#a87b52' : '#624c41'} />
        </mesh>
        {[-1, 1].map((side) => (
          <group
            key={side}
            position={[side * 0.39, 0.025, 0]}
            rotation={[0, 0, side * 0.09]}
          >
            <mesh castShadow>
              <boxGeometry args={[0.77, 0.08, 0.96]} />
              <meshStandardMaterial color={hovered ? '#fff7d9' : '#f5ead2'} />
            </mesh>
            {[0, 1, 2, 3, 4].map((line) => (
              <mesh
                key={line}
                position={[0, 0.045, -0.28 + line * 0.13]}
                rotation={[-Math.PI / 2, 0, 0]}
              >
                <planeGeometry args={[0.5, 0.012]} />
                <meshBasicMaterial color="#b4a18a" />
              </mesh>
            ))}
          </group>
        ))}
        <mesh position={[0.64, 0.12, 0.1]} rotation={[0, 0.3, 0.3]}>
          <boxGeometry args={[0.025, 0.025, 0.55]} />
          <meshStandardMaterial color="#57483e" />
        </mesh>
      </group>
      <Text position={[0, 2.35, 0]} fontSize={0.22} color="#655143">
        GUESTBOOK
      </Text>
      <Text position={[0, 2.03, 0]} fontSize={0.13} color="#796955">
        CLICK THE OPEN BOOK
      </Text>
      <pointLight
        position={[0, 2.8, 0]}
        intensity={3}
        distance={5}
        color="#ffe1b0"
      />
    </group>
  );
}
function Doorway({
  position,
  rotation = 0,
  label,
  returnLabel,
  closed,
  color = DEFAULT_ENTRANCE_COLOR,
  signTextColor = DEFAULT_SIGN_TEXT_COLOR,
}: {
  position: [number, number, number];
  rotation?: number;
  label: string;
  returnLabel: string;
  closed: boolean;
  color?: string;
  signTextColor?: string;
}) {
  return (
    <group position={position} rotation={[0, rotation, 0]}>
      {closed && <ClosedRoomCurtain />}
      <Wall position={[-2.05, 2, 0]} args={[0.16, 4, 0.42]} color={color} />
      <Wall position={[2.05, 2, 0]} args={[0.16, 4, 0.42]} color={color} />
      <Wall position={[0, 4.35, 0]} args={[4.3, 0.9, 0.42]} color={color} />
      <Text
        position={[0, 4.32, 0.24]}
        fontSize={0.28}
        fontWeight={600}
        maxWidth={3.6}
        overflowWrap="break-word"
        lineHeight={1.1}
        textAlign="center"
        anchorY="middle"
        color={signTextColor}
      >
        {label}
      </Text>
      <Text
        position={[0, 4.32, -0.24]}
        rotation={[0, Math.PI, 0]}
        fontSize={0.22}
        color={DEFAULT_SIGN_TEXT_COLOR}
      >
        {returnLabel}
      </Text>
    </group>
  );
}
export default function Gallery({
  avatar,
  artworks,
  roomNames,
  entranceColors,
  signTextColors,
  snowEnabled,
  mobileRendering,
  slots,
  onSelect,
  onGuestbook,
  onWish,
  showWishBubble,
  pose,
  onPose,
  mobileInput,
  paused,
  seated,
  photoPose,
  photoZoom,
  videoRoomId,
  videoPositions,
  layout,
}: {
  avatar: AvatarChoice;
  artworks: Artwork[];
  roomNames: RoomNames;
  entranceColors: Record<string, string | undefined>;
  signTextColors: Record<string, string | undefined>;
  snowEnabled: boolean;
  mobileRendering: boolean;
  slots: Artwork[];
  onSelect: (a: Artwork) => void;
  onGuestbook: () => void;
  onWish: (entryId?: string) => void;
  showWishBubble: boolean;
  pose: React.RefObject<Pose>;
  onPose: (p: Pose) => void;
  mobileInput: React.RefObject<MovementInput>;
  paused: boolean;
  seated: boolean;
  photoPose: PhotoPose | null;
  photoZoom: number;
  videoRoomId: string | null;
  videoPositions: Map<string, number>;
  layout: GalleryLayout;
}) {
  const foxBody = useRef<Barrier>({ x: 0, z: 0, width: FOX_BODY_SIZE, depth: FOX_BODY_SIZE });
  const hamsterBody = useRef<Barrier>({
    x: HAMSTER_PATCH.x + HAMSTER_START.x,
    z: HAMSTER_PATCH.z + HAMSTER_START.z,
    width: HAMSTER_COLLISION_SIZE,
    depth: HAMSTER_COLLISION_SIZE,
  });
  const foxShortcut = useRef<PetTarget | null>(null);
  const hamsterShortcut = useRef<PetTarget | null>(null);
  const viewObstacles = useMemo(() => companionViewObstacles(layout), [layout]);
  useEffect(() => {
    if (paused) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() !== 'f' || event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
      if (event.target instanceof HTMLElement && event.target.closest('input, textarea, select, button, [contenteditable]')) return;
      const foxScore = foxShortcut.current?.score() ?? Infinity;
      const hamsterScore = hamsterShortcut.current?.score() ?? Infinity;
      if (!Number.isFinite(Math.min(foxScore, hamsterScore))) return;
      (foxScore <= hamsterScore ? foxShortcut.current : hamsterShortcut.current)?.pet();
      event.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [paused]);
  // Keep the shader light count bounded as the connected wing grows.
  const focusX = Math.round(pose.current.x / 8) * 8;
  const focusZ = Math.round(pose.current.z / 8) * 8;
  const nearbyAreas = useMemo(
    () =>
      new Set(
        layout.areas
          .filter(
            (area) =>
              area.id !== 'CORRIDOR' && !layout.closedRoomIds.includes(area.id),
          )
          .sort(
            (a, b) =>
              Math.hypot(a.x - focusX, a.z - focusZ) -
              Math.hypot(b.x - focusX, b.z - focusZ),
          )
          .slice(0, 4)
          .map((area) => area.id),
      ),
    [layout, focusX, focusZ],
  );
  const visibleDoors = layout.doorways.filter(
    (door) => Math.hypot(door.x - focusX, door.z - focusZ) < 32,
  );
  const nearLobby = Math.hypot(focusX, focusZ - 2) < 32;
  const visibleArtworks = useMemo(
    () =>
      fillArtworkSlots(artworks, slots).filter((art) =>
        nearbyAreas.has(art.zone),
      ),
    [artworks, slots, nearbyAreas],
  );
  const shadowSize = mobileRendering ? 1024 : 2048;
  return (
    <>
      <color attach="background" args={['#e6dfd4']} />
      <ambientLight intensity={1.15} />
      <hemisphereLight args={['#fff6e9', '#a8a39b', 2.2]} />
      <directionalLight
        key={shadowSize}
        position={[3, 18, 6]}
        intensity={2.0}
        castShadow
        shadow-mapSize={[shadowSize, shadowSize]}
        shadow-camera-left={-28}
        shadow-camera-right={28}
        shadow-camera-top={28}
        shadow-camera-bottom={-28}
        shadow-camera-far={70}
      />
      {layout.areas.map((area) => (
        <group key={area.id}>
          <mesh
            receiveShadow
            rotation={[-Math.PI / 2, 0, 0]}
            position={[area.x, -0.05, area.z]}
          >
            <planeGeometry args={[area.width, area.depth]} />
            <meshStandardMaterial color={area.color} roughness={0.9} />
          </mesh>
          {nearbyAreas.has(area.id) && (
            <pointLight
              position={[area.x, 4.5, area.z]}
              intensity={15}
              distance={22}
              color="#fff1db"
            />
          )}
        </group>
      ))}
      {layout.walls.map((w, i) => (
        <Wall
          key={i}
          position={[w.x, 2.4, w.z]}
          args={[w.width, 4.8, w.depth]}
        />
      ))}
      {visibleDoors.map((door) => (
        <Doorway
          key={door.zone}
          position={[door.x, 0, door.z]}
          rotation={door.rotation}
          label={roomName(door.zone, roomNames)}
          returnLabel={roomName(door.returnZone ?? 'LOBBY', roomNames)}
          closed={layout.closedRoomIds.includes(door.zone)}
          color={entranceColors[door.zone]}
          signTextColor={signTextColors[door.zone]}
        />
      ))}
      {visibleArtworks.map((art) => (
        <ImageFrame
          key={art.id}
          art={art}
          onSelect={onSelect}
          playing={!!art.youtubeId && art.zone === videoRoomId}
          videoPositions={videoPositions}
        />
      ))}
      <Text
        position={[4, 2.8, 9.8]}
        rotation={[0, Math.PI, 0]}
        fontSize={0.4}
        color="#625549"
      >
        ROOM 428
      </Text>
      <Text
        position={[0, 0.01, 6.6]}
        rotation={[-Math.PI / 2, 0, 0]}
        fontSize={0.5}
        color="#86735c"
      >
        LOBBY
      </Text>
      <GuestbookDesk onOpen={onGuestbook} />
      {nearLobby && <LobbyChristmas onWish={paused ? undefined : onWish} />}
      {!paused && showWishBubble && <WishBubble onOpen={onWish} />}
      {nearLobby && <Suspense fallback={null}><EncorePhotoZone /></Suspense>}
      <LobbyHamster
        active={nearLobby}
        paused={paused}
        body={hamsterBody}
        playerPose={pose}
        viewObstacles={viewObstacles}
        shortcut={hamsterShortcut}
      />
      {nearLobby && snowEnabled && <LobbySnow />}
      <GalleryFox
        layout={layout}
        paused={paused}
        playerPose={pose}
        body={foxBody}
        viewObstacles={viewObstacles}
        shortcut={foxShortcut}
      />
      <Player
        avatar={avatar}
        pose={pose}
        onPose={onPose}
        mobileInput={mobileInput}
        paused={paused}
        seated={seated}
        photoPose={photoPose}
        photoZoom={photoZoom}
        layout={layout}
        foxBody={foxBody}
        hamsterBody={hamsterBody}
      />
    </>
  );
}
