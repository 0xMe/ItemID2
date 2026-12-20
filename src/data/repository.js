import { FF_PNG_BASE, OBB_ASSET_BASE, SHAH_ITEM_DATA_URL, store } from "../config.js";
import { decodeMsgpack } from "../utils/msgpack.js";
import { smartFetch } from "./cache.js";
import { getItemDataSource } from "./settings.js";

const SOURCES = {
  cdn: "assets/data/cdn.json",
  obbList:
    "https://raw.githubusercontent.com/0xMe/ff-obb-pngs/refs/heads/main/list.json",
  pngs: "assets/data/pngs.json",
  pngsRemote:
    "https://raw.githubusercontent.com/0xme/ff-resources/refs/heads/main/pngs/300x300/list.json",
  items: "assets/data/itemData.json",
};

async function readJson(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url} returned ${response.status}`);
  return response.json();
}

async function readObbSprites() {
  const buffer = await smartFetch(SOURCES.obbList, "obb-list-cache-v1");
  if (!buffer) return [];

  try {
    const tree = JSON.parse(new TextDecoder().decode(buffer));
    const paths = new Set();
    const visit = (node, prefix = "") => {
      if (!node || typeof node !== "object") return;
      if (Array.isArray(node.contents)) {
        const folder = node.name === "." ? "" : `${prefix}${node.name}/`;
        for (const child of node.contents) visit(child, folder);
      } else if (
        node.type === "file" &&
        typeof node.name === "string" &&
        /\.png$/i.test(node.name)
      ) {
        paths.add(`${prefix}${node.name}`);
      }
    };
    visit(tree);
    return [...paths];
  } catch {
    return [];
  }
}

async function readShahItems() {
  const buffer = await smartFetch(SHAH_ITEM_DATA_URL, "item-data-cache-v1");
  if (!buffer) return null;

  const bytes = new Uint8Array(buffer);
  let raw = buffer;
  if (bytes[0] === 0x1f && bytes[1] === 0x8b) {
    if (typeof DecompressionStream !== "function") return null;
    const stream = new Blob([buffer])
      .stream()
      .pipeThrough(new DecompressionStream("gzip"));
    raw = await new Response(stream).arrayBuffer();
  }

  const decoded = decodeMsgpack(raw);
  return Array.isArray(decoded) ? decoded : null;
}

function normalizeShahItem(entry) {
  if (!entry || entry.itemID == null) return null;
  const type = entry.type ? String(entry.type).trim() : "";
  return {
    icon: entry.icon ? String(entry.icon) : "",
    itemID: String(entry.itemID),
    description: entry.name ? String(entry.name) : "",
    description2: entry.description ? String(entry.description) : "",
    Rare: entry.Rare ? String(entry.Rare).toUpperCase() : "NONE",
    isUnique: "false",
    itemType: type ? type.toUpperCase().replace(/[^A-Z0-9]+/g, "_") : "NONE",
    collectionType: "NONE",
    tag: entry.tag ? String(entry.tag) : "",
  };
}

function chooseItems(localItems, shahItems) {
  const mode = getItemDataSource();
  const remote = (shahItems || []).map(normalizeShahItem).filter(Boolean);
  if (mode === "local" || !remote.length) return localItems;

  const byId = new Map();
  for (const item of remote) {
    if (!byId.has(item.itemID)) byId.set(item.itemID, item);
  }
  if (mode === "shah") return [...byId.values()];

  const merged = [...localItems];
  const localIds = new Set(localItems.map((item) => String(item.itemID)));
  for (const [id, item] of byId) {
    if (!localIds.has(id)) merged.push(item);
  }
  // Local records carry no version tag; fill it from Shah's index when available.
  for (const item of merged) {
    if (item.tag) continue;
    const remoteItem = byId.get(String(item.itemID));
    if (remoteItem?.tag) item.tag = remoteItem.tag;
  }
  return merged;
}

async function readPngs() {
  try {
    return await readJson(SOURCES.pngs);
  } catch (localError) {
    try {
      return await readJson(SOURCES.pngsRemote);
    } catch {
      throw localError;
    }
  }
}

export async function loadRepository() {
  const wantsShah = getItemDataSource() !== "local";
  const [cdn, obb, pngs, items, shahItems] = await Promise.all([
    readJson(SOURCES.cdn),
    readObbSprites().catch(() => []),
    readPngs(),
    readJson(SOURCES.items),
    wantsShah ? readShahItems().catch(() => null) : null,
  ]);

  const cdnMap = new Map();
  for (const entry of cdn) {
    for (const [key, value] of Object.entries(entry)) cdnMap.set(key, value);
  }

  store.cdnMap = cdnMap;
  store.obbPaths = Array.isArray(obb) ? obb : [];
  store.obbSet = new Set(
    store.obbPaths.map((path) => path.split("/").pop().replace(/\.png$/i, "")),
  );
  store.pngsList = Array.isArray(pngs) ? pngs : [];
  store.pngsSet = new Set(store.pngsList);

  const assetSources = new Map();
  for (const name of store.pngsList) {
    if (name) assetSources.set(name, `${FF_PNG_BASE}${name}`);
  }
  for (const path of store.obbPaths) {
    if (!assetSources.has(path)) assetSources.set(path, `${OBB_ASSET_BASE}${path}`);
  }
  store.assetSources = assetSources;
  store.assetsList = [...assetSources.keys()].sort((a, b) => a.localeCompare(b));

  store.items = chooseItems(Array.isArray(items) ? items : [], shahItems);
  store.currentItems = store.items;
}
