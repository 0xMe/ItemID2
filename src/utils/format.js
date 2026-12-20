export function debounce(fn, wait = 120) {
  let timer = 0;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), wait);
  };
}

const RARITY_LABELS = {
  NONE: "NONE",
  WHITE: "COMMON",
  GREEN: "UNCOMMON",
  BLUE: "RARE",
  PURPLE: "EPIC",
  ORANGE: "MYTHIC",
  RED: "ARTIFACT",
  PURPLE_PLUS: "EPIC++",
  ORANGE_PLUS: "MYTHIC++",
};

const RARITY_CANONICAL = {
  NONE: "NONE",
  COMMON: "WHITE",
  WHITE: "WHITE",
  UNCOMMON: "GREEN",
  GREEN: "GREEN",
  RARE: "BLUE",
  BLUE: "BLUE",
  EPIC: "PURPLE",
  PURPLE: "PURPLE",
  MYTHIC: "ORANGE",
  ORANGE: "ORANGE",
  ARTIFACT: "RED",
  RED: "RED",
  "EPIC++": "PURPLE_PLUS",
  "EPIC PLUS": "PURPLE_PLUS",
  PURPLE_PLUS: "PURPLE_PLUS",
  "MYTHIC++": "ORANGE_PLUS",
  "MYTHIC PLUS": "ORANGE_PLUS",
  ORANGE_PLUS: "ORANGE_PLUS",
  CARD: "CARD",
};

export function formatRarityLabel(value) {
  const key = String(value ?? "").toUpperCase();
  return RARITY_LABELS[key] || formatEnumLabel(value);
}

export function normalizeRarityValue(value) {
  const trimmed = String(value ?? "").trim();
  const key = trimmed.toUpperCase().replace(/[\s-]+/g, " ");
  return RARITY_CANONICAL[key] || trimmed.toUpperCase();
}

export function parseObVersion(value) {
  const match = /^OB(\d+)$/i.exec(String(value ?? "").trim());
  return match ? Number(match[1]) : null;
}

export function compareObVersions(a, b) {
  const left = parseObVersion(a);
  const right = parseObVersion(b);
  if (left == null || right == null) return String(a).localeCompare(String(b));
  return right - left;
}

export function formatFilterLabel(field, value) {
  if (field === "Rare") return formatRarityLabel(value);
  if (field === "tag") return String(value ?? "").toUpperCase();
  return formatEnumLabel(value);
}

export function formatEnumLabel(value) {
  return String(value)
    .toLowerCase()
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

export function formatCount(value) {
  return Number(value).toLocaleString("en-US");
}
