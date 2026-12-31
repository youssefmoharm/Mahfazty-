'use client';
import './brand.css';
import './app.css';

/** Shown when even the frame around the pages could not open, so it cannot know the language and says it in both. */
export default function Broken({ reset }: { reset: () => void }) {
  return <html lang="ar" dir="rtl"><head><title>محفظتى</title></head><body><main className="main"><section className="card empty" role="alert"><h1>محفظتى مش بتفتح دلوقتي</h1><p>بياناتك زي ما هي. جرّب تاني بعد شوية.</p><div lang="en" dir="ltr" className="mt"><h2>Mahfazty is not opening right now</h2><p>Your records are unchanged. Try again in a moment.</p></div><p className="mt"><button className="btn p" onClick={reset}>جرّب تاني · <span lang="en">Try again</span></button></p></section></main></body></html>;
}
