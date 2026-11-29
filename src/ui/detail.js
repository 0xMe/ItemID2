import { FF_PNG_BASE, OBB_ASSET_BASE, SHAH_ICON_BASE } from "../config.js";
import { formatEnumLabel } from "../utils/format.js";
import { getDominantColor } from "../utils/color.js";
import { ICON_UNKNOWN_URL } from "../data/icon-source.js";
import { isEnabled } from "../data/settings.js";
import { animateIn } from "./motion.js";

const SOURCE_LABELS = {
  cdn: "CDN",
  obb: "OBB",
  pngs: "PNGs",
  backup: "Backup",
  astc: "ASTC",
  unknown: "Unknown",
};

function sourceFromUrl(src) {
  if (!src) return "";
  if (src === ICON_UNKNOWN_URL) return "unknown";
  if (src.startsWith("blob:") || src.startsWith("data:")) return "astc";
  if (src.startsWith(OBB_ASSET_BASE)) return "obb";
  if (src.startsWith(SHAH_ICON_BASE)) return "backup";
  if (src.startsWith(FF_PNG_BASE)) return "pngs";
  return "cdn";
}

function titleSize(text) {
  const length = String(text).length;
  if (length > 100) return "1.05rem";
  if (length > 70) return "1.2rem";
  if (length > 45) return "1.35rem";
  return "1.55rem";
}

function metaCell(label) {
  const cell = document.createElement("div");
  cell.className = "detail__meta-cell";
  const caption = document.createElement("span");
  caption.textContent = label;
  const value = document.createElement("strong");
  value.className = "mono";
  cell.append(caption, value);
  return { cell, value };
}

