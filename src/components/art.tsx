/** Small scenes from around us for pages with nothing on them yet. Drawn with the brand's colours, so both themes suit them. */
const SCENES = {
  /** A clay money jar with a few coins. */
  jar: <><ellipse cx="80" cy="106" rx="52" ry="6" className="a-soft" /><path className="a-clay" d="M66 42h28v9c14 6 22 17 22 29 0 14-9 24-20 26H64c-11-2-20-12-20-26 0-12 8-23 22-29z" /><path className="a-line" d="M62 42h36M50 68c18 6 42 6 60 0M45 82c20 6 50 6 70 0" /><path className="a-line" d="M73 34h14" /><circle className="a-gold" cx="80" cy="22" r="9" /><path className="a-dark" d="M80 17v10M77 20h5M78 24h5" /><circle className="a-gold" cx="128" cy="98" r="8" /><circle className="a-gold" cx="32" cy="100" r="6" /></>,
  /** A felucca on the Nile. */
  felucca: <><circle className="a-gold" cx="122" cy="30" r="12" /><path className="a-soft" d="M8 92c14-6 26 6 40 0s26 6 40 0 26 6 40 0 16 3 24 0v16H8z" /><path className="a-sail" d="M74 14c22 18 32 38 34 60H70z" /><path className="a-line" d="M70 82 75 12" /><path className="a-green" d="M38 80h84c-4 10-12 15-22 15H60c-10 0-18-5-22-15z" /><path className="a-line" d="M14 100c10-4 18 4 28 0M100 102c10-4 18 4 28 0" /></>,
  /** A Ramadan lantern. */
  lantern: <><ellipse cx="80" cy="111" rx="34" ry="4" className="a-soft" /><path className="a-line" d="M80 4v10M72 16a8 8 0 0 1 16 0" /><path className="a-green" d="M64 34c2-10 8-16 16-18 8 2 14 8 16 18zM60 94h40l6 14H54z" /><path className="a-gold" d="M64 38h32l6 26-6 26H64l-6-26z" /><path className="a-dark" d="M80 38v52M64 38l8 26-8 26M96 38l-8 26 8 26M58 64h44" /></>,
  /** The pyramids, with a flag on the far one. */
  pyramids: <><circle className="a-gold" cx="34" cy="32" r="12" /><path className="a-soft" d="M4 104h152v6H4z" /><path className="a-sand" d="m64 46 36 58H28z" /><path className="a-clay" d="m106 26 48 78H58z" /><path className="a-shade" d="m106 26 48 78h-34z" /><path className="a-line" d="M106 26V8" /><path className="a-green" d="M106 8h18l-5 6 5 6h-18z" /></>,
  /** A glass of tea on a tray, for when everything is done. */
  tea: <><ellipse cx="80" cy="102" rx="54" ry="8" className="a-soft" /><path className="a-line" d="M68 24c-5-6 5-9 0-16M84 24c-5-6 5-9 0-16" /><path className="a-glass" d="M54 32h48l-5 62a6 6 0 0 1-6 5H65a6 6 0 0 1-6-5z" /><path className="a-clay" d="M56 48h44l-4 45a4 4 0 0 1-4 3H64a4 4 0 0 1-4-3z" /><path className="a-green" d="M92 34c2-12 10-16 20-14-1 11-9 17-20 14z" /><path className="a-line" d="M88 50c2-8 6-13 14-19" /></>,
} as const;
export type Scene = keyof typeof SCENES;
export const Art = ({ n }: { n: Scene }) => <svg className="art" viewBox="0 0 160 116" width="160" height="116" fill="none" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{SCENES[n]}</svg>;
