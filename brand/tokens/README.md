# Design tokens

MOHARM's green brand board is the source of truth. The [Figma file](https://www.figma.com/design/QJphCj3Vvqeg35PIMXOk8Z) still shows an earlier palette.

- `colors.*`: light and dark colours. The board's written codes are used exactly: `#0F4636` (primary), `#2E7D6B` (hover, focus), `#D4AF6B` (accent), `#F8F9F6` (text on dark), `#1A1F23` (text on light). The warm page (`#FDF8F3`), the near-black dashboard (`#081313`) and the current-page pill (`nav-active*`) are read from the picture, because the board gives no code for them.
- `type-and-size.*`: type styles, spacing and radii.

## Using them

- The app is dark by default and the pages before it are light, as on the board. People can change this. `data-theme="dark"` on any element makes that part dark.
- Gold on a light page: `accent` for shapes, `accent-large` for words of 24px and up, `accent-text` for smaller words. On dark, `accent` works for everything.
- The main button is deep green on light and gold on dark. The net worth line is gold in both, with a fading gold fill and a dot at the latest value.
- Gains use a brighter green (`success`) and always carry an arrow and a plus sign.
- Chart colours are muted on purpose, so always show the category name and value beside them.

## Type

Figtree sets Latin letters and digits, the closest free match to the board. It has no Arabic, so Arabic falls through to Alexandria (headings, net worth) or Cairo (everything else). None of them has arrow characters; draw change arrows as icons.
