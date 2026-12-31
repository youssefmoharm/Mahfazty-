// What Mahfazty does with people's records, said once and plainly. Every line describes what the code does today: when a feature
// starts keeping or sending something else, its line here changes with it. It is a description, not a contract.
import type { Pair } from './i18n';

/** The day the text last changed in meaning. */
export const PRIVACY_DATE = '2026-12-31';
export const PRIVACY: { title: Pair; lines: Pair[] }[] = [
  { title: ['إيه اللي بنحفظه', 'What we keep'], lines: [
    ['إيميلك، واسمك لو كتبته. كلمة السر بتتحفظ مشفّرة عند خدمة الدخول، ومحدش بيقدر يقراها.', 'Your email, and your name if you give one. The sign-in service stores your password scrambled, so nobody can read it.'],
    ['السجلات اللي بتكتبها: الأصول والالتزامات والمعاملات والأهداف والخطط، وصور الفواتير لو ضفتها.', 'The records you enter: assets, liabilities, transactions, goals and plans, and invoice photos if you add them.'],
    ['محادثاتك مع المساعد واللي طلبت منه يفتكره، لو شغّلته.', 'Your conversations with the assistant and what you asked it to remember, if you turn it on.'],
    ['الأجهزة اللي داخلة بحسابك: نوع الجهاز والمتصفح والدولة وآخر استخدام، عشان تقدر تخرّج أي جهاز. مش بنحفظ عنوان الإنترنت بتاعك في سجلاتك.', 'The devices signed in to your account: kind of device, browser, country and last use, so you can sign any of them out. We do not add your internet address to your records.'],
    ['البلاغات والاقتراحات اللي بتبعتها.', 'The reports and suggestions you send.'],
  ] },
  { title: ['إيه اللي مش بنطلبه', 'What we never ask for'], lines: [
    ['بيانات الدخول لبنك أو شركة تداول، أو أرقام كروت، أو الرقم القومي.', 'Sign-in details for a bank or broker, card numbers, or your national ID.'],
  ] },
  { title: ['محفوظ فين، ومين يقدر يشوفه', 'Where it is kept, and who can see it'], lines: [
    ['قاعدة البيانات على خوادم في ألمانيا، برّه مصر، عند شركة Neon. والموقع بيشتغل على خوادم Vercel في ألمانيا.', 'The database is on servers in Germany, outside Egypt, run by Neon. The site runs on Vercel’s servers in Germany.'],
    ['كل حساب معزول عن التاني في قاعدة البيانات نفسها. جوّه التطبيق محدش بيشوف سجلاتك غيرك، واللي تختار تشاركه من عيلتك.', 'The database itself keeps accounts apart. Inside the app nobody sees your records but you, and any family member you choose to share with.'],
    ['اللي بيشغّلوا محفظتى يقدروا يوصلوا لقاعدة البيانات للصيانة.', 'The people who run Mahfazty can reach the database for maintenance.'],
    ['مش بنبيع بياناتك، ومفيش إعلانات ولا أدوات تتبّع من شركات تانية.', 'We do not sell your records, and there are no ads or tracking tools from other companies.'],
  ] },
  { title: ['بيتبعت لمين، ولو وافقت بس', 'Who it is sent to, and only if you agree'], lines: [
    ['المساعد والإدخال بالصوت: سؤالك أو تسجيلك، والأرقام وأسماء الأصول اللي الإجابة محتاجاها، بيتبعتوا لشركة Groq في أمريكا.', 'The assistant and voice entry: your question or recording, and the figures and asset names an answer needs, are sent to Groq in the United States.'],
    ['بوت تليجرام: كلامك معاه وردوده بيعدوا على تليجرام ويفضلوا في المحادثة هناك.', 'The Telegram bot: what you write to it and its replies pass through Telegram and stay in the chat there.'],
    ['تنبيهات الأسعار بالإيميل: لو طلبتها، بتوصلك عن طريق Gmail.', 'Price alerts by email: if you ask for them, they are sent through Gmail.'],
    ['كل واحدة فيهم مقفولة لحد ما تشغّلها، وتقدر توقفها في أي وقت.', 'Each of these is off until you turn it on, and you can turn it off at any time.'],
  ] },
  { title: ['على جهازك', 'On your device'], lines: [
    ['بنستخدم ملفات صغيرة (cookies) للدخول واللغة والمظهر بس، وبنحفظ على جهازك أكتر الصفحات اللي بتفتحها.', 'We use cookies only for signing in, language and theme, and keep on your device which pages you open most.'],
    ['بنعدّ كل صفحة اتفتحت كام مرة، من غير ما نربط العدد بيك.', 'We count how often each page is opened, without linking the count to you.'],
  ] },
  { title: ['حقك تنزّلها أو تمسحها', 'Your right to a copy, or to delete'], lines: [
    ['من الإعدادات تقدر تنزّل نسخة من سجلاتك، أو تعدّلها، أو تمسح حسابك كله.', 'From Settings you can download a copy of your records, change them, or delete your whole account.'],
    ['المعاملة اللي بتمسحها لوحدها بتفضل في سجل التغييرات عشان تقدر ترجّعها، لحد ما تمسح الأصل أو الحساب.', 'A single transaction you delete stays in the change history so you can bring it back, until you clear the asset or the account.'],
    ['لما تمسح حسابك سجلاتك بتتمسح في وقتها. النسخ الاحتياطية المشفّرة بتفضل لحد 60 يوم وبعدين بتتمسح لوحدها.', 'When you delete your account, your records go at once. Encrypted backups remain for up to 60 days and then delete themselves.'],
    ['لو حد دعاك تشوف أصوله، إيميلك بيفضل في قايمة الدعوات بعد مسح حسابك، عشان تقدر ترجع.', 'If someone invited you to see their assets, your email stays on the list of invitations after you delete your account, so you can come back.'],
  ] },
];
