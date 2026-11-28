import { store } from "../config.js";
import { smartFetch } from "./cache.js";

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
    const names = new Set();
    const visit = (node) => {
      if (!node || typeof node !== "object") return;
      if (Array.isArray(node.contents)) {
        for (const child of node.contents) visit(child);
      } else if (
        node.type === "file" &&
        typeof node.name === "string" &&
        /\.png$/i.test(node.name)
      ) {
        names.add(node.name.replace(/\.png$/i, ""));
      }
    };
    visit(tree);
    return [...names];
  } catch {
    return [];
  }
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
  const [cdn, obb, pngs, items] = await Promise.all([
    readJson(SOURCES.cdn),
    readObbSprites().catch(() => []),
    readPngs(),
    readJson(SOURCES.items),
  ]);

  const cdnMap = new Map();
  for (const entry of cdn) {
    for (const [key, value] of Object.entries(entry)) cdnMap.set(key, value);
  }

  store.cdnMap = cdnMap;
  store.obbSet = new Set(Array.isArray(obb) ? obb : []);
  store.pngsList = Array.isArray(pngs) ? pngs : [];
  store.pngsSet = new Set(store.pngsList);
  store.items = Array.isArray(items) ? items : [];
  store.currentItems = store.items;
}
