'use client';
import { usePathname } from 'next/navigation';
import { useEffect } from 'react';
import { today } from '@/lib/i18n';
import { KEPT, counted, readCounts } from '@/lib/often';
import { featureOf, weekOf } from '@/lib/usage';

/** Counts that a page was opened: its name, and whether it is this device's first time this week. Nothing else leaves the browser. How often each tool is opened is kept on the device, for the tools page. */
export function Counter() {
  const path = usePathname(), feature = featureOf(path);
  useEffect(() => { try { const next = counted(readCounts(localStorage.getItem(KEPT)), path); if (next) localStorage.setItem(KEPT, JSON.stringify(next)); } catch { /* The usual tools are shown instead. */ } }, [path]);
  useEffect(() => {
    if (!feature || navigator.doNotTrack === '1') return;
    const week = weekOf(today()), key = 'mahfazty-used'; let first = true;
    // The list of pages opened this week stays on the device, and starts again every Saturday.
    try { const kept = JSON.parse(localStorage.getItem(key) ?? '{}') as { week?: string; seen?: string[] }, seen = kept.week === week && Array.isArray(kept.seen) ? kept.seen : []; first = !seen.includes(feature); if (first) localStorage.setItem(key, JSON.stringify({ week, seen: [...seen, feature] })); } catch { first = false; }
    void fetch('/api/use', { method: 'POST', keepalive: true, headers: { 'content-type': 'application/json' }, body: JSON.stringify({ feature, first }) }).catch(() => {});
  }, [feature]);
  return null;
}
