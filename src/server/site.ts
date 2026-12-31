import 'server-only';

/** The address people open, for links in emails and messages. */
export const SITE = process.env.SITE_URL ?? 'https://mymahfazty.vercel.app';
/** Where people write about their records or privacy. The pages leave it out until the owner sets it. */
export const CONTACT = process.env.CONTACT_EMAIL?.trim() || null;
