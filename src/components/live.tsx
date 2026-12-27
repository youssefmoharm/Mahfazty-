'use client';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect } from 'react';

const EVERY = 10 * 60_000;
/** Brings new prices into an open page: shortly after it opens, every ten minutes while it is on screen, and when someone comes back to it. */
export function Live() {
  const router = useRouter(), path = usePathname();
  useEffect(() => {
    // Nothing moves under someone who is filling in a form.
    if (/\/(new|edit)(\/|$)/.test(path)) return;
    let last = Date.now();
    const go = () => { if (document.visibilityState === 'visible') { last = Date.now(); router.refresh(); } };
    const back = () => { if (Date.now() - last > EVERY / 2) go(); };
    // Opening the app asks for prices that may arrive just after the page was drawn.
    const soon = setTimeout(go, 15_000), timer = setInterval(go, EVERY);
    document.addEventListener('visibilitychange', back);
    return () => { clearTimeout(soon); clearInterval(timer); document.removeEventListener('visibilitychange', back); };
  }, [router, path]);
  return null;
}
