# Design tokens

Type, spacing and radii match the [Figma file](https://www.figma.com/design/QJphCj3Vvqeg35PIMXOk8Z). Its colours are still an earlier palette; `colors.json` is the current one.

- `colors.*`: MOHARM's deep green and gold (`#0F4636`, `#2E7D6B`, `#D4AF6B`, `#F8F9F6`, `#1A1F23`), light and dark. Gold (`accent`) is for shapes only on light surfaces; words use `accent-text`.
- `type-and-size.*`: type styles, spacing and radii.

In the dark theme the main button is gold with dark text, and the net worth line is gold in both themes (`chart-net-worth`).

The brand is green, so gains use a brighter green (`success`) and always carry an arrow and a plus sign.

Chart colours are muted on purpose. Neighbouring colours stay distinguishable for colour-blind readers, but always show the category name and value beside them.

Alexandria sets headings and net worth. Cairo sets everything else. They replace the IBM Plex Sans Arabic shown in the brand exploration, because Figma does not offer it.

Cairo has no arrow characters. Draw change arrows as icons, or set them in Alexandria.
