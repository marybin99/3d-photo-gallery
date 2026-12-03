import { imageSize, validateImageFile } from './artworkModel';

function encodeImage(image: HTMLImageElement, quality: number, maxEdge?: number) {
  const { width, height } = imageSize(image.naturalWidth, image.naturalHeight, maxEdge);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('이 브라우저에서는 사진을 처리할 수 없습니다.');
  context.drawImage(image, 0, 0, width, height);
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('사진 변환에 실패했습니다. 다른 사진을 선택해 주세요.'));
    }, 'image/webp', quality);
  });
}

export async function prepareArtworkImage(file: File) {
  validateImageFile(file);
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    try {
      await image.decode();
    } catch {
      throw new Error('이미지를 읽을 수 없습니다. 다른 사진을 선택해 주세요.');
    }
    const [detail, preview] = await Promise.all([
      encodeImage(image, .86),
      encodeImage(image, .77, 900),
    ]);
    return { detail, preview: preview.size < detail.size ? preview : null };
  } finally {
    URL.revokeObjectURL(url);
  }
}
