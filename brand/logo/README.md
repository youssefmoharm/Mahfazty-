# Logo

MOHARM's design, redrawn as vectors with the folds, shading and near-black lettering of their green brand board. Keep the gradients: they are part of the logo. The Arabic name is written محفظتى, without dots under the last letter, everywhere the brand appears.

- `logo-full-*`: symbol, Arabic name and MAHFAZTY.
- `logo-compact-rtl-*` and `logo-compact-ltr-*`: symbol and Arabic name, for app headers in Arabic and English.
- `mark-*`: the symbol alone. Use `mark-small-*` below 32 px, where wider gaps keep the bars apart.
- `mark-flat-*` and `mark-one-color-*`: no gradients, for print, stamps and engraving.
- `app-icon-*`: 512 px icons. `app-icon-180.png`, drawn from the dark one, is for iPhone home screens, which do not read SVG.
- `share.jpg`: the picture chats show beside a link to the site.

`light` files go on light backgrounds and `dark` files on dark ones. On dark backgrounds the left leg is one panel and the third bar is gold, as on the board. The board draws the right peak slightly higher in its small versions; these files keep the main logo's shape at every size.

To rebuild them, run `python3 build.py` in `source/` (needs `skia-pathops`).
