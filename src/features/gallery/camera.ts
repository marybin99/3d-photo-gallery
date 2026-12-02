import { DEFAULT_PITCH } from './controls.ts'

export const FOLLOW_DISTANCE = Math.hypot(4.5, 1.8)
export const CAMERA_LOOK_HEIGHT = 1.6
export const GALLERY_FOV = 64
export const PHOTO_MIN_ZOOM = 50
export const PHOTO_MAX_ZOOM = 120

export function galleryPhotoFrame(width: number, height: number) {
  const inset = 12
  const controlsOnRight = width >= 570 && width >= height && height <= 500
  const controlsWidth = Math.max(216, Math.min(width * .33, 300))
  const availableWidth = Math.max(1, width - inset * 2 - (controlsOnRight ? controlsWidth + 16 : 0))
  const availableHeight = Math.max(1, height - inset - (controlsOnRight ? inset : 200))
  const side = Math.min(availableWidth, availableHeight)
  return {
    x: inset + (availableWidth - side) / 2,
    y: inset + (availableHeight - side) / 2,
    side,
  }
}

export function galleryPhotoFieldOfView(height: number, frameSide: number) {
  // Give the square viewfinder the same 39° field of view at every screen size.
  return 2 * Math.atan(Math.tan(39 * Math.PI / 360) * height / frameSide) * 180 / Math.PI
}

export function lobbyFieldOfView(aspect: number): number {
  // A vertical lens alone crops the sides of the lobby in portrait orientation.
  const minimumHorizontalFov = 42 * Math.PI / 180
  const verticalFov = 2 * Math.atan(Math.tan(minimumHorizontalFov / 2) / aspect) * 180 / Math.PI
  return Math.min(88, Math.max(GALLERY_FOV, verticalFov))
}

export function followCameraPosition(pose: {x:number;z:number;yaw:number}, pitch = DEFAULT_PITCH): [number,number,number] {
  const horizontalDistance = Math.cos(pitch) * FOLLOW_DISTANCE
  return [
    pose.x + Math.sin(pose.yaw) * horizontalDistance,
    CAMERA_LOOK_HEIGHT + Math.sin(pitch) * FOLLOW_DISTANCE,
    pose.z + Math.cos(pose.yaw) * horizontalDistance,
  ]
}
