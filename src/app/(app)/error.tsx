'use client';
export default function Failed({ reset }: { reset: () => void }) {
  return <section className="card empty" role="alert"><h2>ماقدرناش نفتح الصفحة دي · This page did not open</h2><p className="s">بياناتك زي ما هي. · Your records are unchanged.</p><p style={{ marginTop: 14 }}><button className="btn p" onClick={reset}>جرّب تاني · Try again</button></p></section>;
}
