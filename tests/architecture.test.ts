import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { describe, expect, test } from 'vitest';

// Keeps each part of the code to its own job. docs/architecture.md says why the parts are divided this way.
const ROOT = join(import.meta.dirname, '../src');
interface Import { what: string; /** The file it leads to, from src, or the package's name. */ to: string; typeOnly: boolean }
const resolve = (from: string, path: string): string => {
  const base = path.startsWith('@/') ? join(ROOT, path.slice(2)) : path.startsWith('.') ? join(dirname(from), path) : null;
  if (!base) return path;
  const file = ['.ts', '.tsx', '/index.ts', ''].map(e => base + e).find(f => existsSync(f) && statSync(f).isFile());
  return relative(ROOT, file ?? base);
};
const importsOf = (file: string, text: string): Import[] => [...text.matchAll(/^(?:import|export)\s+(type\s+)?(?:([\w$*{},\s]+?)\s+from\s+)?'([^']+)'/gm)].map(([, type, names, path]) => {
  const list = /^\{(.*)\}$/s.exec(names ?? '')?.[1]?.split(',').map(n => n.trim()).filter(Boolean);
  return { what: path!, to: resolve(file, path!), typeOnly: !!type || (!!list?.length && list.every(n => n.startsWith('type '))) };
});
const FILES = readdirSync(ROOT, { recursive: true, encoding: 'utf8' }).filter(f => /\.tsx?$/.test(f)).map(name => { const text = readFileSync(join(ROOT, name), 'utf8'); return { name, text, imports: importsOf(join(ROOT, name), text) }; });
const under = (...folders: string[]) => FILES.filter(f => folders.some(d => f.name.startsWith(`${d}/`)));
const breaking = (files: typeof FILES, wrong: (i: Import) => boolean) => files.flatMap(f => f.imports.filter(wrong).map(i => `${f.name} imports ${i.what}`));

describe('each part of the code keeps to its own job', () => {
  test('the calculations know nothing about the database, the framework or the screens', () => {
    expect(under('lib').length).toBeGreaterThan(30);
    // The names of the icons are the one thing borrowed from the screens, as a type, so a misspelled one is caught.
    expect(breaking(under('lib'), i => (/^(server|app|components)\//.test(i.to) && !(i.typeOnly && i.to === 'components/icons.tsx')) || /^(next|react|pg|server-only)(\/|$)/.test(i.to))).toEqual([]);
  });
  test('the server does not reach into the screens', () => expect(breaking(under('server'), i => /^(app|components)\//.test(i.to))).toEqual([]));
  test('a component is given what it shows, and only borrows types from the server', () => expect(breaking(under('components'), i => i.to.startsWith('server/') && !i.typeOnly)).toEqual([]));
  test('pages, actions and components hold no database queries', () => {
    expect(under('app', 'components').filter(f => /\bq(<[^()]*>)?\(\s*['"`]/.test(f.text)).map(f => f.name)).toEqual([]);
  });
  test('a store holds queries and nothing else: no other service, no provider and no page', () => {
    expect(under('server/store').length).toBeGreaterThan(10);
    expect(breaking(under('server/store'), i => !i.typeOnly && !/^(lib|server\/store)\//.test(i.to) && i.to !== 'server-only')).toEqual([]);
  });
  test('no two files need each other, directly or through others', () => {
    const next = new Map(FILES.map(f => [f.name, f.imports.filter(i => !i.typeOnly).map(i => i.to)])), done = new Set<string>(), loops: string[] = [];
    const visit = (name: string, path: string[]) => {
      if (path.includes(name)) { loops.push([...path.slice(path.indexOf(name)), name].join(' → ')); return; }
      if (done.has(name)) return;
      for (const to of next.get(name) ?? []) visit(to, [...path, name]);
      done.add(name);
    };
    for (const f of FILES) visit(f.name, []);
    expect(loops).toEqual([]);
  });
});
