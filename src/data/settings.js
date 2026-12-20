import { SOURCE_OPTIONS, DISPLAY_OPTIONS, ITEM_DATA_OPTIONS } from "../config.js";

const STORAGE_KEY = "itemid.settings";
const ORDER_KEY = "itemid.sourceOrder";
const ITEM_DATA_KEY = "itemid.itemDataSource";
const DEFAULT_ORDER = ["astc", "cdn", "obb", "pngs", "backup"];

const defaults = Object.fromEntries(
  [...SOURCE_OPTIONS, ...DISPLAY_OPTIONS].map((option) => [option.key, true]),
);

export const settings = { ...defaults };

export function loadSettings() {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
    for (const key of Object.keys(defaults)) {
      if (typeof raw[key] === "boolean") settings[key] = raw[key];
    }
  } catch {}
}

export function setSetting(key, value) {
  settings[key] = value;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {}
}

export function isEnabled(key) {
  return settings[key] !== false;
}

export function getItemDataSource() {
  try {
    const saved = localStorage.getItem(ITEM_DATA_KEY);
    if (ITEM_DATA_OPTIONS.some((option) => option.id === saved)) return saved;
  } catch {}
  return "both";
}

export function setItemDataSource(value) {
  try {
    localStorage.setItem(ITEM_DATA_KEY, value);
  } catch {}
}

export function getSourceOrder() {
  try {
    const saved = JSON.parse(localStorage.getItem(ORDER_KEY));
    if (Array.isArray(saved)) {
      const known = new Set(SOURCE_OPTIONS.map((option) => option.id));
      const order = saved.filter((id) => known.has(id));
      for (const option of SOURCE_OPTIONS) {
        if (!order.includes(option.id)) order.push(option.id);
      }
      return order;
    }
  } catch {}
  return [...DEFAULT_ORDER];
}

export function setSourceOrder(order) {
  try {
    localStorage.setItem(ORDER_KEY, JSON.stringify(order));
  } catch {}
}
