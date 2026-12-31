import Link from 'next/link';
import { ConnectTelegram, DisconnectTelegram, TurnOnBot } from '@/components/telegram';
import { cairoDay, dateText, tr } from '@/lib/i18n';
import { requirePerson } from '@/server/auth';
import { isOwner } from '@/server/feedback';
import { botName, canBot, isListening, loadLink } from '@/server/telegram';
import { titled } from '@/server/title';

export const generateMetadata = titled(['بوت تليجرام', 'Telegram bot']);
export default async function TelegramPage() {
  const { id, email, profile } = await requirePerson(), { lang } = profile, t = tr(lang), owner = isOwner(email), [bot, linked, listening] = await Promise.all([botName(), loadLink(id), canBot() ? isListening() : false]);
  return <><Link className="back" href="/tools">{t(['كل الأدوات', 'All tools'])}</Link><h1>{t(['بوت تليجرام', 'Telegram bot'])}</h1><p className="s mb">{t(['سجّل عملية أو اسأل عن ثروتك من الشات، من غير ما تفتح التطبيق.', 'Record an entry or ask about your wealth from a chat, without opening the app.'])}</p>
    <div className="cols"><div className="stack">
      {owner && (!canBot() || !listening) ? <section className="card"><h2>{t(['تشغيل البوت', 'Turn the bot on'])}</h2><p className="s mb">{t(['الجزء ده بيظهرلك إنت بس، لأنك بتدير التطبيق.', 'Only you see this part, because you run the app.'])}</p>{canBot() ? <TurnOnBot lang={lang} />
        : <ol className="plain-list"><li>{t(['في تليجرام كلّم ', 'In Telegram, message '])}<a className="link" href="https://t.me/BotFather" target="_blank" rel="noreferrer">@BotFather</a>{t([' وابعتله ', ' and send '])}<code>/newbot</code></li><li>{t(['انسخ التوكن اللي هيبعته، وماتبعتوش لحد.', 'Copy the token it sends, and share it with nobody.'])}</li><li>{t(['في Vercel، من Settings ثم Environment Variables، ضيفه باسم ', 'In Vercel, under Settings then Environment Variables, add it as '])}<code>TELEGRAM_BOT_TOKEN</code></li><li>{t(['انشر التطبيق من جديد، وارجع هنا دوس «شغّل البوت».', 'Deploy the app again, then come back here and press “Turn the bot on”.'])}</li></ol>}</section> : null}
      <section className="card"><h2>{t(linked ? ['متوصل', 'Connected'] : ['وصّل حسابك', 'Connect your account'])}</h2>
        {linked ? <><p className="mb">{t([`متوصل من ${dateText(cairoDay(linked), 'ar')}.`, `Connected since ${dateText(cairoDay(linked), 'en')}.`])}</p><div className="act">{bot ? <a className="btn p" href={`https://t.me/${bot}`} target="_blank" rel="noreferrer">{t(['افتح الشات', 'Open the chat'])}</a> : null}<DisconnectTelegram lang={lang} /></div></>
          : bot && listening ? <ConnectTelegram lang={lang} /> : <p className="s">{t(['البوت لسه مش شغال.', 'The bot is not turned on yet.'])} <Link className="link" href="/quick">{t(['الإدخال السريع', 'Fast entry'])}</Link> {t(['شغال من التطبيق.', 'works in the app.'])}</p>}</section>
    </div><div className="stack"><section className="card"><h2>{t(['تكتبله إيه؟', 'What to write'])}</h2><ul className="plain-list"><li>{t(['اشتريت 5 جرام دهب عيار 21 بـ 32 ألف', 'Bought 5 grams of 21 karat gold for 32,000'])}</li><li>{t(['سحبت 500 جنيه من البنك', 'Withdrew 500 from the bank'])}</li><li>{t(['صافي ثروتي كام؟', 'What is my net worth?'])}</li><li>{t(['الدهب بكام؟', 'What is gold at?'])}</li></ul><p className="s">{t(['مفيش حاجة بتتسجل غير لما تدوس «سجّلها». ولو مخفي المبالغ في الإعدادات، البوت مش هيقولها.', 'Nothing is recorded until you press Save. If you hide amounts in settings, the bot will not say them.'])}</p></section></div></div></>;
}
