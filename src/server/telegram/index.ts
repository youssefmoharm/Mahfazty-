import 'server-only';
// The Telegram bot: talking to Telegram (api), which chat belongs to whom (link), entries that wait for a tap (entry), and what each message leads to (handle).
export { botName, canBot, isListening, isTelegram, listen } from './api';
export { handle } from './handle';
export { loadLink, newCode, unlink } from './link';
