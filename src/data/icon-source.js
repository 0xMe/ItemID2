import { FF_PNG_BASE, OBB_SPRITE_BASE, SHAH_ICON_BASE, store } from "../config.js";
import { smartFetch } from "./cache.js";
import { getSourceOrder, isEnabled } from "./settings.js";
import {
  decodeASTCTexture,
  drawToCanvas,
  initASTCDecoder,
  parseASTCHeader,
} from "../vendor/astc-decode.js";

const ASTC_ICON_BASE_URL =
  "https://dl-tata.freefireind.in/live/ABHotUpdates/IconCDN/android";
const ASTC_ICON_CACHE_NAME = "texture-cache-v1";
const ASTC_MAX_CONCURRENT_DECODES = 4;
const ASTC_ICON_CACHE_LIMIT = 200;

export const ICON_UNKNOWN_URL = `${FF_PNG_BASE}UI_EPFP_unknown.png`;

const failedIconUrls = new Set();
let resolveToken = 0;
const astcIconPromises = new Map();
const astcIconResolvedKeys = new Set();
const astcIconQueue = [];
const iconSourceTimings = { cdn: [], obb: [], pngs: [], backup: [], astc: [], unknown: [] };
const iconLoadStart = new WeakMap();
let astcActiveDecodes = 0;
let astcDecoderPromise = null;
let astcGeneration = 0;

export function resolveItemIcon(item, img, onResolved) {
  const startedAt = performance.now();
  const itemId = item?.itemID != null ? String(item.itemID) : null;
  const candidates = [];

  const addUrl = (url, source) => {
    if (url && !failedIconUrls.has(url)) candidates.push({ src: url, source });
  };

  for (const id of getSourceOrder()) {
    switch (id) {
      case "astc":
        if (itemId && isEnabled("source.astc")) {
          candidates.push({ decode: true, source: "astc" });
        }
        break;
      case "cdn":
        if (isEnabled("source.cdn") && itemId) {
          addUrl(store.cdnMap.get(itemId), "cdn");
        }
        break;
      case "obb":
        if (isEnabled("source.obb") && item.icon && store.obbSet.has(item.icon)) {
          addUrl(`${OBB_SPRITE_BASE}${item.icon}.png`, "obb");
        }
        break;
      case "pngs":
        if (
          isEnabled("source.pngs") &&
          item.icon &&
          store.pngsSet.has(`${item.icon}.png`)
        ) {
          addUrl(`${FF_PNG_BASE}${item.icon}.png`, "pngs");
        }
        break;
      case "backup":
        if (itemId && isEnabled("source.backup")) {
          addUrl(`${SHAH_ICON_BASE}${itemId}.png`, "backup");
        }
        break;
      default:
        break;
    }
  }

  candidates.push({ src: ICON_UNKNOWN_URL, source: "unknown" });

  // A card can be re-rendered while a fallback is still in flight; ignore stale results.
  const token = String(++resolveToken);
  if (img) img.dataset.resolveToken = token;
  const current = () => !img || img.dataset.resolveToken === token;

  const finish = (src, source) => {
    if (!current()) return;
    if (img) img.dataset.iconSource = source;
    onResolved(src);
    trackIconLoad(img, startedAt, source);
  };

  const attempt = (index) => {
    if (!current() || index >= candidates.length) return;
    const candidate = candidates[index];

    if (candidate.decode) {
      getAstcIconUrl(itemId).then((url) => {
        if (!current()) return;
        if (url) finish(url, "astc");
        else attempt(index + 1);
      });
      return;
    }

    // The unknown placeholder is local knowledge — no need to probe it.
    if (candidate.source === "unknown") {
      finish(candidate.src, "unknown");
      return;
    }

    const probe = new Image();
    probe.crossOrigin = "anonymous";
    probe.onload = () => finish(candidate.src, candidate.source);
    probe.onerror = () => {
      failedIconUrls.add(candidate.src);
      attempt(index + 1);
    };
    probe.src = candidate.src;
  };

  attempt(0);
}

