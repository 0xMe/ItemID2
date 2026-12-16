import { DEFAULT_SORT } from "../config.js";

const SORTABLE_FIELDS = ["itemID", "name"];

function compareText(a, b) {
  return String(a ?? "").localeCompare(String(b ?? ""), undefined, {
    sensitivity: "base",
    numeric: true,
  });
}

function compareId(a, b) {
  const left = String(a ?? "");
  const right = String(b ?? "");
  if (/^\d+$/.test(left) && /^\d+$/.test(right)) return Number(left) - Number(right);
  return compareText(left, right);
}

function sortValue(entry, field) {
  if (entry == null) return "";
  if (typeof entry !== "object") return String(entry);
  if (field === "name") return entry.description || entry.icon || "";
  return entry.itemID;
}

export function sortResults(items, mode = DEFAULT_SORT) {
  if (!Array.isArray(items) || !mode || mode === DEFAULT_SORT) return items;

  const [field, direction] = String(mode).split("-");
  if (!SORTABLE_FIELDS.includes(field)) return items;

  const sign = direction === "desc" ? -1 : 1;
  const compare = field === "itemID" ? compareId : compareText;
  return [...items].sort((a, b) => sign * compare(sortValue(a, field), sortValue(b, field)));
}
