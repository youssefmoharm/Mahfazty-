// Copies the current colours, type, logos and fonts into the app, so brand/ stays the only place to change them.
import { cp, mkdir, readFile, writeFile } from 'node:fs/promises';

const root = new URL('../', import.meta.url), at = p => new URL(p, root);
await mkdir(at('public/brand/fonts/'), { recursive: true });
await cp(at('brand/logo/'), at('public/brand/'), { recursive: true, filter: s => !/source|README/.test(s.slice(at('brand/logo/').pathname.length)) });

// The fonts are served from our own address, so no visit is reported to anyone else.
const ARABIC = 'U+0600-06FF,U+0750-077F,U+0870-088E,U+0890-0891,U+0897-08E1,U+08E3-08FF,U+200C-200E,U+2010-2011,U+204F,U+2E41,U+FB50-FDFF,U+FE70-FE74,U+FE76-FEFC';
const LATIN = 'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD';
const FONTS = [['Figtree', 'figtree', 'latin', 'normal', '300 900', LATIN], ['Figtree', 'figtree', 'latin', 'italic', '300 900', LATIN], ['Alexandria', 'alexandria', 'arabic', 'normal', '100 900', ARABIC], ['Cairo', 'cairo', 'arabic', 'normal', '200 1000', ARABIC]];
const faces = await Promise.all(FONTS.map(async ([family, pkg, subset, style, weight, range]) => {
  const file = `${pkg}-${subset}-wght-${style}.woff2`;
  await cp(at(`node_modules/@fontsource-variable/${pkg}/files/${file}`), at(`public/brand/fonts/${file}`));
  return `@font-face{font-family:${family};font-style:${style};font-weight:${weight};font-display:swap;src:url(/brand/fonts/${file}) format("woff2");unicode-range:${range}}`;
}));
const css = await Promise.all(['colors', 'type-and-size'].map(f => readFile(at(`brand/tokens/${f}.css`), 'utf8')));
await writeFile(at('src/app/brand.css'), [...faces, ...css].join('\n'));
