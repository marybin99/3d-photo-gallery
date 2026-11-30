const PHOTO_IMAGE_WIDTH = 1.62;
const PHOTO_IMAGE_HEIGHT = 1.2;

export function artworkFrameSize(isVideo: boolean, photoAspect?: number) {
  if (isVideo) {
    return {
      width: 1.94,
      height: 1.17875,
      matWidth: 1.82,
      matHeight: 1.05875,
      imageWidth: 1.74,
      imageHeight: 0.97875,
      labelY: -0.73,
    };
  }

  if (photoAspect === undefined || !Number.isFinite(photoAspect) || photoAspect <= 0) {
    return {
      width: 1.94,
      height: 1.52,
      matWidth: 1.74,
      matHeight: 1.32,
      imageWidth: PHOTO_IMAGE_WIDTH,
      imageHeight: PHOTO_IMAGE_HEIGHT,
      labelY: -0.88,
    };
  }

  // Fit within the original photo opening so neighboring works keep their spacing.
  const imageWidth = Math.min(PHOTO_IMAGE_WIDTH, PHOTO_IMAGE_HEIGHT * photoAspect);
  const imageHeight = Math.min(PHOTO_IMAGE_HEIGHT, PHOTO_IMAGE_WIDTH / photoAspect);
  const height = Math.min(1.52, imageHeight + 0.32);
  return {
    width: Math.min(1.94, imageWidth + 0.32),
    height,
    matWidth: imageWidth + 0.12,
    matHeight: imageHeight + 0.12,
    imageWidth,
    imageHeight,
    labelY: -height / 2 - 0.12,
  };
}
