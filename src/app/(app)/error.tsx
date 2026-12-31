'use client';
export default function Failed({ reset }: { reset: () => void }) {
  return <section className="card empty" role="alert"><h1>ماقدرناش نفتح الصفحة دي · This page did not open</h1><p className="s">بياناتك زي ما هي. · Your records are unchanged.</p><p className="mt"><button className="btn p" onClick={reset}>جرّب تاني · Try again</button></p></section>;
}
