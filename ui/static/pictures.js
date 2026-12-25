// Sizes, uploaded pictures and webcam frames.
const RATIOS = { '1:1': [1024, 1024], '3:4': [896, 1152], '16:9': [1344, 768] };
const round32 = (n) => Math.min(1344, Math.max(256, Math.round(n / 32) * 32));

export function sizeFor(ratio, tier, source) {
  const [w, h] = RATIOS[ratio] || (source ? [1024 * Math.sqrt(source.w / source.h), 1024 * Math.sqrt(source.h / source.w)] : [1024, 1024]);
  return { width: round32(w * tier / 1024), height: round32(h * tier / 1024) };
}

function toJpeg(source, w, h, longest, mirror) {
  const scale = Math.min(1, longest / Math.max(w, h)), canvas = document.createElement('canvas');
  canvas.width = Math.round(w * scale); canvas.height = Math.round(h * scale);
  const g = canvas.getContext('2d');
  if (mirror) { g.translate(canvas.width, 0); g.scale(-1, 1); }
  g.drawImage(source, 0, 0, canvas.width, canvas.height);
  return { src: canvas.toDataURL('image/jpeg', mirror ? 0.8 : 0.9), w: canvas.width, h: canvas.height };
}

export async function shrink(blob) {
  const bitmap = await createImageBitmap(blob);
  return toJpeg(bitmap, bitmap.width, bitmap.height, 1024, false);
}

export const cameraFrame = (video) => toJpeg(video, video.videoWidth, video.videoHeight, 512, true);
