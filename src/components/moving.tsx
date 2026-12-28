'use client';
import { usePathname, useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';

/** A thin line at the top from the moment a link is pressed until its page arrives, so a slow connection never looks like a dead button. */
export function Moving() {
  const path = usePathname(), query = useSearchParams().toString(), here = `${path}?${query}`, [from, setFrom] = useState<string | null>(null);
  useEffect(() => {
    const go = (e: MouseEvent) => {
      const a = (e.target as Element).closest?.('a');
      if (!a || e.button || e.metaKey || e.ctrlKey || e.shiftKey || a.target || a.hasAttribute('download') || a.origin !== location.origin || a.pathname.startsWith('/api/') || a.pathname + a.search === location.pathname + location.search) return;
      setFrom(here);
    };
    document.addEventListener('click', go); return () => document.removeEventListener('click', go);
  }, [here]);
  return from === here ? <div className="moving" aria-hidden="true" /> : null;
}