export function trackIconLoad(img, startedAt, source) {
  iconLoadStart.set(img, { startedAt, source });
  img.addEventListener("load", () => recordIconLoad(img), { once: true });
  img.addEventListener("error", () => iconLoadStart.delete(img), { once: true });
}

function recordIconLoad(img) {
  const info = iconLoadStart.get(img);
  if (!info) return;
  iconLoadStart.delete(img);
  const samples = iconSourceTimings[info.source];
  if (!samples) return;
  samples.push(performance.now() - info.startedAt);
  if (samples.length > 500) samples.shift();
}

export function clearIconCache() {
  failedIconUrls.clear();
  astcGeneration += 1;
  for (const task of astcIconQueue) task.resolve(null);
  astcIconQueue.length = 0;
  astcIconPromises.clear();
  astcIconResolvedKeys.clear();
}

export function getIconSourceStats() {
  return Object.entries(iconSourceTimings).map(([source, samples]) => {
    const sorted = [...samples].sort((a, b) => a - b);
    return {
      source,
      count: samples.length,
      avgMs: samples.length
        ? +(samples.reduce((a, b) => a + b, 0) / samples.length).toFixed(1)
        : 0,
      minMs: samples.length ? +sorted[0].toFixed(1) : 0,
      p95Ms: samples.length ? +sorted[Math.floor(sorted.length * 0.95)].toFixed(1) : 0,
      maxMs: samples.length ? +sorted[sorted.length - 1].toFixed(1) : 0,
    };
  });
}

function getAstcIconUrl(itemId) {
  const key = String(itemId);
  if (!astcIconPromises.has(key)) {
    astcIconPromises.set(
      key,
      new Promise((resolve) => {
        astcIconQueue.push({ key, resolve });
        pumpAstcIconQueue();
      }),
    );
  }
  return astcIconPromises.get(key);
}

function pumpAstcIconQueue() {
  while (
    astcActiveDecodes < ASTC_MAX_CONCURRENT_DECODES &&
    astcIconQueue.length > 0
  ) {
    const task = astcIconQueue.shift();
    const generation = astcGeneration;
    astcActiveDecodes += 1;
    decodeAstcIcon(task.key)
      .catch(() => null)
      .then((dataUrl) => {
        if (generation !== astcGeneration) {
          task.resolve(null);
        } else {
          task.resolve(dataUrl);
          astcIconResolvedKeys.add(task.key);
          if (astcIconResolvedKeys.size > ASTC_ICON_CACHE_LIMIT) {
            const oldest = astcIconResolvedKeys.values().next().value;
            astcIconResolvedKeys.delete(oldest);
            astcIconPromises.delete(oldest);
          }
        }
        astcActiveDecodes -= 1;
        pumpAstcIconQueue();
      });
  }
}

function ensureAstcDecoder() {
  if (!astcDecoderPromise) {
    astcDecoderPromise = initASTCDecoder().catch((error) => {
      astcDecoderPromise = null;
      throw error;
    });
  }
  return astcDecoderPromise;
}

async function decodeAstcIcon(itemId) {
  const url = `${ASTC_ICON_BASE_URL}/${itemId}_rgb.astc`;
  const buffer = await smartFetch(url, ASTC_ICON_CACHE_NAME);
  if (!buffer || buffer.byteLength === 0) return null;

  await ensureAstcDecoder();

  const astcData = new Uint8Array(buffer);
  const header = parseASTCHeader(astcData);
  const pixels = decodeASTCTexture(astcData);

  const canvas = document.createElement("canvas");
  canvas.width = header.width;
  canvas.height = header.height;
  const ctx = canvas.getContext("2d");
  if (!ctx || !drawToCanvas(ctx, pixels, header.width, header.height)) return null;

  return canvas.toDataURL("image/png");
}
