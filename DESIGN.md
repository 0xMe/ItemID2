# Design — FF Archive

<!-- impeccable:design-schema 1 -->

## Visual world: The Vault Index

An unofficial collector's vault for Free Fire item records. The screen behaves like a
well-lit index drawer: dark layered surfaces, one amber signal colour, and item artwork
treated as the artifact. Nothing here implies an official Garena product.

Generated with Google Stitch (project `12706308614104539912`, screens: desktop item
index, mobile item index, mobile item inspector) and ported to plain CSS so the static
GitHub Pages build needs no runtime dependencies.

## Surface: Web app (Operate)

The visitor has a name, ID, or fragment in mind and wants the exact record fast.
Search is the first action; filters and the item record support it. The detail inspector
is a dock on wide screens and a focused dialog on phones.

## Tokens

| Role | Dark | Light |
| --- | --- | --- |
| Canvas | `#0c0e13` | `#f5f6fa` |
| Surface | `#111318` / `#1e1f25` / `#282a2f` | `#ffffff` / `#eaecf2` / `#dfe2ea` |
| Text | `#e2e2e9` / `#b6b7c0` / `#85868f` | `#191c23` / `#4d525e` / `#7c828f` |
| Signal | `#ffb63c` | `#a96400` |
| Positive | `#7fd6a3` | `#247a4d` |

Rarity colours are separate from the signal colour: white, green, blue, purple, orange,
red, plus the two `*_PLUS` variants. They tint the card art and the rarity badge, never
the primary action.

## Type

- Display / headings: **Space Grotesk** 600–700, tight tracking (-0.02 to -0.04em).
- Body / controls: **Inter** 400–700.
- IDs, labels, metadata: **JetBrains Mono** 500–700, tabular numerals.

## Composition

- Sticky 68px app bar; brand mark, one status pill, stats and settings icon buttons.
- Hero search panel with the headline, live item count, one search console and quick
  query chips. No invented telemetry or affiliation claims.
- Filter bar with native selects styled as compact fields, removable chips, a segmented
  Items / Raw assets switch, and a live result count.
- Card grid: rounded 14px panels with square art stage, rarity badge, ID, name and type.
- Right-hand inspector dock (≥840px) or centred dialog (<840px): head label, art stage
  with scanline texture and rarity glow, tags, title, two-cell metadata grid, lore
  description, and three actions.
- Settings drawer and stats sheet use the same surfaces, 10px controls and full borders.

## Motion and accessibility

- One authored entrance for the feed (staggered 18ms), one for the inspector info, and
  the existing image morph between card and inspector. No animation on decorative chrome.
- Hover lifts cards by 4px with an amber hairline; / focuses search; Escape closes the
  dialog or drawer; focus is trapped in both.
- `prefers-reduced-motion` disables all motion. Focus rings are 2px amber with offset.
- Every state ships: empty inspector, no results, loading index, light/dark, mobile/desktop.

## Boundaries

Preserve the shipped data, boolean search syntax, autocomplete, icon-source settings,
cache controls, URL state, Telegram sharing and Google Lens. Static hosting only — plain
HTML, CSS and ES modules, no build step or external runtime beyond Google Fonts.
