'use client';
import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { connectTelegram, disconnectTelegram, turnOnBot } from '@/app/actions/telegram';
import { tr, type Lang } from '@/lib/i18n';
import { TELEGRAM_CONSENT } from '@/lib/telegram';

export function ConnectTelegram({ lang }: { lang: Lang }) {
  const t = tr(lang), router = useRouter(), [ok, setOk] = useState(false), [link, setLink] = useState<{ url?: string; error?: string }>({}), [busy, start] = useTransition();
  if (link.url) return <><p className="mb">{t(['اللينك جاهز لمرة واحدة ولمدة 15 دقيقة. افتحه في تليجرام ودوس Start.', 'The link works once, for 15 minutes. Open it in Telegram and press Start.'])}</p><div className="act"><a className="btn p" href={link.url} target="_blank" rel="noreferrer">{t(['افتح تليجرام', 'Open Telegram'])}</a><button type="button" className="btn" onClick={() => router.refresh()}>{t(['وصّلته', 'I connected it'])}</button></div></>;
  return <><label className="agree mb"><input type="checkbox" checked={ok} onChange={e => setOk(e.target.checked)} /><span>{t(TELEGRAM_CONSENT)}</span></label>{link.error ? <p className="err" role="alert">{link.error}</p> : null}<button type="button" className="btn p" disabled={!ok || busy} aria-busy={busy} onClick={() => start(async () => setLink(await connectTelegram().catch(() => ({ error: t(['الاتصال قطع. جرّب تاني.', 'The connection dropped. Try again.']) }))))}>{t(['وصّل تليجرام', 'Connect Telegram'])}</button></>;
}
export function DisconnectTelegram({ lang }: { lang: Lang }) {
  const [busy, start] = useTransition();
  return <button type="button" className="btn" disabled={busy} aria-busy={busy} onClick={() => start(async () => { await disconnectTelegram(); })}>{tr(lang)(['افصل البوت', 'Disconnect the bot'])}</button>;
}
export function TurnOnBot({ lang }: { lang: Lang }) {
  const [busy, start] = useTransition(), [error, setError] = useState('');
  return <><button type="button" className="btn p" disabled={busy} aria-busy={busy} onClick={() => start(async () => setError((await turnOnBot()).error ?? ''))}>{tr(lang)(['شغّل البوت', 'Turn the bot on'])}</button>{error ? <p className="err" role="alert">{error}</p> : null}</>;
}
