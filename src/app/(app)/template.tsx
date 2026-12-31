/** Drawn again for each page someone opens, so every page arrives with the same short fade. */
export default function Page({ children }: { children: React.ReactNode }) {
  return <div className="page">{children}</div>;
}