export function createDetailView(container, { onClose }) {
  const root = document.createElement("div");
  root.className = "detail";

  const head = document.createElement("div");
  head.className = "detail__head";
  const headLabel = document.createElement("span");
  headLabel.className = "detail__head-label";
  headLabel.innerHTML = "<i aria-hidden=\"true\"></i>Item inspector";
  const headCode = document.createElement("span");
  headCode.className = "detail__head-code";
  headCode.textContent = "FF / INDEX";
  head.append(headLabel, headCode);

  const art = document.createElement("div");
  art.className = "detail__art";
  const image = document.createElement("img");
  image.alt = "Item artwork";
  image.dataset.autoFit = "true";
  const reveal = () => image.classList.remove("detail__img--loading");
  image.addEventListener("load", reveal);
  image.addEventListener("error", reveal);
  image.src = ICON_UNKNOWN_URL;

  const badge = document.createElement("span");
  badge.className = "detail__badge mono";
  badge.hidden = true;
  const artCode = document.createElement("span");
  artCode.className = "detail__art-code";
  artCode.textContent = "visual record";
  art.append(image, badge, artCode);

  const info = document.createElement("div");
  info.className = "detail__info";

  const tags = document.createElement("div");
  tags.className = "detail__tags";
  const chip = document.createElement("span");
  chip.className = "detail__chip mono";
  chip.hidden = true;
  const typeTag = document.createElement("span");
  typeTag.className = "detail__tag mono";
  typeTag.hidden = true;
  const collectionTag = document.createElement("span");
  collectionTag.className = "detail__tag mono";
  collectionTag.hidden = true;
  const sourceTag = document.createElement("span");
  sourceTag.className = "detail__tag mono";
  sourceTag.hidden = true;
  tags.append(chip, typeTag, collectionTag, sourceTag);

  const title = document.createElement("h2");
  title.className = "detail__title";

  const meta = document.createElement("div");
  meta.className = "detail__meta";
  const idCell = metaCell("Item ID");
  const iconCell = metaCell("Icon name");
  meta.append(idCell.cell, iconCell.cell);

  const description = document.createElement("p");
  description.className = "detail__desc";
  description.hidden = true;

  const actions = document.createElement("div");
  actions.className = "detail__actions";
  const close = document.createElement("button");
  close.type = "button";
  close.className = "btn btn--filled";
  close.textContent = "Close";
  close.addEventListener("click", onClose);
  const share = document.createElement("button");
  share.type = "button";
  share.className = "btn btn--icon";
  share.dataset.action = "share";
  share.setAttribute("aria-label", "Share to Telegram");
  share.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M22 2 11 13"/><path d="M22 2 15 22l-4-9-9-4 20-7z"/></svg>';
  const lens = document.createElement("button");
  lens.type = "button";
  lens.className = "btn btn--icon";
  lens.dataset.action = "lens";
  lens.setAttribute("aria-label", "Search image in Google Lens");
  lens.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg>';
  actions.append(close, share, lens);

  info.append(tags, title, meta, description, actions);
  root.append(head, art, info);

  const placeholder = document.createElement("p");
  placeholder.className = "detail__empty";
  placeholder.textContent = "Select an item to see its details";
  container.replaceChildren(root, placeholder);

  function setImage(src) {
    const next = src || ICON_UNKNOWN_URL;
    if (image.dataset.sourceUrl === next && image.getAttribute("src")) {
      image.classList.toggle("detail__img--loading", !image.complete);
      return;
    }
    image.dataset.sourceUrl = next;
    image.dataset.originalSrc = "";
    image.dataset.fitted = "";
    image.classList.add("detail__img--loading");
    image.src = next;
    if (image.complete) image.classList.remove("detail__img--loading");
  }

  function render(item, src, sourceImg) {
    root.hidden = false;
    placeholder.hidden = true;
    setImage(src);

    const name = item.description || item.icon || "Item";
    const lore = [item.description, item.description2].filter(Boolean).join(" — ");
    title.textContent = name;
    title.style.setProperty("--title-size", titleSize(name));
    idCell.value.textContent = item.itemID == null ? "—" : String(item.itemID);
    iconCell.value.textContent = item.icon || "—";
    iconCell.value.classList.toggle("accent", Boolean(item.icon));

    description.hidden = !lore || lore === name;
    description.textContent = lore === name ? "" : lore;

    const hasRarity = item.Rare && item.Rare !== "NONE";
    root.dataset.rarity = hasRarity ? item.Rare : "NONE";
    art.dataset.rarity = hasRarity ? item.Rare : "NONE";
    badge.hidden = !hasRarity;
    badge.textContent = hasRarity ? formatEnumLabel(item.Rare) : "";
    chip.hidden = true;
    chip.dataset.rarity = "";

    typeTag.hidden = !item.itemType;
    typeTag.textContent = item.itemType ? `Type: ${formatEnumLabel(item.itemType)}` : "";
    const hasCollection = item.collectionType && item.collectionType !== "NONE";
    collectionTag.hidden = !hasCollection;
    collectionTag.textContent = hasCollection
      ? `Collection: ${formatEnumLabel(item.collectionType)}`
      : "";
    const source = sourceImg?.dataset.iconSource || sourceFromUrl(src);
    sourceTag.hidden = !source;
    sourceTag.textContent = source ? `Source: ${SOURCE_LABELS[source] || source}` : "";

    if (isEnabled("option.tint")) {
      const dominant = getDominantColor(sourceImg);
      art.style.setProperty(
        "--art",
        dominant ? `rgb(${dominant.r} ${dominant.g} ${dominant.b})` : "var(--accent)",
      );
    } else {
      art.style.setProperty("--art", "var(--accent)");
    }

    animateIn(info, {
      duration: 300,
      delay: 80,
      from: { opacity: 0, transform: "translateY(10px)" },
    });
  }

  function empty(message) {
    const icon = document.createElement("span");
    icon.className = "detail__empty-icon";
    icon.setAttribute("aria-hidden", "true");
    icon.innerHTML = '<svg viewBox="0 0 24 24"><path d="M4 7h16v13H4z"/><path d="M4 7l2-4h12l2 4"/><path d="M9 12h6"/></svg>';
    const label = document.createElement("strong");
    label.textContent = message;
    const hint = document.createElement("small");
    hint.textContent = "Pick any item from the grid to see its record and artwork.";
    placeholder.replaceChildren(icon, label, hint);
    placeholder.hidden = false;
    root.hidden = true;
  }

  return { root, art, image, render, empty, actionButtons: [share, lens] };
}
