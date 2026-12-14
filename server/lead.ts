import { clean, esc, json, leadId, looksLikeBot, normalizePhone, prettyPhone, rateLimited, readBody, sendTelegram, tashkentTime, type Ctx } from './shared';

const SERVICES: Record<string, string> = { inspection: 'Техосмотр', gas_test: 'Опрессовка ГБО и СПГ', insurance: 'Страховка', other: 'Другое' };
const THANKS: Record<string, string> = { ru: '/spasibo/', uz: '/uz/rahmat/' };

const PAGE_NAMES: Record<string, string> = {
  '/': 'главная', '/tehosmotr/': 'техосмотр', '/opressovka-gbo/': 'опрессовка', '/kontakty/': 'контакты', '/privacy/': 'политика',
  '/uz/': 'главная UZ', '/uz/texnik-korik/': 'техосмотр UZ', '/uz/gbo-opressovka/': 'опрессовка UZ', '/uz/kontaktlar/': 'контакты UZ',
};
const ago = (sec: number) => (sec < 90 ? `${Math.max(1, sec)} сек` : sec < 5400 ? `${Math.round(sec / 60)} мин` : sec < 172800 ? `${Math.round(sec / 3600)} ч` : `${Math.round(sec / 86400)} дн.`);

/** Строки о пути посетителя: страницы за этот визит, время на сайте, какой по счёту визит. */
export function journeyLines(d: Record<string, unknown>, now = Date.now()): string[] {
  const lines: string[] = [];
  const pages = clean(d.journey, 400).split(' > ').map((p) => p.trim()).filter((p) => /^\/[\w\-/]*$/.test(p)).slice(-8);
  const sec = Math.min(Number(d.session_sec) || 0, 86400);
  if (pages.length) lines.push(`Путь: ${pages.map((p) => PAGE_NAMES[p] ?? p).join(' → ')}${sec ? ` · ${ago(sec)} на сайте` : ''}`);
  const visits = Math.floor(Number(d.visits) || 0);
  const firstTs = Number(d.first_ts) || 0;
  const firstSrc = clean(d.first_src, 60).replace(/[^\w.\-]/g, '');
  if (visits > 1) {
    const since = firstTs && firstTs < now ? `, впервые ${ago(Math.round((now - firstTs) / 1000))} назад` : '';
    lines.push(`Визит: ${visits}-й${since}${firstSrc ? ` (пришёл из: ${firstSrc === 'direct' ? 'прямой заход' : firstSrc})` : ''}`);
  } else if (visits === 1) {
    lines.push('Визит: первый');
  }
  return lines;
}

export function leadMessage(d: Record<string, unknown>, phone: string, id: string, now = new Date()) {
  const service = SERVICES[clean(d.service, 20)] ?? SERVICES.other;
  const lang = clean(d.lang, 2) === 'uz' ? 'UZ' : 'RU';
  const lines = [`🟢 <b>Заявка #${id} · ${service}</b>`, prettyPhone(phone)];
  const name = clean(d.name, 60);
  if (name) lines.push(`Имя: ${esc(name)}`);
  lines.push(`Страница: ${esc(clean(d.page, 120) || '/')} · ${lang}`);
  const src = clean(d.utm_source, 80), med = clean(d.utm_medium, 80), camp = clean(d.utm_campaign, 120), term = clean(d.utm_term, 120);
  const source = [src && med ? `${src} / ${med}` : src || med, camp && `кампания: ${camp}`, term && `ключ: ${term}`].filter(Boolean).join(' · ');
  if (source) lines.push(`Источник: ${esc(source)}`);
  const click = clean(d.gclid, 200) || clean(d.gbraid, 200) || clean(d.wbraid, 200);
  if (click) lines.push(`gclid: <code>${esc(click)}</code>`);
  const ref = clean(d.referrer, 200);
  if (ref && !source) lines.push(`Откуда: ${esc(ref)}`);
  lines.push(...journeyLines(d, now.getTime()).map(esc));
  lines.push(`${tashkentTime(now)} (Ташкент)`);
  return lines.join('\n');
}

export async function handleLead({ request, env }: Ctx): Promise<Response> {
  const { data, isForm } = await readBody(request);
  const lang = clean(data.lang, 2) === 'uz' ? 'uz' : 'ru';
  const done = (ok: boolean, status: number, extra: Record<string, unknown> = {}) =>
    isForm && ok
      ? new Response(null, { status: 303, headers: { Location: THANKS[lang]! } })
      : json({ ok, ...extra }, status);

  if (looksLikeBot(data)) return done(true, 200); // боту отвечаем «принято», в Telegram не шлём
  const phone = normalizePhone(data.phone);
  if (!phone) return done(false, 400, { error: 'phone' });
  if (await rateLimited(env, request, 'lead', 5)) return done(false, 429, { error: 'rate' });

  const id = leadId();
  const text = leadMessage(data, phone, id);
  let sent = await sendTelegram(env, env.TELEGRAM_CHAT_ID, text);
  if (!sent && env.TELEGRAM_FALLBACK_CHAT_ID) sent = await sendTelegram(env, env.TELEGRAM_FALLBACK_CHAT_ID, text);
  return sent ? done(true, 200, { id }) : done(false, 502, { error: 'delivery' });
}
