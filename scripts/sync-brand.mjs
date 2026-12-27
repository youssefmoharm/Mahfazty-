// Copies the current colours, type and logos from brand/ into the app, so brand/ stays the only place to change them.
import { cp, mkdir, readFile, writeFile } from 'node:fs/promises';

const root = new URL('../', import.meta.url), at = p => new URL(p, root);
await mkdir(at('public/'), { recursive: true });
await cp(at('brand/logo/'), at('public/brand/'), { recursive: true, filter: s => !/source|README/.test(s.slice(at('brand/logo/').pathname.length)) });
const css = await Promise.all(['colors', 'type-and-size'].map(f => readFile(at(`brand/tokens/${f}.css`), 'utf8')));
await writeFile(at('src/app/brand.css'), css.join('\n'));
