/*
 * telegram-worker.js — Cloudflare Worker (bepul)
 *
 * Vazifa: frontend yuborgan rasmni Telegram botga uzatadi.
 * Bot token va chat_id shu Worker ichida "secret" sifatida saqlanadi —
 * ular brauzerga, frontend kodga yoki sayt manbasiga HECH QACHON tushmaydi.
 *
 * ── O'RNATISH ──────────────────────────────────────────────────────────
 *  1) https://dash.cloudflare.com  →  Workers & Pages  →  Create  →  Worker
 *  2) Nom bering (masalan: nuqtali-portret), "Deploy" bosing.
 *  3) "Edit code" ni oching, shu faylning butun mazmunini joylashtiring, Deploy.
 *  4) Worker  →  Settings  →  Variables and Secrets  →  "Add" (turi: Secret):
 *         BOT_TOKEN     = 123456789:AA...        (BotFather bergan token)
 *         CHAT_ID       = 123456789              (xabar keladigan chat/user id)
 *     (ixtiyoriy, oddiy "Text" o'zgaruvchi sifatida):
 *         ALLOW_ORIGIN  = https://<username>.github.io   (faqat shu saytga ruxsat)
 *  5) Worker manzilini nusxalang (masalan https://nuqtali-portret.<siz>.workers.dev)
 *     va app.js dagi  TELEGRAM_PROXY_URL  ga yozib qo'ying.
 *
 *  chat_id ni bilish: botga Telegramda bir marta yozing, so'ng brauzerda oching:
 *      https://api.telegram.org/bot<TOKEN>/getUpdates
 *  javobdan "chat":{"id": ...} ni oling.
 * ───────────────────────────────────────────────────────────────────────
 */

export default {
  async fetch(request, env) {
    const allow = env.ALLOW_ORIGIN || '*';
    const origin = request.headers.get('Origin') || '';
    const cors = {
      'Access-Control-Allow-Origin': allow === '*' ? '*' : allow,
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
      'Vary': 'Origin',
    };

    if (request.method === 'OPTIONS') return new Response(null, { headers: cors });
    if (request.method !== 'POST') {
      return new Response('Method Not Allowed', { status: 405, headers: cors });
    }

    // Ixtiyoriy: faqat ruxsat etilgan saytdan qabul qilish.
    if (allow !== '*' && origin && origin !== allow) {
      return new Response('Forbidden', { status: 403, headers: cors });
    }

    if (!env.BOT_TOKEN || !env.CHAT_ID) {
      return new Response('Worker not configured', { status: 500, headers: cors });
    }

    let photo, caption;
    try {
      const form = await request.formData();
      photo = form.get('photo');
      caption = (form.get('caption') || '').toString().slice(0, 1000);
    } catch {
      return new Response('bad form', { status: 400, headers: cors });
    }
    if (!photo || typeof photo === 'string') {
      return new Response('no photo', { status: 400, headers: cors });
    }

    const name = photo.name || 'portret.jpg';
    const api = (method) => `https://api.telegram.org/bot${env.BOT_TOKEN}/${method}`;

    // Avval sendPhoto (chiroyli preview). Telegram rad etsa (juda katta rasm,
    // o'lcham cheklovi va h.k.) — sendDocument bilan asl faylni yuboramiz.
    const asPhoto = new FormData();
    asPhoto.append('chat_id', env.CHAT_ID);
    if (caption) asPhoto.append('caption', caption);
    asPhoto.append('photo', photo, name);

    let r = await fetch(api('sendPhoto'), { method: 'POST', body: asPhoto });
    if (!r.ok) {
      const asDoc = new FormData();
      asDoc.append('chat_id', env.CHAT_ID);
      if (caption) asDoc.append('caption', caption);
      asDoc.append('document', photo, name);
      r = await fetch(api('sendDocument'), { method: 'POST', body: asDoc });
    }

    // Natija frontendga tafsilotsiz qaytadi (token/chat_id oshkor bo'lmaydi).
    return new Response(r.ok ? 'ok' : 'tg-error', {
      status: r.ok ? 200 : 502,
      headers: cors,
    });
  },
};
