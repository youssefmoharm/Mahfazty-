# Logo

MOHARM's design, redrawn as vectors and recoloured from navy to aubergine. The Arabic name is written محفظتى, without dots under the last letter, everywhere the brand appears.

- `logo-full-*`: symbol, Arabic name and MAHFAZTY.
- `logo-compact-rtl-*` and `logo-compact-ltr-*`: symbol and Arabic name, for app headers in Arabic and English.
- `mark-*`: the symbol alone. Use `mark-small-*` below 32 px, where wider gaps keep the bars apart.
- `mark-flat-*` and `mark-one-color-*`: no gradients, for print, stamps and engraving.
- `app-icon-*`: 512 px icons.

`light` files go on light backgrounds and `dark` files on dark ones. On dark backgrounds the third bar is gold, as on the original board.

To rebuild them, run `python3 build.py` in `source/` (needs `skia-pathops`).
