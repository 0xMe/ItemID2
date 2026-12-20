import { SOURCE_OPTIONS, DISPLAY_OPTIONS, ITEM_DATA_OPTIONS } from "../config.js";
import {
  getItemDataSource,
  getSourceOrder,
  setItemDataSource,
  setSetting,
  setSourceOrder,
  settings,
} from "../data/settings.js";
import { clearIconCache } from "../data/icon-source.js";
import { clearSiteCache } from "../data/cache.js";
import { animateIn, animateOut, clearAnimations, slideIn, slideOut } from "./motion.js";

export function createSettings({ dom, onChange }) {
  let commitsLoaded = false;
  let closeRequest = 0;
  const flipAnimations = new WeakMap();
  const rows = () => [...dom.sourceSettings.querySelectorAll(".source-row")];

  function createSwitchRow(option) {
    const row = document.createElement("button");
    row.type = "button";
    row.className = "switch-row";
    row.setAttribute("role", "switch");
    row.setAttribute("aria-checked", String(settings[option.key]));
    row.dataset.key = option.key;

    const label = document.createElement("span");
    const title = document.createElement("span");
    title.textContent = option.label;
    const detail = document.createElement("span");
    detail.className = "switch-row__detail";
    detail.textContent = option.detail;
    label.append(title, detail);

    const track = document.createElement("span");
    track.className = "switch";
    track.setAttribute("aria-hidden", "true");
    const knob = document.createElement("span");
    knob.className = "switch__knob";
    track.append(knob);

    row.append(label, track);
    row.addEventListener("click", () => {
      const next = !settings[option.key];
      setSetting(option.key, next);
      row.setAttribute("aria-checked", String(next));
      onChange();
    });
    return row;
  }

  function flipRows(mutate) {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      mutate();
      return;
    }
    const before = new Map(rows().map((row) => [row, row.getBoundingClientRect()]));
    mutate();
    for (const row of rows()) {
      const previous = before.get(row);
      if (!previous) continue;
      const delta = previous.top - row.getBoundingClientRect().top;
      if (Math.abs(delta) < 1) continue;
      flipAnimations.get(row)?.cancel();
      const animation = row.animate(
        [{ transform: `translateY(${delta}px)` }, { transform: "none" }],
        { duration: 190, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)" },
      );
      flipAnimations.set(row, animation);
    }
  }

  function makeReorderable(wrapper, handle) {
    let timer = 0;
    let active = false;
    let startY = 0;

    const commit = () => {
      setSourceOrder(rows().map((row) => row.dataset.id));
      onChange();
    };
    let pointerId = null;

    // Listen on the document: moving the row in the DOM releases pointer
    // capture from the handle, so handle-level move events stop firing.
    function onMove(event) {
      if (pointerId !== null && event.pointerId !== pointerId) return;
      if (!active) {
        if (Math.abs(event.clientY - startY) > 10) clearTimeout(timer);
        return;
      }
      event.preventDefault();
      const others = rows().filter((row) => row !== wrapper);
      const before = others.find((row) => {
        const box = row.getBoundingClientRect();
        return event.clientY < box.top + box.height / 2;
      });
      const atEnd = !before && wrapper === rows()[rows().length - 1];
      if (before === wrapper.nextElementSibling || atEnd) return;
      flipRows(() => {
        if (before) dom.sourceSettings.insertBefore(wrapper, before);
        else dom.sourceSettings.appendChild(wrapper);
      });
    }

    function blockSelection(event) {
      event.preventDefault();
    }

    function cleanup() {
      clearTimeout(timer);
      document.removeEventListener("pointermove", onMove);
      document.removeEventListener("pointerup", cleanup);
      document.removeEventListener("pointercancel", cleanup);
      document.removeEventListener("selectstart", blockSelection);
      if (active) {
        active = false;
        wrapper.classList.remove("is-dragging");
        commit();
      }
      pointerId = null;
    }

    handle.addEventListener("pointerdown", (event) => {
      if (pointerId !== null) return;
      event.preventDefault();
      handle.focus();
      pointerId = event.pointerId;
      startY = event.clientY;
      document.addEventListener("pointermove", onMove, { passive: false });
      document.addEventListener("pointerup", cleanup);
      document.addEventListener("pointercancel", cleanup);
      document.addEventListener("selectstart", blockSelection);
      timer = setTimeout(() => {
        active = true;
        window.getSelection?.()?.removeAllRanges();
        wrapper.classList.add("is-dragging");
      }, 320);
    });
    handle.addEventListener("click", (event) => event.stopPropagation());
    handle.addEventListener("contextmenu", (event) => event.preventDefault());
    handle.addEventListener("keydown", (event) => {
      if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
      event.preventDefault();
      const sibling =
        event.key === "ArrowUp" ? wrapper.previousElementSibling : wrapper.nextElementSibling;
      if (!sibling) return;
      flipRows(() => {
        if (event.key === "ArrowUp") dom.sourceSettings.insertBefore(wrapper, sibling);
        else dom.sourceSettings.insertBefore(sibling, wrapper);
      });
      commit();
      handle.focus();
    });
  }

  function createSourceRow(option) {
    const wrapper = document.createElement("div");
    wrapper.className = "source-row";
    wrapper.dataset.id = option.id;
    wrapper.append(createSwitchRow(option));

    const handle = document.createElement("span");
    handle.className = "drag-handle";
    handle.setAttribute("role", "button");
    handle.setAttribute("tabindex", "0");
    handle.setAttribute("aria-label", `Hold and drag to reorder ${option.label}. Arrow keys also work.`);
    handle.innerHTML =
      '<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="5" cy="3" r="1.3"/><circle cx="11" cy="3" r="1.3"/><circle cx="5" cy="8" r="1.3"/><circle cx="11" cy="8" r="1.3"/><circle cx="5" cy="13" r="1.3"/><circle cx="11" cy="13" r="1.3"/></svg>';
    wrapper.append(handle);
    makeReorderable(wrapper, handle);
    return wrapper;
  }

  function renderOptions() {
    const byId = new Map(SOURCE_OPTIONS.map((option) => [option.id, option]));
    const sources = document.createDocumentFragment();
    for (const id of getSourceOrder()) {
      const option = byId.get(id);
      if (option) sources.append(createSourceRow(option));
    }
    dom.sourceSettings.replaceChildren(sources);

    if (dom.displaySettings) {
      const display = document.createDocumentFragment();
      for (const option of DISPLAY_OPTIONS) display.append(createSwitchRow(option));
      dom.displaySettings.replaceChildren(display);
    }
  }

  function renderItemDataOption() {
    if (!dom.itemDataSource) return;
    const fragment = document.createDocumentFragment();
    for (const option of ITEM_DATA_OPTIONS) {
      fragment.append(new Option(option.label, option.id));
    }
    dom.itemDataSource.replaceChildren(fragment);
    dom.itemDataSource.value = getItemDataSource();
  }

  function open() {
    closeRequest += 1;
    renderOptions();
    renderItemDataOption();
    dom.settings.hidden = false;
    dom.scrim.hidden = false;
    dom.settingsOpen.setAttribute("aria-expanded", "true");
    animateIn(dom.scrim, { duration: 120, from: { opacity: 0 }, to: { opacity: 1 } });
    slideIn(dom.settings);
    dom.settingsClose.focus();
    fetchCommits();
  }

  function close() {
    if (dom.settings.hidden) return;
    const request = ++closeRequest;
    const finish = () => {
      if (request !== closeRequest) return;
      dom.settings.hidden = true;
      dom.scrim.hidden = true;
      clearAnimations(dom.settings);
      clearAnimations(dom.scrim);
      dom.settingsOpen.setAttribute("aria-expanded", "false");
      dom.settingsOpen.focus();
    };
    const animation = slideOut(dom.settings);
    animateOut(dom.scrim, { duration: 120, to: { opacity: 0 } });
    if (animation?.finished) animation.finished.then(finish).catch(finish);
    else finish();
  }

  async function fetchCommits() {
    if (commitsLoaded) return;
    commitsLoaded = true;
    dom.commitList.textContent = "Loading commits…";

    try {
      const response = await fetch(
        "https://api.github.com/repos/0xMe/ItemID2/commits?per_page=5",
      );
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const commits = await response.json();

      const list = document.createElement("ul");
      for (const commit of commits) {
        const item = document.createElement("li");
        const code = document.createElement("code");
        code.textContent = commit.sha.slice(0, 7);
        const meta = document.createElement("span");
        meta.className = "commit__meta";
        const author = commit.author?.login || commit.commit?.author?.name || "unknown";
        const date = commit.commit?.author?.date
          ? new Date(commit.commit.author.date).toLocaleDateString()
          : "";
        meta.textContent = `${author}${date ? ` · ${date}` : ""}`;
        const message = document.createElement("span");
        message.className = "commit__message";
        message.textContent = commit.commit?.message || "";
        item.append(code, meta, message);
        list.append(item);
      }
      dom.commitList.replaceChildren(list);
    } catch {
      commitsLoaded = false;
      dom.commitList.textContent = "Could not load commits.";
    }
  }

  function trapFocus(event) {
    if (event.key !== "Tab" || dom.settings.hidden) return;
    const focusable = [
      ...dom.settings.querySelectorAll(
        'button:not([disabled]), a[href], input, select, [tabindex]:not([tabindex="-1"])',
      ),
    ].filter((element) => element.getClientRects().length > 0);
    if (!focusable.length) return;

    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  function bind() {
    dom.settingsOpen.addEventListener("click", open);
    dom.settingsClose.addEventListener("click", close);
    dom.scrim.addEventListener("click", close);
    dom.clearCache.addEventListener("click", async () => {
      await clearSiteCache().catch(() => {});
      clearIconCache();
      onChange();
    });
    dom.itemDataSource?.addEventListener("change", () => {
      setItemDataSource(dom.itemDataSource.value);
      onChange("itemData");
    });
    document.addEventListener("keydown", trapFocus);
  }

  return { open, close, bind, isOpen: () => !dom.settings.hidden };
}
