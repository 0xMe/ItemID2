// Normalises item art from different sources: trims empty canvas padding and
// keeps the original URL in a data attribute for source detection and sharing.

const trimmedCache = new Map();
const SAMPLE_SIZE = 128;

function trim(img) {
  const src = img.dataset.originalSrc || img.currentSrc || img.src;
  if (!src || img.dataset.fitted === "true") return;

  const cached = trimmedCache.get(src);
  if (cached !== undefined) {
    apply(img, cached, src);
    return;
  }

  const width = img.naturalWidth;
  const height = img.naturalHeight;
  if (!width || !height) return;

  try {
    const scale = Math.min(1, SAMPLE_SIZE / Math.max(width, height));
    const sample = document.createElement("canvas");
    sample.width = Math.max(1, Math.round(width * scale));
    sample.height = Math.max(1, Math.round(height * scale));
    const sampleCtx = sample.getContext("2d", { willReadFrequently: true });
    sampleCtx.drawImage(img, 0, 0, sample.width, sample.height);

    const { data } = sampleCtx.getImageData(0, 0, sample.width, sample.height);
    let left = sample.width;
    let top = sample.height;
    let right = -1;
    let bottom = -1;
    for (let y = 0; y < sample.height; y += 1) {
      for (let x = 0; x < sample.width; x += 1) {
        if (data[(y * sample.width + x) * 4 + 3] < 16) continue;
        if (x < left) left = x;
        if (x > right) right = x;
        if (y < top) top = y;
        if (y > bottom) bottom = y;
      }
    }

    if (right < 0) {
      trimmedCache.set(src, src);
      apply(img, src, src);
      return;
    }

    // Ignore negligible margins; they are not worth an extra canvas copy.
    const padX = left + (sample.width - 1 - right);
    const padY = top + (sample.height - 1 - bottom);
    if (padX + padY < 1) {
      trimmedCache.set(src, src);
      apply(img, src, src);
      return;
    }

    const sx = Math.floor((left / sample.width) * width);
    const sy = Math.floor((top / sample.height) * height);
    const sw = Math.max(1, Math.ceil(((right - left + 1) / sample.width) * width));
    const sh = Math.max(1, Math.ceil(((bottom - top + 1) / sample.height) * height));

    const crop = document.createElement("canvas");
    crop.width = sw;
    crop.height = sh;
    crop.getContext("2d").drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);
    const result = crop.toDataURL("image/png");
    trimmedCache.set(src, result);
    apply(img, result, src);
  } catch {
    // Tainted canvas (a source without CORS) — keep the original image.
    trimmedCache.set(src, src);
    apply(img, src, src);
  }
}

function apply(img, fittedSrc, originalSrc) {
  img.dataset.originalSrc = originalSrc;
  img.dataset.fitted = "true";
  if (fittedSrc !== img.src) img.src = fittedSrc;
}

export function autoFitIcon(img) {
  if (!img || img.dataset.autoFit !== "true") return;
  trim(img);
}

// One delegated listener covers feed images and the reused detail image.
document.addEventListener(
  "load",
  (event) => {
    const img = event.target;
    if (img instanceof HTMLImageElement) autoFitIcon(img);
  },
  true,
);
