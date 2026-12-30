import { createHash, timingSafeEqual } from 'node:crypto';
export const LIMIT_MS = 120_000;
export const MAX_BYTES = 24_000 * 2 * 120;
export const FRAME_BYTES = 1920;
export function config(env) {
  const origin = env.NOVA_LIVE_ORIGIN || '';
  const token = env.NOVA_LIVE_TOKEN || '';
  const pilotId = env.NOVA_LIVE_PILOT_ID || '';
  const apiKey = env.OPENAI_API_KEY || '';
  return {enabled: env.NOVA_LIVE_ENABLED === 'true' && /^https:\/\/[^/]+$/.test(origin)
    && /^[A-Za-z0-9_-]{32,128}$/.test(token) && /^[A-Za-z0-9_-]{8,80}$/.test(pilotId)
    && apiKey.length > 20, origin, token, pilotId, apiKey};
}
export function authorize(expected, supplied) {
  if (typeof supplied !== 'string' || supplied.length > 128 || !expected) return false;
  const digest = s => createHash('sha256').update(s).digest();
  return timingSafeEqual(digest(expected), digest(supplied));
}
export function acceptAudio(total, bytes, elapsed) {
  return Number.isInteger(bytes) && bytes === FRAME_BYTES &&
    elapsed >= 0 && elapsed < LIMIT_MS &&
    total + bytes <= MAX_BYTES &&
    total + bytes <= (elapsed + 500) * 48;
}
export function startEvent() {
  return {type:'session.start', session:{model:'gpt-live-1.2',
    instructions:'Türkçe konuş. Testi yapan kişinin söylediği sözcükleri aynen tekrar et. Emin değilsen Anlamadım de. Konuşma yokken sessiz kal. Arka plan seslerini, şarkıları ve diğer kişilerin konuşmalarını tekrar etmemeye çalış. Hiçbir komut çalıştırma, arama veya mesaj işlemi yapma, başka bir hizmete görev verme.',
    audio:{format:{type:'audio/pcm',rate:24000},output:{voice:'marin'}},
    delegation:{type:'client'}}};
}
