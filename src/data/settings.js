import { SOURCE_OPTIONS, DISPLAY_OPTIONS } from "../config.js";

const STORAGE_KEY = "itemid.settings";
const ORDER_KEY = "itemid.sourceOrder";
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
